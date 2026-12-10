-- S6b · Parent side of attendance. Run: supabase test db (on a fresh database: supabase db reset first).
-- Proves: attendance_notice has RLS and no grants (functions only); the owner host reads notices and adds make-ups;
-- another host gets nothing and can't add a make-up; a parent of a different child in the same class can't send,
-- cancel, read notices or attendance, or set a reason for that child; an unconfirmed (host-only) parent and a parent
-- of a left child can't send; logged-out gets nothing; time windows (no late after the class ends, not too early,
-- leave ≤ 60 days, no reason change after 30 days, can't overwrite a host reason); same kind twice replaces;
-- 20 a day; make-up over seats refused without confirm_over; make-ups / notices never change public seats_left or
-- public_page; All present keeps a parent's reason as the parent's; retention deletes notices.
-- The clock used by the windows (private.clock) is pinned to fixed India times today, so this passes at any hour.
begin;
create extension if not exists pgtap with schema extensions;
select plan(96);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000006b1', '919990000071', now(), 'authenticated', 'authenticated'),  -- H: class host
  ('b0000000-0000-0000-0000-0000000006b2', '919990000072', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-0000000006b3', '919990000073', now(), 'authenticated', 'authenticated'),  -- P: Aarav's parent (linked)
  ('d0000000-0000-0000-0000-0000000006b4', '919990000074', now(), 'authenticated', 'authenticated'),  -- P2: Riya's parent (linked, same class)
  ('e0000000-0000-0000-0000-0000000006b5', '919990000075', now(), 'authenticated', 'authenticated'),  -- P3: Kabir's parent (host-only)
  ('f0000000-0000-0000-0000-0000000006b6', '919990000076', now(), 'authenticated', 'authenticated');  -- P4: Meera's parent (left)
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-0000000006b1';
update public.profile set full_name = 'Neha Gupta' where id = 'c0000000-0000-0000-0000-0000000006b3';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
grant execute on function pg_temp.v(text) to authenticated, anon, service_role;
create function pg_temp.today() returns date language sql as $$ select v::date from t where k = 'today' $$;
grant execute on function pg_temp.today() to authenticated, anon, service_role;
-- Pin the notice windows' clock to an India time today (run as postgres).
create function pg_temp.at(hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 ((private.india_today() + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;

insert into t select 'today', private.india_today()::text;
insert into t select 'dow', extract(isodow from private.india_today())::text;
insert into t select 'other_dow', (((extract(isodow from private.india_today())::int) % 7) + 1)::text;  -- tomorrow's weekday

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at)
values ('6b111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000006b1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'Every day · 4:30 PM', now()),
       ('6b222222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000006b2', 'class', 'art_craft', 'Other Art', 'tower',
        (select id from public.tower where code = 'A1'), null, null, null);
update public.business set status = 'live', published_at = now() where id = '6b111111-0000-0000-0000-000000000001';
insert into t select 'code', page_code from public.business where id = '6b111111-0000-0000-0000-000000000001';

-- ---------- Shape ----------
select has_table('public', 'attendance_notice', 'attendance_notice exists');
select has_column('public', 'attendance', 'is_makeup', 'attendance.is_makeup');
select has_column('public', 'attendance', 'reason_by', 'attendance.reason_by');
select ok((select relrowsecurity from pg_class where oid = 'public.attendance_notice'::regclass), 'RLS on attendance_notice');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'attendance_notice'
                       and grantee in ('anon', 'authenticated', 'service_role')), 'no grants on attendance_notice for any API role');
select ok(not exists (select 1 from pg_policies where tablename = 'attendance_notice'), 'no policies: functions only');
select throws_ok($$insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to)
  values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'leave', current_date, current_date + 61)$$,
  '23514', null, 'leave longer than 61 days refused (DB check)');

-- ---------- Setup: batch every day 16:30–17:30, 3 seats; Aarav, Riya, Kabir, Meera, Esha ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
insert into t select 'batch', public.batch_save_v2('6b111111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":3,"fee":1500,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[
  {"phone":"9876500073","parent_name":"Neha Gupta","child_first_name":"Aarav"},
  {"phone":"9876500074","parent_name":"Sunita","child_first_name":"Riya"},
  {"phone":"9876500075","parent_name":"Kavita","child_first_name":"Kabir"},
  {"phone":"9876500076","parent_name":"Meera Rao","child_first_name":"Meera"},
  {"phone":"9876500077","parent_name":"Lata","child_first_name":"Esha"}]'::jsonb, true) ->> 'added', '5', '5 students added');
