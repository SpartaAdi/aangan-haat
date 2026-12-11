-- S8 Part B · Message tile, cancel one day and holidays (Aditya, 11 Dec 2026). Additive only:
--   * public.batch_cancel — one row per batch + cancelled date (a sibling of batch_time_change: that table's times are
--     NOT NULL and Production's batch_start_on reads it, so a "cancelled" flag there would change what it returns).
--     A cancelled date: nobody is expected (expected_students / day_students / on_their_day skip it), so Mark
--     attendance has no list and no All present, the parent's Running late / Absent today are refused, the parent's
--     rows and "This month" skip it, and no attendance row can be written for it. Seats and fees are unchanged (seats
--     use the busiest weekday; fees count present rows). Cancelling a date removes that date's one-day time change.
--   * public.host_message / host_message_to — what a host sent and to whom (RLS on, no grants: functions only).
--     Parents on the app get it in their updates corner (+ a phone alert); WhatsApp parents' numbers leave the
--     database only in the link the host taps (message_whatsapp_tap, like page_contact).
--   * Retention (nightly): messages + recipients after 90 days, cancel rows 30 days after the date. A leaver purge
--     (student purged) removes that child's message rows; a page delete removes its messages (FK cascade).
-- Same signatures for every replaced function; new jsonb keys only ("cancelled", "cancels").

-- ---------------------------------------------------------------------------
-- 1. Data
-- ---------------------------------------------------------------------------
create table public.batch_cancel (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  session_date date not null,
  holiday boolean not null default false,
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (batch_id, session_date)
);
alter table public.batch_cancel enable row level security;
revoke all on public.batch_cancel from anon, authenticated, service_role;
grant select on public.batch_cancel to authenticated;
-- The host who owns the batch reads its cancelled dates; writes only through the functions below; parents see them
-- through my_attendance() / my_updates(); anyone else nothing.
create policy "owner reads own batch cancels" on public.batch_cancel
  for select to authenticated using ((select public.roster_i_own_batch(batch_id)));

create table public.host_message (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  batch_id uuid references public.batch (id) on delete set null,
  kind text not null check (kind in ('cancel', 'time', 'holiday', 'custom', 'fee')),
  body text not null check (length(btrim(body)) between 1 and 500),
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now()
);
create index host_message_business on public.host_message (business_id, created_at desc);
create index host_message_created on public.host_message (created_at);
alter table public.host_message enable row level security;
revoke all on public.host_message from anon, authenticated, service_role;

create table public.host_message_to (
  message_id uuid not null references public.host_message (id) on delete cascade,
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  parent_profile_id uuid references public.profile (id) on delete set null,
  read_at timestamptz,
  whatsapp_tapped_at timestamptz,
  primary key (message_id, enrollment_id)
);
create index host_message_to_parent on public.host_message_to (parent_profile_id) where parent_profile_id is not null;
create index host_message_to_enrollment on public.host_message_to (enrollment_id);
alter table public.host_message_to enable row level security;
revoke all on public.host_message_to from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. A cancelled date counts nobody
-- ---------------------------------------------------------------------------
create or replace function private.is_cancelled(p_batch uuid, p_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.batch_cancel c where c.batch_id = p_batch and c.session_date = p_date)
$$;
revoke execute on function private.is_cancelled(uuid, date) from public, anon, authenticated, service_role;

-- As in S6a, plus: nobody on a cancelled date.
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
     and extract(isodow from p_date)::smallint = any(private.days_on(e.id, p_date))
     and ((select public.roster_i_own_batch(p_batch)) or s.parent_profile_id = (select auth.uid()))
     and not private.is_cancelled(p_batch, p_date)
$$;
revoke execute on function public.expected_students(uuid, date) from public, anon;
grant execute on function public.expected_students(uuid, date) to authenticated;

-- As in S6b, plus: no make-ups on a cancelled date either.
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
     and not private.is_cancelled(p_batch, p_date)
     and not exists (select 1 from public.expected_students(p_batch, p_date) x where x.enrollment_id = a.enrollment_id)
$$;
revoke execute on function private.day_students(uuid, date) from public, anon, authenticated, service_role;

-- As in S6b, plus: a cancelled date isn't one of their days.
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
                    and extract(isodow from p_date)::smallint = any(private.days_on(e.id, p_date))
                    and not private.is_cancelled(e.batch_id, p_date))
$$;
revoke execute on function private.on_their_day(uuid, date) from public, anon, authenticated, service_role;

