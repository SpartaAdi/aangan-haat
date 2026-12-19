-- S12a · Your data, your choice (19 Dec 2026). Additive only: two new tables, new functions, new cron jobs.
--   1. account_deletion: "Delete my account" with a 7-day grace period (Q2). Pages close at once; the nightly job
--      deletes the account when the date comes (the server deletes the sign-in user; the database cascades).
--   2. page_report: "Report this page". Child safety pauses a live page at once (Q4: signed in, once per person per
--      page; after 2 false alarms in 30 days the auto-pause waits for Aditya). Others go to the admin inbox.
--   3. my_consents / child_data_withdraw: "What you agreed to". Taking back a child's data deletes the child's
--      record on the host's list; fee rows stay as "Removed student" with amounts and paid dates (Q3).
--   4. my_data_export: "Download my data" (3 a day, counted in audit_log, counts only).
--   5. Retention gaps: resolved complaints / help requests / page reports kept 1 year after closing (Q6), cancelled
--      deletion requests 30 days, pg_cron history 7 days; the SMS-code sweep runs every 5 minutes.
-- Nothing is dropped, renamed or made NOT NULL. No foreign key changes.

-- ---------------------------------------------------------------------------
-- 0. Removing one child from a host's list (used by take-back and by account deletion). The same rows the S5/S6
--    90-day leaver purge removes, at once: invite links, attendance, notices, days history and the deliveries of
--    host messages to that enrolment; trial requests for the child lose the name; enrolments end today. The student
--    row stays as an empty stub (no names, no phone, no parent) so the host's fee rows keep their amounts and dates.
-- ---------------------------------------------------------------------------
create or replace function private.child_remove(p_student uuid, p_actor uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.student;
begin
  select * into s from public.student x where x.id = p_student and x.purged_at is null for update;
  if not found then return false; end if;
  delete from public.roster_invite k where k.student_id = s.id;
  delete from public.attendance a where a.student_id = s.id;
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
$$;
revoke execute on function private.child_remove(uuid, uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. What you agreed to
-- ---------------------------------------------------------------------------
-- Account purposes (latest decision each) + one line per child: linked children on hosts' lists and the children
-- named in the caller's open trial requests. Only the caller's own rows.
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
        ) z), '[]'::jsonb)
  ) end
$$;
revoke execute on function public.my_consents() from public, anon;
grant execute on function public.my_consents() to authenticated;

-- Take back a child's data. p_subject = a linked student (the child on a host's list) or an open trial request.
-- Logs a new consent row (granted = false), then deletes what the host holds about the child (Q3).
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
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if coalesce(p_locale, '') not in ('en', 'hi') then raise exception 'bad locale' using errcode = '22023'; end if;
  select * into s from public.student x where x.id = p_subject and x.parent_profile_id = uid and x.purged_at is null for update;
  if found then
    perform private.consent_child_log(uid, s.id, false, 'child-1', p_locale);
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
  return 'gone';
end;
$$;
revoke execute on function public.child_data_withdraw(uuid, text) from public, anon;
grant execute on function public.child_data_withdraw(uuid, text) to authenticated;

-- The host's side: how many children a parent removed from this host's pages in the last 30 days (a number only).
create or replace function public.host_children_removed()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.audit_log a
   where a.action = 'child.removed_by_parent' and a.at > now() - interval '30 days'
     and a.target in (select 'business:' || b.id::text from public.business b where b.owner_id = (select auth.uid()))
$$;
revoke execute on function public.host_children_removed() from public, anon;
grant execute on function public.host_children_removed() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Delete my account (Q2: 7-day grace)
-- ---------------------------------------------------------------------------
create table public.account_deletion (
  profile_id uuid primary key references public.profile (id) on delete cascade,
  requested_at timestamptz not null default now(),
  due_at timestamptz not null,
  cancelled_at timestamptz,
  constraint due_after_request check (due_at > requested_at)
);
alter table public.account_deletion enable row level security;
revoke all on public.account_deletion from public, anon, authenticated, service_role;
-- No policies: only the functions below read or write it.

