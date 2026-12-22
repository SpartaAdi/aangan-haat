-- S13c run 1 · Scheduling: a second class on one day + a class for chosen students. Additive only (rule 2): 3 new
-- tables, 1 private view, new functions; create or replace of existing functions with the same arguments and result
-- (new JSON keys only). No drop, rename or rewrite of rows. attendance and batch_extra_session keep their rules.
--   batch_extra_slot     one more class of a batch on one date (picked_only = only the students in extra_slot_student)
--   extra_slot_student   the chosen students of a picked_only slot
--   attendance_extra     marks in a slot (attendance stays one mark per child per date: the normal class)
--   private.attendance_all  both, for every reader that must count both (S13c Part C)
-- A new function that reads public.attendance directly must be added to the list in s13c_scheduling.test.sql.

-- ---------------------------------------------------------------------------
-- 1. Data
-- ---------------------------------------------------------------------------
create table public.batch_extra_slot (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  session_date date not null,
  start_time text not null check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text not null check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$' and end_time > start_time),
  picked_only boolean not null default false,
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now()
);
create index batch_extra_slot_day on public.batch_extra_slot (batch_id, session_date);
create index batch_extra_slot_by on public.batch_extra_slot (created_by);
alter table public.batch_extra_slot enable row level security;
revoke all on public.batch_extra_slot from public, anon, authenticated, service_role;
grant select on public.batch_extra_slot to authenticated;
-- The host reads her own; parents see only their child's, through functions; writes only through functions.
create policy "owner reads own extra slots" on public.batch_extra_slot
  for select to authenticated using ((select public.roster_i_own_batch(batch_id)));

create table public.extra_slot_student (
  slot_id uuid not null references public.batch_extra_slot (id) on delete cascade,
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  primary key (slot_id, enrollment_id)
);
create index extra_slot_student_enrollment on public.extra_slot_student (enrollment_id);
alter table public.extra_slot_student enable row level security;
revoke all on public.extra_slot_student from public, anon, authenticated, service_role; -- functions only

create table public.attendance_extra (
  id uuid primary key default gen_random_uuid(),
  -- No cascade, on purpose: a slot someone is marked in can't be deleted, so a mark is never lost with it. Checked at
  -- the end, so deleting the whole batch / page / account (which removes both) still works.
  slot_id uuid not null references public.batch_extra_slot (id) on delete no action deferrable initially deferred,
  batch_id uuid not null references public.batch (id) on delete cascade,
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  student_id uuid not null references public.student (id) on delete cascade,
  session_date date not null,
  status text not null check (status in ('present', 'absent')),
  absent_reason text check (absent_reason is null or absent_reason in ('sick', 'travel', 'other')),
  reason_by text check (reason_by is null or reason_by in ('host', 'parent')),
  marked_by uuid references public.profile (id) on delete set null,
  marked_at timestamptz not null default now(),
  constraint extra_reason_only_when_absent check (absent_reason is null or status = 'absent'),
  unique (slot_id, enrollment_id)
);
create index attendance_extra_batch_day on public.attendance_extra (batch_id, session_date);
create index attendance_extra_enrollment on public.attendance_extra (enrollment_id, session_date);
create index attendance_extra_student on public.attendance_extra (student_id);
create index attendance_extra_by on public.attendance_extra (marked_by);
alter table public.attendance_extra enable row level security;
revoke all on public.attendance_extra from public, anon, authenticated, service_role; -- functions only

-- Every mark: slot_id / start_time / end_time are null for the normal class.
create view private.attendance_all with (security_invoker = true) as
  select a.id, a.batch_id, a.enrollment_id, a.student_id, a.session_date, a.status, a.absent_reason, a.reason_by,
         a.is_makeup, a.marked_at, null::uuid as slot_id, null::text as start_time, null::text as end_time
    from public.attendance a
  union all
  select a.id, a.batch_id, a.enrollment_id, a.student_id, a.session_date, a.status, a.absent_reason, a.reason_by,
         false, a.marked_at, a.slot_id, s.start_time, s.end_time
    from public.attendance_extra a join public.batch_extra_slot s on s.id = a.slot_id;
