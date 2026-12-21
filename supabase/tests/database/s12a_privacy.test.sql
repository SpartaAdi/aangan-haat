-- S12a · Your data, your choice: logged-out sees nothing; Download my data holds only the caller's rows (3 a day);
-- taking back a child's data deletes the child's details on the host's list and keeps the fee rows (Q3); Delete my
-- account (7-day grace, Q2): pages close at once, cancel works, admins refused, after the nightly step + auth delete no
-- table holds the person's id except audit_log; Report this page: child safety pauses at once (once per person, not
-- your own page, Q4 hold after 2 false alarms), the host never sees who; admin resume; retention purges.
-- Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(87);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000012a1', '919990001201', now(), 'authenticated', 'authenticated'),  -- host
  ('b0000000-0000-0000-0000-0000000012a2', '919990001202', now(), 'authenticated', 'authenticated'),  -- parent
  ('c0000000-0000-0000-0000-0000000012a3', '919990001203', now(), 'authenticated', 'authenticated'),  -- other resident
  ('d0000000-0000-0000-0000-0000000012a4', '919990001204', now(), 'authenticated', 'authenticated'),  -- admin
  ('e0000000-0000-0000-0000-0000000012a5', '919990001205', now(), 'authenticated', 'authenticated'),  -- reporter 2
  ('f0000000-0000-0000-0000-0000000012a6', '919990001206', now(), 'authenticated', 'authenticated');  -- reporter 3