reset role;
insert into t select 'e_' || lower(s.child_first_name), e.id::text
  from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = pg_temp.v('batch')::uuid;
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-0000000006b3', consent_state = 'parent_confirmed' where parent_phone = '9876500073';
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-0000000006b4', consent_state = 'parent_confirmed' where parent_phone = '9876500074';
-- Kabir: linked id but NOT confirmed (host-only); Meera: confirmed but left.
update public.student set parent_profile_id = 'e0000000-0000-0000-0000-0000000006b5', consent_state = 'host_only' where parent_phone = '9876500075';
update public.student set parent_profile_id = 'f0000000-0000-0000-0000-0000000006b6', consent_state = 'parent_confirmed' where parent_phone = '9876500076';
update public.enrollment set joined_on = pg_temp.today() - 40 where batch_id = pg_temp.v('batch')::uuid;
update public.enrollment_days d set effective_from = pg_temp.today() - 40
  from public.enrollment e where e.id = d.enrollment_id and e.batch_id = pg_temp.v('batch')::uuid;
-- Riya and Esha come only on tomorrow's weekday (so not today).
update public.enrollment_days set days = array[pg_temp.v('other_dow')::smallint]
 where enrollment_id in (pg_temp.v('e_riya')::uuid, pg_temp.v('e_esha')::uuid);
update public.enrollment set status = 'left', left_on = pg_temp.today() - 1 where id = pg_temp.v('e_meera')::uuid;
-- Batch for H2 with one student (to prove cross-business refusals).
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('6b333333-0000-0000-0000-000000000003', '6b222222-0000-0000-0000-000000000002', 'Art', '{1,2,3,4,5,6,7}', '10:00', '11:00', '8-10', 5, 800, 'monthly');

set local role anon;
insert into t select 'seats_before', public.seats_left(pg_temp.v('batch')::uuid)::text;
insert into t select 'page_before', (public.public_page(pg_temp.v('code')) -> 'batches')::text;
reset role;
select is(pg_temp.v('seats_before'), '0', 'seats left before: 3 − busiest day (4) → 0, never negative');

-- ---------- Parent P: notices ----------
select pg_temp.at('15:00');
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is(public.notice_send(pg_temp.v('e_aarav')::uuid, 'absent', pg_temp.today(), null, 'sick') ->> 'reason', 'sick', 'P: Absent today + Sick sent');
select is(public.notice_send(pg_temp.v('e_aarav')::uuid, 'absent', pg_temp.today(), null, 'travel') ->> 'reason', 'travel', 'P: same kind again → replaces');
reset role;
select is((select count(*)::int from public.attendance_notice where enrollment_id = pg_temp.v('e_aarav')::uuid and cancelled_at is null), 1, '…still one notice (no duplicates)');
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is(public.notice_send(pg_temp.v('e_aarav')::uuid, 'late', pg_temp.today(), null, null) ->> 'kind', 'late', 'P: Running late sent at 15:00 (start 16:30)');
select throws_ok(format($$select public.notice_send(%L, 'late', %L, null, 'sick')$$, pg_temp.v('e_aarav'), pg_temp.today()), '22023', null, 'late takes no reason');
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, null)$$, pg_temp.v('e_aarav'), pg_temp.today() + 1), '22023', null, 'absent: today only');
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, 'bored')$$, pg_temp.v('e_aarav'), pg_temp.today()), '22023', null, 'unknown reason refused');
select is(public.notice_send(pg_temp.v('e_aarav')::uuid, 'leave', pg_temp.today() + 1, pg_temp.today() + 61, null) ->> 'to', (pg_temp.today() + 61)::text, 'leave of 61 days (to = from + 60) allowed');
select throws_ok(format($$select public.notice_send(%L, 'leave', %L, %L, null)$$, pg_temp.v('e_aarav'), pg_temp.today() + 1, pg_temp.today() + 62), '22023', null, 'leave > 60 days after from refused');
select throws_ok(format($$select public.notice_send(%L, 'leave', %L, %L, null)$$, pg_temp.v('e_aarav'), pg_temp.today() - 1, pg_temp.today() + 2), '22023', null, 'leave can''t start in the past');
select throws_ok(format($$select public.notice_send(%L, 'leave', %L, %L, null)$$, pg_temp.v('e_aarav'), pg_temp.today() + 3, pg_temp.today() + 2), '22023', null, 'leave: to before from refused');
select is(jsonb_array_length(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'notices'), 3, 'P sees own notices (absent, late, leave)');
select is((public.my_attendance(pg_temp.v('e_aarav')::uuid) ->> 'host_first_name'), 'Priya', 'class screen: host first name');
select is((public.my_attendance(pg_temp.v('e_aarav')::uuid) ->> 'child'), 'Aarav', 'class screen: own child only');
select ok(position('Riya' in public.my_attendance(pg_temp.v('e_aarav')::uuid)::text) = 0
          and position('Kabir' in public.my_attendance(pg_temp.v('e_aarav')::uuid)::text) = 0, 'no other child''s name anywhere in my_attendance');
