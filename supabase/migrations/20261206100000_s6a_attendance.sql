-- S6a · Today + attendance (host side).
--   * attendance: one row per student per class day (present | absent, optional reason when absent). No row = not
--     marked. Written only through attendance_set(); the owning host reads, the linked parent reads own rows.
--   * enrollment_days: each student's own days as a history (days, effective_from). The row in force on a date
--     decides who is expected that day, so changing days never rewrites the past. Current days = view
--     enrollment_days_current (never stored twice). Days are always a non-empty subset of the batch's days.
--   * Seats left = capacity − the busiest day's count of trial + active students (never below 0).
--   * Every date and weekday is worked out in Asia/Kolkata (private.india_today(), isodow 1 = Monday).
--   * batch_save_v2 handles a batch's days changing (removed days dropped from each student from today; students
--     who had all the old days get the new ones; nobody is left with no days) and asks first when a new day goes
--     over capacity (only a newly added day). The S5 batch_save stays for Production until the merge (wrapper; drop in S12).
--   * Retention: the S5 90-day clean-up also deletes that student's attendance and days rows.
-- Only adds things: Production keeps working on the new functions until the merge.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table public.enrollment_days (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  days smallint[] not null check (cardinality(days) between 1 and 7 and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  effective_from date not null,
  created_at timestamptz not null default now(),
  unique (enrollment_id, effective_from)
);
alter table public.enrollment_days enable row level security;
revoke all on public.enrollment_days from anon, authenticated, service_role;

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  student_id uuid not null references public.student (id) on delete cascade,
  session_date date not null,
  -- S6b may add 'late' | 'leave' and is_makeup; not now.
  status text not null check (status in ('present', 'absent')),
  absent_reason text check (absent_reason is null or absent_reason in ('sick', 'travel', 'other')),
  marked_by uuid references public.profile (id) on delete set null,
  marked_at timestamptz not null default now(),
  constraint reason_only_when_absent check (absent_reason is null or status = 'absent'),
  unique (enrollment_id, session_date)
);
create index attendance_batch_day on public.attendance (batch_id, session_date);
create index attendance_student on public.attendance (student_id);
alter table public.attendance enable row level security;
revoke all on public.attendance from anon, authenticated, service_role;

-- Days are stored sorted, without repeats, and must be the batch's days (checked on every write).
create or replace function private.enrollment_days_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  bd int[];
begin
  select coalesce(array_agg(distinct v order by v), '{}') into new.days from unnest(new.days) v;
  select x.days into bd from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = new.enrollment_id;
  if bd is null or not (new.days::int[] <@ bd) then
    raise exception 'days must be the batch''s days' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.enrollment_days_check() from public, anon, authenticated, service_role;
create trigger enrollment_days_check before insert or update on public.enrollment_days
  for each row execute function private.enrollment_days_check();

-- Backfill: one row per existing enrolment = the batch's days, from joined_on.
insert into public.enrollment_days (enrollment_id, days, effective_from)
select e.id, x.days::smallint[], e.joined_on from public.enrollment e join public.batch x on x.id = e.batch_id
on conflict (enrollment_id, effective_from) do nothing;

-- Current days (as of today, India time). Read through RLS of enrollment_days.
create view public.enrollment_days_current with (security_invoker = true) as
  select distinct on (d.enrollment_id) d.enrollment_id, d.days, d.effective_from
    from public.enrollment_days d
   where d.effective_from <= (now() at time zone 'Asia/Kolkata')::date
   order by d.enrollment_id, d.effective_from desc;

-- ---------------------------------------------------------------------------
-- 2. Rules (internal)
-- ---------------------------------------------------------------------------
-- The days in force for an enrolment on a date (falls back to the batch's days if no row exists).
create or replace function private.days_on(p_enrollment uuid, p_date date)
returns smallint[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select d.days from public.enrollment_days d
      where d.enrollment_id = p_enrollment and d.effective_from <= p_date
      order by d.effective_from desc limit 1),
    (select x.days::smallint[] from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = p_enrollment))
$$;
revoke execute on function private.days_on(uuid, date) from public, anon, authenticated, service_role;