revoke all on private.attendance_all from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Private helpers
-- ---------------------------------------------------------------------------
-- Does the batch's normal class (weekly, or the S10b extra class) run that date?
create or replace function private.normal_on(p_batch uuid, p_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_extra(p_batch, p_date)
      or (not private.is_cancelled(p_batch, p_date)
          and exists (select 1 from public.batch x where x.id = p_batch and extract(isodow from p_date)::int = any(x.days)))
$$;

-- Is this child in the slot's class (whole batch, or one of the chosen)?
create or replace function private.in_slot(p_slot uuid, p_enrollment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1
    from public.batch_extra_slot s
    join public.enrollment e on e.id = p_enrollment and e.batch_id = s.batch_id
    join public.student st on st.id = e.student_id and st.purged_at is null
   where s.id = p_slot and e.joined_on <= s.session_date
     and (e.status in ('trial', 'active') or (e.status = 'left' and e.left_on > s.session_date))
     and (not s.picked_only or exists (select 1 from public.extra_slot_student p where p.slot_id = s.id and p.enrollment_id = e.id)))
$$;

create or replace function private.slot_students(p_slot uuid)
returns table (enrollment_id uuid, student_id uuid, status text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.student_id, e.status
    from public.batch_extra_slot s join public.enrollment e on e.batch_id = s.batch_id
   where s.id = p_slot and private.in_slot(s.id, e.id)
$$;

-- "2nd class": the slot's place among that date's classes. For a parent (p_enrollment), only the child's own classes
-- count, so the number never hints at a class for other children. 1 = the only class that day ("Extra class").
create or replace function private.slot_nth(p_slot uuid, p_enrollment uuid default null)
returns int language sql stable security definer set search_path = '' as $$
  select (case when p_enrollment is null then private.normal_on(s.batch_id, s.session_date)
               else private.on_their_day(p_enrollment, s.session_date) end)::int
         + (select count(*)::int from public.batch_extra_slot o
             where o.batch_id = s.batch_id and o.session_date = s.session_date
               and (o.start_time, o.id) <= (s.start_time, s.id)
               and (p_enrollment is null or private.in_slot(o.id, p_enrollment)))
    from public.batch_extra_slot s where s.id = p_slot
$$;

-- The caller's own slot (42501 for anyone else's, same words as private.my_batch).
create or replace function private.my_slot(p_slot uuid, p_lock boolean default false)
returns public.batch_extra_slot language plpgsql security definer set search_path = '' as $$
declare
  s public.batch_extra_slot;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into s from public.batch_extra_slot x where x.id = p_slot;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  perform private.my_batch(s.batch_id, p_lock);
  -- Read again under the lock: the slot may have gone while waiting.
  select * into s from public.batch_extra_slot x where x.id = p_slot;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  return s;
end;
$$;
revoke execute on function private.normal_on(uuid, date), private.in_slot(uuid, uuid), private.slot_students(uuid),
  private.slot_nth(uuid, uuid), private.my_slot(uuid, boolean) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Host: add / remove a slot
-- ---------------------------------------------------------------------------
-- p_enrollments null = the whole batch (only on a day that already has a class: a free day uses
-- host_extra_session_create). Today … today + 60 (IST), at most 2 a day, never overlapping another class of the batch.
create or replace function public.host_extra_slot_create(p_batch uuid, p_date date, p_start text, p_end text, p_enrollments uuid[] default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  uid uuid := (select auth.uid());
  today date := private.india_today();
  want uuid[];
  nid uuid;
begin
  if not exists (select 1 from public.host_tool h where h.profile_id = uid and h.tool = 'scheduling' and h.enabled) then
    raise exception 'tool off' using errcode = '55000';
  end if;
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if exists (select 1 from public.business z where z.id = x.business_id and z.closed_at is not null) then
    raise exception 'page closed' using errcode = '55000';
  end if;
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'bad date' using errcode = '22023'; end if;
  if p_start is null or p_end is null or p_start !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end !~ '^([01]\d|2[0-3]):[0-5]\d$'
     or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if p_enrollments is null then
    if not private.normal_on(x.id, p_date) then raise exception 'no class that day' using errcode = '22023'; end if;
  else
    select array_agg(distinct u) into want from unnest(p_enrollments) u;
    if want is null or cardinality(want) > 200 then raise exception 'pick who' using errcode = '22023'; end if;
    if (select count(*) from public.enrollment e join public.student s on s.id = e.student_id
         where e.id = any(want) and e.batch_id = x.id and e.status in ('trial', 'active') and e.joined_on <= p_date
           and s.purged_at is null) <> cardinality(want) then
      raise exception 'not in this batch' using errcode = '22023';
    end if;
  end if;
  if (select count(*) from public.batch_extra_slot s where s.batch_id = x.id and s.session_date = p_date) >= 2 then
    raise exception 'too many that day' using errcode = '54000';
  end if;
  if (private.normal_on(x.id, p_date) and p_start < private.batch_end_on(x.id, p_date) and private.batch_start_on(x.id, p_date) < p_end)
     or exists (select 1 from public.batch_extra_slot s where s.batch_id = x.id and s.session_date = p_date
                   and p_start < s.end_time and s.start_time < p_end) then
    raise exception 'overlaps' using errcode = '23P01';
  end if;
  insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only, created_by)
  values (x.id, p_date, p_start, p_end, want is not null, uid) returning id into nid;
  if want is not null then insert into public.extra_slot_student (slot_id, enrollment_id) select nid, u from unnest(want) u; end if;
  perform private.audit_count(uid, 'batch.slot_added', 'batch:' || x.id::text, coalesce(cardinality(want), 1));
  return jsonb_build_object('ok', true, 'id', nid, 'date', p_date, 'start', p_start, 'end', p_end, 'n', private.slot_nth(nid));
end;
$$;

-- Refused once anyone is marked in it. 'to' = the chosen students (null = whole batch), for the message after it.
create or replace function public.host_extra_slot_remove(p_slot uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.batch_extra_slot := private.my_slot(p_slot, true);
  who jsonb;
begin
  if exists (select 1 from public.attendance_extra a where a.slot_id = s.id) then
    raise exception 'already marked' using errcode = '55006';
  end if;
  if s.picked_only then
    select coalesce(jsonb_agg(p.enrollment_id), '[]'::jsonb) into who from public.extra_slot_student p where p.slot_id = s.id;
  end if;
  delete from public.batch_extra_slot x where x.id = s.id;
  perform private.audit_count((select auth.uid()), 'batch.slot_removed', 'batch:' || s.batch_id::text, 1);
  return jsonb_build_object('ok', true, 'batch', s.batch_id, 'date', s.session_date, 'start', s.start_time, 'end', s.end_time, 'to', who);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Host: mark a slot (same shapes as attendance_sheet / attendance_set / attendance_absent; no make-ups)
-- ---------------------------------------------------------------------------
create or replace function public.extra_slot_sheet(p_slot uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s public.batch_extra_slot := private.my_slot(p_slot);
  x public.batch := private.my_batch(s.batch_id);
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if s.session_date > private.india_today() or s.session_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'batch', jsonb_build_object('id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', s.start_time, 'end', s.end_time, 'capacity', x.capacity),
    'date', s.session_date, 'n', private.slot_nth(s.id), 'picked', s.picked_only, 'others', '[]'::jsonb,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'e', ds.enrollment_id, 'child', st.child_first_name, 'parent', st.parent_name,
               'tail', right(st.parent_phone, 4), 'age_band', st.age_band, 'trial', ds.status = 'trial',
               'status', a.status, 'reason', a.absent_reason, 'reason_by', a.reason_by, 'makeup', false, 'a', null,
               'notice', private.notice_on(ds.enrollment_id, s.session_date))
             order by lower(coalesce(st.child_first_name, st.parent_name, '~')), st.parent_phone, ds.enrollment_id)
        from private.slot_students(s.id) ds
        join public.student st on st.id = ds.student_id
        left join public.attendance_extra a on a.slot_id = s.id and a.enrollment_id = ds.enrollment_id), '[]'::jsonb));
end;
$$;