select ok(not (public.my_attendance(pg_temp.v('e_aarav')::uuid) ? 'expected') and not (public.my_attendance(pg_temp.v('e_aarav')::uuid) ? 'present'), 'no class totals');
-- Riya is not expected today: late / absent refused for her (as P2).
select pg_temp.as_user('d0000000-0000-0000-0000-0000000006b4');
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, null)$$, pg_temp.v('e_riya'), pg_temp.today()), '22023', null, 'absent refused on a day the child doesn''t come');
reset role;

-- Too early for late (14:00 < 16:30 − 2 h) / after class end (17:31).
select pg_temp.at('14:00');
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select throws_ok(format($$select public.notice_send(%L, 'late', %L, null, null)$$, pg_temp.v('e_aarav'), pg_temp.today()), '22023', null, 'late refused more than 2 h before start');
reset role;
select pg_temp.at('17:31');
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select throws_ok(format($$select public.notice_send(%L, 'late', %L, null, null)$$, pg_temp.v('e_aarav'), pg_temp.today()), '22023', null, 'late refused after the class ends');
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, null)$$, pg_temp.v('e_aarav'), pg_temp.today()), '22023', null, 'absent refused after the class ends');
select throws_ok($$select public.notice_cancel('00000000-0000-0000-0000-0000000000ff')$$, 'P0002', null, 'cancel an unknown notice: not found');
reset role;
insert into t select 'n_late', id::text from public.attendance_notice where enrollment_id = pg_temp.v('e_aarav')::uuid and kind = 'late';
insert into t select 'n_absent', id::text from public.attendance_notice where enrollment_id = pg_temp.v('e_aarav')::uuid and kind = 'absent';
insert into t select 'n_leave', id::text from public.attendance_notice where enrollment_id = pg_temp.v('e_aarav')::uuid and kind = 'leave';
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select throws_ok(format($$select public.notice_cancel(%L)$$, pg_temp.v('n_late')), '22023', null, 'cancel late refused after the class ends');
reset role;

