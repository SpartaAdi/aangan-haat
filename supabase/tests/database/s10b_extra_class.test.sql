-- S10b · Extra class today (one-off class). Run: supabase test db (fresh database).
-- Proves: batch_extra_session has RLS, owner-only select, no direct writes; create/remove are owner-only, today … +60 (S10d; was +14)
-- (IST), refuse a date the batch already runs, allow a cancelled date; the batch's weekdays and each child's days never
-- change; on an extra date everyone active in the batch is expected (Today, Mark attendance, the parent's class page);
-- a per-class due counts a present on an extra date, a monthly due doesn't change; remove / Class cancelled are refused
-- once marked; another host, another parent and logged-out see nothing; the S8 "absent" update never goes out on an
-- extra date (Aditya, Q3) while "present" does; audit_log rows carry ids and counts only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(67);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000b01', '919990000201', now(), 'authenticated', 'authenticated'),  -- H: host
  ('b0000000-0000-0000-0000-000000000b02', '919990000202', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-000000000b03', '919876500203', now(), 'authenticated', 'authenticated'),  -- P: Aarav's parent
  ('d0000000-0000-0000-0000-000000000b04', '919876500204', now(), 'authenticated', 'authenticated');  -- P2: a parent in H2's class
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-000000000b01';
update public.profile set full_name = 'Neha Gupta' where id = 'c0000000-0000-0000-0000-000000000b03';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
grant execute on function pg_temp.v(text) to authenticated, anon, service_role;
create function pg_temp.at(plus int, hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 (((private.india_today() + plus) + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
insert into t select 'today', private.india_today()::text;
create function pg_temp.d(plus int) returns date language sql as $$ select v::date + plus from t where k = 'today' $$;
grant execute on function pg_temp.d(int) to authenticated, anon, service_role;
select pg_temp.at(0, '10:00');
-- Every weekday except today's: today is never a weekly class day.
insert into t select 'days', (select array_agg(g)::text from generate_series(1, 7) g where g <> extract(isodow from pg_temp.d(0))::int);

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('10b11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000b01', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('10b22222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000b02', 'class', 'art_craft', 'Anil''s Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now());
update public.business set status = 'live', published_at = now();

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = 'public.batch_extra_session'::regclass), 'RLS on batch_extra_session');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'batch_extra_session'
                       and grantee in ('anon', 'service_role')), 'no grants for logged-out or the service role');
select is((select array_agg(privilege_type::text) from information_schema.role_table_grants
            where table_name = 'batch_extra_session' and grantee = 'authenticated'), array['SELECT'], 'signed-in: select only (writes via functions)');
select is((select count(*)::int from pg_policies where tablename = 'batch_extra_session'), 1, 'one policy (owner reads)');
select ok(not has_function_privilege('anon', 'public.host_extra_session_create(uuid, date, text, text)', 'execute'), 'logged-out can''t add an extra class');
select ok(not has_function_privilege('anon', 'public.host_extra_session_remove(uuid)', 'execute'), 'logged-out can''t remove one');
select ok(not has_function_privilege('authenticated', 'private.is_extra(uuid, date)', 'execute'), 'the helper is private');
select ok(not has_function_privilege('anon', 'public.my_extra_classes()', 'execute'), 'logged-out: no My activities extras');

-- ---------- Setup: H's monthly batch (Aarav, Riya) and per-class batch (Chirag); H2's batch (Kiaan) ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
insert into t select 'batch', public.batch_save_v2('10b11111-0000-0000-0000-000000000001', null,
  jsonb_build_object('name', 'Kathak · juniors', 'days', pg_temp.v('days')::int[], 'start', '16:30', 'end', '17:30',
                     'age_band', '5-7', 'capacity', 10, 'fee', 1500, 'cycle', 'monthly')) ->> 'id';
insert into t select 'pc', public.batch_save_v2('10b11111-0000-0000-0000-000000000001', null,
  jsonb_build_object('name', 'Kathak · drop-in', 'days', pg_temp.v('days')::int[], 'start', '18:00', 'end', '19:00',
                     'age_band', '5-7', 'capacity', 10, 'fee', 200, 'cycle', 'per_session')) ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[{"phone":"9876500203","parent_name":"Neha","child_first_name":"Aarav"},
                                                       {"phone":"9876500299","parent_name":"Meera","child_first_name":"Riya"}]'::jsonb) ->> 'ok', 'true', 'two students');
select is(public.roster_add(pg_temp.v('pc')::uuid, '[{"phone":"9876500298","parent_name":"Sunita","child_first_name":"Chirag"}]'::jsonb) ->> 'ok', 'true', 'one drop-in student');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000b02');
insert into t select 'other', public.batch_save_v2('10b22222-0000-0000-0000-000000000002', null,
  '{"name":"Art · Sat","days":[6],"start":"10:00","end":"11:00","age_band":"5-7","capacity":10,"fee":1000,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('other')::uuid, '[{"phone":"9876500204","parent_name":"Sunita","child_first_name":"Kiaan"}]'::jsonb) ->> 'ok', 'true', 'H2 has a student');
reset role;
insert into t select 'e_' || lower(s.child_first_name), e.id::text from public.enrollment e join public.student s on s.id = e.student_id
 where s.child_first_name in ('Aarav', 'Riya', 'Chirag', 'Kiaan');
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-000000000b03', consent_state = 'parent_confirmed' where child_first_name = 'Aarav';
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-000000000b04', consent_state = 'parent_confirmed' where child_first_name = 'Kiaan';
insert into t select 'days_before', (select array_agg(days order by enrollment_id)::text from public.enrollment_days
                                     where enrollment_id in (pg_temp.v('e_aarav')::uuid, pg_temp.v('e_riya')::uuid));

-- ---------- Create: who and when ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000b02');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(0), '17:00', '18:00') $$, '42501', null, 'another host can''t add one');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000b03');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(0), '17:00', '18:00') $$, '42501', null, 'a parent can''t add one');
select throws_ok($$ insert into public.batch_extra_session (batch_id, session_date, start_time, end_time) values (pg_temp.v('batch')::uuid, pg_temp.d(0), '17:00', '18:00') $$,
  '42501', null, 'nobody writes the table directly');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(-1), '17:00', '18:00') $$, '22023', 'bad date', 'yesterday: refused');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(61), '17:00', '18:00') $$, '22023', 'bad date', 'more than 60 days ahead: refused (S10d: was 14)');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(0), '18:00', '17:00') $$, '22023', 'bad times', 'end before start: refused');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(1), '17:00', '18:00') $$, '23505', 'already a class', 'a day the batch already runs: refused');
