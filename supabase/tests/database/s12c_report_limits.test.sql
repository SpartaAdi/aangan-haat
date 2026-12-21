-- S12c Part A · Child-safety report limits (F4): 2 child-safety reports a day per account (limit_child, nothing filed,
-- page stays live); reporter hold after 2 no-finding closes (Resumed / No action) in 30 days: filed, 6-hour clock,
-- page stays live, pause_skipped = 'reporter_hold'; a 31-day-old no-finding and Kept paused / Unpublished don't count;
-- admin v2 shows why and "overdue"; the old admin list is closed; logged-out sees nothing; the host and the reporter
-- never see the hold or who reported.
-- Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000012c1', '919990001221', now(), 'authenticated', 'authenticated'),  -- host
  ('b0000000-0000-0000-0000-0000000012c2', '919990001222', now(), 'authenticated', 'authenticated'),  -- reporter 1: the daily limit
  ('c0000000-0000-0000-0000-0000000012c3', '919990001223', now(), 'authenticated', 'authenticated'),  -- reporter 2: on hold
  ('d0000000-0000-0000-0000-0000000012c4', '919990001224', now(), 'authenticated', 'authenticated'),  -- reporter 3: one old no-finding
  ('e0000000-0000-0000-0000-0000000012c5', '919990001225', now(), 'authenticated', 'authenticated'),  -- reporter 4: findings only
  ('f0000000-0000-0000-0000-0000000012c6', '919990001226', now(), 'authenticated', 'authenticated');  -- admin
update public.profile set full_name = 'Host Hari', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-0000000012c1';
update public.profile set full_name = 'Reporter Rina' where id = 'c0000000-0000-0000-0000-0000000012c3';
select private.grant_admin_by_phone('919990001226');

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

-- Seven live pages, one host.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, host_states_at)
select ('12c00000-0000-0000-0000-00000000000' || i)::uuid, 'a0000000-0000-0000-0000-0000000012c1', 'class', 'dance', 'Hari Dance ' || i, 'tower',
       (select id from public.tower where code = 'B2'), 'Dance for children, every week.', 'live', now(), now()
  from generate_series(1, 7) i;
insert into t select 'p' || right(id::text, 1), page_code from public.business where owner_id = 'a0000000-0000-0000-0000-0000000012c1';

-- Past reports, written as the database owner: reporter 2 has 2 no-finding closes this month (Resumed + No action);
-- reporter 3 has one 31 days old and one recent; reporter 4 has 2 findings (Kept paused + Unpublished).
insert into public.page_report (business_id, page_name, reporter_id, reason, auto_paused, status, outcome, created_at, respond_by, closed_at) values
  ('12c00000-0000-0000-0000-000000000004', 'Hari Dance 4', 'c0000000-0000-0000-0000-0000000012c3', 'child_safety', true, 'closed', 'resumed', now() - interval '5 days', now() - interval '5 days' + interval '6 hours', now() - interval '4 days'),
  ('12c00000-0000-0000-0000-000000000005', 'Hari Dance 5', 'c0000000-0000-0000-0000-0000000012c3', 'child_safety', true, 'closed', 'no_action', now() - interval '3 days', now() - interval '3 days' + interval '6 hours', now() - interval '2 days'),
  ('12c00000-0000-0000-0000-000000000004', 'Hari Dance 4', 'd0000000-0000-0000-0000-0000000012c4', 'child_safety', true, 'closed', 'resumed', now() - interval '32 days', now() - interval '32 days' + interval '6 hours', now() - interval '31 days'),
  ('12c00000-0000-0000-0000-000000000005', 'Hari Dance 5', 'd0000000-0000-0000-0000-0000000012c4', 'child_safety', true, 'closed', 'resumed', now() - interval '3 days', now() - interval '3 days' + interval '6 hours', now() - interval '2 days'),
  ('12c00000-0000-0000-0000-000000000004', 'Hari Dance 4', 'e0000000-0000-0000-0000-0000000012c5', 'child_safety', true, 'closed', 'kept_paused', now() - interval '5 days', now() - interval '5 days' + interval '6 hours', now() - interval '4 days'),
  ('12c00000-0000-0000-0000-000000000005', 'Hari Dance 5', 'e0000000-0000-0000-0000-0000000012c5', 'child_safety', true, 'closed', 'unpublished', now() - interval '3 days', now() - interval '3 days' + interval '6 hours', now() - interval '2 days');

