-- S13c run 2 · Waitlist (4.16), pause a fee (4.17), two one-time offers (22 Dec 2026). ADDITIVE ONLY: three new tables,
-- new functions, and `create or replace` of existing functions with the SAME signature and result (new keys only).
-- Nothing dropped, renamed or rewritten. Every replaced function starts from its newest version (S13c run 1 where it
-- touched it), so second-class marks still count.
--
--   * waitlist_entry: a parent's own request for a full class. No direct access: functions only. The child's first name
--     lives here only while the entry is open. The host sees the parent's number only after "Offer seat".
--   * consent: child-2 is accepted ONLY by the waitlist functions; private.child_consent_version_ok stays child-1.
--   * fee_pause: part of one month of a monthly fee. private.fee_for applies it, so every screen agrees.
--   * host_offer: what "Not now" was tapped on. Opening a page never writes it.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table public.waitlist_entry (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  batch_id uuid not null references public.batch (id) on delete cascade,
  profile_id uuid not null references public.profile (id) on delete cascade,
  for_self boolean not null default false,
  child_first_name text check (child_first_name is null or char_length(btrim(child_first_name)) between 1 and 30),
  age_band text not null check (age_band in ('2-4', '5-7', '8-10', '11-13', 'adults')),
  -- md5(person · lowercased first name), or 'self': one open entry per child per class. Wiped with the name.
  child_key text,
  status text not null default 'waiting' check (status in ('waiting', 'offered', 'joined', 'left', 'removed', 'expired')),
  offered_at timestamptz,
  closed_at timestamptz,
  child_student_id uuid references public.student (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint waitlist_self_has_no_child check (not for_self or child_first_name is null),
  constraint waitlist_open_or_wiped check (
    (status in ('waiting', 'offered') and closed_at is null and child_key is not null)
    or (status not in ('waiting', 'offered') and closed_at is not null and child_first_name is null and child_key is null)),
  constraint waitlist_offered_has_date check (status <> 'offered' or offered_at is not null)
);
create unique index waitlist_entry_once on public.waitlist_entry (batch_id, profile_id, child_key) where status in ('waiting', 'offered');
create index waitlist_entry_batch on public.waitlist_entry (batch_id, created_at) where status in ('waiting', 'offered');
create index waitlist_entry_business on public.waitlist_entry (business_id);
create index waitlist_entry_profile on public.waitlist_entry (profile_id);
create index waitlist_entry_student on public.waitlist_entry (child_student_id) where child_student_id is not null;
alter table public.waitlist_entry enable row level security;
revoke all on public.waitlist_entry from public, anon, authenticated, service_role; -- functions only

create table public.fee_pause (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollment (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  date_from date not null,
  date_to date not null,
  created_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_pause_inside_month check (date_from >= month and date_to >= date_from and date_to < (month + interval '1 month')::date),
  unique (enrollment_id, month)
);
create index fee_pause_by on public.fee_pause (created_by);
alter table public.fee_pause enable row level security;
revoke all on public.fee_pause from public, anon, authenticated, service_role; -- functions only

create table public.host_offer (
  profile_id uuid not null references public.profile (id) on delete cascade,
  offer text not null check (offer in ('waitlist', 'pause')),
  target uuid not null, -- the class (waitlist) or the parent's leave note (pause); the nightly job drops rows whose target is gone
  dismissed int not null default 1 check (dismissed >= 1),
  quiet_until timestamptz, -- null = for good
  updated_at timestamptz not null default now(),
  primary key (profile_id, offer, target)
);
alter table public.host_offer enable row level security;
revoke all on public.host_offer from public, anon, authenticated, service_role; -- functions only

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------
create or replace function private.scheduling_on(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.host_tool h where h.profile_id = p_profile and h.tool = 'scheduling' and h.enabled)
$$;

-- Full = what the public page calls full (the busiest day has no seat).
create or replace function private.batch_full(p_batch uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.batch x where x.id = p_batch and x.active and private.busiest_day(x.id) >= x.capacity)
$$;

-- child-2 (waitlist only). Kept apart from consent_child_log on purpose: a trial or an invite must never accept child-2.
create or replace function private.waitlist_consent_log(p_profile uuid, p_subject uuid, p_granted boolean, p_version text, p_locale text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_version is distinct from 'child-2' or coalesce(p_locale, '') not in ('en', 'hi') then raise exception 'bad consent wording' using errcode = '22023'; end if;
  perform set_config('aangan.consent_rpc', 'on', true);
  insert into public.consent (profile_id, purpose, granted, text_version, locale, subject_ref)
  values (p_profile, 'child_data', p_granted, p_version, p_locale, p_subject);
  perform set_config('aangan.consent_rpc', '', true);
end;
$$;

-- Closing an entry always wipes the name at once.
create or replace function private.waitlist_close(p_id uuid, p_status text, p_student uuid default null)
returns void language sql security definer set search_path = '' as $$
  update public.waitlist_entry set status = p_status, closed_at = now(), child_first_name = null, child_key = null, child_student_id = p_student
   where id = p_id and status in ('waiting', 'offered')
$$;

-- An archived class (or a closed page: it archives its classes) has no waitlist.
create or replace function private.waitlist_batch_closed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.waitlist_entry set status = 'expired', closed_at = now(), child_first_name = null, child_key = null
   where batch_id = new.id and status in ('waiting', 'offered');
  return null;
end;
$$;
create trigger waitlist_batch_closed after update of active on public.batch
  for each row when (old.active and not new.active) execute function private.waitlist_batch_closed();

create or replace function private.my_waitlist_entry(p_id uuid)
returns public.waitlist_entry language plpgsql security definer set search_path = '' as $$
declare
  w public.waitlist_entry;
begin
  select t.* into w from public.waitlist_entry t join public.business b on b.id = t.business_id
   where t.id = p_id and b.owner_id = (select auth.uid()) for update of t;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  return w;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Waitlist: the parent's side
-- ---------------------------------------------------------------------------
-- Anon-safe. Which classes of a live page show "Join the waitlist": ids only, never a number of people waiting.
create or replace function public.waitlist_open(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'start', x.start_time) order by x.start_time, x.name), '[]'::jsonb)
    from public.business b join public.batch x on x.business_id = b.id
   where b.page_code = p_code and b.status = 'live' and b.type = 'class' and b.owner_id is not null
     and private.scheduling_on(b.owner_id) and private.batch_full(x.id)
$$;

-- Anon-safe. The join page's facts (all public on the live page already) + whether joining is open now.
create or replace function public.waitlist_info(p_batch uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', b.page_code, 'page', b.name, 'batch', x.name, 'age_band', x.age_band, 'age_band_to', x.age_band_to,
           'days', x.days, 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
           'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
           'own', b.owner_id = (select auth.uid()),
           'state', case when not private.scheduling_on(b.owner_id) then 'off' when private.batch_full(x.id) then 'open' else 'seat' end)
    from public.batch x join public.business b on b.id = x.business_id
   where x.id = p_batch and x.active and b.status = 'live' and b.type = 'class' and b.owner_id is not null
$$;

-- Problems: no_phone · gone · own · off · seat · child · band · consent · already · enrolled · daily.
create or replace function public.waitlist_join(p_batch uuid, p_for_self boolean, p_child text, p_band text, p_version text, p_locale text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  x public.batch;
  b public.business;
  cn text := nullif(btrim(coalesce(p_child, '')), '');
  self boolean;
  band text;
  ck text;
  wid uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if private.my_confirmed_phone() is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
  select * into x from public.batch where id = p_batch and active for share;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  select * into b from public.business z where z.id = x.business_id and z.status = 'live' and z.owner_id is not null and z.type = 'class';
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if b.owner_id = uid then return jsonb_build_object('ok', false, 'problem', 'own'); end if;
  if not private.scheduling_on(b.owner_id) then return jsonb_build_object('ok', false, 'problem', 'off'); end if;
  if not private.batch_full(x.id) then return jsonb_build_object('ok', false, 'problem', 'seat'); end if;

  self := x.age_band = 'adults' or coalesce(p_for_self, false);
  if self then
    cn := null;
    band := 'adults';
    ck := 'self';
  else
    if cn is null or not private.name_ok(cn, 30) or cn ~ '\d' then return jsonb_build_object('ok', false, 'problem', 'child'); end if;
    band := coalesce(p_band, x.age_band);
    if band not in ('2-4', '5-7', '8-10', '11-13') then return jsonb_build_object('ok', false, 'problem', 'band'); end if;
    if p_version is distinct from 'child-2' or coalesce(p_locale, '') not in ('en', 'hi') then return jsonb_build_object('ok', false, 'problem', 'consent'); end if;
    ck := md5(uid::text || ':' || lower(cn));
  end if;

  perform 1 from public.profile where id = uid for update; -- one at a time per person
  if exists (select 1 from public.waitlist_entry w where w.batch_id = x.id and w.profile_id = uid and w.child_key = ck and w.status in ('waiting', 'offered')) then
    return jsonb_build_object('ok', false, 'problem', 'already');
  end if;
  if exists (select 1 from public.enrollment e join public.student s on s.id = e.student_id
              where e.batch_id = x.id and e.status <> 'left' and s.parent_profile_id = uid and s.purged_at is null
                and case when self then s.age_band = 'adults' else lower(btrim(s.child_first_name)) = lower(cn) end) then
    return jsonb_build_object('ok', false, 'problem', 'enrolled');
  end if;
  if not public.rate_limit_hit('waitlist_join', md5(uid::text), 10, 86400) then return jsonb_build_object('ok', false, 'problem', 'daily'); end if;

  insert into public.waitlist_entry (business_id, batch_id, profile_id, for_self, child_first_name, age_band, child_key)
  values (b.id, x.id, uid, self, cn, band, ck) returning id into wid;
  if not self then perform private.waitlist_consent_log(uid, wid, true, p_version, p_locale); end if;
  perform private.audit_count(uid, 'waitlist.joined', 'business:' || b.id::text, 1);
  return jsonb_build_object('ok', true, 'id', wid);
end;
$$;

-- The parent's open entries. No position, no count.
create or replace function public.my_waitlist()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'batch', x.name, 'page', b.name, 'code', b.page_code, 'for_self', w.for_self,
                                               'child', w.child_first_name, 'age_band', w.age_band, 'asked', w.created_at, 'offered', w.offered_at,
                                               'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id))
                            order by w.created_at), '[]'::jsonb)
    from public.waitlist_entry w join public.batch x on x.id = w.batch_id join public.business b on b.id = w.business_id
   where w.profile_id = (select auth.uid()) and w.status in ('waiting', 'offered')