select is(public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(0), '17:00', '18:15') ->> 'ok', 'true', 'owner adds an extra class today');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(0), '17:00', '18:00') $$, '23505', 'already a class', 'twice on one date: refused');
select is(public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(14), '10:00', '11:00') ->> 'ok', 'true', '"Another day": 14 days ahead is fine');
select is(public.host_extra_session_create(pg_temp.v('pc')::uuid, pg_temp.d(0), '18:00', '19:00') ->> 'ok', 'true', 'and on the drop-in batch');
reset role;
select is((select days::text from public.batch where id = pg_temp.v('batch')::uuid), pg_temp.v('days'), 'the batch''s weekdays are unchanged');
select is((select array_agg(days order by enrollment_id)::text from public.enrollment_days
            where enrollment_id in (pg_temp.v('e_aarav')::uuid, pg_temp.v('e_riya')::uuid)), pg_temp.v('days_before'), '… and so are each child''s days');

-- ---------- Host screens on the extra date ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
create function pg_temp.today_batch() returns jsonb language sql as $$
  select r from jsonb_array_elements(public.attendance_batches('10b11111-0000-0000-0000-000000000001', pg_temp.d(0))) r where r ->> 'id' = pg_temp.v('batch')
$$;
grant execute on function pg_temp.today_batch() to authenticated;
select is(pg_temp.today_batch() ->> 'on_day', 'true', 'Today: the batch is on today');
select is(pg_temp.today_batch() ->> 'extra', 'true', '… marked as an extra class');
select is(pg_temp.today_batch() ->> 'start', '17:00', '… at the extra class''s time');
select is((pg_temp.today_batch() ->> 'expected')::int, 2, '… everyone in the batch is expected, whatever their usual days');
select is(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.d(0)) ->> 'extra', 'true', 'Mark attendance says "Extra class"');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.d(0)) -> 'rows'), 2, '… and lists both children');
select is((select count(*)::int from public.batch_extra_session), 3, 'the owner reads her extra classes');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000b02');
select is((select count(*)::int from public.batch_extra_session), 0, 'another host reads none');
select is((select count(*)::int from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.d(0))), 0, '… and sees no expected children');

