-- F3 · A23 · Search finds dishes ("rajma" finds the kitchen that has it on its menu).
--
-- Additive only: one new callable function, public.search_dishes(text[]), and one private helper. Nothing existing is
-- changed: public.search_live keeps its arguments and its answer, so the app that is live and the older previews work on.
--
-- What it gives back is never more than the public page shows: the same card as the feed (private.live_card) and the
-- NAME of one dish that page already shows to everybody. Only:
--   - a kitchen that is live, has an owner and whose FSSAI number is checked (never a draft, paused or unapproved page);
--   - a dish that is switched on, on the standing menu or in a special menu that is published, not ended and still open.
-- No price, no count, no phone, no flat. The words searched for are not stored or logged.

-- Folds a dish name or a searched word so that spellings meet: lower case, Latin accents off, Devanagari nukta off
-- (ज़ → ज), chandrabindu → anusvara (मूँग → मूंग), everything that is no letter or digit becomes one space.
create or replace function private.dish_fold(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(
    normalize(replace(replace(normalize(lower(extensions.unaccent(coalesce(p, ''))), NFD), U&'\093C', ''), U&'\0901', U&'\0902'), NFC),
    '[^[:alnum:]\u0900-\u097F]+', ' ', 'g'))
$$;
revoke execute on function private.dish_fold(text) from public, anon, authenticated, service_role;

-- At most 40 words of ≤ 40 characters; a word must be at least 2 letters after folding. A word finds a dish when a word
-- of the dish's name STARTS with it ("raj" finds "Rajma chawal"; "and" does not find "Sandwich"). % and _ are literal.
create or replace function public.search_dishes(p_words text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  pats text[];
begin
  select coalesce(array_agg('% ' || replace(replace(replace(q.f, '\', '\\'), '%', '\%'), '_', '\_') || '%'), '{}')
    into pats
    from (select private.dish_fold(left(btrim(w), 40)) as f from unnest(coalesce(p_words, '{}')) w limit 40) q
   where char_length(q.f) >= 2;
  if cardinality(pats) = 0 then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'dish', x.dish, 'card', private.live_card(x.id)) order by x.published_at desc nulls last, x.id)
      from (
        select b.id, b.published_at,
               (select m.name
                  from public.menu_item m
                  left join public.menu_drop d on d.id = m.drop_id
                 where m.business_id = b.id
                   and m.is_on
                   and (m.drop_id is null or (d.published_at is not null and d.ended_at is null and now() <= d.order_by))
                   and (' ' || private.dish_fold(m.name)) like any (pats)
                 order by (m.drop_id is null), m.sort, m.created_at, m.id
                 limit 1) as dish
          from public.business b
         where b.owner_id is not null and b.status = 'live' and b.type = 'food' and b.fssai_status = 'checked'
      ) x
     where x.dish is not null
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.search_dishes(text[]) from public;
grant execute on function public.search_dishes(text[]) to anon, authenticated;