$$;

create or replace function public.waitlist_leave(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  w public.waitlist_entry;
begin
  select * into w from public.waitlist_entry t where t.id = p_id and t.profile_id = (select auth.uid()) for update;
  if not found or w.status not in ('waiting', 'offered') then return 'gone'; end if;
  perform private.waitlist_close(w.id, 'left');
  perform private.audit_count(w.profile_id, 'waitlist.left', 'business:' || w.business_id::text, 1);
  return 'left';
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Waitlist: the host's side
-- ---------------------------------------------------------------------------
-- In the order they joined. Never the flat or tower; the number only once a seat was offered.
create or replace function public.host_waitlist(p_batch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'for_self', w.for_self, 'child', w.child_first_name, 'age_band', w.age_band,
             'parent', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = w.profile_id),
             'asked', w.created_at, 'offered', w.offered_at,
             'phone', case when w.status = 'offered' then (select substr(u.phone, 3) from auth.users u
                        where u.id = w.profile_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$') end)
             order by w.created_at, w.id), '[]'::jsonb)
            from public.waitlist_entry w where w.batch_id = x.id and w.status in ('waiting', 'offered'));
end;
$$;

-- For the Students page: is it full, how many wait, and is the one-time offer due. Reads only.
create or replace function public.host_waitlist_state(p_batch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch);
  uid uuid := (select auth.uid());
