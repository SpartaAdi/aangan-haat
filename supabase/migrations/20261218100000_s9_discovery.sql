-- S9 · Part A · Resident discovery (Aditya, 12 Dec 2026). Additive only: Production's S8 code runs on this database
-- the moment it is pushed, and ignores everything here.
--   * feed_live() / search_live(): live pages only, and only fields already public on /p/<code> (public_page):
--     name, type, category, tower code, host first name, audience, first live photo, active batches' days, weekly
--     times, age band, fee, seats left. Never a flat, phone, surname, student, child or date.
--   * tower_kids(): "3 children from your tower" — signed-in residents with a tower only, own tower only, counts ≥ 3
--     only (Aditya, 12 Dec 2026: 3, not 2; a count of 1 or 2 never leaves the server). Never names, never other towers.
--   * demand_request: "What are you looking for?" box. RLS on, no grants, no policies: functions only.
--     demand_add() (signed in, 5 a day, the same text twice in a day is one row; the text is scrubbed BEFORE it is
--     stored: phone numbers, emails, flat numbers and any word matching a name in the society's records → [phone] /
--     [email] / [flat] / [name] — Aditya, 12 Dec 2026) · demand_terms() (public, k-anonymous:
--     known terms only, asked by ≥ 2 different people in the last 90 days, never the raw text) · admin_demand()
--     (is_admin: term counts 30 / 90 days + raw texts with the date only) · system_purge_demand() (nightly, > 180 days).
--   * saved_listing: the Save heart. RLS on, no grants: save_toggle() / save_add() / my_saved() / my_saved_ids().

create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table public.demand_request (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profile (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 80),
  term text not null check (char_length(term) between 1 and 80),
  day date not null default private.india_today(),
  created_at timestamptz not null default now()
);
create unique index demand_request_once_a_day on public.demand_request (profile_id, day, lower(text));
create index demand_request_term on public.demand_request (term, created_at);
create index demand_request_created on public.demand_request (created_at);
alter table public.demand_request enable row level security;
revoke all on public.demand_request from public, anon, authenticated, service_role;

create table public.saved_listing (
  profile_id uuid not null references public.profile (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, business_id)
);
create index saved_listing_business on public.saved_listing (business_id, created_at);
alter table public.saved_listing enable row level security;
revoke all on public.saved_listing from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. One live page as a feed card (only what public_page already shows)
-- ---------------------------------------------------------------------------
create or replace function private.live_card(p_business uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'audience', to_jsonb(b.audience),
    'photo', (select ph.id from public.business_photo ph
               where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null
               order by ph.sort, ph.created_at limit 1),
    'published_at', b.published_at,
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
               'age_band', x.age_band, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end
  )
  from public.business b
  where b.id = p_business and b.owner_id is not null and b.status = 'live'
$$;
revoke execute on function private.live_card(uuid) from public, anon, authenticated, service_role;

-- Every live page (≤ 500: one society). Ordering and filters happen in the app (src/lib/discovery/feed.ts).
create or replace function public.feed_live()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(private.live_card(b.id) order by b.published_at desc nulls last, b.id), '[]'::jsonb)
    from (select x.id, x.published_at from public.business x
           where x.owner_id is not null and x.status = 'live'
           order by x.published_at desc nulls last limit 500) b
$$;
revoke execute on function public.feed_live() from public;
grant execute on function public.feed_live() to anon, authenticated;

