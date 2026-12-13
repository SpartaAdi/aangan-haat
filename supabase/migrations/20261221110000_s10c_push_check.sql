-- S10c Parts D + G · phone alerts: a test alert, "another account" on this phone, and the evidence-led fixes from the
-- 13 Dec "alert FAIL" (see docs/STATE.md › S10c › Part G). 13 Dec 2026.
-- Shared database (Production + previews): additive only. New functions; create or replace of system_push_result and
-- system_push_attendance with the same arguments and return shape (no key removed or renamed).

-- ---------------------------------------------------------------------------
-- 1. Can this person get an alert at all? (latest "alerts" choice on + at least one phone)
-- ---------------------------------------------------------------------------
create or replace function private.push_reachable(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select c.granted from public.consent c
                    where c.profile_id = p_profile and c.purpose = 'alerts'
                    order by c.decided_at desc, c.id desc limit 1), false)
     and exists (select 1 from public.push_subscription s where s.profile_id = p_profile)
$$;
revoke execute on function private.push_reachable(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Part G fix (proven 13 Dec): the one "present" alert of the day was used up while the parent could not receive
--    it (alerts off, no phone). Now the day's key is only spent when the parent is reachable; otherwise the row is
--    still returned (the sender finds no phone and sends nothing) and a later save can still alert.
-- ---------------------------------------------------------------------------
create or replace function public.system_push_attendance(p_actor uuid, p_batch uuid, p_date date, p_enrollments uuid[])
returns table (profile_id uuid, kind text, enrollment_id uuid, child text, class text, marked_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n int;
  reach boolean;
begin
  if p_actor is null or p_date is distinct from private.india_today() then return; end if;
  if not exists (select 1 from public.batch x join public.business z on z.id = x.business_id
                  where x.id = p_batch and z.owner_id = p_actor and x.active) then return; end if;
  for r in
    select e.id as eid, s.parent_profile_id as pid, s.child_first_name as child, x.name as class, a.status, a.marked_at
      from (select distinct u from unnest(p_enrollments) u) q
      join public.enrollment e on e.id = q.u and e.batch_id = p_batch and e.status in ('trial', 'active')
      join public.student s on s.id = e.student_id
      join public.batch x on x.id = e.batch_id
      join public.attendance a on a.enrollment_id = e.id and a.session_date = p_date
     where s.parent_profile_id is not null and s.consent_state = 'parent_confirmed' and s.purged_at is null
  loop
    reach := private.push_reachable(r.pid);
    if r.status = 'present' then
      if reach then
        insert into private.push_log (key) values ('present:' || r.eid || ':' || p_date) on conflict do nothing;
        get diagnostics n = row_count;
      else
        -- Not spent: nobody can receive it now. Returned only if it hasn't gone out today already.
        n := case when exists (select 1 from private.push_log l where l.key = 'present:' || r.eid || ':' || p_date) then 0 else 1 end;
      end if;
      if n = 1 then
        profile_id := r.pid; kind := 'present'; enrollment_id := r.eid; child := r.child; class := r.class; marked_at := r.marked_at;
        return next;
      end if;
    elsif r.status = 'absent' and reach and not private.is_extra(p_batch, p_date) and exists (select 1 from private.push_log l where l.key = 'present:' || r.eid || ':' || p_date) then
      insert into private.push_log (key) values ('absent:' || r.eid || ':' || p_date) on conflict do nothing;
      get diagnostics n = row_count;
      if n = 1 then
        profile_id := r.pid; kind := 'absent'; enrollment_id := r.eid; child := r.child; class := r.class; marked_at := r.marked_at;
        return next;
      end if;
    end if;
  end loop;
end;
$$;
revoke execute on function public.system_push_attendance(uuid, uuid, date, uuid[]) from public, anon, authenticated;
grant execute on function public.system_push_attendance(uuid, uuid, date, uuid[]) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Part G: make sending visible. Same as before + counts 'push_gone' (the push service said the phone is gone).
--    Refusals ('push_failed', with no code or id) are counted through system_push_count below.
-- ---------------------------------------------------------------------------
create or replace function public.system_push_result(p_ok text[], p_gone text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k int := coalesce(cardinality(p_ok), 0);
  g int := coalesce(cardinality(p_gone), 0);
begin
  if k > 0 then
    update public.push_subscription s set last_ok_at = now() where s.endpoint = any(p_ok);
    insert into private.auth_event_count (event, n) values ('push_sent', k)
    on conflict (day, event) do update set n = private.auth_event_count.n + excluded.n;
  end if;
  if g > 0 then
    delete from public.push_subscription s where s.endpoint = any(p_gone);
    insert into private.auth_event_count (event, n) values ('push_gone', g)
    on conflict (day, event) do update set n = private.auth_event_count.n + excluded.n;
  end if;
end;
$$;
revoke execute on function public.system_push_result(text[], text[]) from public, anon, authenticated;
grant execute on function public.system_push_result(text[], text[]) to service_role;

create or replace function public.system_push_count(p_event text, p_n integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_event not in ('push_failed') or p_n is null or p_n < 1 or p_n > 1000 then raise exception 'bad event' using errcode = '22023'; end if;
  insert into private.auth_event_count (event, n) values (p_event, p_n)
  on conflict (day, event) do update set n = private.auth_event_count.n + excluded.n;
end;
$$;
revoke execute on function public.system_push_count(text, integer) from public, anon, authenticated;
grant execute on function public.system_push_count(text, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Part D: whose are this phone's alerts? 'mine' | 'other' (another account signed in on this phone) | 'none'.
--    The endpoint is a secret only this phone holds; nothing about the other account is returned.
-- ---------------------------------------------------------------------------
create or replace function public.push_device_state(p_endpoint text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then 'none'
    when exists (select 1 from public.push_subscription s where s.endpoint = p_endpoint and s.profile_id = (select auth.uid())) then 'mine'
    when exists (select 1 from public.push_subscription s where s.endpoint = p_endpoint) then 'other'
    else 'none'
  end
$$;
revoke execute on function public.push_device_state(text) from public, anon;
grant execute on function public.push_device_state(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Part D: "Send me a test alert". Returns the caller's OWN subscription for this phone's endpoint (so the server
--    can send to this phone only), 5 a day per person. Counts 'push_test' (no ids).
-- ---------------------------------------------------------------------------
create or replace function public.push_test_target(p_endpoint text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.push_subscription;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into s from public.push_subscription x where x.endpoint = p_endpoint and x.profile_id = uid;
  if not found then raise exception 'not on' using errcode = 'P0002'; end if;
  if not public.rate_limit_hit('push_test', md5(uid::text), 5, 86400) then raise exception 'busy' using errcode = '54000'; end if;
  perform private.count_event('push_test');
  return jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth);
end;
$$;
revoke execute on function public.push_test_target(text) from public, anon;
grant execute on function public.push_test_target(text) to authenticated;

-- After a test send: delivered → last_ok_at; gone → the row goes (same as a normal send). Caller's own row only.
create or replace function public.push_test_result(p_endpoint text, p_outcome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_outcome = 'ok' then
    update public.push_subscription s set last_ok_at = now() where s.endpoint = p_endpoint and s.profile_id = uid;
  elsif p_outcome = 'gone' then
    delete from public.push_subscription s where s.endpoint = p_endpoint and s.profile_id = uid;
  end if;
end;
$$;
revoke execute on function public.push_test_result(text, text) from public, anon;
grant execute on function public.push_test_result(text, text) to authenticated;