update public.profile set full_name = 'Host Hema', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-0000000012a1';
update public.profile set full_name = 'Parent Pooja' where id = 'b0000000-0000-0000-0000-0000000012a2';
update public.profile set full_name = 'Other Om' where id = 'c0000000-0000-0000-0000-0000000012a3';
select private.grant_admin_by_phone('919990001204');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.as_admin(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
grant execute on function pg_temp.as_user(text), pg_temp.as_admin(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;

-- Host page with a class, the parent's linked child (attendance, a notice, a fee row) and another family's child.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, host_states_at) values
  ('12a00000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000012a1', 'class', 'dance', 'Hema Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'live', now(), now()),
  ('12a00000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-0000000012a3', 'class', 'art_craft', 'Om Art', 'tower', (select id from public.tower where code = 'A1'), 'Art for children, every week.', 'live', now(), now());
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('12ab0000-0000-0000-0000-000000000001', '12a00000-0000-0000-0000-000000000001', 'Juniors', '{1,3,5}', '17:00', '18:00', '5-7', 10, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  ('12a50000-0000-0000-0000-000000000001', '12a00000-0000-0000-0000-000000000001', '9990001202', 'Pooja', 'Aarav', '5-7', 'b0000000-0000-0000-0000-0000000012a2', 'parent_confirmed'),
  ('12a50000-0000-0000-0000-000000000002', '12a00000-0000-0000-0000-000000000001', '9990001299', 'Ritu', 'Bina', '5-7', null, 'host_only');
insert into public.enrollment (id, batch_id, student_id, joined_on, status) values
  ('12ae0000-0000-0000-0000-000000000001', '12ab0000-0000-0000-0000-000000000001', '12a50000-0000-0000-0000-000000000001', private.india_today() - 40, 'active'),
  ('12ae0000-0000-0000-0000-000000000002', '12ab0000-0000-0000-0000-000000000001', '12a50000-0000-0000-0000-000000000002', private.india_today() - 40, 'active');
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values
  ('12ab0000-0000-0000-0000-000000000001', '12ae0000-0000-0000-0000-000000000001', '12a50000-0000-0000-0000-000000000001', private.india_today() - 3, 'present'),
  ('12ab0000-0000-0000-0000-000000000001', '12ae0000-0000-0000-0000-000000000002', '12a50000-0000-0000-0000-000000000002', private.india_today() - 3, 'present');
insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason, created_by) values
  ('12a00000-0000-0000-0000-000000000001', '12ab0000-0000-0000-0000-000000000001', '12ae0000-0000-0000-0000-000000000001', '12a50000-0000-0000-0000-000000000001', 'leave', private.india_today() + 1, private.india_today() + 2, 'travel', 'b0000000-0000-0000-0000-0000000012a2');
insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method, marked_at) values
  ('12a00000-0000-0000-0000-000000000001', '12ae0000-0000-0000-0000-000000000001', date_trunc('month', private.india_today() - 35)::date, 1500, 1500, 'paid', 'upi', now() - interval '20 days');
insert into public.consent (profile_id, purpose, granted, text_version, locale) values
  ('b0000000-0000-0000-0000-0000000012a2', 'terms_privacy', true, 'pilot-1', 'en'),
  ('b0000000-0000-0000-0000-0000000012a2', 'alerts', true, 'pilot-1', 'en'),
  ('c0000000-0000-0000-0000-0000000012a3', 'terms_privacy', true, 'pilot-1', 'en');
insert into public.grievance (profile_id, category, body) values ('c0000000-0000-0000-0000-0000000012a3', 'other', 'Om complaint text');
insert into t select 'code1', page_code from public.business where id = '12a00000-0000-0000-0000-000000000001';
insert into t select 'code2', page_code from public.business where id = '12a00000-0000-0000-0000-000000000002';

-- ---------- logged out: nothing ----------
set local role anon;
select throws_ok($$select * from public.account_deletion$$, '42501', null, 'anon: account_deletion not readable');
select throws_ok($$select * from public.page_report$$, '42501', null, 'anon: page_report not readable');
select throws_ok($$select public.my_data_export()$$, '42501', null, 'anon: no export');
select throws_ok($$select public.my_consents()$$, '42501', null, 'anon: no consents');
select throws_ok($$select public.page_report_open('x', 'child_safety', null)$$, '42501', null, 'anon: cannot report');
select throws_ok($$select public.account_delete_request()$$, '42501', null, 'anon: cannot request deletion');
select throws_ok($$select public.system_account_delete_due()$$, '42501', null, 'anon: no system deletion');
select throws_ok($$select public.system_purge_closed_records()$$, '42501', null, 'anon: no purge');
reset role;
select set_config('request.jwt.claims', '', true);
select pg_temp.as_user('c0000000-0000-0000-0000-0000000012a3');
set local role authenticated;
select throws_ok($$select * from public.account_deletion$$, '42501', null, 'signed in: account_deletion not readable directly');
select throws_ok($$select * from public.page_report$$, '42501', null, 'signed in: page_report not readable directly');
select throws_ok($$select public.system_account_delete_due()$$, '42501', null, 'signed in: no system deletion');
select throws_ok($$select public.admin_page_reports_v2()$$, '42501', null, 'not admin: no report list');
reset role;

-- ---------- Download my data ----------
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012a2');
set local role authenticated;
insert into t values ('exp_b', public.my_data_export()::text);
reset role;
select is((select v::jsonb -> 'profile' -> 0 ->> 'name' from t where k = 'exp_b'), 'Parent Pooja', 'export: own profile');
select is((select jsonb_array_length(v::jsonb -> 'children') from t where k = 'exp_b'), 1, 'export: own linked child only');
select is((select v::jsonb -> 'children' -> 0 ->> 'child' from t where k = 'exp_b'), 'Aarav', 'export: the child by first name');
select is((select jsonb_array_length(v::jsonb -> 'children_attendance') from t where k = 'exp_b'), 1, 'export: own child''s attendance only');
select is((select jsonb_array_length(v::jsonb -> 'children_fees') from t where k = 'exp_b'), 1, 'export: own child''s fee row');
select ok((select v not like '%Bina%' and v not like '%9990001299%' and v not like '%Om complaint%' and v not like '%919990001201%' from t where k = 'exp_b'),
  'export: no other family''s child, no other adult''s phone, no one else''s complaint');
select is((select v::jsonb -> 'pages' from t where k = 'exp_b'), 'null'::jsonb, 'export: a parent has no pages');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
insert into t values ('exp_a', public.my_data_export()::text);
reset role;
select is((select jsonb_array_length(v::jsonb -> 'students') from t where k = 'exp_a'), 2, 'export (host): her own students');
select ok((select v not like '%9990001202%' and v not like '%9990001299%' from t where k = 'exp_a'), 'export (host): no parent phone numbers');
select ok((select v like '%Pooja%' from t where k = 'exp_a'), 'export (host): the parent name she typed is kept');
select is((select count(*)::int from public.audit_log where action = 'data.exported' and actor_id = 'a0000000-0000-0000-0000-0000000012a1'), 1, 'export: counted in audit_log');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select lives_ok($$select public.my_data_export()$$, '2nd export today');
select lives_ok($$select public.my_data_export()$$, '3rd export today');
select throws_ok($$select public.my_data_export()$$, '54000', null, '4th export today: refused');
reset role;

-- ---------- What you agreed to + take back a child's data (Q3) ----------
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012a2');
set local role authenticated;
select is((select jsonb_array_length(public.my_consents() -> 'account')), 2, 'consents: terms + alerts');
select is((public.my_consents() -> 'children' -> 0 ->> 'child'), 'Aarav', 'consents: the linked child is listed');
reset role;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000012a3');
set local role authenticated;
select is(public.child_data_withdraw('12a50000-0000-0000-0000-000000000001', 'en'), 'gone', 'someone else cannot take back that child');
select is(jsonb_array_length(public.my_consents() -> 'children'), 0, 'consents: no one else''s child');
reset role;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012a2');
set local role authenticated;
select is(public.child_data_withdraw('12a50000-0000-0000-0000-000000000001', 'en'), 'ok', 'parent takes back child data');
select is(jsonb_array_length(public.my_consents() -> 'children'), 0, 'consents: the child is gone from the list');
reset role;
select is((select count(*)::int from public.consent where profile_id = 'b0000000-0000-0000-0000-0000000012a2' and purpose = 'child_data' and not granted
            and subject_ref = '12a50000-0000-0000-0000-000000000001'), 1, 'a new consent row (granted = false)');
select is((select child_first_name from public.student where id = '12a50000-0000-0000-0000-000000000001'), null, 'child''s name deleted');
select is((select parent_phone from public.student where id = '12a50000-0000-0000-0000-000000000001'), null, 'parent phone deleted');
select is((select parent_profile_id from public.student where id = '12a50000-0000-0000-0000-000000000001'), null, 'parent unlinked');
select is((select count(*)::int from public.attendance where student_id = '12a50000-0000-0000-0000-000000000001'), 0, 'child''s attendance deleted');
select is((select count(*)::int from public.attendance_notice where student_id = '12a50000-0000-0000-0000-000000000001'), 0, 'child''s notices deleted');
select is((select count(*)::int from public.due where enrollment_id = '12ae0000-0000-0000-0000-000000000001' and amount = 1500 and status = 'paid'), 1, 'host''s fee row kept (amount + paid)');
insert into t select 'feemonth', date_trunc('month', private.india_today() - 35)::date::text;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select is((select count(*)::int from jsonb_array_elements(public.fees_month('12a00000-0000-0000-0000-000000000001', (select v from t where k = 'feemonth')::date) -> 'rows') r
            where r ->> 'child' is null and r ->> 'phone' is null and (r ->> 'amount')::int = 1500 and r ->> 'status' = 'paid'), 1,
          'host''s Fees still lists the row with no name or phone ("Removed student")');
reset role;
select is((select status from public.enrollment where id = '12ae0000-0000-0000-0000-000000000001'), 'left', 'enrolment ended');
select is((select child_first_name from public.student where id = '12a50000-0000-0000-0000-000000000002'), 'Bina', 'the other family''s child untouched');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select is(public.host_children_removed(), 1, 'host sees "a parent removed a child''s details" (count)');
reset role;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000012a3');
set local role authenticated;
select is(public.host_children_removed(), 0, 'another host sees nothing');
reset role;

-- ---------- Report this page ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'code1'), 'child_safety', null) ->> 'result', 'own', 'own page: not reported');
reset role;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000012a3');
set local role authenticated;
select throws_ok($$select public.page_report_open('nope', 'bad_reason', null)$$, '22023', null, 'unknown reason refused');
select is(public.page_report_open((select v from t where k = 'code1'), 'child_safety', 'Call 9876543210 at B2-102') ->> 'paused', 'true', 'child safety: paused at once');
select is(public.page_report_open((select v from t where k = 'code1'), 'other', null) ->> 'result', 'already', 'once per person per page');
reset role;
select is((select status || '/' || status_reason from public.business where id = '12a00000-0000-0000-0000-000000000001'), 'paused/child_safety', 'page paused with child_safety');
select is(public.public_page((select v from t where k = 'code1')) ->> 'state', 'paused', 'logged-out visitor: paused');
select ok((select note not like '%9876543210%' and note not like '%B2-102%' from public.page_report where reporter_id = 'c0000000-0000-0000-0000-0000000012a3'), 'report text scrubbed (no phone, no flat)');
select ok((select respond_by between created_at + interval '5 hours 59 minutes' and created_at + interval '6 hours 1 minute' from public.page_report where reporter_id = 'c0000000-0000-0000-0000-0000000012a3'), 'child safety: 6-hour clock');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select is(public.page_report_hold('12a00000-0000-0000-0000-000000000001'), true, 'host: "paused while we check a report"');
select throws_ok($$select public.admin_page_reports_v2()$$, '42501', null, 'host cannot list reports (never sees who)');
reset role;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012a2');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'code2'), 'misleading', null) ->> 'paused', 'false', 'other reasons: page stays live');
reset role;
select is((select status from public.business where id = '12a00000-0000-0000-0000-000000000002'), 'live', 'misleading report: still live');
select pg_temp.as_admin('d0000000-0000-0000-0000-0000000012a4');
set local role authenticated;
select is((select count(*)::int from public.admin_page_reports_v2() where status = 'open'), 2, 'admin: both open reports');
select is((select reason from public.admin_page_reports_v2() limit 1), 'child_safety', 'admin: child safety first');
select is(public.admin_page_report_decide((select id from public.admin_page_reports_v2() where reason = 'child_safety'), 'resume'), 1, 'admin resumes');
reset role;
select is((select status from public.business where id = '12a00000-0000-0000-0000-000000000001'), 'live', 'page live again');
-- Q4 hold: a second auto-pause, resumed; the third report no longer pauses by itself.
select pg_temp.as_user('e0000000-0000-0000-0000-0000000012a5');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'code1'), 'child_safety', null) ->> 'paused', 'true', '2nd reporter: paused');
reset role;
select pg_temp.as_admin('d0000000-0000-0000-0000-0000000012a4');
set local role authenticated;
select lives_ok($$select public.admin_page_report_decide((select id from public.admin_page_reports_v2() where reason = 'child_safety' and status = 'open'), 'resume')$$, 'admin resumes again');
reset role;
select pg_temp.as_user('f0000000-0000-0000-0000-0000000012a6');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'code1'), 'child_safety', null) ->> 'paused', 'false', 'after 2 false alarms in 30 days: waits for Aditya');
reset role;
select pg_temp.as_admin('d0000000-0000-0000-0000-0000000012a4');
set local role authenticated;
select is((select pause_skipped from public.admin_page_reports_v2() where status = 'open' and reason = 'child_safety'), 'page_hold', 'admin sees it as held (red, not paused)');
reset role;

