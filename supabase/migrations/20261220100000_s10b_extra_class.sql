-- S10b · Extra class today (one-off class). 13 Dec 2026.
-- Shared database (Production + previews): additive only. New table + new functions; create or replace of existing
-- functions keeping their arguments and return shape (new keys only). No drop, rename or rewrite of rows.

-- ---------------------------------------------------------------------------
-- 1. Data: one class on one date (the batch's weekdays never change)
-- ---------------------------------------------------------------------------
create table public.batch_extra_session (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  session_date date not null,
  start_time text not null check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text not null check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$' and end_time > start_time),
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (batch_id, session_date)
);
-- (the unique constraint's index serves lookups by batch + date)
alter table public.batch_extra_session enable row level security;
revoke all on public.batch_extra_session from anon, authenticated, service_role;
grant select on public.batch_extra_session to authenticated;
-- The host who owns the batch reads its extra classes; parents see them through my_attendance(); writes only through
-- the functions below; anyone else nothing.
create policy "owner reads own batch extra classes" on public.batch_extra_session
  for select to authenticated using ((select public.roster_i_own_batch(batch_id)));

create or replace function private.is_extra(p_batch uuid, p_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.batch_extra_session s where s.batch_id = p_batch and s.session_date = p_date)
$$;
revoke execute on function private.is_extra(uuid, date) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Host: add / remove an extra class (today … today + 14, IST)
-- ---------------------------------------------------------------------------
-- Refuses a date the batch already runs (a weekday of the batch that isn't cancelled, or an extra class already
-- there). A cancelled date is allowed: the cancel (and any time change) goes and the extra class takes its place.
create or replace function public.host_extra_session_create(p_batch uuid, p_date date, p_start text, p_end text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  today date := private.india_today();
  uid uuid := (select auth.uid());
  nid uuid;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if exists (select 1 from public.business z where z.id = x.business_id and z.closed_at is not null) then
    raise exception 'page closed' using errcode = '55000';
  end if;
  if p_date is null or p_date < today or p_date > today + 14 then raise exception 'bad date' using errcode = '22023'; end if;
  if p_start is null or p_end is null or p_start !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end !~ '^([01]\d|2[0-3]):[0-5]\d$'
     or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if private.is_extra(x.id, p_date)
     or (extract(isodow from p_date)::int = any(x.days) and not private.is_cancelled(x.id, p_date)) then
    raise exception 'already a class' using errcode = '23505';
  end if;
  delete from public.batch_cancel c where c.batch_id = x.id and c.session_date = p_date;
  delete from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date;
  insert into public.batch_extra_session (batch_id, session_date, start_time, end_time, created_by)
  values (x.id, p_date, p_start, p_end, uid) returning id into nid;
  perform private.audit_count(uid, 'batch.extra_added', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'id', nid, 'date', p_date, 'start', p_start, 'end', p_end);
end;
$$;
revoke execute on function public.host_extra_session_create(uuid, date, text, text) from public, anon;
grant execute on function public.host_extra_session_create(uuid, date, text, text) to authenticated;

-- Refused once anyone is marked that day (same rule as cancelling).
create or replace function public.host_extra_session_remove(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.batch_extra_session;
  x public.batch;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into s from public.batch_extra_session e where e.id = p_id;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  x := private.my_batch(s.batch_id, true);
  if exists (select 1 from public.attendance a where a.batch_id = x.id and a.session_date = s.session_date) then
    raise exception 'already marked' using errcode = '55006';
  end if;
  delete from public.batch_extra_session e where e.id = s.id;
  perform private.audit_count((select auth.uid()), 'batch.extra_removed', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'batch', x.id, 'date', s.session_date);
end;
$$;
revoke execute on function public.host_extra_session_remove(uuid) from public, anon;
grant execute on function public.host_extra_session_remove(uuid) to authenticated;

-- "Class cancelled" (Message) on an extra date removes the extra class (refused once marked). If that date is also
-- one of the batch's weekdays, the weekly class is then cancelled as before. Same return shape + 'extra_removed'.
create or replace function public.batch_cancel_set(p_batch uuid, p_date date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  today date := private.india_today();
  was_extra boolean := false;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'bad date' using errcode = '22023'; end if;
  if exists (select 1 from public.attendance a where a.batch_id = x.id and a.session_date = p_date) then
    raise exception 'already marked' using errcode = '55006';
  end if;
  if private.is_extra(x.id, p_date) then
    delete from public.batch_extra_session e where e.batch_id = x.id and e.session_date = p_date;
    perform private.audit_count((select auth.uid()), 'batch.extra_removed', 'batch:' || x.id::text, 1);
    was_extra := true;
    if not (extract(isodow from p_date)::int = any(x.days)) then
      return jsonb_build_object('ok', true, 'date', p_date, 'extra_removed', true);
    end if;
  end if;
  if not (extract(isodow from p_date)::int = any(x.days)) then raise exception 'not a class day' using errcode = '22023'; end if;
  delete from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date;
  insert into public.batch_cancel (batch_id, session_date, created_by) values (x.id, p_date, (select auth.uid()))
  on conflict (batch_id, session_date) do nothing;
  perform private.audit_count((select auth.uid()), 'batch.cancelled', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'date', p_date, 'extra_removed', was_extra);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Read paths count an extra date (bodies as before + the extra date)
-- ---------------------------------------------------------------------------
-- The extra class's times come first, then a one-date change, then the weekday's / batch's time.
create or replace function private.batch_start_on(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select s.start_time from public.batch_extra_session s where s.batch_id = p_batch and s.session_date = p_date),
                  (select t.start_time from public.batch_time_change t where t.batch_id = p_batch and t.session_date = p_date),
                  private.usual_start(p_batch, p_date))
$$;
create or replace function private.batch_end_on(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select s.end_time from public.batch_extra_session s where s.batch_id = p_batch and s.session_date = p_date),
                  (select t.end_time from public.batch_time_change t where t.batch_id = p_batch and t.session_date = p_date),
                  private.usual_end(p_batch, p_date))
$$;
revoke execute on function private.batch_start_on(uuid, date), private.batch_end_on(uuid, date) from public, anon, authenticated, service_role;

-- As in S8, plus: on an extra date everyone in the batch is expected, whatever their usual days (Aditya, Q3).
create or replace function public.expected_students(p_batch uuid, p_date date)
returns table (enrollment_id uuid, student_id uuid, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.student_id, e.status
    from public.enrollment e
    join public.student s on s.id = e.student_id
   where e.batch_id = p_batch
     and s.purged_at is null
     and e.joined_on <= p_date
     and (e.status in ('trial', 'active') or (e.status = 'left' and e.left_on > p_date))
     and (extract(isodow from p_date)::smallint = any(private.days_on(e.id, p_date)) or private.is_extra(p_batch, p_date))
     and ((select public.roster_i_own_batch(p_batch)) or s.parent_profile_id = (select auth.uid()))
     and not private.is_cancelled(p_batch, p_date)
$$;

-- As in S8, plus: an extra date is one of everyone's days.
create or replace function private.on_their_day(p_enrollment uuid, p_date date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.enrollment e
                  where e.id = p_enrollment and e.joined_on <= p_date
                    and (e.status in ('trial', 'active') or (e.status = 'left' and e.left_on > p_date))
                    and (extract(isodow from p_date)::smallint = any(private.days_on(e.id, p_date)) or private.is_extra(e.batch_id, p_date))
                    and not private.is_cancelled(e.batch_id, p_date))
$$;

-- Screens: attendance_batches (+ 'extra'; 'on_day' true on an extra date), attendance_sheet (+ 'extra'),
-- my_attendance (+ 'extras', 'extra_today'). Bodies otherwise as in S8b.
create or replace function public.attendance_batches(p_business uuid, p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', private.batch_start_on(x.id, p_date), 'end', private.batch_end_on(x.id, p_date),
             'changed', exists (select 1 from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date), 'day_times', x.day_times, 'base_start', x.start_time, 'base_end', x.end_time,
             'on_day', extract(isodow from p_date)::int = any(x.days) or private.is_extra(x.id, p_date),
             'cancelled', private.is_cancelled(x.id, p_date),
             'extra', private.is_extra(x.id, p_date),
             'expected', c.expected, 'present', c.present, 'absent', c.absent)
           order by private.batch_start_on(x.id, p_date), x.name)
      from public.batch x
     cross join lateral (
       select count(*)::int as expected,
              count(*) filter (where a.status = 'present')::int as present,
              count(*) filter (where a.status = 'absent')::int as absent
         from private.day_students(x.id, p_date) ds
         left join public.attendance a on a.enrollment_id = ds.enrollment_id and a.session_date = p_date) c
     where x.business_id = b.id and x.active), '[]'::jsonb);
end;
$$;

create or replace function public.attendance_sheet(p_batch uuid, p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch);
  off boolean;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date > private.india_today() or p_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  off := private.is_cancelled(x.id, p_date);
  return jsonb_build_object(
    'batch', jsonb_build_object('id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', private.batch_start_on(x.id, p_date), 'end', private.batch_end_on(x.id, p_date),
                                'changed', exists (select 1 from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date),
                                'capacity', x.capacity),
    'date', p_date,
    'cancelled', off,
    'extra', private.is_extra(x.id, p_date),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'e', ds.enrollment_id, 'child', s.child_first_name, 'parent', s.parent_name,
               'tail', right(s.parent_phone, 4), 'age_band', s.age_band, 'trial', ds.status = 'trial',
               'status', a.status, 'reason', a.absent_reason, 'reason_by', a.reason_by,
               'makeup', ds.makeup, 'a', case when ds.makeup then a.id end,
               'notice', private.notice_on(ds.enrollment_id, p_date))
             order by lower(coalesce(s.child_first_name, s.parent_name, '~')), s.parent_phone, ds.enrollment_id)
        from private.day_students(x.id, p_date) ds
        join public.student s on s.id = ds.student_id
        left join public.attendance a on a.enrollment_id = ds.enrollment_id and a.session_date = p_date), '[]'::jsonb),
    -- Children of this batch who could come as a make-up that day (not already listed): none on a cancelled date.
    'others', case when off then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('e', e.id, 'child', s.child_first_name, 'parent', s.parent_name,
                                          'tail', right(s.parent_phone, 4), 'age_band', s.age_band)
             order by lower(coalesce(s.child_first_name, s.parent_name, '~')), s.parent_phone, e.id)
        from public.enrollment e
        join public.student s on s.id = e.student_id
       where e.batch_id = x.id and e.status in ('trial', 'active') and s.purged_at is null
         and not exists (select 1 from private.day_students(x.id, p_date) d where d.enrollment_id = e.id)
         and not exists (select 1 from public.attendance a where a.enrollment_id = e.id and a.session_date = p_date)), '[]'::jsonb) end);
