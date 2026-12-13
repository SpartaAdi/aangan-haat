-- S10 · Free trials + parental consent (13 Dec 2026). ADDITIVE ONLY: the database is shared by Production and previews,
-- and Production runs the S9d code until this segment merges. So: new tables, new nullable / defaulted columns, new
-- functions, one widened check (consent.purpose), and `create or replace` of existing functions with the SAME signature
-- and result. Nothing dropped, renamed or rewritten; every old function keeps working for the old code.
--
--   * trial_request: one resident's request for a free first class. RLS on, every privilege revoked, no policies:
--     functions only. The child's first name lives here only while the request is open or accepted; it is wiped at
--     once on decline / cancel / expiry / "Not this time" / enrol (the student row takes over), and 7 days after an
--     accepted trial that never converted (nightly).
--   * business.offers_trial (default off) + business.trial_note (≤ 140, "What to bring").
--   * consent: purpose 'child_data' (wording version child-1, kept in the app), subject_ref = the trial request
--     (trial sheet) or the student (invite link, "Yes, that's us", one-time card). child_data rows only via functions.
--   * live_card gains photo_count (feed "1/3" pill).
--   * my_trial_updates(): trial answers (accepted / declined / expired) for /updates (update_items untouched).
-- The host's flat reaches only the requester, only from Accept until 7 days after the trial date (or while the child
-- is an active student of that page). Never anon, never another resident, never the host side, never a push text.

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
alter table public.business add column if not exists offers_trial boolean not null default false;
alter table public.business add column if not exists trial_note text;
alter table public.business add constraint business_trial_note_check
  check (trial_note is null or char_length(btrim(trial_note)) between 1 and 140);
-- The owner reads them on Your page (row RLS as before); writes only through business_trial_set.
grant select (offers_trial, trial_note) on public.business to authenticated;

-- Widen consent.purpose with child_data (existing rows all satisfy the new check).
alter table public.consent drop constraint consent_purpose_check;
alter table public.consent add constraint consent_purpose_check
  check (purpose in ('adult_declaration', 'terms_privacy', 'alerts', 'class_photos', 'batchmate_visibility', 'child_data'));
alter table public.consent add column if not exists subject_ref uuid;

-- child_data rows only through the S10 functions (they set aangan.consent_rpc for the transaction).
create or replace function private.consent_child_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.purpose = 'child_data' and coalesce(current_setting('aangan.consent_rpc', true), '') <> 'on' then
    raise exception 'child consent only through the app' using errcode = '42501';
  end if;
  if new.subject_ref is not null and new.purpose <> 'child_data' then
    raise exception 'subject only for child consent' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function private.consent_child_guard() from public, anon, authenticated, service_role;
create trigger consent_child_guard before insert on public.consent for each row execute function private.consent_child_guard();