select has_column('public', 'page_report', 'pause_skipped', 'page_report.pause_skipped exists');
select col_is_null('public', 'page_report', 'pause_skipped', 'pause_skipped is nullable (old rows stay null)');
select throws_ok($$insert into public.page_report (business_id, page_name, reason, respond_by, pause_skipped) values (null, 'x', 'other', now(), 'nope')$$,
                 '23514', null, 'pause_skipped takes only page_hold / reporter_hold');

-- ---------- logged out: nothing ----------
set local role anon;
select throws_ok($$select pause_skipped from public.page_report$$, '42501', null, 'anon: page_report not readable');
select throws_ok($$select public.page_report_open('x', 'child_safety', null)$$, '42501', null, 'anon: cannot report');
select throws_ok($$select public.admin_page_reports_v2()$$, '42501', null, 'anon: no admin list v2');
select throws_ok($$select public.admin_page_reports()$$, '42501', null, 'anon: no old admin list');
reset role;

-- ---------- reporter 1: 2 child-safety reports a day ----------
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012c2');
set local role authenticated;
select throws_ok($$select pause_skipped from public.page_report$$, '42501', null, 'signed in: page_report not readable directly');
select throws_ok($$select public.admin_page_reports_v2()$$, '42501', null, 'not admin: no admin list v2');
select is(public.page_report_open((select v from t where k = 'p1'), 'child_safety', null) ->> 'paused', 'true', '1st child-safety report: paused');
select is(public.page_report_open((select v from t where k = 'p2'), 'child_safety', null) ->> 'paused', 'true', '2nd child-safety report: paused');
select is(public.page_report_open((select v from t where k = 'p3'), 'child_safety', null) ->> 'result', 'limit_child', '3rd in 24 h: limit_child');
select is(public.page_report_open((select v from t where k = 'p3'), 'misleading', null) ->> 'result', 'ok', 'other reasons still work (5-a-day cap stays)');
reset role;
select is((select status from public.business where id = '12c00000-0000-0000-0000-000000000003'), 'live', 'limit_child: page 3 not paused');
select is((select count(*)::int from public.page_report where business_id = '12c00000-0000-0000-0000-000000000003' and reason = 'child_safety'), 0, 'limit_child: nothing filed');
-- Yesterday's two fall out of the 24 h window: a child-safety report works again.
update public.page_report set created_at = now() - interval '25 hours' where reporter_id = 'b0000000-0000-0000-0000-0000000012c2' and reason = 'child_safety';
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012c2');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'p7'), 'child_safety', null) ->> 'paused', 'true', 'after 24 h: child-safety report pauses again');
reset role;

-- ---------- reporter 2: on hold (2 no-finding in 30 days) ----------
select pg_temp.as_user('c0000000-0000-0000-0000-0000000012c3');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'p6'), 'child_safety', 'Please check') - 'ref',
          '{"result": "ok", "paused": false}'::jsonb, 'reporter hold: filed, same answer as any unpaused report (never told)');
