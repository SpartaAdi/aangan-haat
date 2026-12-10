-- S7 · Fees + UPI + ledger (Aditya: build S6c → S6d → S7 back-to-back, 10 Dec 2026).
--   * Dues are made per month, when the host's Fees screen or the parent's class screen is opened (idempotent):
--       monthly    → one due per month the student was active in (not trial), the batch fee — or the fee for the
--                    student's days a week (batch.fee_by_days) — with the student's discount on top;
--       per_session→ fee × classes marked present that month (only once at least one is marked);
--       one_time   → one due, in the month the student joined.
--     An unpaid due follows the fee / discount / attendance each time it is opened; a paid or waived due is frozen.
--   * Platform never touches money: the parent pays the host's own UPI ID by deep link, then taps "I've paid";
--     the host confirms, or marks paid herself (cash / UPI / other), or waives. Undo puts it back to unpaid.
--   * public.due: RLS on, every privilege revoked, no policies — reads and writes only through these functions.
--     The owner host sees her own business's dues; a linked parent sees only their own child's.
--   * Nothing here reaches public pages, seats or analytics. Export writes audit_log (counts only).
-- Backward compatible: adds a table, two columns and functions; replaces nothing Production calls.

-- ---------------------------------------------------------------------------
-- 1. Fee by days a week (monthly batches) + the table
-- ---------------------------------------------------------------------------
alter table public.batch add column fee_by_days jsonb
  constraint fee_by_days_object check (fee_by_days is null or jsonb_typeof(fee_by_days) = 'object');

create table public.due (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  period date not null check (extract(day from period) = 1),
  base int not null check (base >= 0),
  amount int not null check (amount >= 0),
  discount_pct int,
  discount_off int,
  discount_reason text,
  sessions int check (sessions is null or sessions >= 0),
  status text not null default 'due' check (status in ('due', 'paid', 'waived')),
  paid_method text check (paid_method is null or paid_method in ('upi', 'cash', 'other')),
  parent_said_at timestamptz,
  marked_by uuid references public.profile (id) on delete set null,
  marked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint paid_has_method check ((status = 'paid') = (paid_method is not null)),
  unique (enrollment_id, period)
);
create index due_business_period on public.due (business_id, period);
alter table public.due enable row level security;
revoke all on public.due from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------
-- The month's fee for one enrolment: (base, amount, sessions), or no row when nothing is due.
create or replace function private.fee_for(p_enrollment uuid, p_month date)
returns table (base int, amount int, sessions int)
language plpgsql
stable
security definer
set search_path = ''
as $$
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
    select count(*) into n from public.attendance a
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
$$;
revoke execute on function private.fee_for(uuid, date) from public, anon, authenticated, service_role;

