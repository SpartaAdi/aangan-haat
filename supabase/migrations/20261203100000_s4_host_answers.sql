-- S4 follow-up (Aditya, 2 Dec 2026, after his phone test): Host states become Yes / No answers that
-- neighbours see either way ("Pets at home: No · Camera (CCTV) in the class area: Yes").
-- Items: classes + events: smoke_free, pets, air_purifier, camera, first_aid, parents_watch.
--        food, service, made-at-home: smoke_free, pets, air_purifier, camera.
-- "Separate area for the class" is dropped. Every item for the page's type must be answered.
-- business.host_states (tick list, S4) stays as a legacy column; nothing writes it any more.

alter table public.business
  add column host_answers jsonb check (host_answers is null or jsonb_typeof(host_answers) = 'object'),
  drop constraint host_states_answered;

create or replace function private.host_state_keys(p_type text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case when p_type in ('class', 'event')
              then array['smoke_free', 'pets', 'air_purifier', 'camera', 'first_aid', 'parents_watch']
              else array['smoke_free', 'pets', 'air_purifier', 'camera'] end;
$$;
revoke execute on function private.host_state_keys(text) from public, anon, authenticated, service_role;

-- Every item for the type answered with true / false (and nothing else)?
create or replace function private.host_answers_complete(p_type text, p_answers jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_answers is not null
     and jsonb_typeof(p_answers) = 'object'
     and (select count(*) from jsonb_object_keys(p_answers)) = cardinality(private.host_state_keys(p_type))
     and not exists (
       select 1 from jsonb_each(p_answers) e
        where not (e.key = any (private.host_state_keys(p_type))) or jsonb_typeof(e.value) <> 'boolean'
     );
$$;
revoke execute on function private.host_answers_complete(text, jsonb) from public, anon, authenticated, service_role;

-- p_answers: {"smoke_free": true, "pets": false, ...} — all items for the page's type.
create or replace function public.host_answers_save(p_business uuid, p_answers jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  if not private.host_answers_complete(b.type, p_answers) then raise exception 'answer every item' using errcode = '22023'; end if;
  update public.business set host_answers = p_answers, host_states_at = now() where id = b.id;
end;
$$;
revoke execute on function public.host_answers_save(uuid, jsonb) from public, anon;
grant execute on function public.host_answers_save(uuid, jsonb) to authenticated;

-- The tick-list function is retired.
revoke execute on function public.host_states_save(uuid, text[]) from authenticated;

-- Checklist: host states done = every item for the type answered.
create or replace function private.checklist(b public.business)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  live int;
  pending int;
  rejected int;
  flat boolean;
  mobile boolean;
  res jsonb;
begin
  select count(*) filter (where status = 'live' and moved_at is not null),
         count(*) filter (where status = 'pending' or (status = 'live' and moved_at is null)),
         count(*) filter (where status = 'rejected')
    into live, pending, rejected
    from public.business_photo where business_id = b.id;
  select coalesce(p.flat_status = 'verified', false) into flat from public.profile p where p.id = b.owner_id;
  select (u.phone is not null and u.phone <> '' and u.phone_confirmed_at is not null) into mobile
    from auth.users u where u.id = b.owner_id;
  res := jsonb_build_object(
    'photos_live', live, 'photos_pending', pending, 'photos_rejected', rejected,
    'photos', live >= 2,
    'bio', char_length(btrim(coalesce(b.bio, ''))) >= 20,
    'when', b.timings_note is not null,
    'host_states', private.host_answers_complete(b.type, b.host_answers),
    'flat', coalesce(flat, false),
    'mobile', coalesce(mobile, false),
    'food', b.type = 'food',
    'status', b.status
  );
  return res || jsonb_build_object('can_publish',
    b.status = 'draft' and b.owner_id is not null and b.type <> 'food'
    and (res ->> 'photos')::boolean and (res ->> 'bio')::boolean and (res ->> 'when')::boolean
    and (res ->> 'host_states')::boolean and (res ->> 'flat')::boolean and (res ->> 'mobile')::boolean);
end;
$$;
revoke execute on function private.checklist(public.business) from public, anon, authenticated, service_role;

-- Public page: host answers in a fixed order, Yes and No both shown. Legacy tick lists (S4 test
-- pages) show their ticked items as Yes.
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