-- ---------- Delete my account ----------
select pg_temp.as_admin('d0000000-0000-0000-0000-0000000012a4');
set local role authenticated;
select throws_ok($$select public.account_delete_request()$$, '55000', null, 'an admin account cannot use Delete my account');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select ok(public.account_delete_request() > now() + interval '6 days 23 hours', 'host asks: deleted in 7 days');
select isnt(public.account_delete_state(), null, 'state shows the date');
reset role;
select is((select status from public.business where id = '12a00000-0000-0000-0000-000000000001'), 'draft', 'host page off Aangan at once');
select isnt((select closed_at from public.business where id = '12a00000-0000-0000-0000-000000000001'), null, 'host page closed');
select is(public.public_page((select v from t where k = 'code1')) ->> 'state', 'gone', 'public link: gone');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012a1');
set local role authenticated;
select is(public.account_delete_cancel(), true, 'Keep my account');
select is(public.account_delete_state(), null, 'no date after cancel');
select lives_ok($$select public.account_delete_request()$$, 'asks again');
reset role;
-- The parent asks too; nothing is due yet.
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012a2');
set local role authenticated;
select lives_ok($$select public.account_delete_request()$$, 'parent asks');
reset role;
set local role service_role;
select is((select count(*)::int from public.system_account_delete_due()), 0, 'nothing due before the 7 days');
reset role;
update public.account_deletion set requested_at = now() - interval '8 days', due_at = now() - interval '1 day';
set local role service_role;
select is((select count(*)::int from public.system_account_delete_due()), 2, 'both due after 7 days');
reset role;
-- The server deletes the sign-in users (auth.admin.deleteUser); the database cascades.
delete from auth.users where id in ('a0000000-0000-0000-0000-0000000012a1', 'b0000000-0000-0000-0000-0000000012a2');
set local role service_role;
select is(public.system_account_deleted('a0000000-0000-0000-0000-0000000012a1'), true, 'deletion logged (ids only)');
reset role;
create function pg_temp.id_left(uid uuid) returns int language plpgsql as $$
declare c record; n int := 0; k int;
begin
  for c in select table_schema s, table_name tb, column_name col from information_schema.columns
            where table_schema in ('public', 'private') and data_type = 'uuid' and table_name <> 'audit_log'
              and table_name in (select table_name from information_schema.tables where table_type = 'BASE TABLE' and table_schema in ('public', 'private')) loop
    execute format('select count(*) from %I.%I where %I = $1', c.s, c.tb, c.col) into k using uid;
    n := n + k;
  end loop;
  return n;
