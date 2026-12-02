-- S4 follow-up 2 (Aditya, 2 Dec 2026, round 2 of his phone test):
--  1. "Separate area for the class" comes back for classes + events (7 items). Food / service / made: 4.
--  2. "When" is picked, not typed: days (Mon–Sun chips), a time from–to, or "By appointment" /
--     "Message me to fix a time", plus an optional short note. Stored as business.timings (jsonb) so
--     every viewer reads it in their own language; timings_note keeps an English one-liner (admin,
--     fallback, and the checklist's "done" signal).

create or replace function private.host_state_keys(p_type text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case when p_type in ('class', 'event')
              then array['smoke_free', 'pets', 'air_purifier', 'camera', 'first_aid', 'separate_area', 'parents_watch']
              else array['smoke_free', 'pets', 'air_purifier', 'camera'] end;
$$;
revoke execute on function private.host_state_keys(text) from public, anon, authenticated, service_role;

alter table public.business
  add column timings jsonb check (timings is null or jsonb_typeof(timings) = 'object');

-- {"mode": "times"|"appointment"|"message", "days": [1..7] (1 = Monday), "start": "16:30", "end": "17:30", "note": "…"}
create or replace function private.timings_valid(t jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  mode text := t ->> 'mode';
  days jsonb := coalesce(t -> 'days', '[]'::jsonb);
  s text := t ->> 'start';
  e text := t ->> 'end';
  note text := t ->> 'note';
  hm constant text := '^([01][0-9]|2[0-3]):(00|30)$';
begin
  if t is null or jsonb_typeof(t) <> 'object' then return false; end if;
  if exists (select 1 from jsonb_object_keys(t) k where k not in ('mode', 'days', 'start', 'end', 'note')) then return false; end if;
  if mode is null or mode not in ('times', 'appointment', 'message') then return false; end if;
  if jsonb_typeof(days) <> 'array' or jsonb_array_length(days) > 7 then return false; end if;
  if exists (select 1 from jsonb_array_elements(days) d where jsonb_typeof(d) <> 'number' or (d #>> '{}') !~ '^[1-7]$') then return false; end if;
  if (select count(distinct d) from jsonb_array_elements_text(days) d) <> jsonb_array_length(days) then return false; end if;
  if s is not null and s !~ hm then return false; end if;
  if e is not null and (e !~ hm or s is null or e <= s) then return false; end if;
  if note is not null and char_length(btrim(note)) not between 1 and 80 then return false; end if;
  -- "times" needs at least one day and a start time; the other two modes need nothing more.
  if mode = 'times' and (jsonb_array_length(days) = 0 or s is null) then return false; end if;
  return true;
end;
$$;
revoke execute on function private.timings_valid(jsonb) from public, anon, authenticated, service_role;

create or replace function public.timings_save(p_business uuid, p_timings jsonb, p_line text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  if not private.timings_valid(p_timings) then raise exception 'bad timings' using errcode = '22023'; end if;
  if p_line is null or char_length(btrim(p_line)) not between 1 and 200 then raise exception 'bad line' using errcode = '22023'; end if;
  update public.business set timings = p_timings, timings_note = btrim(p_line) where id = b.id;
end;
$$;
revoke execute on function public.timings_save(uuid, jsonb, text) from public, anon;
grant execute on function public.timings_save(uuid, jsonb, text) to authenticated;

-- Public page: + timings (structured). Everything else unchanged from 20261203100000.
create or replace function public.public_page(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
  answers jsonb;
begin
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then
    return jsonb_build_object('state', 'gone');
  end if;
  select * into b from public.business x where x.page_code = p_code and x.owner_id is not null;
  if not found or b.status = 'draft' then return jsonb_build_object('state', 'gone'); end if;
  if b.status = 'paused' then return jsonb_build_object('state', 'paused', 'name', b.name, 'code', b.page_code); end if;
  if b.host_answers is not null then
    select coalesce(jsonb_agg(jsonb_build_object('key', k, 'yes', (b.host_answers ->> k)::boolean) order by ord), '[]'::jsonb)
      into answers
      from unnest(private.host_state_keys(b.type)) with ordinality as u(k, ord)
     where b.host_answers ? k;
  else
    select coalesce(jsonb_agg(jsonb_build_object('key', k, 'yes', true)), '[]'::jsonb)
      into answers from unnest(coalesce(b.host_states, '{}')) k;
  end if;
  return jsonb_build_object(
    'state', 'live',
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'bio', b.bio,
    'when', b.timings_note,
    'timings', b.timings,
    'audience', to_jsonb(b.audience),
    'host_answers', answers,
    -- First name only. Never the flat, the phone or the surname.
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'w', ph.width, 'h', ph.height) order by ph.sort, ph.created_at)
                          from public.business_photo ph
                         where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null), '[]'::jsonb),
    'updated_at', b.updated_at
  );
end;
$$;
revoke execute on function public.public_page(text) from public;
grant execute on function public.public_page(text) to anon, authenticated;
