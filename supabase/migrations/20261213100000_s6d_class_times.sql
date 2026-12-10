-- S6d · Class time changes (Aditya, 10 Dec 2026; split from S6c). Both kinds:
--   (a) one date only — "this Thursday at 5 PM instead of 6:30": public.batch_time_change (one row per batch + date).
--       Today, Mark attendance, the parent's class screen and the notice windows follow that date's time.
--   (b) a different time on some weekdays, permanently — batch.day_times {"4": ["18:30", "19:30"], …} (ISO weekday →
--       [start, end]); only days that differ from the batch's own time are kept. Shown wherever the batch's time is.
-- A class's time on a date = the one-date change, else that weekday's time, else the batch's time
-- (private.batch_start_on / batch_end_on). Backward compatible: Production keeps reading start_time / end_time.

-- ---------------------------------------------------------------------------
-- 1. Data
-- ---------------------------------------------------------------------------
alter table public.batch add column day_times jsonb
  constraint day_times_object check (day_times is null or jsonb_typeof(day_times) = 'object');

create table public.batch_time_change (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  session_date date not null,
  start_time text not null check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text not null check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint ends_after_start check (end_time > start_time),
  unique (batch_id, session_date)
);
alter table public.batch_time_change enable row level security;
revoke all on public.batch_time_change from anon, authenticated, service_role;
grant select on public.batch_time_change to authenticated;
-- The host who owns the batch reads its changes; writes only through the functions below; parents read them through
-- my_attendance(); anyone else nothing.
create policy "owner reads own batch time changes" on public.batch_time_change
  for select to authenticated using ((select public.roster_i_own_batch(batch_id)));

-- ---------------------------------------------------------------------------
-- 2. A class's time on a date
-- ---------------------------------------------------------------------------
create or replace function private.usual_start(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(x.day_times -> (extract(isodow from p_date)::int)::text ->> 0, x.start_time) from public.batch x where x.id = p_batch
$$;
create or replace function private.usual_end(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(x.day_times -> (extract(isodow from p_date)::int)::text ->> 1, x.end_time) from public.batch x where x.id = p_batch
$$;
create or replace function private.batch_start_on(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select t.start_time from public.batch_time_change t where t.batch_id = p_batch and t.session_date = p_date),
                  private.usual_start(p_batch, p_date))
$$;
create or replace function private.batch_end_on(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select t.end_time from public.batch_time_change t where t.batch_id = p_batch and t.session_date = p_date),
                  private.usual_end(p_batch, p_date))
$$;
revoke execute on function private.usual_start(uuid, date), private.usual_end(uuid, date),
  private.batch_start_on(uuid, date), private.batch_end_on(uuid, date) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Host: a different time on some weekdays (b)
-- ---------------------------------------------------------------------------
-- p = {"4": ["18:30", "19:30"], …}: keys must be the batch's own days; a day equal to the batch's time is dropped;
-- {} clears it.
create or replace function public.batch_set_day_times(p_batch uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  k text;
  v jsonb;
  clean jsonb := '{}'::jsonb;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'bad times' using errcode = '22023'; end if;
  for k, v in select * from jsonb_each(p) loop
    if k !~ '^[1-7]$' or not (k::int = any(x.days)) then raise exception 'not a batch day' using errcode = '22023'; end if;
    if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) <> 2
       or (v ->> 0) !~ '^([01]\d|2[0-3]):[0-5]\d$' or (v ->> 1) !~ '^([01]\d|2[0-3]):[0-5]\d$' or (v ->> 1) <= (v ->> 0) then
      raise exception 'bad times' using errcode = '22023';
    end if;
    if (v ->> 0) <> x.start_time or (v ->> 1) <> x.end_time then clean := clean || jsonb_build_object(k, v); end if;
  end loop;
  update public.batch set day_times = case when clean = '{}'::jsonb then null else clean end where id = x.id;
  return jsonb_build_object('ok', true, 'day_times', case when clean = '{}'::jsonb then null else clean end);