-- Students per day: trial + active students whose days (today's patterns) include each of the batch's days.
create or replace function private.day_counts(p_batch uuid)
returns table (d smallint, n int)
language sql
stable
security definer
set search_path = ''
as $$
  select z.d, count(*)::int
    from public.enrollment e
    join public.student s on s.id = e.student_id
   cross join lateral unnest(private.days_on(e.id, private.india_today())) as z(d)
   where e.batch_id = p_batch and e.status in ('trial', 'active') and s.purged_at is null
   group by z.d
$$;
revoke execute on function private.day_counts(uuid) from public, anon, authenticated, service_role;

-- Busiest day: the highest count on any one day. Seats left = capacity − this.
create or replace function private.busiest_day(p_batch uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(max(c.n), 0)::int from private.day_counts(p_batch) c $$;
revoke execute on function private.busiest_day(uuid) from public, anon, authenticated, service_role;

-- Write a student's days from today (one row per day; a second change today replaces the first).
create or replace function private.set_days_today(p_enrollment uuid, p_days smallint[])
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.enrollment_days (enrollment_id, days, effective_from)
  values (p_enrollment, p_days, private.india_today())
  on conflict (enrollment_id, effective_from) do update set days = excluded.days, created_at = now()
$$;
revoke execute on function private.set_days_today(uuid, smallint[]) from public, anon, authenticated, service_role;

-- Fit one live student's days to the batch's days. p_old = the batch's days before a change (null = unknown).
-- Had all the old days → all the new days. Otherwise keep the days still in the batch; none left → all days.
-- Returns true when the student was left with no days (the host is told).
create or replace function private.fit_days(p_enrollment uuid, p_old int[], p_new int[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur smallint[] := private.days_on(p_enrollment, private.india_today());
  nd smallint[];
  emptied boolean := false;
begin
  if p_old is not null and cur::int[] <@ p_old and p_old <@ cur::int[] then
    nd := p_new::smallint[];
  else
    select array_agg(v order by v) into nd from unnest(cur) v where v = any(p_new);
    if nd is null then
      nd := p_new::smallint[];
      emptied := true;
    end if;
  end if;
  if nd is distinct from cur then perform private.set_days_today(p_enrollment, nd); end if;
  return emptied;
end;
$$;
revoke execute on function private.fit_days(uuid, int[], int[]) from public, anon, authenticated, service_role;

-- New enrolment → days row = the batch's days from joined_on. Back from Left → fit to the batch's days today.
create or replace function private.enrollment_days_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  bd int[];
begin
  select x.days into bd from public.batch x where x.id = new.batch_id;
  if tg_op = 'INSERT' then
    insert into public.enrollment_days (enrollment_id, days, effective_from)
    values (new.id, bd::smallint[], new.joined_on)
    on conflict (enrollment_id, effective_from) do nothing;
  elsif old.status = 'left' and new.status in ('trial', 'active') then
    perform private.fit_days(new.id, null, bd);
  end if;
  return null;
end;
$$;
revoke execute on function private.enrollment_days_follow() from public, anon, authenticated, service_role;
create trigger enrollment_days_follow after insert or update of status on public.enrollment
  for each row execute function private.enrollment_days_follow();

-- ---------------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------------
create or replace function public.roster_i_own_enrollment(p_enrollment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id
                   join public.business b on b.id = x.business_id
                  where e.id = p_enrollment and b.owner_id = (select auth.uid()))
$$;
create or replace function public.roster_my_enrollment(p_enrollment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.enrollment e join public.student s on s.id = e.student_id
                  where e.id = p_enrollment and s.parent_profile_id = (select auth.uid()))
$$;
revoke execute on function public.roster_i_own_enrollment(uuid), public.roster_my_enrollment(uuid) from public, anon;
grant execute on function public.roster_i_own_enrollment(uuid), public.roster_my_enrollment(uuid) to authenticated;

grant select on public.attendance, public.enrollment_days to authenticated;
grant select on public.enrollment_days_current to authenticated;
revoke all on public.enrollment_days_current from anon;

create policy "owner reads own attendance" on public.attendance
  for select to authenticated using ((select public.roster_i_own_batch(batch_id)));
create policy "parent reads own child's attendance" on public.attendance
  for select to authenticated using ((select public.roster_my_student(student_id)));
create policy "owner reads own students' days" on public.enrollment_days
  for select to authenticated using ((select public.roster_i_own_enrollment(enrollment_id)));
create policy "parent reads own child's days" on public.enrollment_days
  for select to authenticated using ((select public.roster_my_enrollment(enrollment_id)));

-- ---------------------------------------------------------------------------
-- 4. Who is expected on a date; seats left
-- ---------------------------------------------------------------------------
-- Expected = trial / active (or left after the date), joined on or before it, not removed, and the date's weekday
-- is one of the student's days in force on that date. The host sees her batch; a parent only her own child.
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
$$;
revoke execute on function public.expected_students(uuid, date) from public, anon;
grant execute on function public.expected_students(uuid, date) to authenticated;

-- Seats left for a batch: a number only. Live pages' active batches for everyone; the owner's own any time.
create or replace function public.seats_left(p_batch uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(x.capacity - private.busiest_day(x.id), 0)
    from public.batch x join public.business b on b.id = x.business_id
   where x.id = p_batch and x.active and b.owner_id is not null
     and (b.status = 'live' or b.owner_id = (select auth.uid()))
$$;
revoke execute on function public.seats_left(uuid) from public;
grant execute on function public.seats_left(uuid) to anon, authenticated;

-- Host's seats counter: {capacity, taken (busiest day), left}.
create or replace function public.batch_seats(p_batch uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch);
  n int := private.busiest_day(x.id);
begin
  return jsonb_build_object('capacity', x.capacity, 'taken', n, 'left', greatest(x.capacity - n, 0));
end;
$$;
revoke execute on function public.batch_seats(uuid) from public, anon;
grant execute on function public.batch_seats(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Attendance (owner only)
-- ---------------------------------------------------------------------------
-- The host's batches for a date: every active batch, whether it runs that weekday, and that day's counts.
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
         from public.expected_students(x.id, p_date) es
         left join public.attendance a on a.enrollment_id = es.enrollment_id and a.session_date = p_date) c
     where x.business_id = b.id and x.active), '[]'::jsonb);
end;
$$;
revoke execute on function public.attendance_batches(uuid, date) from public, anon;
grant execute on function public.attendance_batches(uuid, date) to authenticated;

-- One batch, one date: the expected students with their mark. Owner only, active batches, last 30 days.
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
    'batch', jsonb_build_object('id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time),
    'date', p_date,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'e', es.enrollment_id, 'child', s.child_first_name, 'parent', s.parent_name,
               'tail', right(s.parent_phone, 4), 'age_band', s.age_band, 'trial', es.status = 'trial',
               'status', a.status, 'reason', a.absent_reason)
             order by lower(coalesce(s.child_first_name, s.parent_name, '~')), s.parent_phone, es.enrollment_id)
        from public.expected_students(x.id, p_date) es
        join public.student s on s.id = es.student_id
        left join public.attendance a on a.enrollment_id = es.enrollment_id and a.session_date = p_date), '[]'::jsonb));