-- ---------- Parents ----------
select pg_temp.as_user('c0000000-0000-0000-0000-000000000b03');
select is(public.my_attendance(pg_temp.v('e_aarav')::uuid) ->> 'extra_today', 'true', 'the parent''s class page: extra class today');
select is(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'extras',
          jsonb_build_array(jsonb_build_object('date', pg_temp.d(0), 'start', '17:00', 'end', '18:15'),
                            jsonb_build_object('date', pg_temp.d(14), 'start', '10:00', 'end', '11:00')), '… and the next two weeks of extra classes');
select is((select count(*)::int from public.batch_extra_session), 0, 'a parent can''t read the table');
select is((select array_agg(session_date order by session_date) from public.my_extra_classes() where enrollment_id = pg_temp.v('e_aarav')::uuid),
          array[pg_temp.d(0), pg_temp.d(14)], 'My activities: Aarav''s extra classes');
select is((select count(*)::int from public.my_extra_classes() where enrollment_id <> pg_temp.v('e_aarav')::uuid), 0, '… and no other child''s');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000b04');
select throws_ok($$ select public.my_attendance(pg_temp.v('e_aarav')::uuid) $$, '42501', null, 'another parent can''t read Aarav''s class');
select is(public.my_attendance(pg_temp.v('e_kiaan')::uuid) -> 'extras', '[]'::jsonb, 'another class''s parent sees no extra classes');
select is((select count(*)::int from public.my_extra_classes()), 0, '… and none in My activities');
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select count(*) from public.batch_extra_session $$, '42501', null, 'logged-out: no access');
reset role;

-- ---------- Marks, alerts, money ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0),
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'present'))) ->> 'present', '1', 'Aarav marked present on the extra date');
reset role;
set local role service_role;
select is((select kind from public.system_push_attendance('a0000000-0000-0000-0000-000000000b01', pg_temp.v('batch')::uuid, pg_temp.d(0),
  array[pg_temp.v('e_aarav')::uuid])), 'present', 'the "present" alert goes out');
reset role;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0),
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'absent'))) ->> 'absent', '1', '… then changed to absent');
reset role;
set local role service_role;
select is((select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-000000000b01', pg_temp.v('batch')::uuid, pg_temp.d(0),
  array[pg_temp.v('e_aarav')::uuid])), 0, 'no "absent" update on an extra date (Aditya, Q3)');
