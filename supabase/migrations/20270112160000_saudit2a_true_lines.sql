-- S-AUDIT 2a · What the legal pages say about keeping and deleting is now what the database does. Additive: one new
-- nullable column, one new trigger, functions replaced with the same arguments.
--   · Take-back of a child's details, and the 90-day clean-up: the host's typed discount reason goes too.
--   · A tiffin customer's row goes 13 months after the last tiffin, like the dues.
--   · No to alerts: every phone's alert address of that person is deleted, whichever screen it came from.
--   · Page-open totals are kept 180 days.
--   · my_consents also gives the Host Agreement tick.

alter table public.tiffin_plan add column off_on date;
comment on column public.tiffin_plan.off_on is 'Set by the nightly job: the day it found the plan switched off; null while it is on.';

create or replace function private.child_remove(p_student uuid, p_actor uuid)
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
  -- S13b: the yes for levels and badges, and with it every level and badge of this child on the page.
  delete from public.progress_consent c using public.enrollment e where e.id = c.enrollment_id and e.student_id = s.id;
  -- S13e: the classes were still held, so "classes held" stays (this also covers a host's own child in her class).
  perform set_config('aangan.keep_class_days', '1', true);
  delete from public.attendance a where a.student_id = s.id;
  delete from public.attendance_extra a where a.student_id = s.id;
  perform set_config('aangan.keep_class_days', '', true);
  -- S13e: this adult's rating of the page goes too, unless another child of theirs is still linked there.
  delete from public.page_rating r
   where r.business_id = s.business_id and r.profile_id = s.parent_profile_id
     and not exists (select 1 from private.linked_students(s.parent_profile_id, s.business_id) l where l.student_id <> s.id);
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
  -- S-AUDIT 2a: the host's own words for a discount can hold a name, so they go; the amounts stay.
  update public.due d set discount_reason = null
    from public.enrollment e where d.enrollment_id = e.id and e.student_id = s.id and d.discount_reason is not null;
  update public.enrollment e set discount_reason = null where e.student_id = s.id and e.discount_reason is not null;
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
  -- S-AUDIT 2a: the host's own words for a discount go with the names (also on rows cleaned before this rule).
  update public.due d set discount_reason = null
    from public.enrollment e join public.student s on s.id = e.student_id
   where d.enrollment_id = e.id and s.purged_at is not null and d.discount_reason is not null;
  update public.enrollment e set discount_reason = null
    from public.student s where s.id = e.student_id and s.purged_at is not null and e.discount_reason is not null;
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
  update public.due d set discount_reason = null
    from public.enrollment e where d.enrollment_id = e.id and e.student_id = any(ids) and d.discount_reason is not null;
  update public.enrollment e set discount_reason = null where e.student_id = any(ids) and e.discount_reason is not null;
  if n > 0 then
    perform private.audit_count(null, 'roster.purged', null, n);
    perform private.count_event('roster_purged');
  end if;
  if na > 0 then perform private.audit_count(null, 'attendance.purged', null, na); end if;
  if nn > 0 then perform private.audit_count(null, 'notice.purged', null, nn); end if;
  return n;
end;
$function$;

create or replace function public.system_food_extras_nightly()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  ended int := 0;
  notices int;
  dues int;
  customers int;
begin
  for r in select d.id from public.menu_drop d where d.ended_at is null and d.ends_on < private.india_today() loop
    perform private.drop_end(r.id);
    ended := ended + 1;
  end loop;
  delete from public.tiffin_notice n where n.to_on < private.india_today() - 180;
  get diagnostics notices = row_count;
  delete from public.tiffin_due d where d.month < (date_trunc('month', private.india_today()) - interval '13 months')::date;
  get diagnostics dues = row_count;
  -- S-AUDIT 2a: the customer's row goes 13 months after the month of the last tiffin, like the dues. The last tiffin is
  -- the end date, or the day the plan was switched off, or the day the page closed: whichever came first.
  update public.tiffin_plan p set off_on = case when p.active then null else private.india_today() end where p.active = (p.off_on is not null);
  delete from public.tiffin_subscriber s using public.tiffin_plan p, public.business b
   where p.id = s.plan_id and b.id = s.business_id
     and date_trunc('month', least(s.ends_on, p.off_on, (b.closed_at at time zone 'Asia/Kolkata')::date))
         < date_trunc('month', private.india_today()) - interval '13 months';
  get diagnostics customers = row_count;
  if ended > 0 then perform private.audit_count(null, 'menu_drop.ended', null, ended); end if;
  if notices + dues + customers > 0 then perform private.audit_count(null, 'tiffin.purged', null, notices + dues + customers); end if;
  return jsonb_build_object('drops_ended', ended, 'notices', notices, 'dues', dues, 'customers', customers);
end;
$function$;

create or replace function public.system_purge_closed_records()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  -- S-AUDIT 2a: how often a page was opened from its QR code or a WhatsApp link: daily totals, 180 days.
  delete from public.page_open_count o where o.day < private.india_today() - 180;
  return jsonb_build_object('complaints', ng, 'help', nh, 'reports', nr, 'cancelled_deletions', nd);
end;
$function$;

create or replace function public.my_consents()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        ) z), '[]'::jsonb),
    -- S13b: the yes for levels and badges, per child and class (also while a switch is Off, so it can be stopped).
    'progress', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.enrollment_id, 'child', s.child_first_name, 'adult', s.age_band = 'adults', 'class', x.name, 'page', b.name,
                         'version', c.text_version, 'at', c.agreed_at) order by s.child_first_name, x.name)
        from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
        join public.batch x on x.id = e.batch_id join public.business b on b.id = x.business_id
       where c.profile_id = (select auth.uid())), '[]'::jsonb),
    -- S-AUDIT 2a: the Host Agreement she ticked last (null = never).
    'host_agreement', (
      select jsonb_build_object('version', h.version, 'at', h.accepted_at) from public.host_agreement_acceptance h
       where h.profile_id = (select auth.uid()) order by h.accepted_at desc, h.id desc limit 1),
    -- S13d2
    'competitions', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'child', x.child_first_name, 'event', e.name, 'date', e.start_date, 'page', b.name,
                         'version', x.text_version, 'at', x.agreed_at,
                         'certificate', x.result is not null and e.status = 'on' and e.end_date > private.india_today() - 90 and private.competitions_available())
                       order by e.start_date desc, x.agreed_at, x.id)
        from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id join public.event e on e.id = r.event_id
        join public.business b on b.id = e.business_id
       where r.profile_id = (select auth.uid())), '[]'::jsonb)
  ) end
$function$;

create function private.alerts_no_forgets_phones() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscription s where s.profile_id = new.profile_id;
  return null;
end $$;
revoke execute on function private.alerts_no_forgets_phones() from public, anon, authenticated;
create trigger consent_alerts_no after insert on public.consent
  for each row when (new.purpose = 'alerts' and not new.granted) execute function private.alerts_no_forgets_phones();