end;
$$;

create or replace function public.my_attendance(p_enrollment uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
  x public.batch;
  b public.business;
  today date := private.india_today();
begin
  select * into c from private.my_child(p_enrollment);
  select * into x from public.batch bt where bt.id = c.batch_id;
  select * into b from public.business bz where bz.id = c.business_id;
  return jsonb_build_object(
    'batch', jsonb_build_object('name', x.name, 'days', to_jsonb(x.days),
                               'start', private.batch_start_on(x.id, today), 'end', private.batch_end_on(x.id, today),
                               'base_start', x.start_time, 'base_end', x.end_time, 'day_times', x.day_times),
    -- S6d: one-date time changes from today for two weeks (the parent's class screen lists them).
    'changes', coalesce((select jsonb_agg(jsonb_build_object('date', t.session_date, 'start', t.start_time, 'end', t.end_time,
                                                             'usual_start', private.usual_start(x.id, t.session_date),
                                                             'usual_end', private.usual_end(x.id, t.session_date))
                                          order by t.session_date)
                           from public.batch_time_change t
                          where t.batch_id = x.id and t.session_date between today and today + 14), '[]'::jsonb),
    -- S8: cancelled dates from today for two weeks ("Cancelled · Sat 12 Dec"), and whether today is one.
    'cancels', coalesce((select jsonb_agg(k.session_date order by k.session_date)
                           from public.batch_cancel k
                          where k.batch_id = x.id and k.session_date between today and today + 14), '[]'::jsonb),
    'cancelled_today', private.is_cancelled(x.id, today),
    -- S10b: one-off extra classes from today for two weeks ("Extra class · Sat 14 Dec, 5–6 PM"), and whether today is one.
    'extras', coalesce((select jsonb_agg(jsonb_build_object('date', xs.session_date, 'start', xs.start_time, 'end', xs.end_time)
                                         order by xs.session_date)
                          from public.batch_extra_session xs
                         where xs.batch_id = x.id and xs.session_date between today and today + 14), '[]'::jsonb),
    'extra_today', private.is_extra(x.id, today),
    'business', b.name,
    'page_code', case when b.status = 'live' then b.page_code end,
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'parent_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = (select auth.uid())),
    'child', (select s.child_first_name from public.student s where s.id = c.student_id),
    'days', to_jsonb(private.days_on(c.enrollment_id, today)),
    'joined_on', c.joined_on,
    'today', today,
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'from', n.date_from, 'to', n.date_to,
                                          'reason', n.reason, 'seen', n.seen_at is not null)
             order by n.date_from, n.kind)
        from public.attendance_notice n
       where n.enrollment_id = c.enrollment_id and n.cancelled_at is null and n.date_to >= today), '[]'::jsonb),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'id', a.id, 'status', a.status, 'reason', a.absent_reason,
                                          'reason_by', a.reason_by, 'makeup', coalesce(a.is_makeup, false),
                                          'leave', exists (select 1 from public.attendance_notice n
                                                            where n.enrollment_id = c.enrollment_id and n.kind = 'leave'
                                                              and n.cancelled_at is null and d.day between n.date_from and n.date_to))
             order by d.day desc)
        from generate_series(today - 89, today, interval '1 day') g(dt)
       cross join lateral (select g.dt::date as day) d
        left join public.attendance a on a.enrollment_id = c.enrollment_id and a.session_date = d.day
       where (a.is_makeup is true) or private.on_their_day(c.enrollment_id, d.day)), '[]'::jsonb),
    'makeups_month', (select count(*)::int from public.attendance a
                       where a.enrollment_id = c.enrollment_id and a.is_makeup
                         and a.session_date >= date_trunc('month', today)::date and a.session_date <= today));
end;
$$;
revoke execute on function public.my_attendance(uuid) from public, anon;
grant execute on function public.my_attendance(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- 4. S8 alerts: an extra-class date never sends the "absent" update (Aditya, Q3). "Present" alerts are unchanged.
-- ---------------------------------------------------------------------------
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
    elsif r.status = 'absent' and not private.is_extra(p_batch, p_date) and exists (select 1 from private.push_log l where l.key = 'present:' || r.eid || ':' || p_date) then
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
