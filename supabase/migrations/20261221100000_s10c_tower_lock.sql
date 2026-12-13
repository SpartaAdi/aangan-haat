-- S10c Part A · A page's tower follows the host's confirmed flat. 13 Dec 2026.
-- Shared database (Production + previews): additive only. One new trigger + new functions. Existing rows are never
-- rewritten: a page whose tower differs from its owner's confirmed flat keeps working until the host taps the card on
-- Your page (host_page_location_fix).

-- ---------------------------------------------------------------------------
-- 1. Guard: a host whose flat is confirmed (verified) can only put a page "at home" in her own tower.
--    Clubhouse is always allowed. Fires only when the location changes, so editing the bio of an old page still works.
-- ---------------------------------------------------------------------------
create or replace function private.business_tower_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  home smallint;
begin
  if new.location_kind <> 'tower' then return new; end if;
  if tg_op = 'UPDATE' and new.location_kind is not distinct from old.location_kind and new.tower_id is not distinct from old.tower_id then
    return new;
  end if;
  select p.tower_id into home from public.profile p where p.id = new.owner_id and p.flat_status = 'verified';
  if home is not null and new.tower_id is distinct from home then
    raise exception 'tower must match your flat' using errcode = '22023', hint = 'tower_not_home';
  end if;
  return new;
end;
$$;
revoke execute on function private.business_tower_guard() from public, anon, authenticated, service_role;

create trigger business_tower_guard before insert or update of location_kind, tower_id on public.business
  for each row execute function private.business_tower_guard();

-- ---------------------------------------------------------------------------
-- 2. Owner: fix an old page in one tap ('mine' = my flat's tower, 'clubhouse').
-- ---------------------------------------------------------------------------
create or replace function public.host_page_location_fix(p_business uuid, p_to text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  home smallint;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_to is null or p_to not in ('mine', 'clubhouse') then raise exception 'bad choice' using errcode = '22023'; end if;
  select * into b from public.business x where x.id = p_business and x.owner_id = uid;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if p_to = 'clubhouse' then
    update public.business set location_kind = 'clubhouse', tower_id = null where id = b.id;
  else
    select p.tower_id into home from public.profile p where p.id = uid and p.flat_status = 'verified';
    if home is null then raise exception 'flat not confirmed' using errcode = '55000'; end if;
    update public.business set location_kind = 'tower', tower_id = home where id = b.id;
  end if;
  perform private.audit_user(uid, 'page.location_fixed', 'business:' || b.id::text, p_to);
  return jsonb_build_object('ok', true, 'location_kind', case when p_to = 'clubhouse' then 'clubhouse' else 'tower' end);
end;
$$;
revoke execute on function public.host_page_location_fix(uuid, text) from public, anon;
grant execute on function public.host_page_location_fix(uuid, text) to authenticated;