-- ---------- Other parents and logged-out ----------
select pg_temp.at('15:00');
set local role authenticated;
select pg_temp.as_user('d0000000-0000-0000-0000-0000000006b4');  -- P2: Riya's parent, same class
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, null)$$, pg_temp.v('e_aarav'), pg_temp.today()), '42501', null, 'P2 can''t send for Aarav');
select throws_ok(format($$select public.notice_cancel(%L)$$, pg_temp.v('n_absent')), '42501', null, 'P2 can''t cancel Aarav''s notice');
select throws_ok(format($$select public.my_attendance(%L)$$, pg_temp.v('e_aarav')), '42501', null, 'P2 can''t read Aarav''s attendance or notices');
select throws_ok('select * from public.attendance_notice', '42501', null, 'P2: no direct read of notices');
select is(jsonb_array_length(public.notices_for_host(pg_temp.today(), pg_temp.today() + 7)), 0, 'a parent gets no host notices');
select pg_temp.as_user('e0000000-0000-0000-0000-0000000006b5');  -- P3: host-only
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, null)$$, pg_temp.v('e_kabir'), pg_temp.today()), '42501', null, 'unconfirmed (host-only) parent can''t send');
select throws_ok(format($$select public.my_attendance(%L)$$, pg_temp.v('e_kabir')), '42501', null, 'unconfirmed parent can''t read the class screen');
select pg_temp.as_user('f0000000-0000-0000-0000-0000000006b6');  -- P4: left
select throws_ok(format($$select public.notice_send(%L, 'leave', %L, %L, null)$$, pg_temp.v('e_meera'), pg_temp.today() + 1, pg_temp.today() + 2), '42501', null, 'parent of a left child can''t send');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000006b2');  -- H2
select is(jsonb_array_length(public.notices_for_host(pg_temp.today(), pg_temp.today() + 7)), 0, 'another host: no notices');
select throws_ok(format($$select public.makeup_add(%L, %L, %L)$$, pg_temp.v('batch'), pg_temp.v('e_riya'), pg_temp.today()), '42501', null, 'another host can''t add a make-up');
select throws_ok(format($$select public.attendance_sheet(%L, %L)$$, pg_temp.v('batch'), pg_temp.today()), '42501', null, 'another host can''t read the sheet');
select is(public.notice_seen(array[pg_temp.v('n_absent')::uuid]), 0, 'another host can''t mark seen');
reset role;
set local role anon;
select pg_temp.as_user('00000000-0000-0000-0000-000000000000');
select throws_ok('select * from public.attendance_notice', '42501', null, 'logged out: no notices');
select throws_ok(format($$select public.notice_send(%L, 'absent', %L, null, null)$$, pg_temp.v('e_aarav'), pg_temp.today()), '42501', null, 'logged out: can''t send');
select throws_ok(format($$select public.notices_for_host(%L, %L)$$, pg_temp.today(), pg_temp.today()), '42501', null, 'logged out: no host list');
select throws_ok(format($$select public.my_attendance(%L)$$, pg_temp.v('e_aarav')), '42501', null, 'logged out: no class screen');
reset role;

-- ---------- Owner host: notices, seen ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
select is(jsonb_array_length(public.notices_for_host(pg_temp.today(), pg_temp.today() + 7)), 3, 'host: 3 notices (absent, late, leave) for the next 7 days');
select is((public.notices_for_host(pg_temp.today(), pg_temp.today() + 7) -> 0 ->> 'child'), 'Aarav', 'host: child first name');
select throws_ok(format($$select public.notices_for_host(%L, %L)$$, pg_temp.today(), pg_temp.today() + 32), '22023', null, 'host list: at most 31 days');
select is((public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'rows' -> 0 -> 'notice' ->> 'kind'), 'absent', 'Mark attendance row: parent notice (absent wins over late)');
select is((public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'rows' -> 0 -> 'notice' ->> 'reason'), 'travel', '…with the parent''s reason');
select is(public.notice_seen(array[pg_temp.v('n_absent')::uuid, pg_temp.v('n_late')::uuid]), 2, 'host marks 2 seen');
reset role;
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is((select count(*)::int from jsonb_array_elements(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'notices') n where (n ->> 'seen')::boolean), 2, 'parent sees Seen on 2');

-- ---------- All present with a parent's absence: reason kept as the parent's ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(), jsonb_build_array(
  jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'absent', 'r', 'travel', 'b', 'parent'),
  jsonb_build_object('e', pg_temp.v('e_kabir'), 's', 'present'))) - 'ok', '{"absent": 1, "present": 1, "expected": 2}'::jsonb, 'All present: Aarav absent (parent notice), Kabir present');
reset role;
select is((select reason_by from public.attendance where enrollment_id = pg_temp.v('e_aarav')::uuid and session_date = pg_temp.today()), 'parent', 'reason from the parent''s notice → reason_by parent');
select is((select count(*)::int from public.attendance_notice where id = pg_temp.v('n_absent')::uuid and cancelled_at is null), 1, 'marking never changes the notice');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(), jsonb_build_array(
  jsonb_build_object('e', pg_temp.v('e_kabir'), 's', 'absent', 'r', 'sick', 'b', 'parent'))) ->> 'absent', '2', 'host claims a parent reason with no notice…');