begin
  return jsonb_build_object('full', private.batch_full(x.id), 'on', private.scheduling_on(uid),
    'waiting', (select count(*)::int from public.waitlist_entry w where w.batch_id = x.id and w.status in ('waiting', 'offered')),
    'offer', x.active and private.batch_full(x.id) and not private.scheduling_on(uid)
             and not exists (select 1 from public.host_offer o where o.profile_id = uid and o.offer = 'waitlist' and o.target = x.id
                              and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > now())));
end;
$$;

create or replace function public.host_waitlist_offer(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w public.waitlist_entry := private.my_waitlist_entry(p_id);
begin
  if w.status not in ('waiting', 'offered') then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if not exists (select 1 from auth.users u where u.id = w.profile_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$') then
    return jsonb_build_object('ok', false, 'problem', 'no_phone');
  end if;
  if w.status = 'waiting' then
    update public.waitlist_entry set status = 'offered', offered_at = now() where id = w.id;
    perform private.audit_count((select auth.uid()), 'waitlist.offered', 'business:' || w.business_id::text, 1);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.host_waitlist_remove(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w public.waitlist_entry := private.my_waitlist_entry(p_id);
begin
  if w.status not in ('waiting', 'offered') then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  perform private.waitlist_close(w.id, 'removed');
  perform private.audit_count((select auth.uid()), 'waitlist.removed', 'business:' || w.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;

-- Enrol: the same path as after a trial (roster_add_joined, then the parent is linked). Only after Offer seat, because
-- the host's list shows the parent's number. Problems: gone · not_offered · no_phone · over (+ live, capacity) · cap · daily.
create or replace function public.host_waitlist_enrol(p_id uuid, p_allow_over boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w public.waitlist_entry := private.my_waitlist_entry(p_id);
  ph text;
  pn text;
  res jsonb;
  sid uuid;
  eid uuid;
begin
  if w.status not in ('waiting', 'offered') then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if w.status <> 'offered' then return jsonb_build_object('ok', false, 'problem', 'not_offered'); end if;
  select substr(u.phone, 3) into ph from auth.users u
   where u.id = w.profile_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$';
  if ph is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
  select nullif(btrim(p.full_name), '') into pn from public.profile p where p.id = w.profile_id;
  if pn is not null and not private.name_ok(pn, 60) then pn := null; end if;
  res := public.roster_add_joined(w.batch_id,
           jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('phone', ph, 'parent_name', pn, 'child_first_name', w.child_first_name, 'age_band', w.age_band))),
           p_allow_over, private.india_today());
  if not coalesce((res ->> 'ok')::boolean, false) then
    return jsonb_build_object('ok', false, 'problem', res ->> 'problem', 'live', res -> 'live', 'capacity', res -> 'capacity');
  end if;
  select e.id, e.student_id into eid, sid from public.enrollment e join public.student s on s.id = e.student_id
   where e.batch_id = w.batch_id and e.status <> 'left' and s.parent_phone = ph and s.purged_at is null
     and lower(coalesce(btrim(s.child_first_name), '')) = lower(coalesce(btrim(w.child_first_name), ''))
   order by e.created_at desc limit 1;
  if eid is null then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  perform private.roster_link_parent(w.profile_id, w.business_id, ph);
  -- The parent's child-2 answer moves with the child: the same words, date and language, now for the student row (the
  -- entry itself goes after 90 days). So nobody is asked twice, and it can still be taken back.
  perform set_config('aangan.consent_rpc', 'on', true);
  insert into public.consent (profile_id, purpose, granted, text_version, locale, subject_ref, decided_at)
  select c.profile_id, c.purpose, c.granted, c.text_version, c.locale, sid, c.decided_at
    from public.consent c where c.profile_id = w.profile_id and c.purpose = 'child_data' and c.subject_ref = w.id and c.granted
   order by c.decided_at desc, c.id desc limit 1;
  perform set_config('aangan.consent_rpc', '', true);
  perform private.waitlist_close(w.id, 'joined', sid);
  perform private.audit_count((select auth.uid()), 'waitlist.enrolled', 'business:' || w.business_id::text, 1);
  return jsonb_build_object('ok', true, 'enrollment', eid);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Pause a fee
-- ---------------------------------------------------------------------------
-- That child's class days in the month, and how many fall inside the dates. Their own weekdays on each date, only while
-- they were in the class, without cancelled dates. Extra, second and chosen-student classes never count.
create or replace function private.pause_days(p_enrollment uuid, p_month date, p_from date, p_to date)
returns table (total int, paused int) language sql stable security definer set search_path = '' as $$
  select count(*)::int, count(*) filter (where g.d between p_from and p_to)::int
    from public.enrollment e
   cross join lateral (select z::date as d from generate_series(p_month, (p_month + interval '1 month')::date - 1, interval '1 day') z) g
   where e.id = p_enrollment and e.joined_on <= g.d and (e.status <> 'left' or e.left_on > g.d)
     and extract(isodow from g.d)::smallint = any(private.days_on(e.id, g.d))
     and not private.is_cancelled(e.batch_id, g.d)
$$;

create or replace function private.paused_fee(p_fee int, p_total int, p_paused int)
returns int language sql immutable set search_path = '' as $$
  select case when p_total > 0 then round(p_fee::numeric * (p_total - p_paused) / p_total)::int else p_fee end
$$;

-- The month's fee before any pause: private.fee_for exactly as S13c run 1 left it (per class counts both tables' marks).
CREATE OR REPLACE FUNCTION private.fee_usual(p_enrollment uuid, p_month date)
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

-- Same signature and result: the usual fee, and for a paused MONTHLY fee the smaller amount. Base stays the usual fee.
create or replace function private.fee_for(p_enrollment uuid, p_month date)
returns table (base int, amount int, sessions int) language sql stable security definer set search_path = '' as $$
  select u.base, case when z.id is null then u.amount else private.paused_fee(u.amount, d.total, d.paused) end, u.sessions
    from private.fee_usual(p_enrollment, p_month) u
    left join public.fee_pause z on z.enrollment_id = p_enrollment and z.month = p_month
         and exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = p_enrollment and x.fee_cycle = 'monthly')
    left join lateral private.pause_days(p_enrollment, p_month, z.date_from, z.date_to) d on z.id is not null
