-- S8 Part A · Phone alerts (Web Push), the parents' updates corner, and "Yes, that's us" (Aditya, 11 Dec 2026).
-- Additive only: Production's S7d code runs on this same database. New tables, one new column with a default, new
-- functions; roster_invite_accept is replaced with the same signature and the same behaviour (it now calls the shared
-- linking helper that "Yes, that's us" also uses).
--
-- Push rules (decided in SQL, so a phone can't ask for more):
--   * parent: "<child> marked present" once per child per day, only for today's class; "Update: … marked absent" only
--     after that, at most once. Never on Absent alone.
--   * host: a parent's Running late / Absent today / On leave (never the reason).
--   * a row is sent only to subscriptions whose origin = the sending deployment's own origin (previews and Production
--     share this database: a preview must never push to a Production phone), and only while the person's account-level
--     "alerts" consent is on.
-- Lock-screen text carries a child's first name, class name and a time only; the server builds it from what these
-- functions return. Nothing here is ever readable by anon / authenticated directly.

-- ---------------------------------------------------------------------------
-- 1. Data
-- ---------------------------------------------------------------------------
create table public.push_subscription (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profile (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_=-]{20,200}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_=-]{8,100}$'),
  origin text not null check (origin ~ '^https?://[a-z0-9.:-]{1,200}$'),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz not null default now()
);
create index push_subscription_profile on public.push_subscription (profile_id);
alter table public.push_subscription enable row level security;
revoke all on public.push_subscription from anon, authenticated, service_role;
-- No policies: only the functions below touch it.

-- One row per alert already sent (keys like 'present:<enrolment>:<date>'), so a repeat never goes out twice.
-- Kept 3 days (nightly).
create table private.push_log (
  key text primary key check (length(key) <= 120),
  created_at timestamptz not null default now()
);
alter table private.push_log enable row level security;
revoke all on private.push_log from public, anon, authenticated, service_role;