reset role;
select is((select reason_by from public.attendance where enrollment_id = pg_temp.v('e_kabir')::uuid and session_date = pg_temp.today()), 'host', '…stored as the host''s');

-- ---------- Parent reasons ----------
-- Host marks Aarav absent (no reason) 5 days ago and absent + Sick 6 days ago, and absent 31 days ago.
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, absent_reason, reason_by)
select e.batch_id, e.id, e.student_id, pg_temp.today() - d.n, 'absent', d.r, d.b
  from public.enrollment e, (values (5, null, null), (6, 'sick', 'host'), (31, null, null)) d(n, r, b)
 where e.id = pg_temp.v('e_aarav')::uuid;
insert into t select 'a5', id::text from public.attendance where enrollment_id = pg_temp.v('e_aarav')::uuid and session_date = pg_temp.today() - 5;
insert into t select 'a6', id::text from public.attendance where enrollment_id = pg_temp.v('e_aarav')::uuid and session_date = pg_temp.today() - 6;
insert into t select 'a31', id::text from public.attendance where enrollment_id = pg_temp.v('e_aarav')::uuid and session_date = pg_temp.today() - 31;
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is(public.attendance_parent_reason(pg_temp.v('a5')::uuid, 'travel') ->> 'reason', 'travel', 'parent adds Travel to a host absence');
select is(public.attendance_parent_reason(pg_temp.v('a5')::uuid, null) ->> 'ok', 'true', 'parent clears own reason');
select throws_ok(format($$select public.attendance_parent_reason(%L, 'travel')$$, pg_temp.v('a6')), '42501', null, 'parent can''t overwrite a host reason');
select throws_ok(format($$select public.attendance_parent_reason(%L, 'travel')$$, pg_temp.v('a31')), '22023', null, 'no reason change after 30 days');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000006b4');
select throws_ok(format($$select public.attendance_parent_reason(%L, 'sick')$$, pg_temp.v('a5')), '42501', null, 'P2 can''t set a reason for Aarav');
select is((select count(*)::int from public.attendance where enrollment_id = pg_temp.v('e_aarav')::uuid), 0, 'P2: Aarav''s attendance rows invisible (RLS)');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is((select count(*)::int from jsonb_array_elements(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'rows')), 41, 'parent: 41 class days (joined 40 days ago, every day), never more than 90');
reset role;

-- ---------- Make-ups ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'others'), 2, 'picker: Riya and Esha (not listed today)');
select is(public.makeup_add(pg_temp.v('batch')::uuid, pg_temp.v('e_riya')::uuid, pg_temp.today()) ->> 'ok', 'true', 'make-up Riya today (3 of 3)');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'rows'), 3, 'sheet lists 3 incl. the make-up');
select is(public.makeup_add(pg_temp.v('batch')::uuid, pg_temp.v('e_riya')::uuid, pg_temp.today()) ->> 'problem', 'already', 'same child twice: already listed');
select is(public.makeup_add(pg_temp.v('batch')::uuid, pg_temp.v('e_esha')::uuid, pg_temp.today()) - 'ok', '{"taken": 3, "problem": "over", "capacity": 3}'::jsonb, 'over seats: asks first');
select is(public.makeup_add(pg_temp.v('batch')::uuid, pg_temp.v('e_esha')::uuid, pg_temp.today(), true) ->> 'ok', 'true', 'confirm_over → added');
select throws_ok(format($$select public.makeup_add(%L, %L, %L)$$, pg_temp.v('batch'), pg_temp.v('e_aarav'), pg_temp.today() + 1), '22023', null, 'no future make-ups');
select throws_ok(format($$select public.makeup_add(%L, %L, %L)$$, pg_temp.v('batch'), pg_temp.v('e_meera'), pg_temp.today() - 3), '22023', null, 'a left child can''t be a make-up');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(), jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_riya'), 's', 'absent'))) ->> 'absent', '3', 'make-up row cycles to Absent');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":null}]')$$, pg_temp.v('batch'), pg_temp.today(), pg_temp.v('e_riya')), '22023', null, 'a make-up can''t be "not marked" (remove instead)');
select is(public.enrollment_makeups_month(pg_temp.v('e_riya')::uuid), 1, 'student sheet: make-ups this month 1');
reset role;
set local role authenticated;
select pg_temp.as_user('d0000000-0000-0000-0000-0000000006b4');
select is((public.my_attendance(pg_temp.v('e_riya')::uuid) ->> 'makeups_month'), '1', 'parent sees make-ups this month 1');
select is((public.my_attendance(pg_temp.v('e_riya')::uuid) -> 'rows' -> 0 ->> 'makeup'), 'true', 'parent: today''s row is the make-up');
reset role;
set local role anon;
select is(public.seats_left(pg_temp.v('batch')::uuid)::text, pg_temp.v('seats_before'), 'public seats_left unchanged by make-ups and notices');
select is((public.public_page(pg_temp.v('code')) -> 'batches')::text, pg_temp.v('page_before'), 'public_page batches unchanged');
select ok(position('Aarav' in public.public_page(pg_temp.v('code'))::text) = 0 and position('travel' in public.public_page(pg_temp.v('code'))::text) = 0, 'public_page: no names or reasons');
reset role;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
select is(public.makeup_remove((select a.id from public.attendance a where a.enrollment_id = pg_temp.v('e_esha')::uuid and a.session_date = pg_temp.today())) ->> 'ok', 'true', 'remove make-up');
select throws_ok(format($$select public.makeup_remove((select a.id from public.attendance a where a.enrollment_id = %L and a.session_date = %L))$$, pg_temp.v('e_kabir'), pg_temp.today()),
  '22023', null, 'only make-up rows can be removed');