-- The consent wording versions this build accepts for a child (the words live in messages/*.json, key consentChild.*).
create or replace function private.child_consent_version_ok(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select coalesce(p in ('child-1'), false) $$;
revoke execute on function private.child_consent_version_ok(text) from public, anon, authenticated, service_role;

create or replace function private.consent_child_log(p_profile uuid, p_subject uuid, p_granted boolean, p_version text, p_locale text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.child_consent_version_ok(p_version) or p_locale not in ('en', 'hi') then
    raise exception 'bad consent wording' using errcode = '22023';
  end if;
  perform set_config('aangan.consent_rpc', 'on', true);
  insert into public.consent (profile_id, purpose, granted, text_version, locale, subject_ref)
  values (p_profile, 'child_data', p_granted, p_version, p_locale, p_subject);
  perform set_config('aangan.consent_rpc', '', true);
end;
$$;
revoke execute on function private.consent_child_log(uuid, uuid, boolean, text, text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. trial_request
-- ---------------------------------------------------------------------------
create table public.trial_request (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  batch_id uuid not null references public.batch (id) on delete cascade,
  slot_date date not null,
  slot_start text not null check (slot_start ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  slot_end text not null check (slot_end ~ '^([01]\d|2[0-3]):[0-5]\d$' and slot_end > slot_start),
  requester_id uuid not null references public.profile (id) on delete cascade,
  for_self boolean not null default false,
  child_first_name text check (child_first_name is null or char_length(btrim(child_first_name)) between 1 and 30),
  age_band text not null check (age_band in ('2-4', '5-7', '8-10', '11-13', 'adults')),
  -- md5(requester · page · lowercased first name), or 'self': "one trial per child per page" and the 30-day rule
  -- after a decline still work once the name is wiped. Cleared after a year.
  child_key text,
  child_student_id uuid references public.student (id) on delete set null,
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined', 'expired', 'cancelled', 'enrolled', 'ended')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint self_has_no_child check (not for_self or child_first_name is null),
  constraint closed_has_no_child check (status in ('requested', 'accepted') or child_first_name is null)
);
create index trial_request_business on public.trial_request (business_id, status);
create index trial_request_requester on public.trial_request (requester_id, created_at desc);
create index trial_request_batch_slot on public.trial_request (batch_id, slot_date) where status = 'accepted';
create index trial_request_student on public.trial_request (child_student_id) where child_student_id is not null;
alter table public.trial_request enable row level security;
revoke all on public.trial_request from public, anon, authenticated, service_role;

-- "Now" for trials follows private.clock() (tests move it); IST date from the same clock.
create or replace function private.trial_today()
returns date
language sql
stable
set search_path = ''
as $$ select (private.clock() at time zone 'Asia/Kolkata')::date $$;
revoke execute on function private.trial_today() from public, anon, authenticated, service_role;

-- What a request is right now: a waiting one expires at the class start; an accepted one ends 7 days after.
create or replace function private.trial_state(r public.trial_request)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when r.status = 'requested' and private.clock() >= private.class_at(r.slot_date, r.slot_start) then 'expired'
    when r.status = 'accepted' and private.trial_today() > r.slot_date + 7 then 'ended'
    else r.status end
$$;
revoke execute on function private.trial_state(public.trial_request) from public, anon, authenticated, service_role;

-- Seats taken on one date: students expected that day (no caller filter: a number only) + accepted trials that day.
create or replace function private.slot_taken(p_batch uuid, p_date date)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::int
            from public.enrollment e
            join public.student s on s.id = e.student_id
           where e.batch_id = p_batch and s.purged_at is null and e.joined_on <= p_date
             and (e.status in ('trial', 'active') or (e.status = 'left' and e.left_on > p_date))
             and extract(isodow from p_date)::smallint = any(private.days_on(e.id, p_date)))
       + (select count(*)::int from public.trial_request r
           where r.batch_id = p_batch and r.slot_date = p_date and r.status = 'accepted')
$$;
revoke execute on function private.slot_taken(uuid, date) from public, anon, authenticated, service_role;

-- The next 3 class dates within 14 days that haven't started, aren't cancelled and have a seat. Times follow
-- one-day changes and per-weekday times.
create or replace function private.trial_slot_list(p_batch uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  x public.batch;
  d date;
  today date := private.trial_today();
  s text;
  e text;
  out jsonb := '[]'::jsonb;
begin
  select * into x from public.batch where id = p_batch and active;
  if not found then return out; end if;
  for d in select g::date from generate_series(today, today + 14, interval '1 day') g loop
    exit when jsonb_array_length(out) >= 3;
    continue when not (extract(isodow from d)::int = any(x.days));
    continue when private.is_cancelled(x.id, d);
    s := private.batch_start_on(x.id, d);
    e := private.batch_end_on(x.id, d);
    continue when private.clock() >= private.class_at(d, s);
    continue when private.slot_taken(x.id, d) >= x.capacity;
    out := out || jsonb_build_array(jsonb_build_object('date', d, 'start', s, 'end', e));
  end loop;
  return out;
end;
$$;
revoke execute on function private.trial_slot_list(uuid) from public, anon, authenticated, service_role;

-- Anon-safe: for a live class page that offers trials, its batches with open slots. Dates and times only: no counts
-- of children, no names, no seats number.
create or replace function public.trial_slots(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  select * into b from public.business z
   where z.page_code = p_code and z.status = 'live' and z.owner_id is not null and z.type = 'class' and z.offers_trial;
  if not found then return jsonb_build_object('offers', false, 'batches', '[]'::jsonb); end if;
  return jsonb_build_object('offers', true, 'batches', coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'age_band', x.age_band, 'slots', sl.list)
                     order by sl.list -> 0 ->> 'date', sl.list -> 0 ->> 'start', x.name)
      from public.batch x
      cross join lateral (select private.trial_slot_list(x.id) as list) sl
     where x.business_id = b.id and x.active and jsonb_array_length(sl.list) > 0), '[]'::jsonb));
end;
$$;
revoke execute on function public.trial_slots(text) from public;
grant execute on function public.trial_slots(text) to anon, authenticated;

-- The children this person can pick instead of retyping: linked children + their own open trial requests.
create or replace function public.my_children()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'age_band', c.band) order by lower(c.name)), '[]'::jsonb)
    from (
      select distinct on (lower(btrim(n.name))) btrim(n.name) as name, n.band
        from (
          select s.child_first_name as name, s.age_band as band, s.updated_at as at
            from public.student s
           where s.parent_profile_id = (select auth.uid()) and s.consent_state = 'parent_confirmed'
             and s.purged_at is null and s.child_first_name is not null and s.age_band <> 'adults'
          union all
          select r.child_first_name, r.age_band, r.created_at
            from public.trial_request r
           where r.requester_id = (select auth.uid()) and r.status in ('requested', 'accepted') and r.child_first_name is not null
        ) n
       where (select auth.uid()) is not null
       order by lower(btrim(n.name)), n.at desc
    ) c
$$;
revoke execute on function public.my_children() from public, anon;
grant execute on function public.my_children() to authenticated;

-- Book. Returns {ok, id} or {ok:false, problem}. Problems: no_phone · own · gone · slot · child · band · consent ·
-- max_open · daily · already · declined.
create or replace function public.trial_request_create(p_batch uuid, p_date date, p_for_self boolean, p_child text,
                                                       p_band text, p_version text, p_locale text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  x public.batch;
  b public.business;
  slot jsonb;
  cn text := nullif(btrim(coalesce(p_child, '')), '');
  self boolean;
  band text;
  ck text;
  rid uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if private.my_confirmed_phone() is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
  select * into x from public.batch where id = p_batch and active;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  select * into b from public.business z
   where z.id = x.business_id and z.status = 'live' and z.owner_id is not null and z.type = 'class' and z.offers_trial;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if b.owner_id = uid then return jsonb_build_object('ok', false, 'problem', 'own'); end if;

  select s into slot from jsonb_array_elements(private.trial_slot_list(x.id)) s where (s ->> 'date')::date = p_date;
  if slot is null then return jsonb_build_object('ok', false, 'problem', 'slot'); end if;

  self := x.age_band = 'adults' or coalesce(p_for_self, false);
  if self then
    cn := null;
    band := 'adults';
    ck := 'self';
  else
    if cn is null or not private.name_ok(cn, 30) or cn ~ '\d' then return jsonb_build_object('ok', false, 'problem', 'child'); end if;
    band := coalesce(p_band, x.age_band);
    if band not in ('2-4', '5-7', '8-10', '11-13') then return jsonb_build_object('ok', false, 'problem', 'band'); end if;
    if not private.child_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi') then
      return jsonb_build_object('ok', false, 'problem', 'consent');
    end if;
    ck := md5(uid::text || ':' || b.id::text || ':' || lower(cn));
  end if;

  perform 1 from public.profile where id = uid for update;  -- one request at a time per person
  if (select count(*) from public.trial_request r
       where r.requester_id = uid and private.trial_state(r) in ('requested', 'accepted')
         and private.clock() < private.class_at(r.slot_date, r.slot_end)) >= 3 then
    return jsonb_build_object('ok', false, 'problem', 'max_open');
  end if;
  if exists (select 1 from public.trial_request r where r.requester_id = uid and r.business_id = b.id and r.child_key = ck
              and (r.status in ('requested', 'accepted', 'enrolled', 'ended'))) then
    return jsonb_build_object('ok', false, 'problem', 'already');
  end if;
  if exists (select 1 from public.trial_request r where r.requester_id = uid and r.business_id = b.id and r.child_key = ck
              and r.status = 'declined' and r.decided_at > private.clock() - interval '30 days') then
    return jsonb_build_object('ok', false, 'problem', 'declined');
  end if;
  if not public.rate_limit_hit('trial_request', md5(uid::text), 10, 86400) then
    return jsonb_build_object('ok', false, 'problem', 'daily');
  end if;

  insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self,
                                    child_first_name, age_band, child_key)
  values (b.id, x.id, p_date, slot ->> 'start', slot ->> 'end', uid, self, cn, band, ck)
  returning id into rid;
  if not self then perform private.consent_child_log(uid, rid, true, p_version, p_locale); end if;
  perform private.audit_count(uid, 'trial.requested', 'business:' || b.id::text, 1);
  perform private.count_event('trial_requested');
  return jsonb_build_object('ok', true, 'id', rid);
end;
$$;
revoke execute on function public.trial_request_create(uuid, date, boolean, text, text, text, text) from public, anon;
grant execute on function public.trial_request_create(uuid, date, boolean, text, text, text, text) to authenticated;

-- The requester cancels until the class starts.
create or replace function public.trial_request_cancel(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request;
begin
  select * into r from public.trial_request where id = p_id and requester_id = (select auth.uid()) for update;
  if not found then return 'gone'; end if;
  if private.trial_state(r) not in ('requested', 'accepted') or private.clock() >= private.class_at(r.slot_date, r.slot_start) then
    return 'too_late';
  end if;
  update public.trial_request set status = 'cancelled', decided_at = now(), child_first_name = null where id = r.id;
  perform private.audit_count(r.requester_id, 'trial.cancelled', 'business:' || r.business_id::text, 1);
  return 'cancelled';
end;
$$;
revoke execute on function public.trial_request_cancel(uuid) from public, anon;
grant execute on function public.trial_request_cancel(uuid) to authenticated;

-- Is the host's address shown to this requester for this request now?
create or replace function private.trial_reveal(r public.trial_request)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (r.status = 'accepted' and private.trial_today() <= r.slot_date + 7)
      or (r.status = 'enrolled' and exists (
            select 1 from public.enrollment e join public.batch x on x.id = e.batch_id
             where e.student_id = r.child_student_id and x.business_id = r.business_id and e.status in ('trial', 'active')))
$$;
revoke execute on function private.trial_reveal(public.trial_request) from public, anon, authenticated, service_role;

-- The requester's trials (last 30 days of slots, newest first). Address + note only inside the reveal window.
create or replace function public.my_trials()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(row order by (row ->> 'sort') desc), '[]'::jsonb) from (
    select jsonb_build_object(
             'id', r.id,
             'state', private.trial_state(r),
             'page', b.name,
             'code', b.page_code,
             'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
             'batch', x.name,
             'date', r.slot_date, 'start', r.slot_start, 'end', r.slot_end,
             'for_self', r.for_self,
             'child', coalesce(r.child_first_name, (select s.child_first_name from public.student s where s.id = r.child_student_id)),
             'age_band', r.age_band,
             'can_cancel', private.trial_state(r) in ('requested', 'accepted') and private.clock() < private.class_at(r.slot_date, r.slot_start),
             'flat', case when private.trial_reveal(r) then (select p.flat_no from public.profile p where p.id = b.owner_id) end,
             'note', case when private.trial_reveal(r) then b.trial_note end,
             'sort', to_char(r.slot_date, 'YYYY-MM-DD') || r.slot_start || r.created_at::text) as row
      from public.trial_request r
      join public.business b on b.id = r.business_id
      join public.batch x on x.id = r.batch_id
     where (select auth.uid()) is not null and r.requester_id = (select auth.uid())
       and r.slot_date >= private.trial_today() - 30
  ) t
$$;
revoke execute on function public.my_trials() from public, anon;
grant execute on function public.my_trials() to authenticated;

-- The host's requests across her pages: waiting, accepted (upcoming), and accepted whose class has started (Enrol? /
-- Not this time). Parent's first name only: never phone, flat or tower.
create or replace function public.host_trial_requests()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(row order by row ->> 'sort'), '[]'::jsonb) from (
    select jsonb_build_object(
             'id', r.id,
             'state', private.trial_state(r),
             'decide', private.trial_state(r) = 'accepted' and private.clock() >= private.class_at(r.slot_date, r.slot_start),
             'page', b.name,
             'batch', x.name,
             'batch_id', x.id,
             'date', r.slot_date, 'start', r.slot_start, 'end', r.slot_end,
             'for_self', r.for_self,
             'child', r.child_first_name,
             'age_band', r.age_band,
             'parent', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = r.requester_id),
             'sort', (case private.trial_state(r) when 'requested' then '0' else '1' end) || to_char(r.slot_date, 'YYYY-MM-DD') || r.slot_start) as row
      from public.trial_request r
      join public.business b on b.id = r.business_id and b.owner_id = (select auth.uid())
      join public.batch x on x.id = r.batch_id
     where (select auth.uid()) is not null and private.trial_state(r) in ('requested', 'accepted')
  ) t
$$;
revoke execute on function public.host_trial_requests() from public, anon;
grant execute on function public.host_trial_requests() to authenticated;

-- Waiting requests count for Today's card.
create or replace function public.host_trial_waiting()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.trial_request r
    join public.business b on b.id = r.business_id and b.owner_id = (select auth.uid())
   where (select auth.uid()) is not null
     and (private.trial_state(r) = 'requested'
          or (private.trial_state(r) = 'accepted' and private.clock() >= private.class_at(r.slot_date, r.slot_start)))
$$;
revoke execute on function public.host_trial_waiting() from public, anon;
grant execute on function public.host_trial_waiting() to authenticated;

create or replace function private.my_trial(p_id uuid)
returns public.trial_request
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request;
begin
  select t.* into r from public.trial_request t join public.business b on b.id = t.business_id
   where t.id = p_id and b.owner_id = (select auth.uid()) for update of t;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  return r;
end;
$$;
revoke execute on function private.my_trial(uuid) from public, anon, authenticated, service_role;

-- Accept / Decline. Returns {ok, state} or {ok:false, problem: gone | full}.
create or replace function public.host_trial_decide(p_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request := private.my_trial(p_id);
  cap int;
begin
  if private.trial_state(r) <> 'requested' then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if p_accept then
    select capacity into cap from public.batch where id = r.batch_id;
    if private.slot_taken(r.batch_id, r.slot_date) >= cap then return jsonb_build_object('ok', false, 'problem', 'full'); end if;
    update public.trial_request set status = 'accepted', decided_at = now() where id = r.id;
  else
    update public.trial_request set status = 'declined', decided_at = now(), child_first_name = null where id = r.id;
  end if;
  perform private.audit_count((select auth.uid()), case when p_accept then 'trial.accepted' else 'trial.declined' end,
                              'business:' || r.business_id::text, 1);
  return jsonb_build_object('ok', true, 'state', case when p_accept then 'accepted' else 'declined' end);
end;
$$;
revoke execute on function public.host_trial_decide(uuid, boolean) from public, anon;
grant execute on function public.host_trial_decide(uuid, boolean) to authenticated;

-- "Not this time": the trial ends now and the child's name goes at once.
create or replace function public.host_trial_close(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request := private.my_trial(p_id);
begin
  if private.trial_state(r) <> 'accepted' then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  update public.trial_request set status = 'ended', decided_at = now(), child_first_name = null where id = r.id;
  perform private.audit_count((select auth.uid()), 'trial.closed', 'business:' || r.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.host_trial_close(uuid) from public, anon;
grant execute on function public.host_trial_close(uuid) to authenticated;

-- Enrol: an active student from the trial date (S5 roster_add_joined; owner checks inside), linked to the requester
-- (parent_confirmed: they consented on the trial sheet). Fees (S7) start as for any student.
-- Returns {ok, enrollment} or {ok:false, problem: gone | early | no_phone | over (+ live, capacity)}.
create or replace function public.host_trial_enrol(p_id uuid, p_allow_over boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request := private.my_trial(p_id);
  ph text;
  pn text;
  res jsonb;
  sid uuid;
  eid uuid;
  joined date;
  today date := private.india_today();
begin
  if private.trial_state(r) <> 'accepted' then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if private.clock() < private.class_at(r.slot_date, r.slot_start) then return jsonb_build_object('ok', false, 'problem', 'early'); end if;
  select substr(u.phone, 3) into ph from auth.users u
   where u.id = r.requester_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$';
  if ph is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
  select nullif(btrim(p.full_name), '') into pn from public.profile p where p.id = r.requester_id;
  if pn is not null and not private.name_ok(pn, 60) then pn := null; end if;
  joined := case when r.slot_date between today - 60 and today then r.slot_date else today end;
  res := public.roster_add_joined(r.batch_id,
           jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('phone', ph, 'parent_name', pn,
                                                                   'child_first_name', r.child_first_name, 'age_band', r.age_band))),
           p_allow_over, joined);
  if not coalesce((res ->> 'ok')::boolean, false) then
    return jsonb_build_object('ok', false, 'problem', res ->> 'problem', 'live', res -> 'live', 'capacity', res -> 'capacity');
  end if;
  select e.id, e.student_id into eid, sid from public.enrollment e join public.student s on s.id = e.student_id
   where e.batch_id = r.batch_id and e.status <> 'left' and s.parent_phone = ph and s.purged_at is null
     and lower(coalesce(btrim(s.child_first_name), '')) = lower(coalesce(btrim(r.child_first_name), ''))
   order by e.created_at desc limit 1;
  if eid is null then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  perform private.roster_link_parent(r.requester_id, r.business_id, ph);
  update public.trial_request set status = 'enrolled', decided_at = now(), child_first_name = null, child_student_id = sid
   where id = r.id;
  perform private.audit_count((select auth.uid()), 'trial.enrolled', 'business:' || r.business_id::text, 1);
  return jsonb_build_object('ok', true, 'enrollment', eid);
end;
$$;
revoke execute on function public.host_trial_enrol(uuid, boolean) from public, anon;
grant execute on function public.host_trial_enrol(uuid, boolean) to authenticated;

-- Your page: the "Free first class" switch + "What to bring" note (class pages only).
create or replace function public.business_trial_set(p_business uuid, p_on boolean, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business;
  nt text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into b from public.business where id = p_business and owner_id = (select auth.uid()) for update;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if b.type <> 'class' then return jsonb_build_object('ok', false, 'problem', 'type'); end if;
  if nt is not null and (char_length(nt) > 140 or nt ~ '\d{5}' or nt ~* '\m[ab]\s?\d{1,2}\s?[-/]\s?\d{2,4}\M') then
    return jsonb_build_object('ok', false, 'problem', 'note');
  end if;
  update public.business set offers_trial = coalesce(p_on, false), trial_note = nt where id = b.id;
  perform private.audit_count((select auth.uid()), case when coalesce(p_on, false) then 'trial.offered' else 'trial.stopped' end,
                              'business:' || b.id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.business_trial_set(uuid, boolean, text) from public, anon;
grant execute on function public.business_trial_set(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Consent on the other doors (invite link, "Yes, that's us") + the one-time card
-- ---------------------------------------------------------------------------
-- New functions; the S5/S8 ones stay for the code already on Production until this merges (no breaking change on a
-- shared database). The S10 screens call only these. Consent is logged for the child the parent saw named.
create or replace function public.roster_invite_accept_v2(p_token text, p_version text, p_locale text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  sid uuid;
  res text;
begin
  if (select auth.uid()) is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not private.child_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi') then return 'consent'; end if;
  if p_token is not null and p_token ~ '^[A-Za-z0-9_-]{32}$' then
    select t.student_id into sid from public.roster_invite t where t.token_hash = private.token_hash(p_token);
  end if;
  res := public.roster_invite_accept(p_token);
  if res = 'linked' and sid is not null then
    perform private.consent_child_log((select auth.uid()), sid, true, p_version, p_locale);
  end if;
  return res;
end;
$$;
revoke execute on function public.roster_invite_accept_v2(text, text, text) from public, anon;
grant execute on function public.roster_invite_accept_v2(text, text, text) to authenticated;

create or replace function public.roster_match_answer_v2(p_student uuid, p_yes boolean, p_version text, p_locale text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  res text;
begin
  if (select auth.uid()) is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_yes and (not private.child_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi')) then return 'consent'; end if;
  res := public.roster_match_answer(p_student, p_yes);
  if p_yes and res = 'linked' then
    perform private.consent_child_log((select auth.uid()), p_student, true, p_version, p_locale);
  end if;
  return res;
end;
$$;
revoke execute on function public.roster_match_answer_v2(uuid, boolean, text, text) from public, anon;
grant execute on function public.roster_match_answer_v2(uuid, boolean, text, text) to authenticated;

-- Linked children with no child_data decision yet (the one-time "Please confirm what we keep" card).
create or replace function public.my_consent_cards()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('student', s.id, 'child', s.child_first_name, 'age_band', s.age_band,
                                               'page', b.name,
                                               'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id))
                            order by s.created_at), '[]'::jsonb)
    from public.student s
    join public.business b on b.id = s.business_id
   where (select auth.uid()) is not null and s.parent_profile_id = (select auth.uid()) and s.consent_state = 'parent_confirmed'
     and s.purged_at is null and s.age_band <> 'adults'
     and not exists (select 1 from public.consent c where c.profile_id = s.parent_profile_id and c.purpose = 'child_data' and c.subject_ref = s.id)
     and not exists (select 1 from public.trial_request r where r.child_student_id = s.id and r.requester_id = s.parent_profile_id)
$$;
revoke execute on function public.my_consent_cards() from public, anon;
grant execute on function public.my_consent_cards() to authenticated;

-- The card's answer (Yes / Not now). Logged either way; nothing is deleted by it.
create or replace function public.consent_child_answer(p_student uuid, p_granted boolean, p_version text, p_locale text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.student s where s.id = p_student and s.parent_profile_id = uid and s.purged_at is null) then
    return 'gone';
  end if;
  if not private.child_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi') then return 'consent'; end if;
  perform private.consent_child_log(uid, p_student, coalesce(p_granted, false), p_version, p_locale);
  return 'ok';
end;
$$;
revoke execute on function public.consent_child_answer(uuid, boolean, text, text) from public, anon;
grant execute on function public.consent_child_answer(uuid, boolean, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Alerts (S8 pattern: the server asks who gets what after the reply; one alert per event via push_log)
-- ---------------------------------------------------------------------------
-- kind: new (→ host, when the requester just asked) · accepted / declined (→ requester, when the host just decided).
-- Returns no flat, no phone: the push text carries first names, the class and the time only.
create or replace function public.system_push_trial(p_actor uuid, p_trial uuid)
returns table (profile_id uuid, kind text, child text, class text, host text, slot_date date, slot_start text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  k text;
  n int;
begin
  if p_actor is null then return; end if;
  select t.*, z.owner_id as owner, x.name as batch_name,
         (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = z.owner_id) as host_name
    into r
    from public.trial_request t join public.business z on z.id = t.business_id join public.batch x on x.id = t.batch_id
   where t.id = p_trial;
  if not found then return; end if;
  if r.status = 'requested' and r.requester_id = p_actor and r.created_at > now() - interval '10 minutes' and r.owner is not null then
    k := 'new';
    profile_id := r.owner;
    child := null; -- never a child's name on a lock screen (S10 rule): the alert names the class only
  elsif r.status in ('accepted', 'declined') and r.owner = p_actor and r.decided_at > now() - interval '10 minutes' then
    k := r.status;
    profile_id := r.requester_id;
    child := null;
  else
    return;
  end if;
  insert into private.push_log (key) values ('trial:' || p_trial || ':' || k) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return; end if;
  kind := k; class := r.batch_name; host := r.host_name; slot_date := r.slot_date; slot_start := r.slot_start;
  return next;
end;
$$;
revoke execute on function public.system_push_trial(uuid, uuid) from public, anon, authenticated;
grant execute on function public.system_push_trial(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Retention (nightly, in the daily cron): settle expired / ended trials and wipe names; counts only in audit_log.
-- ---------------------------------------------------------------------------
create or replace function public.system_purge_trials()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_exp int;
  n_end int;
  n_wipe int;
  n_key int;
  n_del int;
begin
  update public.trial_request r set status = 'expired', decided_at = private.class_at(r.slot_date, r.slot_start), child_first_name = null
   where r.status = 'requested' and private.clock() >= private.class_at(r.slot_date, r.slot_start);
  get diagnostics n_exp = row_count;
  update public.trial_request r set status = 'ended', decided_at = now(), child_first_name = null
   where r.status = 'accepted' and private.trial_today() > r.slot_date + 7;
  get diagnostics n_end = row_count;
  update public.trial_request r set child_first_name = null
   where r.child_first_name is not null and r.status not in ('requested', 'accepted');
  get diagnostics n_wipe = row_count;
  update public.trial_request r set child_key = null
   where r.child_key is not null and coalesce(r.decided_at, r.created_at) < now() - interval '365 days';
  get diagnostics n_key = row_count;
  delete from public.trial_request r
   where r.status not in ('requested', 'accepted') and r.created_at < now() - interval '400 days';
  get diagnostics n_del = row_count;
  if n_exp > 0 then perform private.audit_count(null, 'trial.expired', null, n_exp); end if;
  if n_end > 0 then perform private.audit_count(null, 'trial.ended', null, n_end); end if;
  if n_wipe > 0 then perform private.audit_count(null, 'trial.wiped', null, n_wipe); end if;
  return jsonb_build_object('expired', n_exp, 'ended', n_end, 'wiped', n_wipe, 'keys', n_key, 'deleted', n_del);
end;
$$;
revoke execute on function public.system_purge_trials() from public, anon, authenticated;
grant execute on function public.system_purge_trials() to service_role;

-- ---------------------------------------------------------------------------
-- 6. /updates: trial answers. A separate function (not private.update_items) so the S9d code on Production, which
--    reads update_items, never meets a row kind it doesn't know. The S10 /updates page merges these in.
-- ---------------------------------------------------------------------------
create or replace function public.my_trial_updates()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id,
           'state', private.trial_state(r),
           'at', case when private.trial_state(r) = 'expired' then private.class_at(r.slot_date, r.slot_start) else r.decided_at end,
           'child', case when r.for_self then null else r.child_first_name end,
           'for_self', r.for_self,
           'batch', x.name,
           'page', b.name,
           'code', b.page_code,
           'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
           'date', r.slot_date, 'start', r.slot_start, 'end', r.slot_end,
           'flat', case when private.trial_reveal(r) then (select p.flat_no from public.profile p where p.id = b.owner_id) end)
         order by coalesce(r.decided_at, r.created_at) desc), '[]'::jsonb)
    from public.trial_request r
    join public.business b on b.id = r.business_id
    join public.batch x on x.id = r.batch_id
   where (select auth.uid()) is not null and r.requester_id = (select auth.uid())
     and private.trial_state(r) in ('accepted', 'declined', 'expired')
     and coalesce(r.decided_at, r.created_at) >= now() - interval '90 days'
$$;
revoke execute on function public.my_trial_updates() from public, anon;
grant execute on function public.my_trial_updates() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Feed card photo count (live photos only)
-- ---------------------------------------------------------------------------
create or replace function private.live_card(p_business uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'audience', to_jsonb(b.audience),
    'photo', (select ph.id from public.business_photo ph
               where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null
               order by ph.sort, ph.created_at limit 1),
    'photo_count', (select count(*)::int from public.business_photo ph
                     where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null),
    'published_at', b.published_at,
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
               'age_band', x.age_band, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end
  )
  from public.business b
  where b.id = p_business and b.owner_id is not null and b.status = 'live'
$$;
