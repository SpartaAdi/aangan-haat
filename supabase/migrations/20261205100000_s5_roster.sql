-- S5 · Batches + roster (classes). ARCHITECTURE.md §1 (mobile match), §3 (batch / student / enrollment), §4 (RLS).
-- Rules:
--   * batch / student / enrollment: RLS on, default deny. The business owner reads her own rows; a linked parent
--     reads only her own student rows, their enrollments and those batches. Nobody else, logged-out never.
--     No INSERT / UPDATE / DELETE grants: every write goes through the functions below (owner checked first).
--   * Phones are stored as 10 digits (6–9 first). Nothing about a child except first name (optional) + age band.
--   * New rows: consent_state = host_only. A parent links ONLY when her confirmed mobile equals parent_phone
--     (roster_invite_accept). Then every row of that business with that phone → parent_confirmed.
--   * Invite links: 24 random bytes, only the SHA-256 is stored, 30 days, single use, a new link kills the old one,
--     5 non-matching tries lock the link. Before sign-in a link reveals only the business name + host first name.
--   * Seats left = capacity − (trial + active), computed, never stored. Public pages show it, never below 0.
--   * Discounts: discount_pct (5/10/15/20) or discount_off (₹) + an optional reason. The final fee is computed when
--     read (public.fee_after_discount + src/lib/roster/discount.ts, same cases in both tests). Host-only until S7.
--   * Archiving a batch marks its trial/active students as left today (same transaction).
--   * Retention: 90 days after the last left_on, with no trial/active enrollment left in the business, the phone,
--     parent name and child first name are deleted; an anonymous stub keeps counts (daily job, one audit row per run).
--   * Rate limits: ≤ 60 rows per paste, ≤ 200 new students a day per business, ≤ 300 students per business
--     (not counting purged stubs), ≤ 100 invite links a day per host, ≤ 10 invite tries an hour per account.

-- ---------------------------------------------------------------------------
-- 0. Helpers. audit_log learns a count column (counts only, never names or phones).
-- ---------------------------------------------------------------------------
alter table public.audit_log add column n int check (n is null or n >= 0);

create or replace function private.audit_count(p_actor uuid, p_action text, p_target text, p_n int)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, actor_kind, action, target, n)
  values (p_actor, case when p_actor is null then 'system' else 'user' end, p_action, p_target, p_n);
$$;
revoke execute on function private.audit_count(uuid, text, text, int) from public, anon, authenticated, service_role;

create or replace function private.india_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- Final fee after a per-student discount (rupees, rounded to the nearest rupee, never below 0).
create or replace function public.fee_after_discount(p_fee int, p_pct int, p_off int)
returns int
language sql
immutable
set search_path = ''
as $$
  select case
    when p_fee is null then null
    when p_pct is not null then greatest(round(p_fee * (100 - p_pct) / 100.0)::int, 0)
    when p_off is not null then greatest(p_fee - p_off, 0)
    else p_fee end
$$;
revoke execute on function public.fee_after_discount(int, int, int) from public, anon;
grant execute on function public.fee_after_discount(int, int, int) to authenticated, service_role;

-- A name that looks like a phone or a flat number is refused (public pages show the tower only).
create or replace function private.name_ok(p text, p_max int)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p is not null
     and char_length(btrim(p)) between 1 and p_max
     and btrim(p) !~ '\d{5}'
     and btrim(p) !~* '\m[ab]\s?\d{1,2}\s?[-/]\s?\d{2,4}\M'
$$;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table public.batch (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  days int[] not null check (cardinality(days) between 1 and 7 and days <@ array[1, 2, 3, 4, 5, 6, 7]),
  start_time text not null check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text not null check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$' and end_time > start_time),
  age_band text not null check (age_band in ('2-4', '5-7', '8-10', '11-13', 'adults')),
  capacity int not null check (capacity between 1 and 200),
  fee_amount int not null check (fee_amount between 0 and 100000),
  fee_cycle text not null check (fee_cycle in ('monthly', 'per_session', 'one_time')),
  active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint archived_is_inactive check (active = (archived_at is null))
);
create index batch_business on public.batch (business_id) where active;
create trigger batch_touch before update on public.batch for each row execute function public.touch_updated_at();
alter table public.batch enable row level security;
revoke all on public.batch from anon, authenticated, service_role;