-- Search: case- and accent-insensitive "contains" over name, bio and the host's own category text, or a category
-- key the app matched from the query (labels EN/HI + the synonym map in src/lib/discovery/synonyms.ts).
-- At most 20 words of ≤ 40 characters; % and _ are taken literally.
create or replace function public.search_live(p_words text[], p_categories text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  pats text[];
  cats text[];
begin
  select coalesce(array_agg('%' || replace(replace(replace(lower(extensions.unaccent(left(btrim(w), 40))), '\', '\\'), '%', '\%'), '_', '\_') || '%'), '{}')
    into pats
    from (select w from unnest(coalesce(p_words, '{}')) w where char_length(btrim(w)) >= 2 limit 20) q;
  select coalesce(array_agg(c), '{}') into cats from (select c from unnest(coalesce(p_categories, '{}')) c limit 40) q;
  if cardinality(pats) = 0 and cardinality(cats) = 0 then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(private.live_card(b.id) order by b.published_at desc nulls last, b.id)
      from public.business b
     where b.owner_id is not null and b.status = 'live'
       and (b.category = any (cats)
            or lower(extensions.unaccent(b.name || ' ' || coalesce(b.bio, '') || ' ' || coalesce(b.category_other, ''))) like any (pats))
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.search_live(text[], text[]) from public;
grant execute on function public.search_live(text[], text[]) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. "Children from your tower": counts ≥ 3, own tower, signed-in residents only
-- ---------------------------------------------------------------------------
-- Active enrolments whose confirmed parent's profile tower is the viewer's tower, per live page.
create or replace function public.tower_kids()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  my_tower public.profile.tower_id%type;
begin
  if uid is null then return '{}'::jsonb; end if;
  select p.tower_id into my_tower from public.profile p where p.id = uid;
  if my_tower is null then return '{}'::jsonb; end if;
  return coalesce((
    select jsonb_object_agg(k.business_id, k.n)
      from (select st.business_id, count(distinct st.id)::int as n
              from public.enrollment e
              join public.student st on st.id = e.student_id
              join public.profile pp on pp.id = st.parent_profile_id
              join public.business b on b.id = st.business_id
             where e.status = 'active' and st.consent_state = 'parent_confirmed' and st.purged_at is null
               and pp.tower_id = my_tower and b.status = 'live' and b.owner_id is not null
             group by st.business_id
            having count(distinct st.id) >= 3) k
  ), '{}'::jsonb);
end;
$$;
revoke execute on function public.tower_kids() from public, anon;
grant execute on function public.tower_kids() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Demand box
-- ---------------------------------------------------------------------------
-- The synonym map's keys (src/lib/discovery/synonyms.ts; a unit test keeps the two lists the same). Only these
-- terms are ever shown to residents; anything else someone typed stays admin-only.
create or replace function private.demand_known_terms()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['swimming','dance','yoga','art','music','tuition','phonics','abacus','chess','coding','languages',
               'public_speaking','sports','tiffin','cake','snacks','sweets','pickles','healthy','tailoring','mehendi',
               'beauty','pets','candles','jewellery','decor','plants','gifts','playdate','workshop','birthday','movie']
$$;
revoke execute on function private.demand_known_terms() from public, anon, authenticated, service_role;

-- Scrub a demand text before it is stored (admin sees only this): emails, flat numbers ("B2-102", "b2 102"),
-- phone numbers (any run of 8+ digits, with or without +91 / spaces / dashes) and any word of 3+ letters that matches
-- a name in the society's records (residents' names, parents' names and children's first names on host lists).
-- Known gap: a name that is also an everyday word ("Asha", "Pooja") is replaced too; a name nobody has signed up
-- with can't be recognised.
create or replace function private.demand_scrub(p text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s text := coalesce(p, '');
  w text;
begin
  s := regexp_replace(s, '[^[:space:]@]+@[^[:space:]@]+\.[[:alnum:]]+', '[email]', 'g');
  s := regexp_replace(s, '\m[AaBb][0-9]{1,2}[[:space:]]*[-/]?[[:space:]]*[0-9]{2,4}\M', '[flat]', 'g');
  s := regexp_replace(s, '\+?[0-9][0-9[:space:]-]{6,}[0-9]', '[phone]', 'g');
  for w in
    select distinct lower(x) from regexp_split_to_table(s, '[^[:alpha:]]+') x where char_length(x) >= 3
  loop
    if exists (
      select 1 from public.profile pr, regexp_split_to_table(lower(coalesce(pr.full_name, '')), '[^[:alpha:]]+') t where t = w
      union all
      select 1 from public.student st,
             regexp_split_to_table(lower(coalesce(st.parent_name, '') || ' ' || coalesce(st.child_first_name, '')), '[^[:alpha:]]+') t
       where t = w
    ) then
      s := regexp_replace(s, '\m' || w || '\M', '[name]', 'gi');
    end if;
  end loop;
  return s;
end;
$$;
revoke execute on function private.demand_scrub(text) from public, anon, authenticated, service_role;

-- 'ok' (saved, or already asked today) · 'limit' (5 today) · 'empty' · 'long'. Signed in only.
create or replace function public.demand_add(p_text text, p_term text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  clean text := regexp_replace(btrim(coalesce(p_text, '')), '\s+', ' ', 'g');
  key text := lower(regexp_replace(btrim(coalesce(p_term, '')), '\s+', ' ', 'g'));
  today date := private.india_today();
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if clean = '' then return 'empty'; end if;
  if char_length(clean) > 80 then return 'long'; end if;
  -- Stored and compared only after scrubbing; a term that isn't a known one is the scrubbed text itself.
  clean := left(private.demand_scrub(clean), 80);
  if not (key = any (private.demand_known_terms())) then key := lower(clean); end if;
  if exists (select 1 from public.demand_request d where d.profile_id = uid and d.day = today and lower(d.text) = lower(clean)) then
    return 'ok';
  end if;
  if (select count(*) from public.demand_request d where d.profile_id = uid and d.day = today) >= 5 then
    return 'limit';
  end if;
  insert into public.demand_request (profile_id, text, term, day) values (uid, clean, key, today)
    on conflict do nothing;
  return 'ok';
end;
$$;
revoke execute on function public.demand_add(text, text) from public, anon;
grant execute on function public.demand_add(text, text) to authenticated;

-- What neighbours are asking for: known terms asked by ≥ 2 different people in the last 90 days. Counts only.
create or replace function public.demand_terms()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('term', q.term, 'n', q.n) order by q.n desc, q.term), '[]'::jsonb)
    from (select d.term, count(distinct d.profile_id)::int as n
            from public.demand_request d
           where d.created_at > now() - interval '90 days' and d.term = any (private.demand_known_terms())
           group by d.term
          having count(distinct d.profile_id) >= 2
           order by count(distinct d.profile_id) desc, d.term
           limit 8) q
$$;
revoke execute on function public.demand_terms() from public;
grant execute on function public.demand_terms() to anon, authenticated;

-- Admin: terms with counts (30 / 90 days, people) and the raw texts with the date only (no name, phone or flat).
create or replace function public.admin_demand()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'terms', coalesce((
      select jsonb_agg(jsonb_build_object('term', q.term, 'n30', q.n30, 'n90', q.n90, 'people', q.people, 'known', q.term = any (private.demand_known_terms()))
                       order by q.n90 desc, q.term)
        from (select d.term,
                     count(*) filter (where d.created_at > now() - interval '30 days')::int as n30,
                     count(*)::int as n90,
                     count(distinct d.profile_id)::int as people
                from public.demand_request d
               where d.created_at > now() - interval '90 days'
               group by d.term) q), '[]'::jsonb),
    'texts', coalesce((
      select jsonb_agg(jsonb_build_object('text', r.text, 'day', r.day) order by r.created_at desc)
        from (select d.text, d.day, d.created_at from public.demand_request d order by d.created_at desc limit 300) r), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.admin_demand() from public, anon;
grant execute on function public.admin_demand() to authenticated;

-- Nightly (03:00 IST): raw demand rows go after 180 days. Aggregates are computed live, so nothing else is kept.
create or replace function public.system_purge_demand()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from public.demand_request d where d.created_at < now() - interval '180 days';
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'demand.purged', null, n); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_demand() from public, anon, authenticated;
grant execute on function public.system_purge_demand() to service_role;

-- ---------------------------------------------------------------------------
-- 5. Saved
-- ---------------------------------------------------------------------------
-- Toggle: returns true when the page is now saved. Only a live page can be saved; anything can be removed.
create or replace function public.save_toggle(p_business uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  delete from public.saved_listing s where s.profile_id = uid and s.business_id = p_business;
  if found then return false; end if;
  if not exists (select 1 from public.business b where b.id = p_business and b.status = 'live' and b.owner_id is not null) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  if (select count(*) from public.saved_listing s where s.profile_id = uid) >= 200 then
    raise exception 'too many' using errcode = '54000';
  end if;
  insert into public.saved_listing (profile_id, business_id) values (uid, p_business) on conflict do nothing;
  return true;
end;
$$;
revoke execute on function public.save_toggle(uuid) from public, anon;
grant execute on function public.save_toggle(uuid) to authenticated;

-- After a guest's sign-in: add only (never removes), by the public page code. True when saved.
create or replace function public.save_add(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  bid uuid;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select b.id into bid from public.business b where b.page_code = p_code and b.status = 'live' and b.owner_id is not null;
  if bid is null then return false; end if;
  if (select count(*) from public.saved_listing s where s.profile_id = uid) >= 200 then return false; end if;
  insert into public.saved_listing (profile_id, business_id) values (uid, bid) on conflict do nothing;
  return true;
end;
$$;
revoke execute on function public.save_add(text) from public, anon;
grant execute on function public.save_add(text) to authenticated;

create or replace function public.my_saved_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(s.business_id), '{}') from public.saved_listing s where s.profile_id = (select auth.uid())
$$;
revoke execute on function public.my_saved_ids() from public, anon;
grant execute on function public.my_saved_ids() to authenticated;

-- Own saves, newest first: a live page as a card; a paused / closed / draft page as name + code only ("No longer
-- taking students" + Remove).
create or replace function public.my_saved()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           case when b.status = 'live' then private.live_card(b.id) || jsonb_build_object('live', true)
                else jsonb_build_object('id', b.id, 'code', b.page_code, 'name', b.name, 'type', b.type, 'live', false) end
           order by s.created_at desc), '[]'::jsonb)
    from public.saved_listing s
    join public.business b on b.id = s.business_id
   where s.profile_id = (select auth.uid()) and b.owner_id is not null
$$;
revoke execute on function public.my_saved() from public, anon;
grant execute on function public.my_saved() to authenticated;