create or replace function public.extra_slot_set(p_slot uuid, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  -- Locked, so a slot can't be removed while its first mark is being saved.
  s public.batch_extra_slot := private.my_slot(p_slot, true);
  x public.batch := private.my_batch(s.batch_id);
  r jsonb;
  eid uuid;
  st text;
  rs text;
  sid uuid;
  cur public.attendance_extra;
  nt jsonb;
  rb text;
  c record;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if s.session_date > private.india_today() or s.session_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 200 then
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
    sid := null;
    select ds.student_id into sid from private.slot_students(s.id) ds where ds.enrollment_id = eid;
    if sid is null then raise exception 'not expected in this class' using errcode = '22023'; end if;
    cur := null;
    select * into cur from public.attendance_extra a where a.slot_id = s.id and a.enrollment_id = eid;
    rb := null;
    if rs is not null then
      nt := private.notice_on(eid, s.session_date);
      rb := case
              when r ->> 'b' = 'parent' and nt ->> 'kind' in ('absent', 'leave') and nt ->> 'reason' = rs then 'parent'
              when cur.reason_by = 'parent' and cur.absent_reason = rs then 'parent'
              else 'host'
            end;
    end if;
    if st is null then
      delete from public.attendance_extra a where a.slot_id = s.id and a.enrollment_id = eid;
    else
      insert into public.attendance_extra (slot_id, batch_id, enrollment_id, student_id, session_date, status, absent_reason, reason_by, marked_by, marked_at)
      values (s.id, x.id, eid, sid, s.session_date, st, rs, rb, (select auth.uid()), now())
      on conflict (slot_id, enrollment_id) do update
        set status = excluded.status, absent_reason = excluded.absent_reason, reason_by = excluded.reason_by,
            marked_by = excluded.marked_by, marked_at = excluded.marked_at;
    end if;
  end loop;
  select count(*)::int as expected,
         count(*) filter (where a.status = 'present')::int as present,
         count(*) filter (where a.status = 'absent')::int as absent
    into c
    from private.slot_students(s.id) ds
    left join public.attendance_extra a on a.slot_id = s.id and a.enrollment_id = ds.enrollment_id;
  return jsonb_build_object('ok', true, 'expected', c.expected, 'present', c.present, 'absent', c.absent);
end;
$$;

create or replace function public.extra_slot_absent(p_slot uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s public.batch_extra_slot := private.my_slot(p_slot);
  x public.batch := private.my_batch(s.batch_id);
begin
  if s.session_date > private.india_today() or s.session_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'batch', jsonb_build_object('id', x.id, 'name', x.name), 'date', s.session_date, 'start', s.start_time, 'end', s.end_time,
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = (select auth.uid())),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('e', ds.enrollment_id, 'child', st.child_first_name, 'parent', st.parent_name,
                                          'phone', st.parent_phone, 'age_band', st.age_band)
             order by lower(coalesce(st.child_first_name, st.parent_name, '~')), st.parent_phone)
        from private.slot_students(s.id) ds
        join public.student st on st.id = ds.student_id
        join public.attendance_extra a on a.slot_id = s.id and a.enrollment_id = ds.enrollment_id and a.status = 'absent'
       where st.parent_phone is not null), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Parent: My activities
-- ---------------------------------------------------------------------------
-- The parent's own children's slots, today … +14 (IST). A class for other children never shows.
create or replace function public.my_extra_slots()
returns table (enrollment_id uuid, session_date date, start_time text, end_time text, n int)
language sql stable security definer set search_path = '' as $$
  select e.id, k.session_date, k.start_time, k.end_time, private.slot_nth(k.id, e.id)
    from public.student s
    join public.enrollment e on e.student_id = s.id and e.status in ('trial', 'active')
    join public.batch x on x.id = e.batch_id and x.active
    join public.batch_extra_slot k on k.batch_id = x.id
   where s.parent_profile_id = (select auth.uid()) and s.consent_state = 'parent_confirmed' and s.purged_at is null
     and k.session_date between private.india_today() and private.india_today() + 14
     and private.in_slot(k.id, e.id)
   order by k.session_date, k.start_time
$$;

