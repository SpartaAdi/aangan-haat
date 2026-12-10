-- S6b round 1 (Aditya, 10 Dec): for class pages the batch is the only place class times live. "When" (S4) stays
-- for food, services, events and for classes with no batch yet. So:
--   * the publish checklist counts an active batch as "When" for a class page;
--   * the live-page backstop no longer needs timings_note on a class page (publishing still checks it above).
-- Nothing else changes; existing pages keep their When text (no longer shown for classes with batches).
alter table public.business drop constraint live_has_basics;
alter table public.business add constraint live_has_basics check (
  status <> 'live' or (
    type <> 'food' and owner_id is not null and host_states_at is not null
    and (timings_note is not null or type = 'class') and char_length(btrim(coalesce(bio, ''))) >= 20
  )
);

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
    -- S6b round 1: a class page's times live on its batches; an active batch counts as "When".
    'when', b.timings_note is not null
            or (b.type = 'class' and exists (select 1 from public.batch x where x.business_id = b.id and x.active)),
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