end;
$$;
revoke execute on function public.attendance_sheet(uuid, date) from public, anon;
grant execute on function public.attendance_sheet(uuid, date) to authenticated;

-- Save marks. p_rows = [{e: enrollment id, s: 'present' | 'absent' | null (= not marked), r: 'sick' | 'travel' |
-- 'other' | null}]. Every row must be expected that day. All or nothing. Returns the day's counts.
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
    select es.student_id into sid from public.expected_students(x.id, p_date) es where es.enrollment_id = eid;
    if sid is null then raise exception 'not expected that day' using errcode = '22023'; end if;
    if st is null then
      delete from public.attendance a where a.enrollment_id = eid and a.session_date = p_date;
    else
      insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, absent_reason, marked_by, marked_at)
      values (x.id, eid, sid, p_date, st, rs, (select auth.uid()), now())
      on conflict (enrollment_id, session_date) do update
        set status = excluded.status, absent_reason = excluded.absent_reason,
            marked_by = excluded.marked_by, marked_at = excluded.marked_at;
    end if;
    sid := null;
  end loop;
  select count(*)::int as expected,
         count(*) filter (where a.status = 'present')::int as present,
         count(*) filter (where a.status = 'absent')::int as absent
    into c
    from public.expected_students(x.id, p_date) es
    left join public.attendance a on a.enrollment_id = es.enrollment_id and a.session_date = p_date;
  return jsonb_build_object('ok', true, 'expected', c.expected, 'present', c.present, 'absent', c.absent);