create table public.student (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  parent_profile_id uuid references public.profile (id) on delete set null,
  parent_name text check (parent_name is null or char_length(btrim(parent_name)) between 1 and 60),
  parent_phone text check (parent_phone is null or parent_phone ~ '^[6-9]\d{9}$'),
  child_first_name text check (child_first_name is null or char_length(btrim(child_first_name)) between 1 and 30),
  age_band text not null check (age_band in ('2-4', '5-7', '8-10', '11-13', 'adults')),
  consent_state text not null default 'host_only' check (consent_state in ('host_only', 'parent_confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  purged_at timestamptz,
  constraint live_has_phone check (purged_at is not null or parent_phone is not null),
  constraint purged_is_empty check (
    purged_at is null or (parent_phone is null and parent_name is null and child_first_name is null and parent_profile_id is null)
  )
);
create index student_business_phone on public.student (business_id, parent_phone) where purged_at is null;
create index student_parent on public.student (parent_profile_id) where parent_profile_id is not null;
create unique index student_one_child_name on public.student (business_id, parent_phone, lower(btrim(child_first_name)))
  where purged_at is null and child_first_name is not null;
create trigger student_touch before update on public.student for each row execute function public.touch_updated_at();
alter table public.student enable row level security;
revoke all on public.student from anon, authenticated, service_role;

create table public.enrollment (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  student_id uuid not null references public.student (id) on delete cascade,
  status text not null default 'active' check (status in ('trial', 'active', 'left')),
  joined_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  left_on date,
  discount_pct int check (discount_pct is null or discount_pct in (5, 10, 15, 20)),
  discount_off int check (discount_off is null or discount_off between 1 and 100000),
  discount_reason text check (discount_reason is null or char_length(btrim(discount_reason)) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint left_has_date check ((status = 'left') = (left_on is not null)),
  constraint one_discount check (discount_pct is null or discount_off is null),
  constraint reason_needs_discount check (discount_reason is null or discount_pct is not null or discount_off is not null)
);
create unique index enrollment_one_live on public.enrollment (batch_id, student_id) where status <> 'left';
create index enrollment_student on public.enrollment (student_id);
create index enrollment_left on public.enrollment (left_on) where status = 'left';
create trigger enrollment_touch before update on public.enrollment for each row execute function public.touch_updated_at();
alter table public.enrollment enable row level security;
revoke all on public.enrollment from anon, authenticated, service_role;

create table public.roster_invite (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student (id) on delete cascade,
  token_hash bytea not null unique,
  created_by uuid not null references public.profile (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid,
  revoked_at timestamptz,
  misses int not null default 0 check (misses between 0 and 5)
);
create unique index roster_invite_one_live on public.roster_invite (student_id) where used_at is null and revoked_at is null;
alter table public.roster_invite enable row level security;
revoke all on public.roster_invite from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. RLS. Policy helpers are security definer so batch ↔ enrollment policies don't recurse.
-- ---------------------------------------------------------------------------
create or replace function public.roster_i_own_business(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.business b where b.id = p_business and b.owner_id = (select auth.uid()))
$$;
create or replace function public.roster_i_own_batch(p_batch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.batch x join public.business b on b.id = x.business_id
                  where x.id = p_batch and b.owner_id = (select auth.uid()))
$$;
create or replace function public.roster_my_child_in_batch(p_batch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.enrollment e join public.student s on s.id = e.student_id
                  where e.batch_id = p_batch and s.parent_profile_id = (select auth.uid()))
$$;
create or replace function public.roster_my_student(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.student s where s.id = p_student and s.parent_profile_id = (select auth.uid()))
$$;
revoke execute on function public.roster_i_own_business(uuid), public.roster_i_own_batch(uuid),
  public.roster_my_child_in_batch(uuid), public.roster_my_student(uuid) from public, anon;
grant execute on function public.roster_i_own_business(uuid), public.roster_i_own_batch(uuid),
  public.roster_my_child_in_batch(uuid), public.roster_my_student(uuid) to authenticated;

grant select on public.batch, public.student, public.enrollment to authenticated;

create policy "owner reads own batches" on public.batch
  for select to authenticated using ((select public.roster_i_own_business(business_id)));
create policy "parent reads her child's batches" on public.batch
  for select to authenticated using ((select public.roster_my_child_in_batch(id)));
create policy "owner reads own students" on public.student
  for select to authenticated using ((select public.roster_i_own_business(business_id)));
create policy "parent reads own student rows" on public.student
  for select to authenticated using (parent_profile_id = (select auth.uid()));
create policy "owner reads own enrollments" on public.enrollment
  for select to authenticated using ((select public.roster_i_own_batch(batch_id)));
create policy "parent reads own enrollments" on public.enrollment
  for select to authenticated using ((select public.roster_my_student(student_id)));

-- ---------------------------------------------------------------------------
-- 3. Batches (owner only, class pages only)
-- ---------------------------------------------------------------------------
create or replace function private.my_class_business(p_business uuid)
returns public.business
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into b from public.business x where x.id = p_business and x.owner_id = (select auth.uid());
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if b.type <> 'class' then raise exception 'classes only' using errcode = '22023'; end if;
  return b;
end;
$$;
revoke execute on function private.my_class_business(uuid) from public, anon, authenticated, service_role;

create or replace function private.my_batch(p_batch uuid, p_lock boolean default false)
returns public.batch
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_lock then
    select bt.* into x from public.batch bt join public.business b on b.id = bt.business_id
     where bt.id = p_batch and b.owner_id = (select auth.uid()) for update of bt;
  else
    select bt.* into x from public.batch bt join public.business b on b.id = bt.business_id
     where bt.id = p_batch and b.owner_id = (select auth.uid());
  end if;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  return x;
end;
$$;
revoke execute on function private.my_batch(uuid, boolean) from public, anon, authenticated, service_role;

-- p = {name, days[], start, end, age_band, capacity, fee, cycle}. p_id null = new. Returns the batch id.
create or replace function public.batch_save(p_business uuid, p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  d int[];
  nm text := btrim(coalesce(p ->> 'name', ''));
  new_id uuid;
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
  else
    update public.batch x
       set name = nm, days = d, start_time = p ->> 'start', end_time = p ->> 'end', age_band = p ->> 'age_band',
           capacity = (p ->> 'capacity')::int, fee_amount = (p ->> 'fee')::int, fee_cycle = p ->> 'cycle'
     where x.id = p_id and x.business_id = b.id and x.active
    returning x.id into new_id;
    if new_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  end if;
  return new_id;
end;
$$;
revoke execute on function public.batch_save(uuid, uuid, jsonb) from public, anon;
grant execute on function public.batch_save(uuid, uuid, jsonb) to authenticated;

-- Archive: the batch leaves the public page; its trial / active students are marked left today.
-- Returns how many students were marked left.
create or replace function public.batch_archive(p_batch uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  n int;
begin
  if not x.active then return 0; end if;
  update public.enrollment e set status = 'left', left_on = private.india_today()
   where e.batch_id = x.id and e.status <> 'left';
  get diagnostics n = row_count;
  update public.batch set active = false, archived_at = now() where id = x.id;
  return n;
end;
$$;
revoke execute on function public.batch_archive(uuid) from public, anon;
grant execute on function public.batch_archive(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Adding students. p_rows = [{phone, parent_name?, child_first_name?, age_band?, student_id?}]
--    student_id = an existing student of this business (same parent, now joining this batch too).
--    Returns {ok, added, new_students, live, capacity} or {ok:false, problem: over|cap|daily, …}.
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

  -- Validate everything first (nothing is written if one row is wrong).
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

  -- ≤ 300 students per business (purged stubs don't count).
  select count(*) into total from public.student s where s.business_id = x.business_id and s.purged_at is null;
  if total + wanted > 300 then
    return jsonb_build_object('ok', false, 'problem', 'cap', 'total', total, 'max', 300);
  end if;
  -- ≤ 200 new students a day per business.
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
        -- Same phone + same child first name already here → that student (never a second row).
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

    select count(*) into live from public.enrollment e where e.batch_id = x.id and e.status in ('trial', 'active');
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

create or replace function private.my_enrollment(p_enrollment uuid)
returns public.enrollment
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollment;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  select en.* into e from public.enrollment en
    join public.batch x on x.id = en.batch_id
    join public.business b on b.id = x.business_id
   where en.id = p_enrollment and b.owner_id = (select auth.uid())
   for update of en;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if exists (select 1 from public.student s where s.id = e.student_id and s.purged_at is not null) then
    raise exception 'removed' using errcode = '55000';
  end if;
  return e;
end;
$$;
revoke execute on function private.my_enrollment(uuid) from public, anon, authenticated, service_role;

create or replace function public.enrollment_set_status(p_enrollment uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
begin
  if p_status not in ('trial', 'active', 'left') then raise exception 'bad status' using errcode = '22023'; end if;
  if p_status = e.status then return; end if;
  if p_status = 'left' then
    update public.enrollment set status = 'left', left_on = private.india_today() where id = e.id;
  else
    if not (select x.active from public.batch x where x.id = e.batch_id) then raise exception 'archived' using errcode = '55000'; end if;
    update public.enrollment set status = p_status, left_on = null where id = e.id;
  end if;
end;
$$;
revoke execute on function public.enrollment_set_status(uuid, text) from public, anon;
grant execute on function public.enrollment_set_status(uuid, text) to authenticated;

-- One of pct / off (or neither = remove the discount). Reason optional, only with a discount.
create or replace function public.enrollment_set_discount(p_enrollment uuid, p_pct int, p_off int, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  fee int;
  why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select x.fee_amount into fee from public.batch x where x.id = e.batch_id;
  if p_pct is not null and p_off is not null then raise exception 'one discount' using errcode = '22023'; end if;
  if p_pct is not null and p_pct not in (5, 10, 15, 20) then raise exception 'bad percent' using errcode = '22023'; end if;
  if p_off is not null and (p_off < 1 or p_off > fee) then raise exception 'bad amount' using errcode = '22023'; end if;
  if why is not null and (p_pct is null and p_off is null) then why := null; end if;
  if why is not null and not private.name_ok(why, 40) then raise exception 'bad reason' using errcode = '22023'; end if;
  update public.enrollment set discount_pct = p_pct, discount_off = p_off, discount_reason = why where id = e.id;
end;
$$;
revoke execute on function public.enrollment_set_discount(uuid, int, int, text) from public, anon;
grant execute on function public.enrollment_set_discount(uuid, int, int, text) to authenticated;

-- Host edits names / age band (e.g. adds a parent name later). The phone is fixed: remove + add again.
create or replace function public.student_update(p_student uuid, p_parent_name text, p_child_first_name text, p_age_band text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.student;
  pn text := nullif(btrim(coalesce(p_parent_name, '')), '');
  cn text := nullif(btrim(coalesce(p_child_first_name, '')), '');
begin
  select st.* into s from public.student st join public.business b on b.id = st.business_id
   where st.id = p_student and b.owner_id = (select auth.uid()) and st.purged_at is null for update of st;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if pn is not null and not private.name_ok(pn, 60) then raise exception 'bad name' using errcode = '22023'; end if;
  if cn is not null and (not private.name_ok(cn, 30) or cn ~ '\d') then raise exception 'bad child name' using errcode = '22023'; end if;
  if p_age_band not in ('2-4', '5-7', '8-10', '11-13', 'adults') then raise exception 'bad age band' using errcode = '22023'; end if;
  update public.student set parent_name = coalesce(pn, parent_name), child_first_name = cn, age_band = p_age_band where id = s.id;
end;
$$;
revoke execute on function public.student_update(uuid, text, text, text) from public, anon;
grant execute on function public.student_update(uuid, text, text, text) to authenticated;

-- Host deletes a row added by mistake (typo'd number). Gone at once, with its enrollments and invite links.
create or replace function public.student_delete(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.student st
   using public.business b
   where st.id = p_student and b.id = st.business_id and b.owner_id = (select auth.uid());
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.student_delete(uuid) from public, anon;
grant execute on function public.student_delete(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Parent invite links. States: invalid | revoked | locked | used | expired | ok
-- ---------------------------------------------------------------------------
create or replace function private.invite_state(k public.roster_invite)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when k.id is null then 'invalid'
    when k.used_at is not null then 'used'
    when k.revoked_at is not null and k.misses >= 5 then 'locked'
    when k.revoked_at is not null then 'revoked'
    when k.expires_at < now() then 'expired'
    else 'ok' end
$$;

-- Host: a fresh link for one student (kills the previous one). Returns the raw token once; only its hash is kept.
create or replace function public.roster_invite_create(p_student uuid)
returns table (token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.student;
  tok text := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  exp timestamptz := now() + interval '30 days';
begin
  select st.* into s from public.student st join public.business b on b.id = st.business_id
   where st.id = p_student and b.owner_id = uid and st.purged_at is null for update of st;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if s.consent_state = 'parent_confirmed' then raise exception 'already confirmed' using errcode = '55000'; end if;
  if not public.rate_limit_hit('roster_invite', md5(uid::text), 100, 86400) then
    raise exception 'too many today' using errcode = '54000';
  end if;
  update public.roster_invite k set revoked_at = now() where k.student_id = s.id and k.used_at is null and k.revoked_at is null;
  insert into public.roster_invite (student_id, token_hash, created_by, expires_at) values (s.id, private.token_hash(tok), uid, exp);
  perform private.count_event('roster_invite_sent');
  return query select tok, exp;
end;
$$;
revoke execute on function public.roster_invite_create(uuid) from public, anon;
grant execute on function public.roster_invite_create(uuid) to authenticated;

-- Host: stop a link that was sent to the wrong person.
create or replace function public.roster_invite_revoke(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.student st join public.business b on b.id = st.business_id
                  where st.id = p_student and b.owner_id = (select auth.uid())) then
    raise exception 'not yours' using errcode = '42501';
  end if;
  update public.roster_invite k set revoked_at = now() where k.student_id = p_student and k.used_at is null and k.revoked_at is null;
end;
$$;
revoke execute on function public.roster_invite_revoke(uuid) from public, anon;
grant execute on function public.roster_invite_revoke(uuid) to authenticated;

-- Host: which students have a live link (no token is ever returned again).
create or replace function public.roster_invite_status(p_business uuid)
returns table (student_id uuid, state text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.roster_i_own_business(p_business) then raise exception 'not yours' using errcode = '42501'; end if;
  return query
    select distinct on (k.student_id) k.student_id, private.invite_state(k), k.created_at
      from public.roster_invite k join public.student s on s.id = k.student_id
     where s.business_id = p_business
     order by k.student_id, k.created_at desc;
end;
$$;
revoke execute on function public.roster_invite_status(uuid) from public, anon;
grant execute on function public.roster_invite_status(uuid) to authenticated;

-- Anyone holding the link (also before sign-in): the state, and — only for a live link — the business name and
-- the host's first name. Nothing about the parent, the child, the batch or the phone.
create or replace function public.roster_invite_peek(p_token text)
returns table (state text, business_name text, host_first_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  k public.roster_invite;
  st text;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{32}$' then
    return query select 'invalid'::text, null::text, null::text;
    return;
  end if;
  select * into k from public.roster_invite t where t.token_hash = private.token_hash(p_token);
  st := private.invite_state(k);
  -- The parent who used it sees "You're confirmed", not "already used" (the page re-renders after she confirms).
  if st = 'used' and k.used_by is not null and k.used_by = (select auth.uid()) then st := 'mine'; end if;
  if st not in ('ok', 'mine') then
    return query select st, null::text, null::text;
    return;
  end if;
  return query
    select st, b.name, (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id)
      from public.student s join public.business b on b.id = s.business_id
     where s.id = k.student_id;
end;
$$;
revoke execute on function public.roster_invite_peek(text) from public;
grant execute on function public.roster_invite_peek(text) to anon, authenticated;

-- Signed in. linked | mismatch | no_phone | busy | <a non-ok state>.
-- Links ONLY when the caller's confirmed mobile equals parent_phone; then every row of that business with that phone.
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
  n int;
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
  update public.student x set parent_profile_id = uid, consent_state = 'parent_confirmed'
   where x.business_id = s.business_id and x.parent_phone = s.parent_phone and x.purged_at is null;
  get diagnostics n = row_count;
  update public.roster_invite r set revoked_at = now()
   where r.used_at is null and r.revoked_at is null
     and r.student_id in (select x.id from public.student x where x.business_id = s.business_id and x.parent_profile_id = uid);
  perform private.audit_count(uid, 'roster.parent_confirmed', 'business:' || s.business_id::text, n);
  perform private.count_event('roster_invite_ok');
  return 'linked';
end;
$$;
revoke execute on function public.roster_invite_accept(text) from public, anon;
grant execute on function public.roster_invite_accept(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Parent: her children's classes, and "Remove us from this class"
-- ---------------------------------------------------------------------------
create or replace function public.my_classes()
returns table (
  enrollment_id uuid, status text, joined_on date, left_on date, child_first_name text, age_band text,
  batch_name text, days int[], start_time text, end_time text, batch_active boolean,
  business_name text, host_first_name text, page_code text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.status, e.joined_on, e.left_on, s.child_first_name, s.age_band,
         x.name, x.days, x.start_time, x.end_time, x.active,
         b.name, (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
         case when b.status = 'live' then b.page_code end
    from public.student s
    join public.enrollment e on e.student_id = s.id
    join public.batch x on x.id = e.batch_id
    join public.business b on b.id = s.business_id
   where s.parent_profile_id = (select auth.uid()) and s.purged_at is null
   order by e.status = 'left', b.name, x.start_time, s.child_first_name nulls last
$$;
revoke execute on function public.my_classes() from public, anon;
grant execute on function public.my_classes() to authenticated;

create or replace function public.parent_leave(p_enrollment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  e public.enrollment;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select en.* into e from public.enrollment en join public.student s on s.id = en.student_id
   where en.id = p_enrollment and s.parent_profile_id = uid and s.purged_at is null for update of en;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if e.status = 'left' then return; end if;
  update public.enrollment set status = 'left', left_on = private.india_today() where id = e.id;
  perform private.audit_count(uid, 'roster.parent_left', 'enrollment:' || e.id::text, 1);
end;
$$;
revoke execute on function public.parent_leave(uuid) from public, anon;
grant execute on function public.parent_leave(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Excel export (host-only). The route handler builds the file on the server; this writes the audit row.
-- ---------------------------------------------------------------------------
create or replace function public.roster_export(p_business uuid)
returns table (
  batch_name text, batch_active boolean, parent_name text, parent_phone text, child_first_name text, age_band text,
  status text, joined_on date, left_on date, fee int, fee_cycle text, discount_pct int, discount_off int,
  discount_reason text, final_fee int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  n int;
begin
  if not public.roster_i_own_business(p_business) then raise exception 'not yours' using errcode = '42501'; end if;
  if not public.rate_limit_hit('roster_export', md5(uid::text), 30, 86400) then
    raise exception 'too many today' using errcode = '54000';
  end if;
  select count(*) into n from public.enrollment e join public.batch x on x.id = e.batch_id join public.student s on s.id = e.student_id
   where x.business_id = p_business and s.purged_at is null;
  perform private.audit_count(uid, 'roster.exported', 'business:' || p_business::text, n);
  return query
    select x.name, x.active, s.parent_name, s.parent_phone, s.child_first_name, s.age_band, e.status, e.joined_on, e.left_on,
           x.fee_amount, x.fee_cycle, e.discount_pct, e.discount_off, e.discount_reason,
           public.fee_after_discount(x.fee_amount, e.discount_pct, e.discount_off)
      from public.enrollment e
      join public.batch x on x.id = e.batch_id
      join public.student s on s.id = e.student_id
     where x.business_id = p_business and s.purged_at is null
     order by x.active desc, x.start_time, x.name, e.status = 'left', s.parent_name nulls last, s.child_first_name nulls last;
end;
$$;
revoke execute on function public.roster_export(uuid) from public, anon;
grant execute on function public.roster_export(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Retention (daily job, secret key). 90 days after the last left_on and no trial/active enrollment left in
--    the business → phone, parent name, child first name, parent link and invite links deleted; the stub stays.
-- ---------------------------------------------------------------------------
create or replace function public.system_purge_left_students()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  with due as (
    select s.id from public.student s
     where s.purged_at is null
       and exists (select 1 from public.enrollment e where e.student_id = s.id)
       and not exists (select 1 from public.enrollment e where e.student_id = s.id and e.status <> 'left')
       and (select max(e.left_on) from public.enrollment e where e.student_id = s.id) <= private.india_today() - 90
     order by s.id
     limit 2000
     for update skip locked
  ), gone as (
    delete from public.roster_invite k using due where k.student_id = due.id
  )
  update public.student s
     set parent_phone = null, parent_name = null, child_first_name = null, parent_profile_id = null, purged_at = now()
    from due where s.id = due.id;
  get diagnostics n = row_count;
  if n > 0 then
    perform private.audit_count(null, 'roster.purged', null, n);
    perform private.count_event('roster_purged');
  end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_left_students() from public, anon, authenticated;
grant execute on function public.system_purge_left_students() to service_role;

-- PREVIEW TEST TOOL ONLY (Aditya's test 11). The app calls it only when VERCEL_ENV = 'preview' and
-- ROSTER_TEST_TOOLS = 'on', with the signed-in host's own id; it touches only that host's students who
-- have already left (moves their left_on back 91 days). Audit-logged with a count. Secret key only.
create or replace function public.system_test_backdate_left(p_owner uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  update public.enrollment e set left_on = e.left_on - 91
    from public.batch x join public.business b on b.id = x.business_id
   where e.batch_id = x.id and b.owner_id = p_owner and e.status = 'left' and e.left_on > private.india_today() - 91;
  get diagnostics n = row_count;
  perform private.audit_count(p_owner, 'roster.test_backdated', 'profile:' || p_owner::text, n);
  return n;
end;
$$;
revoke execute on function public.system_test_backdate_left(uuid) from public, anon, authenticated;
grant execute on function public.system_test_backdate_left(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 9. Public page: + batches with seats left (the only roster-derived public number). Everything else unchanged
--    from 20261203110000.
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
    -- First name only. Never the flat, the phone or the surname.
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'w', ph.width, 'h', ph.height) order by ph.sort, ph.created_at)
                          from public.business_photo ph
                         where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null), '[]'::jsonb),
    -- S5: batches. Seats left = capacity − (trial + active), never below 0. No student data of any kind.
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time,
               'age_band', x.age_band, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select count(*)::int as n from public.enrollment e
                             where e.batch_id = x.id and e.status in ('trial', 'active')) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end,
    'updated_at', b.updated_at
  );
end;
$$;
revoke execute on function public.public_page(text) from public;
grant execute on function public.public_page(text) to anon, authenticated;