-- Closing a page for a deletion: the S7d close (batches end, students marked left, unused invites stop), but it
-- also closes a page Aangan paused (the host can't use Close on one) so nothing of a leaving host stays public.
create or replace function private.page_close_for_delete(p_business uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.enrollment e set status = 'left', left_on = private.india_today()
    from public.batch bt
   where bt.id = e.batch_id and bt.business_id = p_business and bt.active and e.status <> 'left';
  update public.batch set active = false, archived_at = now() where business_id = p_business and active;
  update public.roster_invite k set revoked_at = now()
    from public.student s
   where s.id = k.student_id and s.business_id = p_business and k.used_at is null and k.revoked_at is null;
  update public.business set status = 'draft', status_at = now(), closed_at = coalesce(closed_at, now()) where id = p_business;
  perform private.audit_count(p_actor, 'page.closed_for_delete', 'business:' || p_business::text, 1);
end;
$$;
revoke execute on function private.page_close_for_delete(uuid, uuid) from public, anon, authenticated, service_role;

create or replace function public.account_delete_request()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  due timestamptz := now() + interval '7 days';
  b record;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  -- An admin account owns concierge imports and drafts (no ON DELETE on those links): another admin removes the
  -- admin role first.
  if exists (select 1 from public.profile p where p.id = uid and 'admin' = any (p.roles)) then
    raise exception 'admin account' using errcode = '55000';
  end if;
  insert into public.account_deletion (profile_id, requested_at, due_at) values (uid, now(), due)
    on conflict (profile_id) do update set requested_at = now(), due_at = excluded.due_at, cancelled_at = null;
  for b in select x.id from public.business x where x.owner_id = uid and (x.closed_at is null or x.status <> 'draft') loop
    perform private.page_close_for_delete(b.id, uid);
  end loop;
  perform private.audit_user(uid, 'account.delete_requested', 'profile:' || uid::text);
  perform private.count_event('account_delete_requested');
  return due;
end;
$$;
revoke execute on function public.account_delete_request() from public, anon;
grant execute on function public.account_delete_request() to authenticated;

create or replace function public.account_delete_cancel()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  update public.account_deletion set cancelled_at = now() where profile_id = uid and cancelled_at is null;
  if not found then return false; end if;
  perform private.audit_user(uid, 'account.delete_cancelled', 'profile:' || uid::text);
  return true;
end;
$$;
revoke execute on function public.account_delete_cancel() from public, anon;
grant execute on function public.account_delete_cancel() to authenticated;

-- The date the caller's account will be deleted, or null.
create or replace function public.account_delete_state()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select d.due_at from public.account_deletion d where d.profile_id = (select auth.uid()) and d.cancelled_at is null
$$;
revoke execute on function public.account_delete_state() from public, anon;
grant execute on function public.account_delete_state() to authenticated;

-- Nightly (service role): accounts whose date has come. For each: the children they're linked to as a parent leave
-- the hosts' lists (Q3, as a take-back), every page is closed (again, in case one was reopened), and the flat-check
-- files still in storage are returned so the server deletes them before it deletes the sign-in user.
create or replace function public.system_account_delete_due()
returns table (profile_id uuid, files text[])
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  s record;
  b record;
begin
  for d in select x.profile_id from public.account_deletion x
            where x.cancelled_at is null and x.due_at <= now()
              and not exists (select 1 from public.profile p where p.id = x.profile_id and 'admin' = any (p.roles))
            order by x.due_at limit 200 loop
    for s in select x.id from public.student x where x.parent_profile_id = d.profile_id and x.purged_at is null loop
      perform private.child_remove(s.id, d.profile_id);
    end loop;
    for b in select x.id from public.business x where x.owner_id = d.profile_id and (x.closed_at is null or x.status <> 'draft') loop
      perform private.page_close_for_delete(b.id, d.profile_id);
    end loop;
    profile_id := d.profile_id;
    files := coalesce((select array_agg(v.file_path) from public.verification_request v
                        where v.profile_id = d.profile_id and v.file_path is not null), '{}');
    return next;
  end loop;
end;
$$;
revoke execute on function public.system_account_delete_due() from public, anon, authenticated;
grant execute on function public.system_account_delete_due() to service_role;

-- After the server deleted the sign-in user (the profile and everything it owns went with it): one audit row.
create or replace function public.system_account_deleted(p_profile uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.profile p where p.id = p_profile) then return false; end if;
  perform private.audit(null, 'account.deleted', 'profile:' || p_profile::text);
  perform private.count_event('account_deleted');
  return true;
end;
$$;
revoke execute on function public.system_account_deleted(uuid) from public, anon, authenticated;
grant execute on function public.system_account_deleted(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Report this page
-- ---------------------------------------------------------------------------
create table public.page_report (
  id uuid primary key default gen_random_uuid(),
  ref int generated always as identity unique,
  -- set null + the name kept: a report outlives a page deleted by its host (kept 1 year after it is closed).
  business_id uuid references public.business (id) on delete set null,
  page_name text not null,
  reporter_id uuid references public.profile (id) on delete set null,
  reason text not null check (reason in ('child_safety', 'misleading', 'food_safety', 'other')),
  note text check (note is null or char_length(note) between 1 and 300),
  auto_paused boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed')),
  outcome text check (outcome in ('resumed', 'kept_paused', 'unpublished', 'no_action')),
  created_at timestamptz not null default now(),
  respond_by timestamptz not null,
  closed_at timestamptz,
  closed_by uuid references public.profile (id) on delete set null,
  constraint closed_has_outcome check ((status = 'closed') = (outcome is not null and closed_at is not null))
);
create unique index page_report_once on public.page_report (business_id, reporter_id) where reporter_id is not null and business_id is not null;
create index page_report_open on public.page_report (respond_by) where status = 'open';
create index page_report_business on public.page_report (business_id);
create index page_report_reporter on public.page_report (reporter_id) where reporter_id is not null;
create index page_report_closed_by on public.page_report (closed_by) where closed_by is not null;
alter table public.page_report enable row level security;
revoke all on public.page_report from public, anon, authenticated, service_role;
-- No policies: only the functions below. The host is never told who reported.

-- Signed in only (Q4). Returns {result: ok|already|limit|own|gone, ref, paused}.
create or replace function public.page_report_open(p_code text, p_reason text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  clean text := nullif(regexp_replace(btrim(coalesce(p_note, '')), '\s+', ' ', 'g'), '');
  r public.page_report;
  held boolean;
  paused boolean := false;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if coalesce(p_reason, '') not in ('child_safety', 'misleading', 'food_safety', 'other') then raise exception 'bad reason' using errcode = '22023'; end if;
  if clean is not null and char_length(clean) > 300 then raise exception 'too long' using errcode = '22023'; end if;
  select * into b from public.business x where x.page_code = p_code and x.status in ('live', 'paused') for update;
  if not found then return jsonb_build_object('result', 'gone'); end if;
  if b.owner_id = uid then return jsonb_build_object('result', 'own'); end if;
  select * into r from public.page_report x where x.business_id = b.id and x.reporter_id = uid;
  if found then return jsonb_build_object('result', 'already', 'ref', r.ref); end if;
  if (select count(*) from public.page_report x where x.reporter_id = uid and x.created_at > now() - interval '1 day') >= 5 then
    return jsonb_build_object('result', 'limit');
  end if;
  -- The S9 scrubber takes phone numbers, flat numbers and e-mail addresses out before anything is stored.
  if clean is not null then clean := nullif(left(private.demand_scrub(clean), 300), ''); end if;
  if p_reason = 'child_safety' and b.status = 'live' then
    -- Q4: a page whose last 2 automatic pauses in 30 days were both resumed with no finding waits for Aditya.
    held := (select count(*) from public.page_report x
              where x.business_id = b.id and x.auto_paused and x.outcome = 'resumed' and x.created_at > now() - interval '30 days') >= 2;
    if not held then
      update public.business set status = 'paused', status_reason = 'child_safety', status_note = null, status_at = now() where id = b.id;
      paused := true;
    end if;
  end if;
  insert into public.page_report (business_id, page_name, reporter_id, reason, note, auto_paused, respond_by)
  values (b.id, b.name, uid, p_reason, clean, paused,
          now() + case when p_reason = 'child_safety' then interval '6 hours' else interval '24 hours' end)
  returning * into r;
  perform private.audit_user(uid, case when paused then 'page.report_paused' else 'page.reported' end, 'page_report:' || r.id::text, p_reason);
  perform private.count_event(case when paused then 'page_report_paused' else 'page_reported' end);
  return jsonb_build_object('result', 'ok', 'ref', r.ref, 'paused', paused);
end;
$$;
revoke execute on function public.page_report_open(text, text, text) from public, anon;
grant execute on function public.page_report_open(text, text, text) to authenticated;

-- Host: "Paused while we check a report" (true when an open report paused this page). Owner only; never who.
create or replace function public.page_report_hold(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.page_report r join public.business b on b.id = r.business_id
     where r.business_id = p_business and b.owner_id = (select auth.uid()) and b.status = 'paused'
       and r.status = 'open' and r.auto_paused)
$$;
revoke execute on function public.page_report_hold(uuid) from public, anon;
grant execute on function public.page_report_hold(uuid) to authenticated;

-- Admin: open reports first (child safety first, then by the clock), then the last 30 days of closed ones.
-- Never the reporter: the admin needs the page, the reason and the words, not who wrote them.
create or replace function public.admin_page_reports()
returns table (id uuid, ref int, business_id uuid, page_name text, page_code text, page_status text, reason text, note text,
               auto_paused boolean, status text, outcome text, created_at timestamptz, respond_by timestamptz, closed_at timestamptz,
               held boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.ref, r.business_id, coalesce(b.name, r.page_name), b.page_code, b.status, r.reason, r.note, r.auto_paused,
           r.status, r.outcome, r.created_at, r.respond_by, r.closed_at,
           r.reason = 'child_safety' and r.status = 'open' and not r.auto_paused and b.status = 'live'
      from public.page_report r left join public.business b on b.id = r.business_id
     where r.status = 'open' or r.closed_at > now() - interval '30 days'
     order by r.status = 'open' desc, r.reason = 'child_safety' desc, r.respond_by, r.created_at desc
     limit 300;
end;
$$;
revoke execute on function public.admin_page_reports() from public, anon;
grant execute on function public.admin_page_reports() to authenticated;

-- Admin decision: resume · keep (paused; pauses a live page) · unpublish · no_action. Uses the S4 page actions (which
-- write their own audit rows); closes every open report of that page with the same outcome.
create or replace function public.admin_page_report_decide(p_report uuid, p_action text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r public.page_report;
  st text;
  why text;
  n int;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if coalesce(p_action, '') not in ('resume', 'keep', 'unpublish', 'no_action') then raise exception 'bad action' using errcode = '22023'; end if;
  select * into r from public.page_report x where x.id = p_report and x.status = 'open' for update;
  if not found then raise exception 'no open report' using errcode = 'P0002'; end if;
  select b.status into st from public.business b where b.id = r.business_id;
  why := case r.reason when 'child_safety' then 'child_safety' when 'food_safety' then 'food_rules' when 'misleading' then 'wrong_details' else 'other' end;
  if p_action = 'resume' then
    if st is distinct from 'paused' then raise exception 'not paused' using errcode = 'P0002'; end if;
    perform public.admin_page_status(r.business_id, 'resume');
  elsif p_action = 'keep' then
    if st = 'live' then perform public.admin_page_status(r.business_id, 'pause', why); end if;
  elsif p_action = 'unpublish' then
    if st in ('live', 'paused') then perform public.admin_page_status(r.business_id, 'unpublish', why); end if;
  end if;
  update public.page_report x
     set status = 'closed', closed_at = now(), closed_by = uid,
         outcome = case p_action when 'resume' then 'resumed' when 'keep' then 'kept_paused' when 'unpublish' then 'unpublished' else 'no_action' end
   where x.status = 'open' and (x.id = r.id or (r.business_id is not null and x.business_id = r.business_id));
  get diagnostics n = row_count;
  perform private.audit(uid, 'page_report.closed', 'page_report:' || r.id::text, p_action);
  return n;
end;
$$;
revoke execute on function public.admin_page_report_decide(uuid, text) from public, anon;
grant execute on function public.admin_page_report_decide(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Download my data: one jsonb, one key per sheet, each an array of rows. Only the caller's own data, and data
--    about their own children. Never another adult's phone, e-mail or flat; a host's own lists keep the names she
--    typed (as the Fees export does). 3 downloads a day (audit_log 'data.exported', counts only).
-- ---------------------------------------------------------------------------
create or replace function public.my_data_export()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
                              'status', a.status, 'reason', a.absent_reason) order by a.session_date, s.child_first_name)
                              from public.attendance a join public.student s on s.id = a.student_id join public.batch x on x.id = a.batch_id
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
                     'status', a.status) order by a.session_date, x.name)
                     from public.attendance a join public.batch x on x.id = a.batch_id join public.business b on b.id = x.business_id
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
                        from public.host_message m join public.business b on b.id = m.business_id where b.owner_id = uid)
  ) into out;

  insert into public.audit_log (actor_id, actor_kind, action, target, n) values (uid, 'user', 'data.exported', 'profile:' || uid::text, 1);
  perform private.count_event('data_exported');
  return out;
end;
$$;
revoke execute on function public.my_data_export() from public, anon;
grant execute on function public.my_data_export() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Retention gaps (docs/RETENTION.md). Existing periods are unchanged.
-- ---------------------------------------------------------------------------
create index if not exists grievance_resolved on public.grievance (resolved_at) where status = 'resolved';
create index if not exists help_request_closed on public.help_request (closed_at) where status <> 'open';
create index if not exists page_report_closed on public.page_report (closed_at) where status = 'closed';

-- Nightly (service role): resolved complaints, closed help requests and closed page reports 1 year after closing (Q6);
-- cancelled deletion requests after 30 days. Counts go to audit_log.
create or replace function public.system_purge_closed_records()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ng int;
  nh int;
  nr int;
  nd int;
begin
  delete from public.grievance g where g.status = 'resolved' and g.resolved_at < now() - interval '1 year';
  get diagnostics ng = row_count;
  delete from public.help_request h where h.status <> 'open' and h.closed_at < now() - interval '1 year';
  get diagnostics nh = row_count;
  delete from public.page_report r where r.status = 'closed' and r.closed_at < now() - interval '1 year';
  get diagnostics nr = row_count;
  delete from public.account_deletion d where d.cancelled_at < now() - interval '30 days';
  get diagnostics nd = row_count;
  if ng > 0 then perform private.audit_count(null, 'grievance.purged', null, ng); end if;
  if nh > 0 then perform private.audit_count(null, 'help_request.purged', null, nh); end if;
  if nr > 0 then perform private.audit_count(null, 'page_report.purged', null, nr); end if;
  if nd > 0 then perform private.audit_count(null, 'account_deletion.purged', null, nd); end if;
  return jsonb_build_object('complaints', ng, 'help', nh, 'reports', nr, 'cancelled_deletions', nd);
end;
$$;
revoke execute on function public.system_purge_closed_records() from public, anon, authenticated;
grant execute on function public.system_purge_closed_records() to service_role;

-- pg_cron keeps a row per run (the SMS sweep alone ran 1,440 times a day): keep 7 days.
create or replace function private.purge_cron_history()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from cron.job_run_details d where d.end_time < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function private.purge_cron_history() from public, anon, authenticated, service_role;

select cron.schedule('aangan-cron-history', '41 21 * * *', $$select private.purge_cron_history()$$);
-- Both SMS-code functions already delete expired codes before they read one, so a 5-minute sweep is enough.
select cron.schedule('aangan-sms-challenge-expiry', '*/5 * * * *', $$delete from private.sms_challenge where expires_at < now()$$);

-- ---------------------------------------------------------------------------
-- Q3: fees of a child whose parent took back their details stay on the host's list as "Removed student"
-- (amounts and paid dates are the host's own money records). Same as S7 fees_month, one change: a purged
-- student's dues still list while the enrolment left in the last 90 days. The usual 90-day leaver purge
-- only purges students who left more than 90 days ago, so those stay hidden as before.
-- ---------------------------------------------------------------------------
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
       where d.business_id = b.id and d.period = m
         and (s.purged_at is null or e.left_on >= private.india_today() - 90)), '[]'::jsonb));
end;
$$;