$$;

-- What the Fees rows add for a paused month: the dates and the fee before the pause (after any discount). Else {}.
create or replace function private.pause_json(p_enrollment uuid, p_month date, p_base int, p_pct int, p_off int)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('pause', jsonb_build_object('from', z.date_from, 'to', z.date_to, 'before', public.fee_after_discount(p_base, p_pct, p_off)))
                     from public.fee_pause z join public.enrollment e on e.id = z.enrollment_id join public.batch x on x.id = e.batch_id
                    where z.enrollment_id = p_enrollment and z.month = p_month and x.fee_cycle = 'monthly'), '{}'::jsonb)
$$;

-- A paused month the parent said they paid stays at the amount they saw.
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
      where public.due.status = 'due'
        and not (public.due.parent_said_at is not null and exists (
              select 1 from public.fee_pause z where z.enrollment_id = public.due.enrollment_id and z.month = public.due.period)); -- S13c run 2
  end loop;
end;
$$;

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
               || private.pause_json(d.enrollment_id, d.period, d.base, d.discount_pct, d.discount_off)
             order by (d.status = 'due' and d.parent_said_at is not null) desc, d.status = 'due' desc, x.start_time, x.name,
                      s.child_first_name nulls last, s.parent_name nulls last)
        from public.due d
        join public.enrollment e on e.id = d.enrollment_id
        join public.batch x on x.id = e.batch_id
        join public.student s on s.id = e.student_id
       where d.business_id = b.id and d.period = m
         and (s.purged_at is null or e.left_on >= private.india_today() - 90)), '[]'::jsonb));
end;
$$;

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
               'parent_said_at', d.parent_said_at, 'marked_at', d.marked_at) || private.pause_json(d.enrollment_id, d.period, d.base, d.discount_pct, d.discount_off)
             order by d.period desc)
        from public.due d
       where d.enrollment_id = c.enrollment_id
         and (d.period = m or (d.status = 'due' and d.period >= (m - interval '12 months')::date))), '[]'::jsonb));
end;
$$;

-- Why a month can't be paused: cycle (not monthly) · no_fee · paid · waived · said · no_days. Null = it can.
create or replace function private.pause_problem(p_enrollment uuid, p_month date)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  u record;
  d public.due;
  cyc text;