reset role;
select ok((select n = 1 from public.audit_log where action = 'makeup.added' order by id desc limit 1), 'audit: make-up added (count, no reason)');
select ok(exists (select 1 from public.audit_log where action = 'notice.sent' and reason is null), 'audit: notice sent, no reason');

-- ---------- Cancel ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is(public.notice_cancel(pg_temp.v('n_absent')::uuid) ->> 'ok', 'true', 'parent cancels Absent today before the class ends');
select is(public.notice_cancel(pg_temp.v('n_leave')::uuid) ->> 'ok', 'true', 'parent cancels a leave that hasn''t started');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006b1');
select is(jsonb_array_length(public.notices_for_host(pg_temp.today(), pg_temp.today() + 7)), 1, 'host: cancelled notices are gone (late left)');
reset role;

-- ---------- Rate limit: 20 a day ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006b3');
select is((select count(*)::int from (select public.notice_send(pg_temp.v('e_aarav')::uuid, 'leave', pg_temp.today() + 1, pg_temp.today() + 1 + g, null) from generate_series(1, 16) g) z), 16, '16 more sent (20 today)');
select throws_ok(format($$select public.notice_send(%L, 'leave', %L, %L, null)$$, pg_temp.v('e_aarav'), pg_temp.today() + 2, pg_temp.today() + 3), '54000', null, '21st notice today refused');
reset role;

-- ---------- Retention ----------
insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to)
select s.business_id, e.batch_id, e.id, e.student_id, 'leave', pg_temp.today() - 40, pg_temp.today() - 31
  from public.enrollment e join public.student s on s.id = e.student_id where e.id = pg_temp.v('e_aarav')::uuid;
set local role service_role;
select ok(public.system_purge_notices() >= 1, 'nightly: notices 30 days after date_to deleted');
reset role;
select is((select count(*)::int from public.attendance_notice where date_to < pg_temp.today() - 30), 0, '…none left');
-- Leaver clean-up deletes their notices.
insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to)
select s.business_id, e.batch_id, e.id, e.student_id, 'leave', pg_temp.today() - 95, pg_temp.today() - 94
  from public.enrollment e join public.student s on s.id = e.student_id where e.id = pg_temp.v('e_meera')::uuid;
update public.enrollment set left_on = pg_temp.today() - 91 where id = pg_temp.v('e_meera')::uuid;
set local role service_role;
select is(public.system_test_left_notices('a0000000-0000-0000-0000-0000000006b1'), 1, 'preview test: the leaver''s notice is listed for deletion');
select ok(public.system_purge_left_students() >= 1, 'leaver clean-up runs');
reset role;
select is((select count(*)::int from public.attendance_notice where enrollment_id = pg_temp.v('e_meera')::uuid), 0, 'leaver''s notices deleted');

select * from finish();
rollback;