reset role;
select is((select status from public.business where id = '12c00000-0000-0000-0000-000000000006'), 'live', 'reporter hold: page stays live');
select is((select pause_skipped from public.page_report where reporter_id = 'c0000000-0000-0000-0000-0000000012c3' and status = 'open'), 'reporter_hold', 'pause_skipped = reporter_hold');
select is((select auto_paused from public.page_report where reporter_id = 'c0000000-0000-0000-0000-0000000012c3' and status = 'open'), false, 'reporter hold: not auto-paused');
select ok((select respond_by between created_at + interval '5 hours 59 minutes' and created_at + interval '6 hours 1 minute'
             from public.page_report where reporter_id = 'c0000000-0000-0000-0000-0000000012c3' and status = 'open'), 'reporter hold: still the 6-hour clock');
select ok(exists (select 1 from public.audit_log where action = 'page.reported' and reason = 'child_safety_reporter_hold'), 'audit row says why');

-- Reporter 2's own data download carries the report, never the hold.
select pg_temp.as_user('c0000000-0000-0000-0000-0000000012c3');
set local role authenticated;
select ok(x not like '%hold%' and x not like '%pause_skipped%' and x like '%Please check%', 'reporter''s my data: their report, no hold, no pause_skipped')
  from (select public.my_data_export()::text x) s;
reset role;

-- ---------- reporter 3: a 31-day-old no-finding doesn't count ----------
select pg_temp.as_user('d0000000-0000-0000-0000-0000000012c4');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'p6'), 'child_safety', null) ->> 'paused', 'true', 'one recent + one 31-day-old no-finding: pauses');
reset role;

-- ---------- reporter 4: Kept paused / Unpublished are findings, they don't count ----------
select pg_temp.as_user('e0000000-0000-0000-0000-0000000012c5');
set local role authenticated;
select is(public.page_report_open((select v from t where k = 'p3'), 'child_safety', null) ->> 'paused', 'true', 'kept paused + unpublished: no hold, pauses');
reset role;

-- ---------- the host: paused while we check, never who or why it was held ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012c1');
set local role authenticated;
select is(public.page_report_hold('12c00000-0000-0000-0000-000000000006'), true, 'host: "paused while we check a report"');
select throws_ok($$select reporter_id from public.page_report$$, '42501', null, 'host cannot read reports');
select throws_ok($$select public.admin_page_reports_v2()$$, '42501', null, 'host cannot list reports');
select ok(x not like '%c0000000-0000-0000-0000-0000000012c3%' and x not like '%Reporter Rina%' and x not like '%Please check%'
          and x not like '%hold%', 'host''s my data: no reporter id, name, words or hold')
  from (select public.my_data_export()::text x) s;
reset role;

-- ---------- admin: v2 shows why and overdue; the old list is closed ----------
update public.page_report set respond_by = now() - interval '1 hour' where reporter_id = 'c0000000-0000-0000-0000-0000000012c3' and status = 'open';
select pg_temp.as_admin('f0000000-0000-0000-0000-0000000012c6');
set local role authenticated;
select throws_ok($$select public.admin_page_reports()$$, '42501', null, 'admin: old list closed (execute revoked)');
reset role;
select pg_temp.as_admin('f0000000-0000-0000-0000-0000000012c6');
set local role authenticated;
create temp table v2 on commit drop as select * from public.admin_page_reports_v2();
reset role;
select is((select count(*)::int from v2 where pause_skipped = 'reporter_hold'), 1, 'admin v2: one reporter_hold row');
select is((select overdue from v2 where pause_skipped = 'reporter_hold'), true, 'admin v2: past respond_by = overdue');
select is((select count(*)::int from v2 where overdue and status = 'open'), 1, 'admin v2: only that one is overdue');
select is((select count(*)::int from v2 where status = 'closed' and overdue), 0, 'admin v2: closed reports are never overdue');
select ok(not exists (select 1 from information_schema.columns c
                       where c.table_name = 'v2' and c.column_name in ('reporter_id', 'closed_by')), 'admin v2: no reporter column');
select is((select pause_skipped from v2 where page_name = 'Hari Dance 1' and status = 'open'), null, 'admin v2: paused reports carry no skip reason');

select * from finish();
rollback;