begin
  select x.fee_cycle into cyc from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = p_enrollment;
  if cyc is distinct from 'monthly' then return 'cycle'; end if;
  select * into d from public.due z where z.enrollment_id = p_enrollment and z.period = p_month;
  if d.status in ('paid', 'waived') then return d.status; end if;
  if d.parent_said_at is not null then return 'said'; end if;
  select * into u from private.fee_usual(p_enrollment, p_month);
  if coalesce(u.amount, 0) = 0 then return 'no_fee'; end if;
  if (select t.total from private.pause_days(p_enrollment, p_month, p_month, p_month) t) = 0 then return 'no_days'; end if;
  return null;
end;
$$;

-- The pause screen (reads only). With dates: the sum before saving. Prefilled from the saved pause, else a parent's leave note.
create or replace function public.fee_pause_sheet(p_enrollment uuid, p_month date, p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  m date := private.fee_month(p_month);
  m_end date := (m + interval '1 month')::date - 1;
  r record;
  z public.fee_pause;
  n record;
  u record;
  c record;
  f date := p_from;
  t date := p_to;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select e.id, e.joined_on, e.status, e.left_on, s.child_first_name, s.parent_name, x.name as batch into r
    from public.enrollment e join public.student s on s.id = e.student_id join public.batch x on x.id = e.batch_id
    join public.business b on b.id = x.business_id
   where e.id = p_enrollment and b.owner_id = uid and s.purged_at is null;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  select * into z from public.fee_pause p where p.enrollment_id = r.id and p.month = m;
  select greatest(k.date_from, m) as f, least(k.date_to, m_end) as t into n from public.attendance_notice k
   where k.enrollment_id = r.id and k.kind = 'leave' and k.cancelled_at is null and k.date_from <= m_end and k.date_to >= m
   order by (least(k.date_to, m_end) - greatest(k.date_from, m)) desc, k.date_from limit 1;
  if f is null or t is null then f := coalesce(z.date_from, n.f); t := coalesce(z.date_to, n.t); end if;
  select * into u from private.fee_usual(r.id, m);
  if f is not null and t is not null and f >= m and t <= m_end and f <= t then
    select * into c from private.pause_days(r.id, m, f, t);
  else
    select null::int as total, null::int as paused into c;
  end if;
  return jsonb_build_object('child', r.child_first_name, 'parent', r.parent_name, 'batch', r.batch, 'month', m, 'month_end', m_end,
    'from', f, 'to', t, 'from_leave', z.id is null and n.f is not null and f = n.f and t = n.t,
    'saved', case when z.id is not null then jsonb_build_object('from', z.date_from, 'to', z.date_to) end,
    'on', private.scheduling_on(uid), 'problem', private.pause_problem(r.id, m),
    'fee', u.amount, 'total', c.total, 'paused', c.paused, 'amount', private.paused_fee(u.amount, c.total, c.paused));
end;
$$;

-- Problems: the ones above, plus off · dates · none (no class on those days) · all (use "No fee this month").
create or replace function public.fee_pause_set(p_enrollment uuid, p_month date, p_from date, p_to date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  m date := private.fee_month(p_month);
  uid uuid := (select auth.uid());
  bid uuid;
  c record;
  why text;
begin
  select x.business_id into bid from public.batch x where x.id = e.batch_id;
  perform 1 from public.due d where d.enrollment_id = e.id and d.period = m for update; -- "I've paid" or Mark paid at the same moment waits
  if not private.scheduling_on(uid) and not exists (select 1 from public.fee_pause z where z.enrollment_id = e.id and z.month = m) then
    return jsonb_build_object('ok', false, 'problem', 'off');
  end if;
  why := private.pause_problem(e.id, m);
  if why is not null then return jsonb_build_object('ok', false, 'problem', why); end if;
  if p_from is null or p_to is null or p_from < m or p_to < p_from or p_to >= (m + interval '1 month')::date then
    return jsonb_build_object('ok', false, 'problem', 'dates');
  end if;
  select * into c from private.pause_days(e.id, m, p_from, p_to);
  if c.paused = 0 then return jsonb_build_object('ok', false, 'problem', 'none'); end if;
  if c.paused = c.total then return jsonb_build_object('ok', false, 'problem', 'all'); end if;
  insert into public.fee_pause (enrollment_id, month, date_from, date_to, created_by) values (e.id, m, p_from, p_to, uid)
  on conflict (enrollment_id, month) do update set date_from = excluded.date_from, date_to = excluded.date_to, updated_at = now();
  perform private.sync_dues(bid, m, e.id);
  perform private.audit_count(uid, 'fee.paused', 'business:' || bid::text, 1);
  return jsonb_build_object('ok', true, 'amount', (select f.amount from private.fee_for(e.id, m) f));
end;
$$;

create or replace function public.fee_pause_remove(p_enrollment uuid, p_month date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  m date := private.fee_month(p_month);
  bid uuid;
  d public.due;
begin
  select x.business_id into bid from public.batch x where x.id = e.batch_id;
  select * into d from public.due z where z.enrollment_id = e.id and z.period = m for update;
  if d.status in ('paid', 'waived') then return jsonb_build_object('ok', false, 'problem', d.status); end if;
  if d.parent_said_at is not null then return jsonb_build_object('ok', false, 'problem', 'said'); end if;
  delete from public.fee_pause z where z.enrollment_id = e.id and z.month = m;
  if found then
    perform private.sync_dues(bid, m, e.id);
    perform private.audit_count((select auth.uid()), 'fee.unpaused', 'business:' || bid::text, 1);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Offers (reads only; "Not now" is the only write)
-- ---------------------------------------------------------------------------
-- O3: the first unpaid monthly fee of this month whose parent sent a leave of 7+ days in it. One card, or null.
create or replace function public.host_pause_offer()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('notice', q.id, 'enrollment', q.eid, 'child', q.child, 'days', q.days, 'on', private.scheduling_on((select auth.uid())))
    from (
      select k.id, e.id as eid, coalesce(s.child_first_name, split_part(btrim(s.parent_name), ' ', 1)) as child,
             least(k.date_to, mm.m_end) - greatest(k.date_from, mm.m) + 1 as days, k.date_from, mm.m, greatest(k.date_from, mm.m) as f, least(k.date_to, mm.m_end) as t
        from (select date_trunc('month', private.india_today())::date as m, (date_trunc('month', private.india_today()) + interval '1 month')::date - 1 as m_end) mm
        join public.attendance_notice k on k.kind = 'leave' and k.cancelled_at is null and k.date_from <= mm.m_end and k.date_to >= mm.m
        join public.enrollment e on e.id = k.enrollment_id and e.status = 'active'
        join public.student s on s.id = e.student_id and s.purged_at is null
        join public.batch x on x.id = e.batch_id and x.active and x.fee_cycle = 'monthly'
        join public.business b on b.id = x.business_id and b.owner_id = (select auth.uid()) and b.type = 'class'
       where coalesce(s.child_first_name, s.parent_name) is not null
         and not exists (select 1 from public.fee_pause z where z.enrollment_id = e.id and z.month = mm.m)
         and not exists (select 1 from public.host_offer o where o.profile_id = (select auth.uid()) and o.offer = 'pause' and o.target = k.id)
    ) q
   where q.days >= 7 and private.pause_problem(q.eid, q.m) is null
     and (select c.paused > 0 and c.paused < c.total from private.pause_days(q.eid, q.m, q.f, q.t) c)
   order by q.date_from, q.id limit 1
$$;

-- "Not now": a class = quiet 30 days, and for good the second time; a leave = that leave for good.
create or replace function public.host_offer_dismiss(p_offer text, p_target uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_offer = 'waitlist' then
    perform private.my_batch(p_target);
  elsif p_offer = 'pause' then
    if not exists (select 1 from public.attendance_notice k join public.business b on b.id = k.business_id where k.id = p_target and b.owner_id = uid) then
      raise exception 'not yours' using errcode = '42501';
    end if;
  else
    raise exception 'bad offer' using errcode = '22023';
  end if;
  insert into public.host_offer (profile_id, offer, target, quiet_until)
  values (uid, p_offer, p_target, case when p_offer = 'waitlist' then now() + interval '30 days' end)
  -- A double tap is one "Not now": it only counts again once the offer has been shown again.
  on conflict (profile_id, offer, target) do update set dismissed = public.host_offer.dismissed + 1, quiet_until = null, updated_at = now()
     where public.host_offer.quiet_until <= now();
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Nightly: close entries still open after 180 days, delete closed ones after 90, drop offers whose target is gone
-- ---------------------------------------------------------------------------
create or replace function public.system_purge_scheduling()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  n_exp int;
  n_del int;
  n_off int;
begin
  update public.waitlist_entry set status = 'expired', closed_at = now(), child_first_name = null, child_key = null
   where status in ('waiting', 'offered') and created_at < now() - interval '180 days';
  get diagnostics n_exp = row_count;
  delete from public.waitlist_entry where closed_at < now() - interval '90 days';
  get diagnostics n_del = row_count;
  delete from public.host_offer o
   where (o.offer = 'waitlist' and not exists (select 1 from public.batch x where x.id = o.target and x.active))
      or (o.offer = 'pause' and not exists (select 1 from public.attendance_notice k where k.id = o.target));
  get diagnostics n_off = row_count;
  if n_exp > 0 then perform private.audit_count(null, 'waitlist.expired', null, n_exp); end if;
  if n_del > 0 then perform private.audit_count(null, 'waitlist.purged', null, n_del); end if;
  return jsonb_build_object('expired', n_exp, 'deleted', n_del, 'offers', n_off);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Who may call what
-- ---------------------------------------------------------------------------
revoke execute on function private.scheduling_on(uuid), private.batch_full(uuid), private.waitlist_consent_log(uuid, uuid, boolean, text, text),
  private.waitlist_close(uuid, text, uuid), private.waitlist_batch_closed(), private.my_waitlist_entry(uuid), private.pause_days(uuid, date, date, date),
  private.paused_fee(int, int, int), private.fee_usual(uuid, date), private.pause_json(uuid, date, int, int, int), private.pause_problem(uuid, date)
  from public, anon, authenticated, service_role;
revoke execute on function public.waitlist_open(text), public.waitlist_info(uuid) from public;
grant execute on function public.waitlist_open(text), public.waitlist_info(uuid) to anon, authenticated;
revoke execute on function public.waitlist_join(uuid, boolean, text, text, text, text), public.my_waitlist(), public.waitlist_leave(uuid),
  public.host_waitlist(uuid), public.host_waitlist_state(uuid), public.host_waitlist_offer(uuid), public.host_waitlist_remove(uuid),
  public.host_waitlist_enrol(uuid, boolean), public.fee_pause_sheet(uuid, date, date, date), public.fee_pause_set(uuid, date, date, date),
  public.fee_pause_remove(uuid, date), public.host_pause_offer(), public.host_offer_dismiss(text, uuid) from public, anon;
grant execute on function public.waitlist_join(uuid, boolean, text, text, text, text), public.my_waitlist(), public.waitlist_leave(uuid),
  public.host_waitlist(uuid), public.host_waitlist_state(uuid), public.host_waitlist_offer(uuid), public.host_waitlist_remove(uuid),
  public.host_waitlist_enrol(uuid, boolean), public.fee_pause_sheet(uuid, date, date, date), public.fee_pause_set(uuid, date, date, date),
  public.fee_pause_remove(uuid, date), public.host_pause_offer(), public.host_offer_dismiss(text, uuid) to authenticated;
revoke execute on function public.system_purge_scheduling() from public, anon, authenticated;
grant execute on function public.system_purge_scheduling() to service_role;

-- ---------------------------------------------------------------------------
-- 9. Existing functions: take-back, clean-up, export (each from its newest version)
-- ---------------------------------------------------------------------------

create or replace function public.my_consents()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select auth.uid()) is null then null else jsonb_build_object(
    'account', coalesce((
      select jsonb_agg(jsonb_build_object('purpose', c.purpose, 'granted', c.granted, 'version', c.text_version, 'at', c.decided_at)
                       order by array_position(array['adult_declaration', 'terms_privacy', 'alerts', 'class_photos', 'batchmate_visibility'], c.purpose))
        from (select distinct on (x.purpose) x.purpose, x.granted, x.text_version, x.decided_at
                from public.consent x
               where x.profile_id = (select auth.uid()) and x.purpose <> 'child_data'
               order by x.purpose, x.decided_at desc, x.id desc) c), '[]'::jsonb),
    'children', coalesce((
      select jsonb_agg(k order by k ->> 'kind', k ->> 'child')
        from (
          select jsonb_build_object('kind', 'student', 'id', s.id, 'child', s.child_first_name, 'age_band', s.age_band, 'page', b.name,
                   'granted', d.granted, 'version', d.text_version, 'at', d.decided_at) as k
            from public.student s
            join public.business b on b.id = s.business_id
            left join lateral (
              select x.granted, x.text_version, x.decided_at from public.consent x
               where x.profile_id = s.parent_profile_id and x.purpose = 'child_data'
                 and (x.subject_ref = s.id or x.subject_ref in (select t.id from public.trial_request t where t.child_student_id = s.id))
               order by x.decided_at desc, x.id desc limit 1) d on true
           where s.parent_profile_id = (select auth.uid()) and s.purged_at is null and s.age_band <> 'adults'
          union all
          select jsonb_build_object('kind', 'trial', 'id', t.id, 'child', t.child_first_name, 'age_band', t.age_band, 'page', b.name,
                   'granted', d.granted, 'version', d.text_version, 'at', d.decided_at)
            from public.trial_request t
            join public.business b on b.id = t.business_id
            left join lateral (
              select x.granted, x.text_version, x.decided_at from public.consent x
               where x.profile_id = t.requester_id and x.purpose = 'child_data' and x.subject_ref = t.id
               order by x.decided_at desc, x.id desc limit 1) d on true
           where t.requester_id = (select auth.uid()) and t.child_first_name is not null and t.child_student_id is null
             and t.status in ('requested', 'accepted')
          union all
          -- S13c run 2: open waitlist entries (child-2).
          select jsonb_build_object('kind', 'waitlist', 'id', w.id, 'child', w.child_first_name, 'age_band', w.age_band, 'page', b.name,
                   'granted', d.granted, 'version', d.text_version, 'at', d.decided_at)
            from public.waitlist_entry w
            join public.business b on b.id = w.business_id
            left join lateral (
              select x.granted, x.text_version, x.decided_at from public.consent x
               where x.profile_id = w.profile_id and x.purpose = 'child_data' and x.subject_ref = w.id
               order by x.decided_at desc, x.id desc limit 1) d on true
           where w.profile_id = (select auth.uid()) and w.status in ('waiting', 'offered') and w.child_first_name is not null
        ) z), '[]'::jsonb)
  ) end
$$;

create or replace function public.child_data_withdraw(p_subject uuid, p_locale text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.student;
  t public.trial_request;
  w public.waitlist_entry;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if coalesce(p_locale, '') not in ('en', 'hi') then raise exception 'bad locale' using errcode = '22023'; end if;
  select * into s from public.student x where x.id = p_subject and x.parent_profile_id = uid and x.purged_at is null for update;
  if found then
    -- Joined from a waitlist and nothing newer: the answer taken back is child-2.
    if (select c.text_version from public.consent c where c.profile_id = uid and c.purpose = 'child_data' and c.subject_ref = s.id
         order by c.decided_at desc, c.id desc limit 1) = 'child-2' then
      perform private.waitlist_consent_log(uid, s.id, false, 'child-2', p_locale);
    else
      perform private.consent_child_log(uid, s.id, false, 'child-1', p_locale);
    end if;
    perform private.child_remove(s.id, uid);
    return 'ok';
  end if;
  select * into t from public.trial_request x where x.id = p_subject and x.requester_id = uid and x.child_first_name is not null for update;
  if found then
    perform private.consent_child_log(uid, t.id, false, 'child-1', p_locale);
    update public.trial_request x
       set child_first_name = null,
           status = case when x.status in ('requested', 'accepted') then 'cancelled' else x.status end,
           decided_at = case when x.status in ('requested', 'accepted') then now() else x.decided_at end
     where x.id = t.id;
    perform private.audit_count(uid, 'trial.child_withdrawn', 'business:' || t.business_id::text, 1);
    return 'ok';
  end if;
  select * into w from public.waitlist_entry x where x.id = p_subject and x.profile_id = uid and x.child_first_name is not null for update;
  if found then
    perform private.waitlist_consent_log(uid, w.id, false, 'child-2', p_locale);
    perform private.waitlist_close(w.id, 'left');
    perform private.audit_count(uid, 'waitlist.child_withdrawn', 'business:' || w.business_id::text, 1);
    return 'ok';
  end if;
  return 'gone';
end;
$$;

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
  -- S13c run 2: the pauses (the fee rows keep their amounts), and this child on any waitlist of the same page.
  delete from public.fee_pause p using public.enrollment e where p.enrollment_id = e.id and e.student_id = s.id;
  delete from public.waitlist_entry w where w.child_student_id = s.id
     or (w.business_id = s.business_id and w.profile_id = s.parent_profile_id and w.child_first_name is not null
         and lower(btrim(w.child_first_name)) = lower(btrim(s.child_first_name)));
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
  delete from public.fee_pause p using public.enrollment e where p.enrollment_id = e.id and e.student_id = any(ids); -- S13c run 2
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

-- A cancelled date a paused month still counts on is kept (dates only), or the unpaid sum would change by itself.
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
  delete from public.batch_cancel k where k.session_date < private.india_today() - 30
     and (k.session_date < private.india_today() - 400 or not exists (
           select 1 from public.fee_pause p join public.enrollment e on e.id = p.enrollment_id
            where e.batch_id = k.batch_id and p.month = date_trunc('month', k.session_date)::date)); -- S13c run 2
  get diagnostics c = row_count;
  delete from public.batch_extra_slot k where k.session_date < private.india_today() - 30
     and not exists (select 1 from public.attendance_extra a where a.slot_id = k.id); -- S13c
  if n > 0 then perform private.audit_count(null, 'message.purged', null, n); end if;
  if c > 0 then perform private.audit_count(null, 'cancel.purged', null, c); end if;
  return n;
end;
$function$;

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
    -- S13c run 2: the caller's own waitlist entries, and (hosts) the ones on their classes. Never another adult's number.
    'waitlists', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'child', w.child_first_name, 'age_band', w.age_band,
                    'status', w.status, 'asked', w.created_at, 'offered', w.offered_at, 'closed', w.closed_at) order by w.created_at)
                    from public.waitlist_entry w join public.business b on b.id = w.business_id join public.batch x on x.id = w.batch_id
                   where w.profile_id = uid),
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
                        'amount', d.amount, 'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at)
                        || coalesce((select jsonb_build_object('paused', z.date_from::text || ' – ' || z.date_to::text) from public.fee_pause z
                                      where z.enrollment_id = d.enrollment_id and z.month = d.period), '{}'::jsonb) order by d.period)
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
               'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at)
                        || coalesce((select jsonb_build_object('paused', z.date_from::text || ' – ' || z.date_to::text) from public.fee_pause z
                                      where z.enrollment_id = d.enrollment_id and z.month = d.period), '{}'::jsonb) order by d.period, x.name)
               from public.due d join public.enrollment e on e.id = d.enrollment_id join public.batch x on x.id = e.batch_id
               join public.student s on s.id = e.student_id join public.business b on b.id = d.business_id where b.owner_id = uid),
    'waitlist_requests', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'child', w.child_first_name, 'age_band', w.age_band,
                    'status', w.status, 'asked', w.created_at, 'offered', w.offered_at, 'closed', w.closed_at) order by w.created_at)
                    from public.waitlist_entry w join public.business b on b.id = w.business_id join public.batch x on x.id = w.batch_id
                   where b.owner_id = uid),
    'offers', (select jsonb_agg(jsonb_build_object('offer', o.offer, 'dismissed', o.dismissed, 'date', o.updated_at) order by o.updated_at)
                 from public.host_offer o where o.profile_id = uid),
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