reset role;
select ok(not exists (select 1 from private.push_log where key = 'absent:' || pg_temp.v('e_aarav') || ':' || pg_temp.d(0)), '… and none logged');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select is(public.attendance_set(pg_temp.v('pc')::uuid, pg_temp.d(0),
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_chirag'), 's', 'present'))) ->> 'present', '1', 'Chirag (per class) present on the extra date');
create function pg_temp.due(child text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.fees_month('10b11111-0000-0000-0000-000000000001', date_trunc('month', pg_temp.d(0))::date) -> 'rows') r
   where r ->> 'child' = child
$$;
grant execute on function pg_temp.due(text) to authenticated;
select is((pg_temp.due('Chirag') ->> 'amount')::int, 200, 'per class: the extra date adds one class fee');
select is((pg_temp.due('Chirag') ->> 'sessions')::int, 1, '… one class counted');
select is((pg_temp.due('Aarav') ->> 'amount')::int, 1500, 'monthly: the fee is unchanged');

-- ---------- Remove / Class cancelled ----------
select throws_ok($$ select public.host_extra_session_remove((select id from public.batch_extra_session where batch_id = pg_temp.v('batch')::uuid and session_date = pg_temp.d(0))) $$,
  '55006', 'already marked', 'remove after a mark: refused');
select throws_ok($$ select public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.d(0)) $$, '55006', 'already marked', 'Class cancelled after a mark: refused');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000b02');
select throws_ok($$ select public.host_extra_session_remove((select id from public.batch_extra_session where session_date = pg_temp.d(14) limit 1)) $$,
  '42501', null, 'another host can''t remove one (can''t even see it)');
reset role;
insert into t select 'x14', id::text from public.batch_extra_session where batch_id = pg_temp.v('batch')::uuid and session_date = pg_temp.d(14);
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000b02');
select throws_ok($$ select public.host_extra_session_remove(pg_temp.v('x14')::uuid) $$, '42501', 'not yours', '… even with its id');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select is(public.host_extra_session_remove(pg_temp.v('x14')::uuid) ->> 'ok', 'true', 'owner removes the unmarked one');
-- A non-class date 7 days on: add, then "Class cancelled" removes it (no cancelled-date row).
select is(public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(7), '17:00', '18:00') ->> 'ok', 'true', 'extra class next week');
select is(public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.d(7)) ->> 'extra_removed', 'true', 'Class cancelled on it removes the extra class');
reset role;
select ok(not exists (select 1 from public.batch_extra_session where batch_id = pg_temp.v('batch')::uuid and session_date = pg_temp.d(7))
          and not exists (select 1 from public.batch_cancel where batch_id = pg_temp.v('batch')::uuid and session_date = pg_temp.d(7)), '… gone, and no cancelled date is left');
-- A cancelled weekly date may become the extra class.
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select is(public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.d(1)) ->> 'ok', 'true', 'tomorrow''s weekly class cancelled');
select is(public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(1), '11:00', '12:00') ->> 'ok', 'true', '… and an extra class may take its place');
reset role;
select ok(not exists (select 1 from public.batch_cancel where batch_id = pg_temp.v('batch')::uuid and session_date = pg_temp.d(1)), '… the cancel is gone');

-- ---------- IST boundary + audit ----------
-- In this test only (rolled back): "today" follows the test clock, so the clock can stand at 23:30 / 00:10 IST.
-- 00:10 IST is still the previous day in UTC, so a UTC date would get this wrong.
create function pg_temp.ist(day date, hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 ((day + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
create or replace function private.india_today() returns date language sql stable set search_path = ''
  as $$ select (private.clock() at time zone 'Asia/Kolkata')::date $$;
select pg_temp.ist(pg_temp.d(0), '23:30');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('pc')::uuid, pg_temp.d(61), '17:00', '18:00') $$, '22023', 'bad date', '23:30 IST: still today, +61 refused (S10d: was +15)');
reset role;
select pg_temp.ist(pg_temp.d(1), '00:10');
select is((private.clock() at time zone 'UTC')::date, pg_temp.d(0), '(00:10 IST is still yesterday in UTC)');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01');
-- d(15) is a weekly class day: getting past the date check to "already a class" shows the window moved with the India date.
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('pc')::uuid, pg_temp.d(15), '17:00', '18:00') $$, '23505', 'already a class',
  '00:10 IST next day: +15 from yesterday is inside the 14 days now');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('pc')::uuid, pg_temp.d(0), '17:00', '18:00') $$, '22023', 'bad date', '… and yesterday (IST) is refused');
reset role;
select ok(not exists (select 1 from public.audit_log where action like 'batch.extra%' and target not like 'batch:%'), 'audit_log: batch ids only, never names');

select * from finish();
rollback;