-- ---------------------------------------------------------------------------
-- 6. Alerts: a slot uses the once-a-day "present" key, and never sends "absent" (Q3)
-- ---------------------------------------------------------------------------
-- 'slot:' remembers that the day's one alert came from a slot: marking the normal class absent afterwards is not
-- "present, then changed to absent" (system_push_attendance below checks it).
create or replace function public.system_push_attendance_slot(p_actor uuid, p_slot uuid, p_enrollments uuid[])
returns table (profile_id uuid, enrollment_id uuid, child text, class text, marked_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int;
  reach boolean;
begin
  for r in
    select e.id as eid, st.parent_profile_id as pid, st.child_first_name as child_name, x.name as class_name, a.marked_at as at, k.session_date as day
      from public.batch_extra_slot k
      join public.batch x on x.id = k.batch_id and x.active
      join public.business z on z.id = x.business_id and z.owner_id = p_actor
      join public.attendance_extra a on a.slot_id = k.id and a.status = 'present' and a.enrollment_id = any(p_enrollments)
      join public.enrollment e on e.id = a.enrollment_id and e.status in ('trial', 'active')
      join public.student st on st.id = e.student_id
     where k.id = p_slot and k.session_date = private.india_today()
       and st.parent_profile_id is not null and st.consent_state = 'parent_confirmed' and st.purged_at is null
  loop
    -- Same as system_push_attendance: the day's key is spent only when the parent's phone can receive it (S10c).
    reach := private.push_reachable(r.pid);
    if reach then
      insert into private.push_log (key) values ('present:' || r.eid || ':' || r.day) on conflict do nothing;
      get diagnostics n = row_count;
    else
      n := case when exists (select 1 from private.push_log l where l.key = 'present:' || r.eid || ':' || r.day) then 0 else 1 end;
    end if;
    if n = 1 then
      if reach then insert into private.push_log (key) values ('slot:' || r.eid || ':' || r.day) on conflict do nothing; end if;
      profile_id := r.pid; enrollment_id := r.eid; child := r.child_name; class := r.class_name; marked_at := r.at;
      return next;
    end if;
  end loop;
end;
$$;
revoke execute on function public.system_push_attendance_slot(uuid, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.system_push_attendance_slot(uuid, uuid, uuid[]) to service_role;

revoke execute on function public.host_extra_slot_create(uuid, date, text, text, uuid[]), public.host_extra_slot_remove(uuid),
  public.extra_slot_sheet(uuid), public.extra_slot_set(uuid, jsonb), public.extra_slot_absent(uuid), public.my_extra_slots() from public, anon;
grant execute on function public.host_extra_slot_create(uuid, date, text, text, uuid[]), public.host_extra_slot_remove(uuid),
  public.extra_slot_sheet(uuid), public.extra_slot_set(uuid, jsonb), public.extra_slot_absent(uuid), public.my_extra_slots() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Existing functions: bodies as before + the lines marked S13c (grants are kept by create or replace)
-- ---------------------------------------------------------------------------
-- Per-class fee: both marks count (S13c).
CREATE OR REPLACE FUNCTION private.fee_for(p_enrollment uuid, p_month date)
 RETURNS TABLE(base integer, amount integer, sessions integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e public.enrollment;
  x public.batch;
  m_end date := (p_month + interval '1 month')::date - 1;
  n int;
  b int;
begin
  select * into e from public.enrollment where id = p_enrollment;
  select * into x from public.batch where id = e.batch_id;
  if e.status = 'trial' or e.joined_on > m_end or (e.status = 'left' and e.left_on < p_month) then return; end if;
  if x.fee_cycle = 'one_time' then
    if date_trunc('month', e.joined_on)::date <> p_month then return; end if;
    b := x.fee_amount;
  elsif x.fee_cycle = 'per_session' then
    select count(*) into n from private.attendance_all a
     where a.enrollment_id = e.id and a.status = 'present' and a.session_date between p_month and m_end;
    if n = 0 then return; end if;
    b := x.fee_amount * n;
  else
    -- Days a week in force on the later of the month's first day and the joining day.
    n := coalesce(array_length(private.days_on(e.id, greatest(p_month, e.joined_on)), 1), 0);
    b := coalesce((x.fee_by_days ->> n::text)::int, x.fee_amount);
  end if;
  return query select b, public.fee_after_discount(b, e.discount_pct, e.discount_off),
                      case when x.fee_cycle = 'per_session' then n end;
end;
$function$;

-- First mark: in either class (S13c).
CREATE OR REPLACE FUNCTION public.enrollment_set_joined(p_enrollment uuid, p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  today date := private.india_today();
  first_mark date;
begin
  if p_date is null or p_date > today or p_date < least(today - 60, e.joined_on) then
    raise exception 'joined_on out of range' using errcode = '22023';
  end if;
  if e.status = 'left' and e.left_on <= p_date then raise exception 'after leaving' using errcode = '22023'; end if;
  if p_date = e.joined_on then return jsonb_build_object('ok', true); end if;
  if p_date > e.joined_on then
    select min(a.session_date) into first_mark from private.attendance_all a where a.enrollment_id = e.id and a.session_date < p_date;
    if first_mark is not null then
      return jsonb_build_object('ok', false, 'problem', 'marks', 'first', first_mark);
    end if;
  end if;
  update public.enrollment set joined_on = p_date where id = e.id;
  perform private.joined_fit(e.id, p_date);
  return jsonb_build_object('ok', true);
end;
$function$;

-- Attendance this month: every mark (S13c).
CREATE OR REPLACE FUNCTION public.host_insights(p_business uuid, p_month date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b public.business;
  today date := private.india_today();
  this_month date := date_trunc('month', private.india_today())::date;
  m date;
  m_end date;
  prev date;
  prev_end date;
  upto date;
  cards jsonb := '[]'::jsonb;
  has_data boolean := false;
  n1 int;
  n2 int;
  n3 int;
  t_name text;
  t_qty int;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  b := private.my_business(p_business);
  m := private.fee_month(p_month);            -- this month back to 12 months ago, else 'bad month'
  m_end := (m + interval '1 month')::date - 1;
  prev := (m - interval '1 month')::date;
  prev_end := m - 1;
  upto := least(today, m_end);                -- "now" for this month, the last day for a past month

  if b.type = 'class' then
    has_data := exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id where x.business_id = b.id)
             or exists (select 1 from public.trial_request r where r.business_id = b.id);
    -- Students (trials not counted): on `upto` vs on the 1st of the month.
    select count(*) filter (where e.joined_on <= upto and (e.left_on is null or e.left_on > upto)),
           count(*) filter (where e.joined_on <= m and (e.left_on is null or e.left_on > m))
      into n1, n2
      from public.enrollment e join public.batch x on x.id = e.batch_id
     where x.business_id = b.id and e.status <> 'trial';
    cards := cards || jsonb_build_object('key', 'students', 'value', n1, 'prev', n2);
    -- Attendance this month: present ÷ marked.
    select count(*) filter (where a.status = 'present'), count(*)
      into n1, n2
      from private.attendance_all a join public.batch x on x.id = a.batch_id
     where x.business_id = b.id and a.session_date between m and upto;
    cards := cards || jsonb_build_object('key', 'attendance', 'value', n1, 'base', n2);
    -- Free trials asked for this month (not cancelled by the asker) → how many joined.
    select count(*), count(*) filter (where r.status = 'enrolled')
      into n1, n2
      from public.trial_request r
     where r.business_id = b.id and r.status <> 'cancelled'
       and (r.created_at at time zone 'Asia/Kolkata')::date between m and m_end;
    cards := cards || jsonb_build_object('key', 'trials', 'value', n1, 'joined', n2);
    -- Fees for the month (₹): collected = dues she marked paid; due = every due row not waived, plus the month's fee
    -- of enrolments the Fees screen hasn't turned into a row yet (the same private.fee_for the Fees screen uses).
    select coalesce(sum(d.amount) filter (where d.status = 'paid'), 0), coalesce(sum(d.amount) filter (where d.status <> 'waived'), 0)
      into n1, n2
      from public.due d where d.business_id = b.id and d.period = m;
    select coalesce(sum(f.amount), 0) into n3
      from public.enrollment e
      join public.batch x on x.id = e.batch_id
      join public.student s on s.id = e.student_id
      cross join lateral private.fee_for(e.id, m) f
     where x.business_id = b.id and s.purged_at is null
       and not exists (select 1 from public.due d where d.enrollment_id = e.id and d.period = m);
    if n2 + n3 > 0 or n1 > 0 then
      cards := cards || jsonb_build_object('key', 'fees', 'value', n1, 'base', n2 + n3);
    end if;

  elsif b.type = 'food' then
    has_data := exists (select 1 from public.food_order o where o.business_id = b.id)
             or exists (select 1 from public.tiffin_subscriber s where s.business_id = b.id);
    -- Orders with pickup this month (so far, pre-orders included) vs the whole of last month.
    select count(*) filter (where o.pickup_on between m and m_end), count(*) filter (where o.pickup_on between prev and prev_end)
      into n1, n2
      from public.food_order o where o.business_id = b.id and o.pickup_on between prev and m_end;
    cards := cards || jsonb_build_object('key', 'orders', 'value', n1, 'prev', n2);
    -- Most ordered item this month (by quantity; ties by name).
    select l.item_name, sum(l.qty)::int into t_name, t_qty
      from public.food_order_line l join public.food_order o on o.id = l.order_id
     where o.business_id = b.id and o.pickup_on between m and m_end
     group by l.item_name order by sum(l.qty) desc, l.item_name limit 1;
    if t_name is not null then cards := cards || jsonb_build_object('key', 'top', 'item', t_name, 'value', t_qty); end if;
    -- Not marked paid: this month's orders already picked up (pickup on or before today), in paise.
    select count(distinct o.id), coalesce(sum(l.price_paise * l.qty), 0)
      into n1, n2
      from public.food_order o join public.food_order_line l on l.order_id = o.id
     where o.business_id = b.id and o.paid_at is null and o.pickup_on between m and upto;
    cards := cards || jsonb_build_object('key', 'unpaid', 'value', n2, 'count', n1);
    -- Tiffin subscribers on `upto` (only when she runs a tiffin plan).
    if exists (select 1 from public.tiffin_plan p where p.business_id = b.id) then
      select count(*) into n1 from public.tiffin_subscriber s
       where s.business_id = b.id and s.start_on <= upto and (s.ends_on is null or s.ends_on >= upto);
      cards := cards || jsonb_build_object('key', 'tiffin', 'value', n1);
    end if;

  elsif b.type in ('service', 'made') then
    has_data := exists (select 1 from public.catalog_job j where j.business_id = b.id);
    select count(*) filter (where j.job_on between m and m_end), count(*) filter (where j.job_on between prev and prev_end)
      into n1, n2
      from public.catalog_job j where j.business_id = b.id and j.job_on between prev and m_end;
    cards := cards || jsonb_build_object('key', 'jobs', 'value', n1, 'prev', n2);
    select l.item_name, sum(l.qty)::int into t_name, t_qty
      from public.catalog_job_line l join public.catalog_job j on j.id = l.job_id
     where j.business_id = b.id and j.job_on between m and m_end
     group by l.item_name order by sum(l.qty) desc, l.item_name limit 1;
    if t_name is not null then cards := cards || jsonb_build_object('key', 'top', 'item', t_name, 'value', t_qty); end if;
    select count(distinct j.id), coalesce(sum(l.price_paise * l.qty), 0)
      into n1, n2
      from public.catalog_job j join public.catalog_job_line l on l.job_id = j.id
     where j.business_id = b.id and j.paid_at is null and j.job_on between m and upto;
    cards := cards || jsonb_build_object('key', 'unpaid', 'value', n2, 'count', n1);
  end if;

  return jsonb_build_object('type', b.type, 'month', m, 'prev', prev, 'upto', upto, 'empty', not has_data,
                            'cards', case when has_data then cards else '[]'::jsonb end);
end;
$function$;

-- Both attendance sheets: every mark; "class_time" is filled for a second class (S13c).
CREATE OR REPLACE FUNCTION public.my_data_export()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  out jsonb;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if (select count(*) from public.audit_log a
       where a.action = 'data.exported' and a.actor_id = uid
         and (a.at at time zone 'Asia/Kolkata')::date = private.india_today()) >= 3 then
    raise exception 'limit' using errcode = '54000';
  end if;

  select jsonb_build_object(
    'profile', (select jsonb_agg(jsonb_build_object('name', p.full_name, 'phone', p.phone, 'tower', t.code, 'flat', p.flat_no,
                  'flat_status', p.flat_status, 'language', p.locale, 'text_size', p.text_size, 'roles', array_to_string(p.roles, ', '),
                  'created', p.created_at, 'last_sign_in', p.last_sign_in_at))
                  from public.profile p left join public.tower t on t.id = p.tower_id where p.id = uid),
    'consents', (select jsonb_agg(jsonb_build_object('purpose', c.purpose, 'granted', c.granted, 'version', c.text_version,
                   'language', c.locale, 'date', c.decided_at,
                   'child', (select s.child_first_name from public.student s where s.id = c.subject_ref and s.parent_profile_id = uid)) order by c.decided_at, c.id)
                   from public.consent c where c.profile_id = uid),
    'flat_checks', (select jsonb_agg(jsonb_build_object('flat', v.flat_no, 'document', v.method, 'status', v.status, 'reason', v.reason,
                      'sent', v.submitted_at, 'decided', v.decided_at, 'file_deleted', v.file_deleted_at) order by v.created_at)
                      from public.verification_request v where v.profile_id = uid),
    'preferences', (select jsonb_agg(jsonb_build_object('interests', array_to_string(r.interests, ', '),
                      'kid_ages', array_to_string(r.kid_age_bands, ', '), 'no_kids', r.no_kids, 'updated', r.updated_at))
                      from public.resident_prefs r where r.profile_id = uid),
    'saved', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', s.created_at) order by s.created_at)
                from public.saved_listing s join public.business b on b.id = s.business_id where s.profile_id = uid),
    'follows', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', f.created_at) order by f.created_at)
                  from public.kitchen_follow f join public.business b on b.id = f.business_id where f.profile_id = uid),
    'looking_for', (select jsonb_agg(jsonb_build_object('text', d.text, 'date', d.day) order by d.day)
                      from public.demand_request d where d.profile_id = uid),
    'help_requests', (select jsonb_agg(jsonb_build_object('kind', h.kind, 'text', h.note, 'status', h.status, 'date', h.created_at,
                        'closed', h.closed_at) order by h.created_at)
                        from public.help_request h where h.profile_id = uid),
    'complaints', (select jsonb_agg(jsonb_build_object('ref', g.ref, 'kind', g.category, 'text', g.body, 'status', g.status,
                     'date', g.created_at, 'reply', g.reply_note, 'closed', g.resolved_at) order by g.created_at)
                     from public.grievance g where g.profile_id = uid),
    'page_reports', (select jsonb_agg(jsonb_build_object('ref', r.ref, 'page', r.page_name, 'reason', r.reason, 'text', r.note,
                       'status', r.status, 'date', r.created_at) order by r.created_at)
                       from public.page_report r where r.reporter_id = uid),
    'trials', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'date', t.slot_date, 'time', t.slot_start,
                 'child', t.child_first_name, 'age_band', t.age_band, 'status', t.status, 'asked', t.created_at) order by t.created_at)
                 from public.trial_request t join public.business b on b.id = t.business_id join public.batch x on x.id = t.batch_id
                where t.requester_id = uid),
    'children', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'age_band', s.age_band, 'page', b.name,
                   'class', x.name, 'status', e.status, 'joined', e.joined_on, 'left', e.left_on) order by s.created_at, e.joined_on)
                   from public.student s join public.business b on b.id = s.business_id
                   join public.enrollment e on e.student_id = s.id join public.batch x on x.id = e.batch_id
                  where s.parent_profile_id = uid and s.purged_at is null),
    'children_attendance', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'date', a.session_date,
                              'status', a.status, 'reason', a.absent_reason)
                              || case when a.slot_id is null then '{}'::jsonb else jsonb_build_object('class_time', a.start_time || '–' || a.end_time) end order by a.session_date, s.child_first_name, a.start_time nulls first)
                              from private.attendance_all a join public.student s on s.id = a.student_id join public.batch x on x.id = a.batch_id
                             where s.parent_profile_id = uid and s.purged_at is null),
    'children_notices', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'kind', n.kind, 'from', n.date_from,
                           'to', n.date_to, 'reason', n.reason, 'sent', n.created_at, 'cancelled', n.cancelled_at) order by n.created_at)
                           from public.attendance_notice n join public.student s on s.id = n.student_id
                          where s.parent_profile_id = uid and s.purged_at is null),
    'children_fees', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'month', d.period,
                        'amount', d.amount, 'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at) order by d.period)
                        from public.due d join public.enrollment e on e.id = d.enrollment_id join public.student s on s.id = e.student_id
                        join public.batch x on x.id = e.batch_id
                       where s.parent_profile_id = uid and s.purged_at is null),
    'messages_to_me', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', m.kind, 'text', m.body, 'date', m.created_at) order by m.created_at)
                         from public.host_message_to mt join public.host_message m on m.id = mt.message_id
                         join public.business b on b.id = m.business_id where mt.parent_profile_id = uid),
    'tiffin', (select jsonb_agg(jsonb_build_object('page', b.name, 'plan', p.name, 'start', ts.start_on, 'end', ts.ends_on) order by ts.created_at)
                 from public.tiffin_subscriber ts join public.business b on b.id = ts.business_id join public.tiffin_plan p on p.id = ts.plan_id
                where ts.linked_profile_id = uid),
    'phones_for_alerts', (select jsonb_build_array(jsonb_build_object('devices', count(*)::int)) from public.push_subscription ps where ps.profile_id = uid),
    -- Hosts: their own pages and everything they keep on Aangan.
    'pages', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', b.type, 'category', b.category, 'status', b.status,
                'link_code', b.page_code, 'about', b.bio, 'upi', b.upi_id, 'fssai', b.fssai_no, 'created', b.created_at,
                'published', b.published_at, 'closed', b.closed_at) order by b.created_at)
                from public.business b where b.owner_id = uid),
    'classes', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'days', array_to_string(x.days, ', '),
                  'start', x.start_time, 'end', x.end_time, 'age_band', x.age_band, 'places', x.capacity, 'fee', x.fee_amount,
                  'fee_cycle', x.fee_cycle, 'active', x.active) order by b.created_at, x.created_at)
                  from public.batch x join public.business b on b.id = x.business_id where b.owner_id = uid),
    'students', (select jsonb_agg(jsonb_build_object('page', b.name, 'child', s.child_first_name, 'parent', s.parent_name,
                   'age_band', s.age_band, 'linked', s.consent_state, 'added', s.created_at, 'removed', s.purged_at) order by b.created_at, s.created_at)
                   from public.student s join public.business b on b.id = s.business_id where b.owner_id = uid),
    'attendance', (select jsonb_agg(jsonb_build_object('class', x.name, 'child', s.child_first_name, 'date', a.session_date,
                     'status', a.status) || case when a.slot_id is null then '{}'::jsonb else jsonb_build_object('class_time', a.start_time || '–' || a.end_time) end order by a.session_date, x.name, a.start_time nulls first)
                     from private.attendance_all a join public.batch x on x.id = a.batch_id join public.business b on b.id = x.business_id
                     join public.student s on s.id = a.student_id where b.owner_id = uid),
    'fees', (select jsonb_agg(jsonb_build_object('class', x.name, 'child', s.child_first_name, 'month', d.period, 'amount', d.amount,
               'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at) order by d.period, x.name)
               from public.due d join public.enrollment e on e.id = d.enrollment_id join public.batch x on x.id = e.batch_id
               join public.student s on s.id = e.student_id join public.business b on b.id = d.business_id where b.owner_id = uid),
    'menu', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', m.name, 'price', m.price_paise / 100.0, 'unit', m.unit,
               'on', m.is_on) order by b.created_at, m.sort)
               from public.menu_item m join public.business b on b.id = m.business_id where b.owner_id = uid),
    'catalogue', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', c.name, 'price', c.price_paise / 100.0, 'unit', c.unit,
                    'on', c.is_on) order by b.created_at, c.sort)
                    from public.catalog_item c join public.business b on b.id = c.business_id where b.owner_id = uid),
    'food_orders', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', o.customer_name, 'pickup', o.pickup_on,
                      'status', o.status, 'paid_by', o.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.food_order_line l where l.order_id = o.id))
                      order by o.pickup_on)
                      from public.food_order o join public.business b on b.id = o.business_id where b.owner_id = uid),
    'jobs', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', j.customer_name, 'date', j.job_on, 'status', j.status,
               'paid_by', j.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.catalog_job_line l where l.job_id = j.id))
               order by j.job_on)
               from public.catalog_job j join public.business b on b.id = j.business_id where b.owner_id = uid),
    'tiffin_customers', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'plan', p.name,
                           'start', ts.start_on, 'end', ts.ends_on) order by ts.created_at)
                           from public.tiffin_subscriber ts join public.business b on b.id = ts.business_id
                           join public.tiffin_plan p on p.id = ts.plan_id where b.owner_id = uid),
    'messages_sent', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', m.kind, 'text', m.body, 'date', m.created_at) order by m.created_at)
                        from public.host_message m join public.business b on b.id = m.business_id where b.owner_id = uid),
    -- S-IA build: the host's tool switches (today's 3 in profile_feature + the new groups in host_tool).
    'tools', (select jsonb_agg(jsonb_build_object('tool', w.tool, 'on', w.enabled, 'changed', w.updated_at) order by w.updated_at, w.tool)
                from (select case f.feature when 'discounts' then 'Discounts' when 'fee_types' then 'Per-class and one-time fees'
                             else 'Poster and QR code' end as tool, f.enabled, f.updated_at
                        from public.profile_feature f where f.profile_id = uid and f.feature <> 'nudge'
                      union all
                      select case h.tool when 'levels_badges' then 'Levels & badges' when 'families_campaigns' then 'Families list & campaigns'
                             when 'scheduling' then 'Scheduling' else 'Events' end, h.enabled, h.updated_at
                        from public.host_tool h where h.profile_id = uid) w)
  ) into out;

  insert into public.audit_log (actor_id, actor_kind, action, target, n) values (uid, 'user', 'data.exported', 'profile:' || uid::text, 1);
  perform private.count_event('data_exported');
  return out;