end $$;
select is(pg_temp.id_left('a0000000-0000-0000-0000-0000000012a1'), 0, 'host deleted: no table holds her id (audit_log aside)');
select is(pg_temp.id_left('b0000000-0000-0000-0000-0000000012a2'), 0, 'parent deleted: no table holds her id (audit_log aside)');
select is((select count(*)::int from public.business where id = '12a00000-0000-0000-0000-000000000001'), 0, 'host page deleted');
select is((select count(*)::int from public.student where business_id = '12a00000-0000-0000-0000-000000000001'), 0, 'her students deleted with the page');
select is((select count(*)::int from public.page_report where page_name = 'Hema Kathak'), 3, 'reports about the page are kept (name only) until their own retention');

-- ---------- Retention ----------
insert into public.grievance (profile_id, category, body, status, acknowledged_at, resolved_at) values
  ('c0000000-0000-0000-0000-0000000012a3', 'other', 'Old resolved one', 'resolved', now() - interval '400 days', now() - interval '370 days'),
  ('c0000000-0000-0000-0000-0000000012a3', 'other', 'Fresh resolved one', 'resolved', now() - interval '10 days', now() - interval '5 days');
set local role service_role;
select is((public.system_purge_closed_records() ->> 'complaints')::int, 1, 'resolved complaint > 1 year: deleted');
reset role;
select is((select count(*)::int from public.grievance where body = 'Fresh resolved one'), 1, 'fresh resolved complaint stays');
select is((select count(*)::int from public.grievance where body = 'Om complaint text'), 1, 'open complaint stays');

-- pg_cron history: older than 7 days goes, newer stays.
insert into cron.job_run_details (jobid, runid, command, status, start_time, end_time) values
  (1, 999001, 'old', 'succeeded', now() - interval '9 days', now() - interval '9 days'),
  (1, 999002, 'new', 'succeeded', now() - interval '1 day', now() - interval '1 day');
select ok(private.purge_cron_history() >= 1, 'cron history > 7 days: deleted');
select is((select count(*)::int from cron.job_run_details where runid in (999001, 999002)), 1, 'cron history < 7 days: kept');

select finish();
rollback;