end;
$$;
revoke execute on function public.batch_set_day_times(uuid, jsonb) from public, anon;
grant execute on function public.batch_set_day_times(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Host: one date only (a)
-- ---------------------------------------------------------------------------
-- A class day of this batch, today … today + 60. The same time as usual removes the change.
create or replace function public.batch_time_change_set(p_batch uuid, p_date date, p_start text, p_end text)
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
  if coalesce(p_start, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(p_end, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if p_start = private.usual_start(x.id, p_date) and p_end = private.usual_end(x.id, p_date) then
    delete from public.batch_time_change where batch_id = x.id and session_date = p_date;
    return jsonb_build_object('ok', true, 'removed', true);
  end if;
  insert into public.batch_time_change (batch_id, session_date, start_time, end_time, created_by)
  values (x.id, p_date, p_start, p_end, (select auth.uid()))
  on conflict (batch_id, session_date) do update set start_time = excluded.start_time, end_time = excluded.end_time,
    created_by = excluded.created_by, created_at = now();
  return jsonb_build_object('ok', true, 'usual_start', private.usual_start(x.id, p_date), 'usual_end', private.usual_end(x.id, p_date));
end;
$$;
revoke execute on function public.batch_time_change_set(uuid, date, text, text) from public, anon;
grant execute on function public.batch_time_change_set(uuid, date, text, text) to authenticated;

create or replace function public.batch_time_change_remove(p_batch uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
begin
  delete from public.batch_time_change where batch_id = x.id and session_date = p_date;
end;
$$;
revoke execute on function public.batch_time_change_remove(uuid, date) from public, anon;
grant execute on function public.batch_time_change_remove(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Everything that reads a class's time on a date now follows the change (bodies otherwise as in S6b).
-- ---------------------------------------------------------------------------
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
    if private.clock() >= private.class_at(today, private.batch_end_on(x.id, today)) then raise exception 'class is over' using errcode = '22023'; end if;
    if p_kind = 'late' and private.clock() < private.class_at(today, private.batch_start_on(x.id, today)) - interval '2 hours' then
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
  first_open date;  -- the first day whose class hasn't passed
begin
  select * into n from public.attendance_notice a where a.id = p_id and a.cancelled_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into c from private.my_child(n.enrollment_id);
  select * into x from public.batch b where b.id = n.batch_id;
  if n.kind in ('late', 'absent') then
    if private.clock() >= private.class_at(n.date_from, private.batch_end_on(x.id, n.date_from)) then raise exception 'class is over' using errcode = '22023'; end if;
    update public.attendance_notice set cancelled_at = now() where id = n.id;
  else
    first_open := case when private.on_their_day(n.enrollment_id, today)
                            and private.clock() >= private.class_at(today, private.batch_end_on(x.id, today))
                       then today + 1 else today end;
    if n.date_to < first_open then raise exception 'already passed' using errcode = '22023'; end if;
    if n.date_from >= first_open then
      update public.attendance_notice set cancelled_at = now() where id = n.id;
    else
      update public.attendance_notice set date_to = first_open - 1 where id = n.id;
    end if;
  end if;
  perform private.audit_count((select auth.uid()), 'notice.cancelled', 'business:' || n.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.notice_cancel(uuid) from public, anon;
grant execute on function public.notice_cancel(uuid) to authenticated;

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
             'batch', x.id, 'batch_name', x.name, 'start', private.batch_start_on(x.id, greatest(n.date_from, p_from)),
             'child', s.child_first_name, 'parent', s.parent_name, 'tail', right(s.parent_phone, 4))
           order by greatest(n.date_from, p_from), private.batch_start_on(x.id, greatest(n.date_from, p_from)), lower(coalesce(s.child_first_name, s.parent_name, '~')), n.kind)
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
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if p_date > private.india_today() or p_date < private.india_today() - 30 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'batch', jsonb_build_object('id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', private.batch_start_on(x.id, p_date), 'end', private.batch_end_on(x.id, p_date),
                                'changed', exists (select 1 from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date),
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

-- Public page: batches carry their weekday times (b).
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
               'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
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

-- My activities: the card shows the weekday times (b). New column → drop and create.
drop function public.my_classes();
create or replace function public.my_classes()
returns table (
  enrollment_id uuid, status text, joined_on date, left_on date, child_first_name text, age_band text,
  batch_name text, days int[], start_time text, end_time text, batch_active boolean,
  business_name text, host_first_name text, page_code text, day_times jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.status, e.joined_on, e.left_on, s.child_first_name, s.age_band,
         x.name, x.days, x.start_time, x.end_time, x.active,
         b.name, (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
         case when b.status = 'live' then b.page_code end,
         x.day_times
    from public.student s
    join public.enrollment e on e.student_id = s.id
    join public.batch x on x.id = e.batch_id
    join public.business b on b.id = s.business_id
   where s.parent_profile_id = (select auth.uid()) and s.purged_at is null
   order by e.status = 'left', b.name, x.start_time, s.child_first_name nulls last
$$;
revoke execute on function public.my_classes() from public, anon;
grant execute on function public.my_classes() to authenticated;