-- Backstop: no attendance row (mark or make-up) on a cancelled date.
create or replace function private.attendance_not_cancelled()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_cancelled(new.batch_id, new.session_date) then
    raise exception 'class cancelled that day' using errcode = '55000';
  end if;
  return new;
end;
$$;
create trigger attendance_not_cancelled before insert or update of session_date, batch_id on public.attendance
  for each row execute function private.attendance_not_cancelled();

-- ---------------------------------------------------------------------------
-- 3. Host: cancel one day · holidays
-- ---------------------------------------------------------------------------
-- One class day of this batch, today … today + 60. Refused once anyone is marked for that day.
create or replace function public.batch_cancel_set(p_batch uuid, p_date date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  today date := private.india_today();
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'bad date' using errcode = '22023'; end if;
  if not (extract(isodow from p_date)::int = any(x.days)) then raise exception 'not a class day' using errcode = '22023'; end if;
  if exists (select 1 from public.attendance a where a.batch_id = x.id and a.session_date = p_date) then
    raise exception 'already marked' using errcode = '55006';
  end if;
  delete from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date;
  insert into public.batch_cancel (batch_id, session_date, created_by) values (x.id, p_date, (select auth.uid()))
  on conflict (batch_id, session_date) do nothing;
  perform private.audit_count((select auth.uid()), 'batch.cancelled', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'date', p_date);
end;
$$;
revoke execute on function public.batch_cancel_set(uuid, date) from public, anon;
grant execute on function public.batch_cancel_set(uuid, date) to authenticated;

-- Undo = Remove under "Coming up". No message is sent by itself.
create or replace function public.batch_cancel_remove(p_batch uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
begin
  delete from public.batch_cancel c where c.batch_id = x.id and c.session_date = p_date;
end;
$$;
revoke execute on function public.batch_cancel_remove(uuid, date) from public, anon;
grant execute on function public.batch_cancel_remove(uuid, date) to authenticated;

-- A holiday: from … to (≤ 30 days, today … today + 60) on one class page, for one batch (p_batch) or (p_batch null)
-- all its active batches. Only class days; a day someone is already marked for is skipped. Returns how many class
-- days were cancelled and in how many batches.
create or replace function public.batch_holiday_set(p_business uuid, p_batch uuid, p_from date, p_to date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  uid uuid := (select auth.uid());
  today date := private.india_today();
  n int := 0;
  k int;
begin
  if p_from is null or p_to is null or p_from < today or p_to < p_from or p_to > today + 60 or p_to - p_from > 29 then
    raise exception 'bad dates' using errcode = '22023';
  end if;
  if p_batch is not null and not exists (select 1 from public.batch x where x.id = p_batch and x.business_id = b.id and x.active) then
    raise exception 'not yours' using errcode = '42501';
  end if;
  with days as (
    select x.id as batch_id, d::date as day
      from public.batch x
     cross join generate_series(p_from, p_to, interval '1 day') d
     where x.business_id = b.id and x.active and (p_batch is null or x.id = p_batch)
       and extract(isodow from d)::int = any(x.days)
       and not exists (select 1 from public.attendance a where a.batch_id = x.id and a.session_date = d::date)
  ), gone as (
    delete from public.batch_time_change t using days where t.batch_id = days.batch_id and t.session_date = days.day
  ), ins as (
    insert into public.batch_cancel (batch_id, session_date, holiday, created_by)
    select batch_id, day, true, uid from days
    on conflict (batch_id, session_date) do nothing
    returning batch_id
  )
  select count(*)::int, count(distinct batch_id)::int into n, k from ins;
  if n > 0 then perform private.audit_count(uid, 'batch.holiday', 'business:' || b.id::text, n); end if;
  return jsonb_build_object('ok', true, 'days', n, 'batches', coalesce(k, 0));
end;
$$;
revoke execute on function public.batch_holiday_set(uuid, uuid, date, date) from public, anon;
grant execute on function public.batch_holiday_set(uuid, uuid, date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Screens that show a date say whether it is cancelled (bodies as in S6d + the new keys)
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
             'id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', private.batch_start_on(x.id, p_date), 'end', private.batch_end_on(x.id, p_date),
             'changed', exists (select 1 from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date), 'day_times', x.day_times, 'base_start', x.start_time, 'base_end', x.end_time,
             'on_day', extract(isodow from p_date)::int = any(x.days),
             'cancelled', private.is_cancelled(x.id, p_date),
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
-- 5. Host: send a message
-- ---------------------------------------------------------------------------
-- One class page (p_business). p_batch: one of its batches, or null = all its active batches (whole classes only).
-- p_enrollments: null = the whole class, else some / one child of that batch. Parents on the app (linked and
-- confirmed) get it in their updates corner; everyone else is returned (first names + last 4 digits only) for a
-- per-parent "Send on WhatsApp" link, one row per parent number. 20 messages a day per host.
create or replace function public.message_send(p_business uuid, p_batch uuid, p_enrollments uuid[], p_kind text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  uid uuid := (select auth.uid());
  body text := btrim(coalesce(p_body, ''));
  mid uuid;
  wa jsonb;
  napp int;
  nall int;
begin
  if b.closed_at is not null then raise exception 'page closed' using errcode = '55000'; end if;
  if p_kind is null or p_kind not in ('cancel', 'time', 'holiday', 'custom') then raise exception 'bad kind' using errcode = '22023'; end if;
  if length(body) < 1 or length(body) > 500 then raise exception 'bad text' using errcode = '22023'; end if;
  if p_batch is null and p_enrollments is not null then raise exception 'pick a class' using errcode = '22023'; end if;
  if p_enrollments is not null and (cardinality(p_enrollments) = 0 or cardinality(p_enrollments) > 200) then
    raise exception 'pick who' using errcode = '22023';
  end if;
  if p_batch is not null and not exists (select 1 from public.batch x where x.id = p_batch and x.business_id = b.id and x.active) then
    raise exception 'not yours' using errcode = '42501';
  end if;

  create temp table msg_to (enrollment_id uuid, parent uuid, phone text, parent_name text, child text) on commit drop;
  insert into msg_to
  select e.id,
         case when s.parent_profile_id is not null and s.consent_state = 'parent_confirmed' then s.parent_profile_id end,
         s.parent_phone, s.parent_name, s.child_first_name
    from public.batch x
    join public.enrollment e on e.batch_id = x.id and e.status in ('trial', 'active')
    join public.student s on s.id = e.student_id and s.purged_at is null
   where x.business_id = b.id and x.active
     and (p_batch is null or x.id = p_batch)
     and (p_enrollments is null or e.id = any(p_enrollments));
  if not exists (select 1 from msg_to) then raise exception 'nobody to send to' using errcode = '22023'; end if;
  if not public.rate_limit_hit('message_send', md5(uid::text), 20, 86400) then raise exception 'too many today' using errcode = '54000'; end if;

  insert into public.host_message (business_id, batch_id, kind, body, created_by)
  values (b.id, p_batch, p_kind, body, uid) returning id into mid;
  insert into public.host_message_to (message_id, enrollment_id, parent_profile_id)
  select mid, m.enrollment_id, m.parent from msg_to m;
  get diagnostics nall = row_count;
  -- One WhatsApp row per parent number that has no app parent for any of its children here.
  select coalesce(jsonb_agg(q.w order by q.w ->> 'parent', q.w ->> 'child'), '[]'::jsonb) into wa from (
    select distinct on (m.phone)
           jsonb_build_object('e', m.enrollment_id, 'parent', nullif(split_part(btrim(coalesce(m.parent_name, '')), ' ', 1), ''),
                              'child', m.child, 'tail', right(m.phone, 4)) as w
      from msg_to m
     where m.parent is null and m.phone is not null
       and not exists (select 1 from msg_to o where o.phone = m.phone and o.parent is not null)
     order by m.phone, m.child, m.enrollment_id) q;
  select count(distinct m.parent)::int into napp from msg_to m where m.parent is not null;
  drop table msg_to;
  perform private.audit_count(uid, 'message.sent', 'business:' || b.id::text, nall);
  perform private.count_event('message_sent');
  return jsonb_build_object('id', mid, 'app', napp, 'whatsapp', wa, 'children', nall);
end;
$$;
revoke execute on function public.message_send(uuid, uuid, uuid[], text, text) from public, anon;
grant execute on function public.message_send(uuid, uuid, uuid[], text, text) to authenticated;

-- The host taps "Send on WhatsApp" for one parent: only now does that parent's number leave the database, for the
-- host who sent the message. Marks the row as tapped. Returns {phone (91…), text}.
create or replace function public.message_whatsapp_tap(p_message uuid, p_enrollment uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r record;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select m.body, s.parent_phone into r
    from public.host_message_to t
    join public.host_message m on m.id = t.message_id
    join public.business z on z.id = m.business_id and z.owner_id = uid
    join public.enrollment e on e.id = t.enrollment_id
    join public.student s on s.id = e.student_id and s.purged_at is null
   where t.message_id = p_message and t.enrollment_id = p_enrollment
     and m.created_at > now() - interval '90 days';
  if not found or r.parent_phone is null then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.host_message_to t set whatsapp_tapped_at = now()
   where t.message_id = p_message and t.enrollment_id = p_enrollment;
  return jsonb_build_object('phone', '91' || r.parent_phone, 'text', r.body);
end;
$$;
revoke execute on function public.message_whatsapp_tap(uuid, uuid) from public, anon;
grant execute on function public.message_whatsapp_tap(uuid, uuid) to authenticated;

-- Server only: the phone alert for a message the actor just sent (once per message, within 10 minutes). One row per
-- parent (their first child here for the link); body as sent (the sender clips it to 120 characters).
create or replace function public.system_push_message(p_actor uuid, p_message uuid)
returns table (profile_id uuid, enrollment_id uuid, body text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if p_actor is null then return; end if;
  if not exists (select 1 from public.host_message m where m.id = p_message and m.created_by = p_actor
                  and m.created_at > now() - interval '10 minutes') then return; end if;
  insert into private.push_log (key) values ('message:' || p_message) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return; end if;
  return query
    select distinct on (t.parent_profile_id) t.parent_profile_id, t.enrollment_id, m.body
      from public.host_message_to t join public.host_message m on m.id = t.message_id
     where t.message_id = p_message and t.parent_profile_id is not null
     order by t.parent_profile_id, t.enrollment_id;
end;
$$;
revoke execute on function public.system_push_message(uuid, uuid) from public, anon, authenticated;
grant execute on function public.system_push_message(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 6. The updates corner: + host messages and cancelled dates (same columns as S8 Part A)
-- ---------------------------------------------------------------------------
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
  union all
  select 'cancel', c.created_at, m.eid, m.child, m.class, c.session_date, null, null, null, null, null, null, false
    from mine m join public.batch_cancel c on c.batch_id = m.batch_id
   where c.created_at >= now() - interval '90 days'
  union all
  select 'message', h.created_at, m.eid, m.child, m.class, null, h.kind, null, null, null, h.body, h.id, t.read_at is not null
    from mine m
    join public.host_message_to t on t.enrollment_id = m.eid and t.parent_profile_id = p_uid
    join public.host_message h on h.id = t.message_id
   where h.created_at >= now() - interval '90 days'
$$;
revoke execute on function private.update_items(uuid) from public, anon, authenticated, service_role;

-- Opening the corner marks everything read (messages too).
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
  update public.host_message_to t set read_at = now() where t.parent_profile_id = uid and t.read_at is null;
end;
$$;
revoke execute on function public.updates_read() from public, anon;
grant execute on function public.updates_read() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Retention
-- ---------------------------------------------------------------------------
-- Nightly (03:00 IST): messages + recipients after 90 days; cancelled dates 30 days after the date.
create or replace function public.system_purge_messages()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
  c int;
begin
  delete from public.host_message m where m.created_at < now() - interval '90 days';
  get diagnostics n = row_count;
  delete from public.batch_cancel k where k.session_date < private.india_today() - 30;
  get diagnostics c = row_count;
  if n > 0 then perform private.audit_count(null, 'message.purged', null, n); end if;
  if c > 0 then perform private.audit_count(null, 'cancel.purged', null, c); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_messages() from public, anon, authenticated;
grant execute on function public.system_purge_messages() to service_role;

-- A leaver purge (S6a clean-up: student purged) also removes that child's message rows.
create or replace function private.student_purged_messages()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.host_message_to t using public.enrollment e where t.enrollment_id = e.id and e.student_id = new.id;
  return new;
end;
$$;
revoke execute on function private.student_purged_messages() from public, anon, authenticated, service_role;
create trigger student_purged_messages after update of purged_at on public.student
  for each row when (old.purged_at is null and new.purged_at is not null)
  execute function private.student_purged_messages();

-- PREVIEW TEST TOOL ONLY: how many message rows of this host's leavers the clean-up is about to delete.
create or replace function public.system_test_left_messages(p_owner uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.host_message_to t
    join public.enrollment e on e.id = t.enrollment_id
    join public.student s on s.id = e.student_id
    join public.business b on b.id = s.business_id
   where b.owner_id = p_owner and s.purged_at is null
     and not exists (select 1 from public.enrollment x where x.student_id = s.id and x.status <> 'left')
     and (select max(x.left_on) from public.enrollment x where x.student_id = s.id) <= private.india_today() - 90
$$;
revoke execute on function public.system_test_left_messages(uuid) from public, anon, authenticated;
grant execute on function public.system_test_left_messages(uuid) to service_role;