end;
$function$;

-- Updates: every "present"; t2–t3 = a second class's time (S13c).
CREATE OR REPLACE FUNCTION private.update_items(p_uid uuid)
 RETURNS TABLE(k text, at timestamp with time zone, e uuid, child text, class text, d date, t1 text, t2 text, t3 text, t4 text, body text, ref uuid, read boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with mine as (
    select e.id as eid, e.batch_id, s.child_first_name as child, x.name as class
      from public.student s
      join public.enrollment e on e.student_id = s.id and e.status in ('trial', 'active')
      join public.batch x on x.id = e.batch_id and x.active
     where p_uid is not null and s.parent_profile_id = p_uid and s.consent_state = 'parent_confirmed' and s.purged_at is null
  )
  select 'present', a.marked_at, m.eid, m.child, m.class, a.session_date,
         to_char(a.marked_at at time zone 'Asia/Kolkata', 'HH24:MI'), a.start_time, a.end_time, null, null::text, null::uuid, false
    from mine m join private.attendance_all a on a.enrollment_id = m.eid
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
$function$;

-- Take-back: second-class marks and chosen lists go too (S13c).
CREATE OR REPLACE FUNCTION private.child_remove(p_student uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.student;
begin
  select * into s from public.student x where x.id = p_student and x.purged_at is null for update;
  if not found then return false; end if;
  delete from public.roster_invite k where k.student_id = s.id;
  delete from public.attendance a where a.student_id = s.id;
  delete from public.attendance_extra a where a.student_id = s.id;
  delete from public.extra_slot_student p using public.enrollment e where p.enrollment_id = e.id and e.student_id = s.id; -- S13c
  delete from public.attendance_notice a where a.student_id = s.id;
  delete from public.enrollment_days d using public.enrollment e where d.enrollment_id = e.id and e.student_id = s.id;
  delete from public.host_message_to m using public.enrollment e where m.enrollment_id = e.id and e.student_id = s.id;
  update public.trial_request t
     set child_first_name = null,
         status = case when t.status in ('requested', 'accepted') then 'cancelled' else t.status end,
         decided_at = case when t.status in ('requested', 'accepted') then now() else t.decided_at end
   where t.child_student_id = s.id;
  update public.enrollment e set status = 'left', left_on = private.india_today()
   where e.student_id = s.id and e.status <> 'left';
  -- The stub stays (purged, no name or phone). Its fee rows stay on the host's Fees as "Removed student" (Q3):
  -- fees_month lists a purged student's dues while the enrolment left in the last 90 days.
  update public.student x
     set parent_phone = null, parent_name = null, child_first_name = null, parent_profile_id = null, purged_at = now()
   where x.id = s.id;
  -- The host learns that "a parent removed a child's details" from this row (count only, never a name).
  perform private.audit_count(p_actor, 'child.removed_by_parent', 'business:' || s.business_id::text, 1);
  perform private.count_event('child_removed');
  return true;
end;
$function$;

-- 90-day clean-up: same two tables (S13c); the audit count covers both kinds of marks.
CREATE OR REPLACE FUNCTION public.system_purge_left_students()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  delete from public.attendance_extra a where a.student_id = any(ids);
  get diagnostics nn = row_count;
  na := na + nn;
  delete from public.extra_slot_student p using public.enrollment e where p.enrollment_id = e.id and e.student_id = any(ids); -- S13c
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
$function$;

-- Nightly: slots 30 days after their date, only when no mark points to them (S13c).
CREATE OR REPLACE FUNCTION public.system_purge_messages()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n int;
  c int;
begin
  delete from public.host_message m where m.created_at < now() - interval '90 days';
  get diagnostics n = row_count;
  delete from public.batch_cancel k where k.session_date < private.india_today() - 30;
  get diagnostics c = row_count;
  delete from public.batch_extra_slot k where k.session_date < private.india_today() - 30
     and not exists (select 1 from public.attendance_extra a where a.slot_id = k.id); -- S13c
  if n > 0 then perform private.audit_count(null, 'message.purged', null, n); end if;
  if c > 0 then perform private.audit_count(null, 'cancel.purged', null, c); end if;
  return n;
end;
$function$;

-- A parent's reason on an absence in either class (S13c).
CREATE OR REPLACE FUNCTION public.attendance_parent_reason(p_attendance uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  a record;
  c record;
begin
  select * into a from private.attendance_all x where x.id = p_attendance;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into c from private.my_child(a.enrollment_id);
  if p_reason is not null and p_reason not in ('sick', 'travel', 'other') then raise exception 'bad reason' using errcode = '22023'; end if;
  if a.status <> 'absent' then raise exception 'not absent' using errcode = '22023'; end if;
  if a.session_date < private.india_today() - 30 then raise exception 'too old' using errcode = '22023'; end if;
  if a.reason_by = 'host' then raise exception 'host reason' using errcode = '42501'; end if;
  update public.attendance
     set absent_reason = p_reason, reason_by = case when p_reason is null then null else 'parent' end
   where id = a.id;
  update public.attendance_extra
     set absent_reason = p_reason, reason_by = case when p_reason is null then null else 'parent' end
   where id = a.id; -- S13c: the id is in one of the two tables
  return jsonb_build_object('ok', true, 'reason', p_reason);
end;
$function$;

-- Class cancelled: the normal class only; says which second classes are still on (S13c).
CREATE OR REPLACE FUNCTION public.batch_cancel_set(p_batch uuid, p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      return jsonb_build_object('ok', true, 'date', p_date, 'extra_removed', true,
        'slots', (select coalesce(jsonb_agg(jsonb_build_object('start', k.start_time, 'end', k.end_time, 'picked', k.picked_only) order by k.start_time), '[]'::jsonb)
                        from public.batch_extra_slot k where k.batch_id = x.id and k.session_date = p_date));
    end if;
  end if;
  if not (extract(isodow from p_date)::int = any(x.days)) then raise exception 'not a class day' using errcode = '22023'; end if;
  delete from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date;
  insert into public.batch_cancel (batch_id, session_date, created_by) values (x.id, p_date, (select auth.uid()))
  on conflict (batch_id, session_date) do nothing;
  perform private.audit_count((select auth.uid()), 'batch.cancelled', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'date', p_date, 'extra_removed', was_extra,
    'slots', (select coalesce(jsonb_agg(jsonb_build_object('start', k.start_time, 'end', k.end_time, 'picked', k.picked_only) order by k.start_time), '[]'::jsonb)
                        from public.batch_extra_slot k where k.batch_id = x.id and k.session_date = p_date));
end;
$function$;

-- Holiday: that period's unmarked slots go too; 'slots' = how many (S13c).
CREATE OR REPLACE FUNCTION public.batch_holiday_set(p_business uuid, p_batch uuid, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b public.business := private.my_class_business(p_business);
  uid uuid := (select auth.uid());
  today date := private.india_today();
  n int := 0;
  k int;
  gone int;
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
  with del as (
    delete from public.batch_extra_slot s using public.batch x
     where x.id = s.batch_id and x.business_id = b.id and x.active and (p_batch is null or x.id = p_batch)
       and s.session_date between p_from and p_to
       and not exists (select 1 from public.attendance_extra a where a.slot_id = s.id)
    returning s.id)
  select count(*)::int into gone from del;
  if n > 0 then perform private.audit_count(uid, 'batch.holiday', 'business:' || b.id::text, n); end if;
  return jsonb_build_object('ok', true, 'days', n, 'batches', coalesce(k, 0)) || case when gone > 0 then jsonb_build_object('slots', gone) else '{}'::jsonb end;
end;
$function$;

-- The normal extra class may not overlap a slot that day (S13c).
CREATE OR REPLACE FUNCTION public.host_extra_session_create(p_batch uuid, p_date date, p_start text, p_end text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'bad date' using errcode = '22023'; end if;
  if p_start is null or p_end is null or p_start !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end !~ '^([01]\d|2[0-3]):[0-5]\d$'
     or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if private.is_extra(x.id, p_date)
     or (extract(isodow from p_date)::int = any(x.days) and not private.is_cancelled(x.id, p_date)) then
    raise exception 'already a class' using errcode = '23505';
  end if;
  if exists (select 1 from public.batch_extra_slot s where s.batch_id = x.id and s.session_date = p_date
                and p_start < s.end_time and s.start_time < p_end) then
    raise exception 'overlaps' using errcode = '23P01';
  end if;
  delete from public.batch_cancel c where c.batch_id = x.id and c.session_date = p_date;
  delete from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date;
  insert into public.batch_extra_session (batch_id, session_date, start_time, end_time, created_by)
  values (x.id, p_date, p_start, p_end, uid) returning id into nid;
  perform private.audit_count(uid, 'batch.extra_added', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'id', nid, 'date', p_date, 'start', p_start, 'end', p_end);
end;
$function$;

-- + 'slots': that date's second classes with their own counts (S13c).
CREATE OR REPLACE FUNCTION public.attendance_batches(p_business uuid, p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
             'slots', coalesce((
               select jsonb_agg(jsonb_build_object('id', k.id, 'start', k.start_time, 'end', k.end_time, 'n', private.slot_nth(k.id), 'picked', k.picked_only,
                                                   'expected', q.expected, 'present', q.present, 'absent', q.absent) order by k.start_time)
                 from public.batch_extra_slot k
                cross join lateral (
                  select count(*)::int as expected,
                         count(*) filter (where ax.status = 'present')::int as present,
                         count(*) filter (where ax.status = 'absent')::int as absent
                    from private.slot_students(k.id) ss
                    left join public.attendance_extra ax on ax.slot_id = k.id and ax.enrollment_id = ss.enrollment_id) q
                where k.batch_id = x.id and k.session_date = p_date), '[]'::jsonb),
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
$function$;

-- + 'slots' (next two weeks) and second-class rows, each with its time (S13c). Unmarked ones show until they are cleaned up.
CREATE OR REPLACE FUNCTION public.my_attendance(p_enrollment uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'slots', coalesce((select jsonb_agg(jsonb_build_object('date', k.session_date, 'start', k.start_time, 'end', k.end_time,
                                                           'n', private.slot_nth(k.id, c.enrollment_id)) order by k.session_date, k.start_time)
                         from public.batch_extra_slot k
                        where k.batch_id = x.id and k.session_date between today and today + 14
                          and private.in_slot(k.id, c.enrollment_id)), '[]'::jsonb),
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
      select jsonb_agg(r.j order by r.day desc, r.start desc nulls last) from (
        select d.day, null::text as start,
               jsonb_build_object('date', d.day, 'id', a.id, 'status', a.status, 'reason', a.absent_reason,
                                  'reason_by', a.reason_by, 'makeup', coalesce(a.is_makeup, false), 'leave', lv.on_leave)
               || case when tw.two then jsonb_build_object('start', private.batch_start_on(x.id, d.day), 'end', private.batch_end_on(x.id, d.day)) else '{}'::jsonb end as j
          from generate_series(today - 89, today, interval '1 day') g(dt)
         cross join lateral (select g.dt::date as day) d
         cross join lateral (select exists (select 1 from public.attendance_notice n
                                             where n.enrollment_id = c.enrollment_id and n.kind = 'leave'
                                               and n.cancelled_at is null and d.day between n.date_from and n.date_to) as on_leave) lv
         -- Two classes that day for this child: both lines carry their time.
         cross join lateral (select exists (select 1 from public.batch_extra_slot k where k.batch_id = x.id and k.session_date = d.day
                                               and private.in_slot(k.id, c.enrollment_id)) as two) tw
          left join public.attendance a on a.enrollment_id = c.enrollment_id and a.session_date = d.day
         where (a.is_makeup is true) or private.on_their_day(c.enrollment_id, d.day)
        union all
        select k.session_date, k.start_time,
               jsonb_build_object('date', k.session_date, 'id', a.id, 'status', a.status, 'reason', a.absent_reason,
                                  'reason_by', a.reason_by, 'makeup', false, 'start', k.start_time, 'end', k.end_time, 'slot', k.id,
                                  'n', private.slot_nth(k.id, c.enrollment_id),
                                  'leave', exists (select 1 from public.attendance_notice n
                                                    where n.enrollment_id = c.enrollment_id and n.kind = 'leave'
                                                      and n.cancelled_at is null and k.session_date between n.date_from and n.date_to))
          from public.batch_extra_slot k
          left join public.attendance_extra a on a.slot_id = k.id and a.enrollment_id = c.enrollment_id
         where k.batch_id = x.id and k.session_date between today - 89 and today
           and (a.id is not null or private.in_slot(k.id, c.enrollment_id))) r), '[]'::jsonb),
    'makeups_month', (select count(*)::int from public.attendance a
                       where a.enrollment_id = c.enrollment_id and a.is_makeup
                         and a.session_date >= date_trunc('month', today)::date and a.session_date <= today));
end;
$function$;

-- "Absent" only follows a "present" alert that came from this class, not from a second class (S13c).
CREATE OR REPLACE FUNCTION public.system_push_attendance(p_actor uuid, p_batch uuid, p_date date, p_enrollments uuid[])
 RETURNS TABLE(profile_id uuid, kind text, enrollment_id uuid, child text, class text, marked_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    elsif r.status = 'absent' and reach and not private.is_extra(p_batch, p_date) and exists (select 1 from private.push_log l where l.key = 'present:' || r.eid || ':' || p_date)
          and not exists (select 1 from private.push_log l where l.key = 'slot:' || r.eid || ':' || p_date) then
      insert into private.push_log (key) values ('absent:' || r.eid || ':' || p_date) on conflict do nothing;
      get diagnostics n = row_count;
      if n = 1 then
        profile_id := r.pid; kind := 'absent'; enrollment_id := r.eid; child := r.child; class := r.class; marked_at := r.marked_at;
        return next;
      end if;
    end if;
  end loop;
end;
$function$;