-- Make / refresh the month's dues (one business, or one enrolment). Paid and waived dues never change.
create or replace function private.sync_dues(p_business uuid, p_month date, p_enrollment uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  f record;
begin
  for r in
    select e.id, e.discount_pct, e.discount_off, e.discount_reason
      from public.enrollment e
      join public.batch x on x.id = e.batch_id
      join public.student s on s.id = e.student_id
     where x.business_id = p_business and s.purged_at is null
       and (p_enrollment is null or e.id = p_enrollment)
  loop
    select * into f from private.fee_for(r.id, p_month);
    if f.base is null then
      delete from public.due d where d.enrollment_id = r.id and d.period = p_month and d.status = 'due' and d.parent_said_at is null;
      continue;
    end if;
    insert into public.due (business_id, enrollment_id, period, base, amount, discount_pct, discount_off, discount_reason, sessions)
    values (p_business, r.id, p_month, f.base, f.amount, r.discount_pct, r.discount_off, r.discount_reason, f.sessions)
    on conflict (enrollment_id, period) do update
      set base = excluded.base, amount = excluded.amount, discount_pct = excluded.discount_pct,
          discount_off = excluded.discount_off, discount_reason = excluded.discount_reason, sessions = excluded.sessions
      where public.due.status = 'due';
  end loop;
end;
$$;
revoke execute on function private.sync_dues(uuid, date, uuid) from public, anon, authenticated, service_role;

-- A month the Fees screen may open: this month back to 12 months ago (India time).
create or replace function private.fee_month(p_month date)
returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  this_month date := date_trunc('month', private.india_today())::date;
  m date := date_trunc('month', coalesce(p_month, this_month))::date;
begin
  if m > this_month or m < (this_month - interval '12 months')::date then raise exception 'bad month' using errcode = '22023'; end if;
  return m;
end;
$$;
revoke execute on function private.fee_month(date) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Host
-- ---------------------------------------------------------------------------
-- The host's own UPI ID (NPCI handle@bank). null clears it.
create or replace function public.business_set_upi(p_business uuid, p_upi text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  v text := nullif(btrim(coalesce(p_upi, '')), '');
begin
  -- Same rule as isValidVpa (src/lib/rules/links.ts); Postgres caps {m,n} at 255, so the length is checked apart.
  if v is not null and (char_length(v) > 320 or v !~ '^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,63}$') then
    raise exception 'bad upi' using errcode = '22023';
  end if;
  update public.business set upi_id = v where id = b.id;
end;
$$;
revoke execute on function public.business_set_upi(uuid, text) from public, anon;
grant execute on function public.business_set_upi(uuid, text) to authenticated;

-- Fee by days a week: {"2": 1000, "3": 1300}. Keys 1 … the batch's number of days; ₹1 … ₹1,00,000. {} clears.
create or replace function public.batch_set_fee_by_days(p_batch uuid, p jsonb)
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
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'bad fees' using errcode = '22023'; end if;
  for k, v in select * from jsonb_each(p) loop
    if k !~ '^[1-7]$' or k::int > cardinality(x.days) or jsonb_typeof(v) <> 'number'
       or (v #>> '{}') !~ '^\d+$' or (v #>> '{}')::int not between 1 and 100000 then
      raise exception 'bad fees' using errcode = '22023';
    end if;
    if (v #>> '{}')::int <> x.fee_amount then clean := clean || jsonb_build_object(k, (v #>> '{}')::int); end if;
  end loop;
  update public.batch set fee_by_days = case when clean = '{}'::jsonb then null else clean end where id = x.id;
  return jsonb_build_object('ok', true, 'fee_by_days', case when clean = '{}'::jsonb then null else clean end);
end;
$$;
revoke execute on function public.batch_set_fee_by_days(uuid, jsonb) from public, anon;
grant execute on function public.batch_set_fee_by_days(uuid, jsonb) to authenticated;

-- One month's ledger for the host (makes / refreshes the dues first).
create or replace function public.fees_month(p_business uuid, p_month date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  m date := private.fee_month(p_month);
begin
  perform private.sync_dues(b.id, m);
  return jsonb_build_object(
    'month', m,
    'upi', b.upi_id,
    'collected', coalesce((select sum(d.amount) from public.due d where d.business_id = b.id and d.period = m and d.status = 'paid'), 0),
    'pending', coalesce((select sum(d.amount) from public.due d where d.business_id = b.id and d.period = m and d.status = 'due'), 0),
    'waived', coalesce((select sum(d.amount) from public.due d where d.business_id = b.id and d.period = m and d.status = 'waived'), 0),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'enrollment', d.enrollment_id, 'batch', x.name, 'cycle', x.fee_cycle,
               'child', s.child_first_name, 'parent', s.parent_name, 'phone', s.parent_phone, 'age_band', s.age_band,
               'base', d.base, 'amount', d.amount, 'pct', d.discount_pct, 'off', d.discount_off, 'reason', d.discount_reason,
               'sessions', d.sessions, 'status', d.status, 'method', d.paid_method, 'parent_said_at', d.parent_said_at,
               'marked_at', d.marked_at, 'left', e.status = 'left')
             order by (d.status = 'due' and d.parent_said_at is not null) desc, d.status = 'due' desc, x.start_time, x.name,
                      s.child_first_name nulls last, s.parent_name nulls last)
        from public.due d
        join public.enrollment e on e.id = d.enrollment_id
        join public.batch x on x.id = e.batch_id
        join public.student s on s.id = e.student_id
       where d.business_id = b.id and d.period = m and s.purged_at is null), '[]'::jsonb));
end;
$$;
revoke execute on function public.fees_month(uuid, date) from public, anon;
grant execute on function public.fees_month(uuid, date) to authenticated;

-- Host marks a due: paid (upi / cash / other), waived, or back to unpaid.
create or replace function public.due_mark(p_due uuid, p_status text, p_method text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.due;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into d from public.due x where x.id = p_due
     and exists (select 1 from public.business b where b.id = x.business_id and b.owner_id = uid)
     for update;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if p_status not in ('paid', 'waived', 'due') or (p_status = 'paid') <> (p_method is not null)
     or (p_method is not null and p_method not in ('upi', 'cash', 'other')) then
    raise exception 'bad mark' using errcode = '22023';
  end if;
  update public.due set status = p_status, paid_method = p_method,
         parent_said_at = case when p_status = 'due' then null else parent_said_at end,
         marked_by = case when p_status = 'due' then null else uid end,
         marked_at = case when p_status = 'due' then null else now() end
   where id = d.id;
  -- Back to unpaid: the amount follows the fee again.
  if p_status = 'due' then perform private.sync_dues(d.business_id, d.period, d.enrollment_id); end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.due_mark(uuid, text, text) from public, anon;
grant execute on function public.due_mark(uuid, text, text) to authenticated;

-- Export (Excel): one month's ledger rows; audit_log keeps the count only. 30 a day per account.
create or replace function public.fees_export(p_business uuid, p_month date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r jsonb;
begin
  r := public.fees_month(p_business, p_month);
  if not public.rate_limit_hit('fees_export', md5(uid::text), 30, 86400) then
    raise exception 'too many today' using errcode = '54000';
  end if;
  perform private.audit_count(uid, 'fees.exported', 'business:' || p_business::text, jsonb_array_length(r -> 'rows'));
  return r;
end;
$$;
revoke execute on function public.fees_export(uuid, date) from public, anon;
grant execute on function public.fees_export(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Parent (own linked child only)
-- ---------------------------------------------------------------------------
-- This month's due and any unpaid one from the last 12 months, plus the host's UPI ID and first name.
create or replace function public.my_fees(p_enrollment uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  b public.business;
  m date := date_trunc('month', private.india_today())::date;
begin
  select * into c from private.my_child(p_enrollment);
  select * into b from public.business where id = c.business_id;
  perform private.sync_dues(b.id, m, c.enrollment_id);
  return jsonb_build_object(
    'upi', b.upi_id,
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'period', d.period, 'base', d.base, 'amount', d.amount, 'pct', d.discount_pct, 'off', d.discount_off,
               'reason', d.discount_reason, 'sessions', d.sessions, 'status', d.status, 'method', d.paid_method,
               'parent_said_at', d.parent_said_at, 'marked_at', d.marked_at)
             order by d.period desc)
        from public.due d
       where d.enrollment_id = c.enrollment_id
         and (d.period = m or (d.status = 'due' and d.period >= (m - interval '12 months')::date))), '[]'::jsonb));
end;
$$;
revoke execute on function public.my_fees(uuid) from public, anon;
grant execute on function public.my_fees(uuid) to authenticated;

-- "I've paid" (or undo). Only an unpaid due of the parent's own child.
create or replace function public.due_parent_paid(p_due uuid, p_said boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.due;
begin
  select * into d from public.due where id = p_due for update;
  if not found then raise exception 'not your child' using errcode = '42501'; end if;
  perform private.my_child(d.enrollment_id);
  if d.status <> 'due' then return jsonb_build_object('ok', false, 'problem', 'settled'); end if;
  update public.due set parent_said_at = case when p_said then now() end where id = d.id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.due_parent_paid(uuid, boolean) from public, anon;
grant execute on function public.due_parent_paid(uuid, boolean) to authenticated;