end;
$$;
revoke execute on function public.attendance_set(uuid, date, jsonb) from public, anon;
grant execute on function public.attendance_set(uuid, date, jsonb) to authenticated;

-- Absent students on a date, with what the host needs for a one-to-one WhatsApp (her own roster's numbers).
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
      select jsonb_agg(jsonb_build_object('e', es.enrollment_id, 'child', s.child_first_name, 'parent', s.parent_name,
                                          'phone', s.parent_phone, 'age_band', s.age_band)
             order by lower(coalesce(s.child_first_name, s.parent_name, '~')), s.parent_phone)
        from public.expected_students(x.id, p_date) es
        join public.student s on s.id = es.student_id
        join public.attendance a on a.enrollment_id = es.enrollment_id and a.session_date = p_date and a.status = 'absent'
       where s.parent_phone is not null), '[]'::jsonb));
end;
$$;
revoke execute on function public.attendance_absent(uuid, date) from public, anon;
grant execute on function public.attendance_absent(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. A student's own days
-- ---------------------------------------------------------------------------
-- From today. Must be a non-empty subset of the batch's days. Asks first ({ok:false, problem:'over'}) when the
-- change makes the busiest day go over capacity.
create or replace function public.enrollment_days_set(p_enrollment uuid, p_days int[], p_allow_over boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  x public.batch;
  dd smallint[];
  cur smallint[];
  after int;
  worst int;
begin
  if e.status = 'left' then raise exception 'left' using errcode = '55000'; end if;
  select * into x from public.batch where id = e.batch_id;
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  select array_agg(distinct v order by v) into dd from unnest(p_days) v;
  if dd is null or not (dd::int[] <@ x.days) then raise exception 'bad days' using errcode = '22023'; end if;
  cur := private.days_on(e.id, private.india_today());
  begin
    perform private.set_days_today(e.id, dd);
    after := private.busiest_day(x.id);
    -- Ask first only when a day this student is newly added to goes over.
    select max(c.n) into worst from private.day_counts(x.id) c where c.d = any(dd) and not (c.d = any(cur));
    if coalesce(worst, 0) > x.capacity and not p_allow_over then
      raise exception 'over' using errcode = 'P0004';
    end if;
  exception when sqlstate 'P0004' then
    return jsonb_build_object('ok', false, 'problem', 'over', 'live', worst, 'capacity', x.capacity);
  end;
  return jsonb_build_object('ok', true, 'days', to_jsonb(dd), 'seats_left', greatest(x.capacity - after, 0));
end;
$$;
revoke execute on function public.enrollment_days_set(uuid, int[], boolean) from public, anon;
grant execute on function public.enrollment_days_set(uuid, int[], boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Batches: saving now handles days changing. Returns {ok, id, reset} or {ok:false, problem:'over', live, capacity}.
--    p as in S5 + optional allow_over. reset = students who were left with no days and got all of the new ones.
-- ---------------------------------------------------------------------------
create or replace function public.batch_save_v2(p_business uuid, p_id uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  d int[];
  nm text := btrim(coalesce(p ->> 'name', ''));
  new_id uuid;
  old public.batch;
  reset int := 0;
  worst int;
  e record;
begin
  if jsonb_typeof(p -> 'days') <> 'array' then raise exception 'bad days' using errcode = '22023'; end if;
  select array_agg(distinct v::int order by v::int) into d from jsonb_array_elements_text(p -> 'days') v;
  if not private.name_ok(nm, 60) then raise exception 'bad name' using errcode = '22023'; end if;
  if p_id is null then
    if (select count(*) from public.batch x where x.business_id = b.id and x.active) >= 30 then
      raise exception 'too many batches' using errcode = '54000';
    end if;
    insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
    values (b.id, nm, d, p ->> 'start', p ->> 'end', p ->> 'age_band', (p ->> 'capacity')::int, (p ->> 'fee')::int, p ->> 'cycle')
    returning batch.id into new_id;
    return jsonb_build_object('ok', true, 'id', new_id, 'reset', 0);
  end if;

  select x.* into old from public.batch x where x.id = p_id and x.business_id = b.id and x.active for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  begin
    update public.batch x
       set name = nm, days = d, start_time = p ->> 'start', end_time = p ->> 'end', age_band = p ->> 'age_band',
           capacity = (p ->> 'capacity')::int, fee_amount = (p ->> 'fee')::int, fee_cycle = p ->> 'cycle'
     where x.id = old.id;
    if d is distinct from old.days then
      for e in select en.id from public.enrollment en join public.student s on s.id = en.student_id
                where en.batch_id = old.id and en.status in ('trial', 'active') and s.purged_at is null loop
        if private.fit_days(e.id, old.days, d) then reset := reset + 1; end if;
      end loop;
      -- Ask first only when a newly added day goes over capacity (Aditya, 5 Dec: like S5).
      select max(c.n) into worst from private.day_counts(old.id) c where not (c.d = any(old.days));
      if coalesce(worst, 0) > (p ->> 'capacity')::int and not coalesce((p ->> 'allow_over')::boolean, false) then
        raise exception 'over' using errcode = 'P0004';
      end if;
    end if;
  exception when sqlstate 'P0004' then
    return jsonb_build_object('ok', false, 'problem', 'over', 'live', worst, 'capacity', (p ->> 'capacity')::int);
  end;
  return jsonb_build_object('ok', true, 'id', old.id, 'reset', reset);
end;
$$;
revoke execute on function public.batch_save_v2(uuid, uuid, jsonb) from public, anon;
grant execute on function public.batch_save_v2(uuid, uuid, jsonb) to authenticated;

-- S5 batch_save (Production until the merge): same rules, never asks. Drop in S12.
create or replace function public.batch_save(p_business uuid, p_id uuid, p jsonb)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select (public.batch_save_v2(p_business, p_id, p || '{"allow_over": true}'::jsonb) ->> 'id')::uuid
$$;
revoke execute on function public.batch_save(uuid, uuid, jsonb) from public, anon;
grant execute on function public.batch_save(uuid, uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Adding students (S5): unchanged except "live" = the busiest day (seats counted per day).
-- ---------------------------------------------------------------------------
create or replace function public.roster_add(p_batch uuid, p_rows jsonb, p_allow_over boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  r jsonb;
  sid uuid;
  ph text;
  pn text;
  cn text;
  band text;
  added int := 0;
  fresh int := 0;
  live int;
  total int;
  wanted int := 0;
  w timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata');
  today_hits int;
  rid uuid;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 60 then
    raise exception '1 to 60 rows' using errcode = '22023';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    if r ->> 'student_id' is not null then
      if not exists (select 1 from public.student s where s.id = (r ->> 'student_id')::uuid and s.business_id = x.business_id and s.purged_at is null) then
        raise exception 'unknown student' using errcode = '22023';
      end if;
      continue;
    end if;
    if coalesce(r ->> 'phone', '') !~ '^[6-9]\d{9}$' then raise exception 'bad phone' using errcode = '22023'; end if;
    if r ->> 'parent_name' is not null and not private.name_ok(r ->> 'parent_name', 60) then raise exception 'bad name' using errcode = '22023'; end if;
    if r ->> 'child_first_name' is not null and (not private.name_ok(r ->> 'child_first_name', 30) or (r ->> 'child_first_name') ~ '\d') then
      raise exception 'bad child name' using errcode = '22023';
    end if;
    if coalesce(r ->> 'age_band', x.age_band) not in ('2-4', '5-7', '8-10', '11-13', 'adults') then raise exception 'bad age band' using errcode = '22023'; end if;
    wanted := wanted + 1;
  end loop;

  select count(*) into total from public.student s where s.business_id = x.business_id and s.purged_at is null;
  if total + wanted > 300 then
    return jsonb_build_object('ok', false, 'problem', 'cap', 'total', total, 'max', 300);
  end if;
  select coalesce(max(h.hits), 0) into today_hits from private.rate_hit h
   where h.bucket = 'roster_add' and h.key_hash = md5(x.business_id::text) and h.window_start = w;
  if today_hits + wanted > 200 then
    return jsonb_build_object('ok', false, 'problem', 'daily', 'max', 200);
  end if;

  begin
    for r in select * from jsonb_array_elements(p_rows) loop
      sid := nullif(r ->> 'student_id', '')::uuid;
      if sid is null then
        ph := r ->> 'phone';
        pn := nullif(btrim(coalesce(r ->> 'parent_name', '')), '');
        cn := nullif(btrim(coalesce(r ->> 'child_first_name', '')), '');
        band := coalesce(r ->> 'age_band', x.age_band);
        if cn is not null then
          select s.id into sid from public.student s
           where s.business_id = x.business_id and s.parent_phone = ph and s.purged_at is null
             and lower(btrim(s.child_first_name)) = lower(cn);
        end if;
        if sid is null then
          insert into public.student (business_id, parent_name, parent_phone, child_first_name, age_band)
          values (x.business_id, pn, ph, cn, band)
          returning id into sid;
          fresh := fresh + 1;
        end if;
      end if;
      insert into public.enrollment (batch_id, student_id) values (x.id, sid)
      on conflict (batch_id, student_id) where status <> 'left' do nothing
      returning id into rid;
      if rid is not null then added := added + 1; end if;
      rid := null;
    end loop;

    live := private.busiest_day(x.id);
    if live > x.capacity and not p_allow_over then
      raise exception 'over' using errcode = 'P0004';
    end if;
  exception when sqlstate 'P0004' then
    return jsonb_build_object('ok', false, 'problem', 'over', 'live', live, 'capacity', x.capacity);
  end;

  if fresh > 0 then
    insert into private.rate_hit (bucket, key_hash, window_start, hits) values ('roster_add', md5(x.business_id::text), w, fresh)
    on conflict (bucket, key_hash, window_start) do update set hits = private.rate_hit.hits + excluded.hits;
  end if;
  return jsonb_build_object('ok', true, 'added', added, 'new_students', fresh, 'live', live, 'capacity', x.capacity);
end;
$$;
revoke execute on function public.roster_add(uuid, jsonb, boolean) from public, anon;
grant execute on function public.roster_add(uuid, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Retention: the S5 clean-up also deletes the student's attendance and days rows (one audit row with the count).
-- ---------------------------------------------------------------------------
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
  return n;
end;
$$;
revoke execute on function public.system_purge_left_students() from public, anon, authenticated;
grant execute on function public.system_purge_left_students() to service_role;

-- PREVIEW TEST TOOL ONLY: how many attendance rows of this host's leavers the clean-up is about to delete.
create or replace function public.system_test_left_attendance(p_owner uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.attendance a
    join public.student s on s.id = a.student_id
    join public.business b on b.id = s.business_id
   where b.owner_id = p_owner and s.purged_at is null
     and not exists (select 1 from public.enrollment e where e.student_id = s.id and e.status <> 'left')
     and (select max(e.left_on) from public.enrollment e where e.student_id = s.id) <= private.india_today() - 90
$$;
revoke execute on function public.system_test_left_attendance(uuid) from public, anon, authenticated;
grant execute on function public.system_test_left_attendance(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 10. Public page: seats left = capacity − the busiest day. Numbers only. Everything else unchanged from S5.
-- ---------------------------------------------------------------------------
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
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'w', ph.width, 'h', ph.height) order by ph.sort, ph.created_at)
                          from public.business_photo ph
                         where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null), '[]'::jsonb),
    -- S6a: seats left = capacity − the busiest day's trial + active count, never below 0. No student data.
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time,
               'age_band', x.age_band, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end,
    'updated_at', b.updated_at
  );
end;
$$;
revoke execute on function public.public_page(text) from public;
grant execute on function public.public_page(text) to anon, authenticated;