-- When each person last opened their updates corner (unread = newer than this).
create table private.updates_seen (
  profile_id uuid primary key references public.profile (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table private.updates_seen enable row level security;
revoke all on private.updates_seen from public, anon, authenticated, service_role;

-- "Not us": the parent with that number said this child isn't theirs. The host sees it on the student's row; the card
-- stays hidden. Cleared when the host changes the number (trigger) or the student is linked.
alter table public.student add column parent_not_them_at timestamptz;

create or replace function private.student_phone_changed()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.parent_phone is distinct from old.parent_phone then new.parent_not_them_at := null; end if;
  return new;
end $$;
create trigger student_phone_changed before update of parent_phone on public.student
  for each row execute function private.student_phone_changed();

-- ---------------------------------------------------------------------------
-- 2. This phone: subscribe / unsubscribe (the caller's own rows only)
-- ---------------------------------------------------------------------------
-- p_origin is the deployment's own origin, worked out on the server (never typed by the phone). Re-subscribing the
-- same endpoint moves it to the caller (another account signed in on that phone). At most 10 phones per person.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_origin text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  rid uuid;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not public.rate_limit_hit('push_subscribe', md5(uid::text), 20, 86400) then raise exception 'busy' using errcode = '54000'; end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_=-]{20,200}$'
     or p_auth is null or p_auth !~ '^[A-Za-z0-9_=-]{8,100}$'
     or p_origin is null or p_origin !~ '^https?://[a-z0-9.:-]{1,200}$' then
    raise exception 'bad subscription' using errcode = '22023';
  end if;
  insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
  values (uid, p_endpoint, p_p256dh, p_auth, p_origin)
  on conflict (endpoint) do update
    set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth, origin = excluded.origin,
        created_at = now(), last_ok_at = now()
  returning id into rid;
  delete from public.push_subscription s
   where s.profile_id = uid
     and s.id in (select s2.id from public.push_subscription s2 where s2.profile_id = uid order by s2.created_at desc offset 10);
  perform private.count_event('push_enabled');
  return rid;
end;
$$;
revoke execute on function public.push_subscribe(text, text, text, text) from public, anon;
grant execute on function public.push_subscribe(text, text, text, text) to authenticated;

create or replace function public.push_unsubscribe(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  delete from public.push_subscription s where s.endpoint = p_endpoint and s.profile_id = (select auth.uid());
end;
$$;
revoke execute on function public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_unsubscribe(text) to authenticated;

-- Sign-out removes this phone's row by its id (kept in an httpOnly cookie, so the phone needs no script for it).
create or replace function public.push_unsubscribe_id(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then return; end if;
  delete from public.push_subscription s where s.id = p_id and s.profile_id = (select auth.uid());
end;
$$;
revoke execute on function public.push_unsubscribe_id(uuid) from public, anon;
grant execute on function public.push_unsubscribe_id(uuid) to authenticated;

-- Is this phone (its endpoint) on for the caller? Never says anything about anyone else's rows.
create or replace function public.push_device_on(p_endpoint text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.push_subscription s where s.endpoint = p_endpoint and s.profile_id = (select auth.uid()))
$$;
revoke execute on function public.push_device_on(text) from public, anon;
grant execute on function public.push_device_on(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Server only (service role): who gets an alert
-- ---------------------------------------------------------------------------
-- The phones of these people on THIS deployment (origin guard), only while their "alerts" consent is on.
create or replace function public.system_push_targets(p_profiles uuid[], p_origin text)
returns table (profile_id uuid, endpoint text, p256dh text, auth text, locale text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.profile_id, s.endpoint, s.p256dh, s.auth, coalesce(p.locale, 'en')
    from public.push_subscription s
    join public.profile p on p.id = s.profile_id
   where s.profile_id = any(p_profiles)
     and s.origin = p_origin
     and coalesce((select c.granted from public.consent c
                    where c.profile_id = s.profile_id and c.purpose = 'alerts'
                    order by c.decided_at desc, c.id desc limit 1), false)
$$;
revoke execute on function public.system_push_targets(uuid[], text) from public, anon, authenticated;
grant execute on function public.system_push_targets(uuid[], text) to service_role;

-- After a send: delivered rows are marked OK; rows the push service says are gone (404/410) are deleted.
-- Counts only (push_sent per day).
create or replace function public.system_push_result(p_ok text[], p_gone text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k int := coalesce(cardinality(p_ok), 0);
begin
  if k > 0 then
    update public.push_subscription s set last_ok_at = now() where s.endpoint = any(p_ok);
    insert into private.auth_event_count (event, n) values ('push_sent', k)
    on conflict (day, event) do update set n = private.auth_event_count.n + excluded.n;
  end if;
  if coalesce(cardinality(p_gone), 0) > 0 then
    delete from public.push_subscription s where s.endpoint = any(p_gone);
  end if;
end;
$$;
revoke execute on function public.system_push_result(text[], text[]) from public, anon, authenticated;
grant execute on function public.system_push_result(text[], text[]) to service_role;

-- A host saved marks (p_actor = the signed-in host, from the server's own session). Today's class only. Returns at
-- most one "present" per child per day, and one "absent" update after it. Reads the marks as they are NOW, so a
-- mark undone before this runs sends nothing.
create or replace function public.system_push_attendance(p_actor uuid, p_batch uuid, p_date date, p_enrollments uuid[])
returns table (profile_id uuid, kind text, enrollment_id uuid, child text, class text, marked_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n int;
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
    if r.status = 'present' then
      insert into private.push_log (key) values ('present:' || r.eid || ':' || p_date) on conflict do nothing;
      get diagnostics n = row_count;
      if n = 1 then
        profile_id := r.pid; kind := 'present'; enrollment_id := r.eid; child := r.child; class := r.class; marked_at := r.marked_at;
        return next;
      end if;
    elsif r.status = 'absent' and exists (select 1 from private.push_log l where l.key = 'present:' || r.eid || ':' || p_date) then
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

-- A parent sent a notice (p_actor = that parent). Once per notice; a notice cancelled (Undo) before this runs sends
-- nothing. The host is the page owner. Never the reason.
create or replace function public.system_push_notice(p_actor uuid, p_notice uuid)
returns table (profile_id uuid, kind text, child text, class text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n int;
begin
  if p_actor is null then return; end if;
  select z.owner_id as host, a.kind, s.child_first_name as child, x.name as class into r
    from public.attendance_notice a
    join public.student s on s.id = a.student_id
    join public.batch x on x.id = a.batch_id
    join public.business z on z.id = a.business_id
   where a.id = p_notice and a.created_by = p_actor and a.cancelled_at is null and a.created_at > now() - interval '10 minutes'
     and z.owner_id is not null and z.owner_id <> p_actor;
  if not found then return; end if;
  insert into private.push_log (key) values ('notice:' || p_notice) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return; end if;
  profile_id := r.host; kind := r.kind; child := r.child; class := r.class;
  return next;
end;
$$;
revoke execute on function public.system_push_notice(uuid, uuid) from public, anon, authenticated;
grant execute on function public.system_push_notice(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 4. "Yes, that's us" (match-only, the S5 rule): the caller's CONFIRMED mobile = student.parent_phone
-- ---------------------------------------------------------------------------
-- The one linking step, shared by the invite link and the card: every row of that business with that phone.
create or replace function private.roster_link_parent(p_uid uuid, p_business uuid, p_phone text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  update public.student x set parent_profile_id = p_uid, consent_state = 'parent_confirmed', parent_not_them_at = null
   where x.business_id = p_business and x.parent_phone = p_phone and x.purged_at is null;
  get diagnostics n = row_count;
  update public.roster_invite r set revoked_at = now()
   where r.used_at is null and r.revoked_at is null
     and r.student_id in (select x.id from public.student x where x.business_id = p_business and x.parent_profile_id = p_uid);
  perform private.audit_count(p_uid, 'roster.parent_confirmed', 'business:' || p_business::text, n);
  return n;
end;
$$;
revoke execute on function private.roster_link_parent(uuid, uuid, text) from public, anon, authenticated, service_role;

-- Same signature and results as S5; the linking step is now the shared helper.
create or replace function public.roster_invite_accept(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  k public.roster_invite;
  st text;
  me text := private.my_confirmed_phone();
  s public.student;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.rate_limit_hit('roster_accept', md5(uid::text), 10, 3600) then return 'busy'; end if;
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{32}$' then return 'invalid'; end if;
  select * into k from public.roster_invite t where t.token_hash = private.token_hash(p_token) for update;
  st := private.invite_state(k);
  if st <> 'ok' then return st; end if;
  if me is null then return 'no_phone'; end if;
  select * into s from public.student x where x.id = k.student_id and x.purged_at is null for update;
  if not found then return 'invalid'; end if;
  if me is distinct from '91' || s.parent_phone then
    update public.roster_invite set misses = misses + 1, revoked_at = case when misses + 1 >= 5 then now() else revoked_at end
     where id = k.id;
    perform private.count_event('roster_invite_mismatch');
    return 'mismatch';
  end if;
  update public.roster_invite set used_at = now(), used_by = uid where id = k.id;
  perform private.roster_link_parent(uid, s.business_id, s.parent_phone);
  perform private.count_event('roster_invite_ok');
  return 'linked';
end;
$$;
revoke execute on function public.roster_invite_accept(text) from public, anon;
grant execute on function public.roster_invite_accept(text) to authenticated;

-- Students the caller's confirmed mobile matches and that nobody has linked yet: open page (not closed, not paused by
-- Aangan), a trial/active place in an active batch, not purged, not answered "Not us". Before the match only the
-- host's first name, the class name and the child's first name the host typed.
create or replace function private.match_rows(p_uid uuid)
returns table (student_id uuid, host text, class text, child text, business_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, nullif(split_part(btrim(p.full_name), ' ', 1), ''), c.name, s.child_first_name, s.business_id
    from public.student s
    join public.business z on z.id = s.business_id and z.closed_at is null and z.status <> 'paused' and z.owner_id is distinct from p_uid
    join public.profile p on p.id = z.owner_id
    join lateral (select x.name from public.enrollment e join public.batch x on x.id = e.batch_id
                   where e.student_id = s.id and e.status in ('trial', 'active') and x.active
                   order by e.joined_on desc, x.name limit 1) c on true
   where p_uid is not null
     and s.parent_profile_id is null and s.purged_at is null and s.parent_not_them_at is null
     and '91' || s.parent_phone = (select nullif(u.phone, '') from auth.users u where u.id = p_uid and u.phone_confirmed_at is not null)
   order by s.created_at, s.id
   limit 20
$$;
revoke execute on function private.match_rows(uuid) from public, anon, authenticated, service_role;

create or replace function public.roster_match_cards()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('student', m.student_id, 'host', m.host, 'class', m.class, 'child', m.child)), '[]'::jsonb)
    from private.match_rows((select auth.uid())) m
$$;
revoke execute on function public.roster_match_cards() from public, anon;
grant execute on function public.roster_match_cards() to authenticated;

-- Yes → the same result as the invite link (parent_confirmed, audit_log). Not us → hidden for that student; the host
-- sees "Parent says this isn't them"; the number stays as the host typed it. A second Yes is harmless ('linked').
create or replace function public.roster_match_answer(p_student uuid, p_yes boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  m record;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.rate_limit_hit('roster_accept', md5(uid::text), 10, 3600) then return 'busy'; end if;
  if p_yes and exists (select 1 from public.student s where s.id = p_student and s.parent_profile_id = uid) then return 'linked'; end if;
  select * into m from private.match_rows(uid) r where r.student_id = p_student;
  if not found then return 'gone'; end if;
  perform 1 from public.student s where s.id = p_student for update;
  if p_yes then
    perform private.roster_link_parent(uid, m.business_id, (select s.parent_phone from public.student s where s.id = p_student));
    perform private.count_event('roster_match_ok');
    return 'linked';
  end if;
  update public.student s set parent_not_them_at = now() where s.id = p_student;
  perform private.audit_count(uid, 'roster.parent_not_them', 'business:' || m.business_id::text, 1);
  perform private.count_event('roster_match_no');
  return 'not_us';
end;
$$;
revoke execute on function public.roster_match_answer(uuid, boolean) from public, anon;
grant execute on function public.roster_match_answer(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. The parents' updates corner (own linked children only; last 90 days)
-- ---------------------------------------------------------------------------
-- Every item for a person: "marked present" lines and one-date time changes of their linked children's classes.
-- (S8 Part B adds host messages and cancellations.) k = present | time; d = the class date; t1..t4 = times.
create or replace function private.update_items(p_uid uuid)
returns table (k text, at timestamptz, e uuid, child text, class text, d date, t1 text, t2 text, t3 text, t4 text,
               body text, ref uuid, read boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select e.id as eid, e.batch_id, s.child_first_name as child, x.name as class
      from public.student s
      join public.enrollment e on e.student_id = s.id and e.status in ('trial', 'active')
      join public.batch x on x.id = e.batch_id and x.active
     where p_uid is not null and s.parent_profile_id = p_uid and s.consent_state = 'parent_confirmed' and s.purged_at is null
  )
  select 'present', a.marked_at, m.eid, m.child, m.class, a.session_date,
         to_char(a.marked_at at time zone 'Asia/Kolkata', 'HH24:MI'), null, null, null, null::text, null::uuid, false
    from mine m join public.attendance a on a.enrollment_id = m.eid
   where a.status = 'present' and a.session_date >= private.india_today() - 89
  union all
  select 'time', t.created_at, m.eid, m.child, m.class, t.session_date,
         t.start_time, t.end_time, private.usual_start(m.batch_id, t.session_date), private.usual_end(m.batch_id, t.session_date),
         null, null, false
    from mine m join public.batch_time_change t on t.batch_id = m.batch_id
   where t.created_at >= now() - interval '90 days'
$$;
revoke execute on function private.update_items(uuid) from public, anon, authenticated, service_role;

create or replace function public.my_updates()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  seen timestamptz;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select u.seen_at into seen from private.updates_seen u where u.profile_id = uid;
  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('k', i.k, 'at', i.at, 'e', i.e, 'child', i.child, 'class', i.class, 'd', i.d,
                                          't1', i.t1, 't2', i.t2, 't3', i.t3, 't4', i.t4, 'body', i.body,
                                          'unread', i.at > coalesce(seen, '-infinity'::timestamptz) and not i.read)
                       order by i.at desc)
        from (select * from private.update_items(uid) order by at desc limit 100) i), '[]'::jsonb),
    'cards', public.roster_match_cards(),
    'linked', exists (select 1 from public.student s where s.parent_profile_id = uid and s.consent_state = 'parent_confirmed' and s.purged_at is null));
end;
$$;
revoke execute on function public.my_updates() from public, anon;
grant execute on function public.my_updates() to authenticated;

-- For the bell on Home: how many unread items + open "Yes, that's us" cards; null when the caller has no linked child
-- and no card (no bell at all).
create or replace function public.updates_unread()
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  seen timestamptz;
  cards int;
begin
  if uid is null then return null; end if;
  select count(*)::int into cards from private.match_rows(uid);
  if cards = 0 and not exists (select 1 from public.student s where s.parent_profile_id = uid and s.consent_state = 'parent_confirmed' and s.purged_at is null) then
    return null;
  end if;
  select u.seen_at into seen from private.updates_seen u where u.profile_id = uid;
  return cards + (select count(*)::int from private.update_items(uid) i where i.at > coalesce(seen, '-infinity'::timestamptz) and not i.read);
end;
$$;
revoke execute on function public.updates_unread() from public, anon;
grant execute on function public.updates_unread() to authenticated;

-- Opening the corner marks everything read.
create or replace function public.updates_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  insert into private.updates_seen (profile_id, seen_at) values (uid, now())
  on conflict (profile_id) do update set seen_at = now();
end;
$$;
revoke execute on function public.updates_read() from public, anon;
grant execute on function public.updates_read() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Nightly (03:00 IST cron): phones not OK for 60 days; the sent-alerts log after 3 days
-- ---------------------------------------------------------------------------
create or replace function public.system_purge_push()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from public.push_subscription s where s.last_ok_at < now() - interval '60 days';
  get diagnostics n = row_count;
  delete from private.push_log l where l.created_at < now() - interval '3 days';
  if n > 0 then perform private.audit_count(null, 'push.purged', null, n); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_push() from public, anon, authenticated;
grant execute on function public.system_purge_push() to service_role;
