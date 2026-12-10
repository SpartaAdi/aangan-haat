-- S6b · Parent side of attendance.
--   * attendance_notice: a linked parent tells the host "Running late" / "Absent today" (today only) or "On leave
--     from–to" (≤ 61 days, from today on). One live notice per (enrolment, kind, start date): sending again replaces.
--     No grants, no policies: read and written only through the functions below.
--   * attendance gains is_makeup (a child who came on a day that isn't one of their days, same batch) and reason_by
--     (who set the absence reason: host | parent). Status stays present | absent (Aditya, 10 Dec, Q3 a).
--   * A day's list = expected students (S6a) + that day's make-ups: private.day_students(). The four S6a host
--     functions that list a day use it. seats_left / public_page are NOT changed (make-ups never change seats left).
--   * Linked parent = student.parent_profile_id = caller, consent_state = 'parent_confirmed', enrolment trial | active.
--   * Every date and time is India time. Class start / end on a date = batch start_time / end_time on that date, IST.
--   * Retention: notices are deleted 30 days after date_to (nightly job); the leaver clean-up deletes their notices.
-- Only adds or replaces functions: Production keeps working until the merge.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table public.attendance_notice (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  batch_id uuid not null references public.batch (id) on delete cascade,
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  student_id uuid not null references public.student (id) on delete cascade,
  kind text not null check (kind in ('late', 'absent', 'leave')),
  date_from date not null,
  date_to date not null,
  reason text check (reason is null or reason in ('sick', 'travel', 'other')),
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  seen_at timestamptz,
  constraint one_day_unless_leave check (kind = 'leave' or date_from = date_to),
  constraint leave_at_most_61_days check (date_to >= date_from and date_to <= date_from + 60),
  constraint no_reason_when_late check (reason is null or kind <> 'late')
);
create unique index attendance_notice_live on public.attendance_notice (enrollment_id, kind, date_from) where cancelled_at is null;
create index attendance_notice_batch on public.attendance_notice (batch_id, date_from, date_to);
create index attendance_notice_business on public.attendance_notice (business_id, date_to);
create index attendance_notice_student on public.attendance_notice (student_id);
alter table public.attendance_notice enable row level security;
revoke all on public.attendance_notice from anon, authenticated, service_role;

alter table public.attendance add column is_makeup boolean not null default false;
alter table public.attendance add column reason_by text check (reason_by is null or reason_by in ('host', 'parent'));
update public.attendance set reason_by = 'host' where absent_reason is not null;
alter table public.attendance add constraint reason_by_with_reason check ((absent_reason is null) = (reason_by is null));

-- ---------------------------------------------------------------------------
-- 2. Helpers (internal)
-- ---------------------------------------------------------------------------
-- The time used by the notice windows (= now(); pgTAP pins it to test the windows at any hour).
create or replace function private.clock()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now() $$;
revoke execute on function private.clock() from public, anon, authenticated, service_role;

-- A batch's start / end on a date, India time.
create or replace function private.class_at(p_date date, p_time text)
returns timestamptz
language sql
immutable
set search_path = ''
as $$ select (p_date + p_time::time) at time zone 'Asia/Kolkata' $$;
revoke execute on function private.class_at(date, text) from public, anon, authenticated, service_role;

-- The caller's linked enrolment (confirmed parent, trial | active, not removed), else 42501.
create or replace function private.my_child(p_enrollment uuid)
returns table (enrollment_id uuid, student_id uuid, batch_id uuid, business_id uuid, joined_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  return query
    select e.id, e.student_id, e.batch_id, s.business_id, e.joined_on
      from public.enrollment e
      join public.student s on s.id = e.student_id
      join public.batch x on x.id = e.batch_id
     where e.id = p_enrollment
       and s.parent_profile_id = (select auth.uid())
       and s.consent_state = 'parent_confirmed'
       and s.purged_at is null
       and e.status in ('trial', 'active')
       and x.active;
  if not found then raise exception 'not your child' using errcode = '42501'; end if;
end;
$$;
revoke execute on function private.my_child(uuid) from public, anon, authenticated, service_role;

-- Is the child expected on a date by their own days (not counting make-ups)?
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
                    and extract(isodow from p_date)::smallint = any(private.days_on(e.id, p_date)))
$$;
revoke execute on function private.on_their_day(uuid, date) from public, anon, authenticated, service_role;

-- A day's list for the host: expected students + that day's make-ups (a make-up row is never also expected).
create or replace function private.day_students(p_batch uuid, p_date date)
returns table (enrollment_id uuid, student_id uuid, status text, makeup boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select es.enrollment_id, es.student_id, es.status, false from public.expected_students(p_batch, p_date) es
  union all
  select a.enrollment_id, a.student_id, e.status, true
    from public.attendance a
    join public.enrollment e on e.id = a.enrollment_id
    join public.student s on s.id = a.student_id
   where a.batch_id = p_batch and a.session_date = p_date and a.is_makeup and s.purged_at is null
     and (select public.roster_i_own_batch(p_batch))
     and not exists (select 1 from public.expected_students(p_batch, p_date) x where x.enrollment_id = a.enrollment_id)
$$;
revoke execute on function private.day_students(uuid, date) from public, anon, authenticated, service_role;

-- The parent's notice that applies to one child on one date (absent first, then leave, then late), or null.
create or replace function private.notice_on(p_enrollment uuid, p_date date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', n.id, 'kind', n.kind, 'reason', n.reason)
    from public.attendance_notice n
   where n.enrollment_id = p_enrollment and n.cancelled_at is null and p_date between n.date_from and n.date_to
   order by case n.kind when 'absent' then 1 when 'leave' then 2 else 3 end, n.created_at desc
   limit 1
$$;
revoke execute on function private.notice_on(uuid, date) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Parent: notices
-- ---------------------------------------------------------------------------
-- late / absent: today only, on one of the child's days. Late: from 2 h before start until the class ends.
-- Absent: until the class ends. Leave: from today on, to ≤ from + 60. Sending the same kind for the same start date
-- replaces it. 20 a day per parent. Returns the notice.
create or replace function public.notice_send(p_enrollment uuid, p_kind text, p_from date, p_to date, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  x public.batch;
  today date := private.india_today();
  dto date := p_to;
  n public.attendance_notice;
begin
  select * into c from private.my_child(p_enrollment);
  select * into x from public.batch b where b.id = c.batch_id;
  if p_kind is null or p_kind not in ('late', 'absent', 'leave') then raise exception 'bad kind' using errcode = '22023'; end if;
  if p_reason is not null and (p_kind = 'late' or p_reason not in ('sick', 'travel', 'other')) then
    raise exception 'bad reason' using errcode = '22023';
  end if;
  if p_kind in ('late', 'absent') then
    if p_from is distinct from today then raise exception 'today only' using errcode = '22023'; end if;
    dto := today;
    if not private.on_their_day(c.enrollment_id, today) then raise exception 'not a class day' using errcode = '22023'; end if;
    if private.clock() >= private.class_at(today, x.end_time) then raise exception 'class is over' using errcode = '22023'; end if;
    if p_kind = 'late' and private.clock() < private.class_at(today, x.start_time) - interval '2 hours' then
      raise exception 'too early' using errcode = '22023';
    end if;
  else
    if p_from is null or dto is null or p_from < today or dto < p_from or dto > p_from + 60 then
      raise exception 'bad dates' using errcode = '22023';
    end if;
  end if;
  if not public.rate_limit_hit('notice_send', md5((select auth.uid())::text), 20, 86400) then
    raise exception 'too many today' using errcode = '54000';
  end if;
  insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason, created_by)
  values (c.business_id, c.batch_id, c.enrollment_id, c.student_id, p_kind, p_from, dto, p_reason, (select auth.uid()))
  on conflict (enrollment_id, kind, date_from) where cancelled_at is null do update
    set date_to = excluded.date_to, reason = excluded.reason, created_by = excluded.created_by, created_at = now(), seen_at = null
  returning * into n;
  perform private.audit_count((select auth.uid()), 'notice.sent', 'business:' || c.business_id::text, 1);
  perform private.count_event('notice_sent');
  return jsonb_build_object('id', n.id, 'kind', n.kind, 'from', n.date_from, 'to', n.date_to, 'reason', n.reason, 'seen', false);
end;
$$;
revoke execute on function public.notice_send(uuid, text, date, date, text) from public, anon;
grant execute on function public.notice_send(uuid, text, date, date, text) to authenticated;

-- "I'm coming after all". late / absent: until the class ends. Leave: removes the days not yet passed (today on);
-- a leave that hasn't started is cancelled whole.
create or replace function public.notice_cancel(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n public.attendance_notice;
  c record;
  x public.batch;
  today date := private.india_today();
begin
  select * into n from public.attendance_notice a where a.id = p_id and a.cancelled_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into c from private.my_child(n.enrollment_id);
  select * into x from public.batch b where b.id = n.batch_id;
  if n.kind in ('late', 'absent') then
    if private.clock() >= private.class_at(n.date_from, x.end_time) then raise exception 'class is over' using errcode = '22023'; end if;
    update public.attendance_notice set cancelled_at = now() where id = n.id;
  else
    if n.date_to < today then raise exception 'already passed' using errcode = '22023'; end if;
    if n.date_from >= today then
      update public.attendance_notice set cancelled_at = now() where id = n.id;
    else
      update public.attendance_notice set date_to = today - 1 where id = n.id;
    end if;
  end if;
  perform private.audit_count((select auth.uid()), 'notice.cancelled', 'business:' || n.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.notice_cancel(uuid) from public, anon;
grant execute on function public.notice_cancel(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Parent: own child's attendance (90 days) and absence reasons
-- ---------------------------------------------------------------------------
-- Only this child's own class days and make-ups, newest first. Never anything about other children.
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
    'batch', jsonb_build_object('name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time),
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

-- Parent adds (or clears, p_reason null) the reason on an absence of their own child, within 30 days of the date.
-- A reason the host set can't be changed.
create or replace function public.attendance_parent_reason(p_attendance uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.attendance;
  c record;
begin
  select * into a from public.attendance x where x.id = p_attendance;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into c from private.my_child(a.enrollment_id);
  if p_reason is not null and p_reason not in ('sick', 'travel', 'other') then raise exception 'bad reason' using errcode = '22023'; end if;
  if a.status <> 'absent' then raise exception 'not absent' using errcode = '22023'; end if;
  if a.session_date < private.india_today() - 30 then raise exception 'too old' using errcode = '22023'; end if;
  if a.reason_by = 'host' then raise exception 'host reason' using errcode = '42501'; end if;
  update public.attendance
     set absent_reason = p_reason, reason_by = case when p_reason is null then null else 'parent' end
   where id = a.id;
  return jsonb_build_object('ok', true, 'reason', p_reason);
end;
$$;
revoke execute on function public.attendance_parent_reason(uuid, text) from public, anon;
grant execute on function public.attendance_parent_reason(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Host: notices, seen, make-ups
-- ---------------------------------------------------------------------------
-- Live notices overlapping [from, to] for every class page the caller owns (≤ 31 days), current students only.
create or replace function public.notices_for_host(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to > p_from + 31 then raise exception 'bad dates' using errcode = '22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', n.id, 'kind', n.kind, 'from', n.date_from, 'to', n.date_to, 'reason', n.reason, 'seen', n.seen_at is not null,
             'batch', x.id, 'batch_name', x.name, 'start', x.start_time,
             'child', s.child_first_name, 'parent', s.parent_name, 'tail', right(s.parent_phone, 4))
           order by greatest(n.date_from, p_from), x.start_time, lower(coalesce(s.child_first_name, s.parent_name, '~')), n.kind)
      from public.attendance_notice n
      join public.business b on b.id = n.business_id
      join public.batch x on x.id = n.batch_id
      join public.enrollment e on e.id = n.enrollment_id
      join public.student s on s.id = n.student_id
     where b.owner_id = (select auth.uid()) and x.active and n.cancelled_at is null
       and n.date_to >= p_from and n.date_from <= p_to
       and e.status in ('trial', 'active') and s.purged_at is null), '[]'::jsonb);
end;
$$;
revoke execute on function public.notices_for_host(date, date) from public, anon;
grant execute on function public.notices_for_host(date, date) to authenticated;

-- The host's screen showed these notices: the parent sees "Seen ✓". Called by the app once the list is visible.
create or replace function public.notice_seen(p_ids uuid[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_ids is null or cardinality(p_ids) not between 1 and 100 then raise exception '1 to 100 ids' using errcode = '22023'; end if;
  update public.attendance_notice a set seen_at = now()
    from public.business b
   where b.id = a.business_id and b.owner_id = (select auth.uid())
     and a.id = any(p_ids) and a.seen_at is null and a.cancelled_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.notice_seen(uuid[]) from public, anon;
grant execute on function public.notice_seen(uuid[]) to authenticated;

-- Add a make-up: a child of this batch (trial | active) on a date they aren't already listed (30-day window, any
-- weekday). Asks first ({ok:false, problem:'over'}) when that day's list would go over the batch's seats.
create or replace function public.makeup_add(p_batch uuid, p_enrollment uuid, p_date date, p_confirm_over boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  sid uuid;
  taken int;
  aid uuid;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date is null or p_date > private.india_today() or p_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  select e.student_id into sid from public.enrollment e join public.student s on s.id = e.student_id
   where e.id = p_enrollment and e.batch_id = x.id and e.status in ('trial', 'active') and s.purged_at is null;
  if sid is null then raise exception 'not in this batch' using errcode = '22023'; end if;
  if exists (select 1 from private.day_students(x.id, p_date) d where d.enrollment_id = p_enrollment)
     or exists (select 1 from public.attendance a where a.enrollment_id = p_enrollment and a.session_date = p_date) then
    return jsonb_build_object('ok', false, 'problem', 'already');
  end if;
  select count(*)::int into taken from private.day_students(x.id, p_date);
  if taken + 1 > x.capacity and not coalesce(p_confirm_over, false) then
    return jsonb_build_object('ok', false, 'problem', 'over', 'taken', taken, 'capacity', x.capacity);
  end if;
  insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, is_makeup, marked_by)
  values (x.id, p_enrollment, sid, p_date, 'present', true, (select auth.uid()))
  returning id into aid;
  perform private.audit_count((select auth.uid()), 'makeup.added', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'id', aid);
end;
$$;
revoke execute on function public.makeup_add(uuid, uuid, date, boolean) from public, anon;
grant execute on function public.makeup_add(uuid, uuid, date, boolean) to authenticated;

-- Remove a make-up row (only make-up rows; 30-day window).
create or replace function public.makeup_remove(p_attendance uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.attendance;
  x public.batch;
begin
  select * into a from public.attendance r where r.id = p_attendance;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  x := private.my_batch(a.batch_id);
  if not a.is_makeup then raise exception 'not a make-up' using errcode = '22023'; end if;
  if a.session_date < private.india_today() - 30 then raise exception 'date out of range' using errcode = '22023'; end if;
  delete from public.attendance where id = a.id;
  perform private.audit_count((select auth.uid()), 'makeup.removed', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.makeup_remove(uuid) from public, anon;
grant execute on function public.makeup_remove(uuid) to authenticated;

-- "Make-ups this month" for the host's student sheet.
create or replace function public.enrollment_makeups_month(p_enrollment uuid)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.roster_i_own_enrollment(p_enrollment) then raise exception 'not yours' using errcode = '42501'; end if;
  return (select count(*)::int from public.attendance a
           where a.enrollment_id = p_enrollment and a.is_makeup
             and a.session_date >= date_trunc('month', private.india_today())::date and a.session_date <= private.india_today());
end;
$$;
revoke execute on function public.enrollment_makeups_month(uuid) from public, anon;
grant execute on function public.enrollment_makeups_month(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. S6a host functions, now listing a day with its make-ups (same signatures)
-- ---------------------------------------------------------------------------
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
             'id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time,
             'on_day', extract(isodow from p_date)::int = any(x.days),
             'expected', c.expected, 'present', c.present, 'absent', c.absent)
           order by x.start_time, x.name)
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
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date > private.india_today() or p_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'batch', jsonb_build_object('id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time,
                                'capacity', x.capacity),
    'date', p_date,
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
    -- Children of this batch who could come as a make-up that day (not already listed): for the picker.
    'others', coalesce((
      select jsonb_agg(jsonb_build_object('e', e.id, 'child', s.child_first_name, 'parent', s.parent_name,
                                          'tail', right(s.parent_phone, 4), 'age_band', s.age_band)
             order by lower(coalesce(s.child_first_name, s.parent_name, '~')), s.parent_phone, e.id)
        from public.enrollment e
        join public.student s on s.id = e.student_id
       where e.batch_id = x.id and e.status in ('trial', 'active') and s.purged_at is null
         and not exists (select 1 from private.day_students(x.id, p_date) d where d.enrollment_id = e.id)
         and not exists (select 1 from public.attendance a where a.enrollment_id = e.id and a.session_date = p_date)), '[]'::jsonb));
end;
$$;

-- Save marks (S6a), now also for make-up rows, and recording who set the reason.
-- p_rows = [{e, s: 'present' | 'absent' | null, r: reason | null, b?: 'parent'}]. b = 'parent' keeps the reason as the
-- parent's: only when it equals the parent's absent / leave notice reason for that date, or the row already has that
-- reason from the parent. A make-up row can't be set to "not marked" (use makeup_remove).
create or replace function public.attendance_set(p_batch uuid, p_date date, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch);
  r jsonb;
  eid uuid;
  st text;
  rs text;
  sid uuid;
  mk boolean;
  cur public.attendance;
  nt jsonb;
  rb text;
  c record;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date is null or p_date > private.india_today() or p_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 200 then
    raise exception '1 to 200 rows' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    eid := (r ->> 'e')::uuid;
    st := r ->> 's';
    rs := r ->> 'r';
    if st is not null and st not in ('present', 'absent') then raise exception 'bad status' using errcode = '22023'; end if;
    if rs is not null and (st is distinct from 'absent' or rs not in ('sick', 'travel', 'other')) then
      raise exception 'bad reason' using errcode = '22023';
    end if;
    select ds.student_id, ds.makeup into sid, mk from private.day_students(x.id, p_date) ds where ds.enrollment_id = eid;
    if sid is null then raise exception 'not expected that day' using errcode = '22023'; end if;
    if st is null and mk then raise exception 'make-up: remove instead' using errcode = '22023'; end if;
    select * into cur from public.attendance a where a.enrollment_id = eid and a.session_date = p_date;
    rb := null;
    if rs is not null then
      nt := private.notice_on(eid, p_date);
      rb := case
              when r ->> 'b' = 'parent' and nt ->> 'kind' in ('absent', 'leave') and nt ->> 'reason' = rs then 'parent'
              when cur.reason_by = 'parent' and cur.absent_reason = rs then 'parent'
              else 'host'
            end;
    end if;
    if st is null then
      delete from public.attendance a where a.enrollment_id = eid and a.session_date = p_date;
    else
      insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, absent_reason, reason_by, marked_by, marked_at)
      values (x.id, eid, sid, p_date, st, rs, rb, (select auth.uid()), now())
      on conflict (enrollment_id, session_date) do update
        set status = excluded.status, absent_reason = excluded.absent_reason, reason_by = excluded.reason_by,
            marked_by = excluded.marked_by, marked_at = excluded.marked_at;
    end if;
    sid := null;
    mk := null;
    cur := null;
  end loop;
  select count(*)::int as expected,
         count(*) filter (where a.status = 'present')::int as present,
         count(*) filter (where a.status = 'absent')::int as absent
    into c
    from private.day_students(x.id, p_date) ds
    left join public.attendance a on a.enrollment_id = ds.enrollment_id and a.session_date = p_date;
  return jsonb_build_object('ok', true, 'expected', c.expected, 'present', c.present, 'absent', c.absent);
end;
$$;

create or replace function public.attendance_absent(p_batch uuid, p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch);
begin
  if p_date > private.india_today() or p_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'batch', jsonb_build_object('id', x.id, 'name', x.name),
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = (select auth.uid())),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('e', ds.enrollment_id, 'child', s.child_first_name, 'parent', s.parent_name,
                                          'phone', s.parent_phone, 'age_band', s.age_band)
             order by lower(coalesce(s.child_first_name, s.parent_name, '~')), s.parent_phone)
        from private.day_students(x.id, p_date) ds
        join public.student s on s.id = ds.student_id
        join public.attendance a on a.enrollment_id = ds.enrollment_id and a.session_date = p_date and a.status = 'absent'
       where s.parent_phone is not null), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Retention
-- ---------------------------------------------------------------------------
-- Nightly (03:00 IST job): notices 30 days after date_to are deleted (cancelled ones too). One audit row (count).
create or replace function public.system_purge_notices()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from public.attendance_notice a where a.date_to < private.india_today() - 30;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'notice.purged', null, n); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_notices() from public, anon, authenticated;
grant execute on function public.system_purge_notices() to service_role;

-- The S6a leaver clean-up, now also deleting that student's notices.
create or replace function public.system_purge_left_students()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  ids uuid[];
  n int;
  na int;
  nn int;
begin
  select array_agg(id) into ids from (
    select s.id from public.student s
     where s.purged_at is null
       and exists (select 1 from public.enrollment e where e.student_id = s.id)
       and not exists (select 1 from public.enrollment e where e.student_id = s.id and e.status <> 'left')
       and (select max(e.left_on) from public.enrollment e where e.student_id = s.id) <= private.india_today() - 90
     order by s.id
     limit 2000
     for update skip locked) due;
  if ids is null then return 0; end if;
  delete from public.roster_invite k where k.student_id = any(ids);
  delete from public.attendance a where a.student_id = any(ids);
  get diagnostics na = row_count;
  delete from public.attendance_notice a where a.student_id = any(ids);
  get diagnostics nn = row_count;
  delete from public.enrollment_days d using public.enrollment e where d.enrollment_id = e.id and e.student_id = any(ids);
  update public.student s
     set parent_phone = null, parent_name = null, child_first_name = null, parent_profile_id = null, purged_at = now()
   where s.id = any(ids);
  get diagnostics n = row_count;
  if n > 0 then
    perform private.audit_count(null, 'roster.purged', null, n);
    perform private.count_event('roster_purged');
  end if;
  if na > 0 then perform private.audit_count(null, 'attendance.purged', null, na); end if;
  if nn > 0 then perform private.audit_count(null, 'notice.purged', null, nn); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_left_students() from public, anon, authenticated;
grant execute on function public.system_purge_left_students() to service_role;

-- PREVIEW TEST TOOL ONLY: how many notices of this host's leavers the clean-up is about to delete.
create or replace function public.system_test_left_notices(p_owner uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.attendance_notice a
    join public.student s on s.id = a.student_id
    join public.business b on b.id = s.business_id
   where b.owner_id = p_owner and s.purged_at is null
     and not exists (select 1 from public.enrollment e where e.student_id = s.id and e.status <> 'left')
     and (select max(e.left_on) from public.enrollment e where e.student_id = s.id) <= private.india_today() - 90
$$;
revoke execute on function public.system_test_left_notices(uuid) from public, anon, authenticated;
grant execute on function public.system_test_left_notices(uuid) to service_role;
