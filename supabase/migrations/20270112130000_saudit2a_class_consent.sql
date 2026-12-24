-- S-AUDIT 2a · The class box has its own wording version, child-5 (messages › consentChild.boxClass, boxClassNoName).
-- Additive: one new function, the rest replaced with the same arguments. Rows already saved keep their version.
--   · Class box (invite link, "Yes, that's us", the one-time card): child-5 only. Trial box: child-1. Waitlist: child-2.
--   · A take-back is saved under the version of the answer it takes back.
--   · The nightly clean-up deletes attendance 90 days after the child left that class, also when they stay in another one.

create function private.class_consent_version_ok(p text) returns boolean
language sql immutable set search_path = '' as $$ select coalesce(p in ('child-5'), false) $$;
revoke execute on function private.class_consent_version_ok(text) from public, anon, authenticated;

create or replace function private.consent_child_log(p_profile uuid, p_subject uuid, p_granted boolean, p_version text, p_locale text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not (private.child_consent_version_ok(p_version) or private.class_consent_version_ok(p_version)) or p_locale not in ('en', 'hi') then
    raise exception 'bad consent wording' using errcode = '22023';
  end if;
  perform set_config('aangan.consent_rpc', 'on', true);
  insert into public.consent (profile_id, purpose, granted, text_version, locale, subject_ref)
  values (p_profile, 'child_data', p_granted, p_version, p_locale, p_subject);
  perform set_config('aangan.consent_rpc', '', true);
end;
$function$;

create or replace function public.roster_invite_accept_v2(p_token text, p_version text, p_locale text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  sid uuid;
  res text;
begin
  if (select auth.uid()) is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not private.class_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi') then return 'consent'; end if;
  if p_token is not null and p_token ~ '^[A-Za-z0-9_-]{32}$' then
    select t.student_id into sid from public.roster_invite t where t.token_hash = private.token_hash(p_token);
  end if;
  res := public.roster_invite_accept(p_token);
  if res = 'linked' and sid is not null then
    perform private.consent_child_log((select auth.uid()), sid, true, p_version, p_locale);
  end if;
  return res;
end;
$function$;

create or replace function public.roster_match_answer_v2(p_student uuid, p_yes boolean, p_version text, p_locale text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  res text;
begin
  if (select auth.uid()) is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_yes and (not private.class_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi')) then return 'consent'; end if;
  res := public.roster_match_answer(p_student, p_yes);
  if p_yes and res = 'linked' then
    perform private.consent_child_log((select auth.uid()), p_student, true, p_version, p_locale);
  end if;
  return res;
end;
$function$;

create or replace function public.consent_child_answer(p_student uuid, p_granted boolean, p_version text, p_locale text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.student s where s.id = p_student and s.parent_profile_id = uid and s.purged_at is null) then
    return 'gone';
  end if;
  if not private.class_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi') then return 'consent'; end if;
  perform private.consent_child_log(uid, p_student, coalesce(p_granted, false), p_version, p_locale);
  return 'ok';
end;
$function$;

create or replace function public.child_data_withdraw(p_subject uuid, p_locale text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  s public.student;
  t public.trial_request;
  w public.waitlist_entry;
  v text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if coalesce(p_locale, '') not in ('en', 'hi') then raise exception 'bad locale' using errcode = '22023'; end if;
  select * into s from public.student x where x.id = p_subject and x.parent_profile_id = uid and x.purged_at is null for update;
  if found then
    -- Saved under the words the last answer was given to: child-5 (class), child-1 (came from a trial) or child-2 (from
    -- the waitlist). No answer on record: the class words.
    select c.text_version into v from public.consent c
     where c.profile_id = uid and c.purpose = 'child_data'
       and (c.subject_ref = s.id or c.subject_ref in (select r.id from public.trial_request r where r.child_student_id = s.id))
     order by c.decided_at desc, c.id desc limit 1;
    if v = 'child-2' then
      perform private.waitlist_consent_log(uid, s.id, false, v, p_locale);
    else
      perform private.consent_child_log(uid, s.id, false, coalesce(v, 'child-5'), p_locale);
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
$function$;

create or replace function public.system_purge_left_students()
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
  -- S13b: levels and badges go 90 days after the student left THAT class, even if they are still in another one here.
  delete from public.progress_consent c using public.enrollment e
   where e.id = c.enrollment_id and e.status = 'left' and e.left_on <= private.india_today() - 90;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'progress.purged', null, n); end if;
  -- S-AUDIT 2a: attendance too goes 90 days after the child left THAT class (consent sentence child-5).
  delete from public.attendance a using public.enrollment e
   where e.id = a.enrollment_id and e.status = 'left' and e.left_on <= private.india_today() - 90;
  get diagnostics na = row_count;
  delete from public.attendance_extra a using public.enrollment e
   where e.id = a.enrollment_id and e.status = 'left' and e.left_on <= private.india_today() - 90;
  get diagnostics nn = row_count;
  na := na + nn;
  delete from public.attendance_notice a using public.enrollment e
   where e.id = a.enrollment_id and e.status = 'left' and e.left_on <= private.india_today() - 90;
  get diagnostics nn = row_count;
  if na > 0 then perform private.audit_count(null, 'attendance.purged', null, na); end if;
  if nn > 0 then perform private.audit_count(null, 'notice.purged', null, nn); end if;
  delete from public.tool_offer o where o.offer = 'levels' and not exists (select 1 from public.batch x where x.id = o.target and x.active);
  delete from public.tool_offer o where o.offer = 'families' and not exists (select 1 from public.business b where b.id = o.target and b.closed_at is null); -- S13b run 2
  -- S13b run 2: tags go by trigger the moment a record closes; this only catches one saved in that same second.
  delete from public.family_tag g using public.trial_request r where r.id = g.trial_id and r.status not in ('requested', 'accepted');
  delete from public.family_tag g using public.waitlist_entry w where w.id = g.waitlist_id and w.status not in ('waiting', 'offered');
  delete from public.family_tag g using public.student s where s.id = g.student_id and s.purged_at is not null;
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
