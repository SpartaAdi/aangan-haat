-- S6a · Today + attendance. Run: supabase test db
-- Proves: RLS on attendance + enrollment_days (owner reads/writes through functions; another host, a parent of a
-- different child in the same batch and logged-out get 0 rows and can't write; the linked parent reads own rows
-- only); reason only when absent; days are a non-empty subset of the batch's days; the expected-students rule
-- (joined later, left earlier, days changed mid-month, trial included); seats per day (busiest day decides, never
-- negative; public function returns a number only); batch days changing; the 90-day clean-up deletes attendance
-- and days rows. Dates are relative to today in India, so the file passes on any weekday.
begin;
create extension if not exists pgtap with schema extensions;
select plan(102);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000000006a', '919990000061', now(), 'authenticated', 'authenticated'),  -- H: class host
  ('b0000000-0000-0000-0000-00000000006b', '919990000062', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-00000000006c', '919990000063', now(), 'authenticated', 'authenticated'),  -- P: Aarav's parent
  ('d0000000-0000-0000-0000-00000000006d', '919990000064', now(), 'authenticated', 'authenticated');  -- P2: Riya's parent
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-00000000006a';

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

-- Dates (India): today, the last Wednesday before today, the next Wednesday and Monday after today.
insert into t select 'today', private.india_today()::text;
insert into t select 'wed_past', (private.india_today() - (((extract(isodow from private.india_today())::int - 3 + 6) % 7) + 1))::text;
insert into t select 'wed_next', (private.india_today() + (((3 - extract(isodow from private.india_today())::int + 6) % 7) + 1))::text;
insert into t select 'mon_next', (private.india_today() + (((1 - extract(isodow from private.india_today())::int + 6) % 7) + 1))::text;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at)
values ('61111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000006a', 'class', 'dance', 'Priya''s Dance Class', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'Mon, Wed · 4:30 PM', now()),
       ('62222222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000006b', 'class', 'art_craft', 'Other Art Class', 'tower',
        (select id from public.tower where code = 'A1'), null, null, null);
update public.business set status = 'live', published_at = now() where id = '61111111-0000-0000-0000-000000000001';
insert into t select 'code', page_code from public.business where id = '61111111-0000-0000-0000-000000000001';

-- ---------- Shape ----------
select has_table('public', 'attendance', 'attendance exists');
select has_table('public', 'enrollment_days', 'enrollment_days exists');
select has_column('public', 'attendance', 'is_makeup', 'make-up column (added in S6b)');
select hasnt_column('public', 'enrollment', 'days', 'enrollment.days is not stored twice (view + functions)');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.attendance'::regclass, 'public.enrollment_days'::regclass)), 'RLS on for both tables');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name in ('attendance', 'enrollment_days')
                       and grantee in ('anon', 'authenticated', 'service_role') and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 'no direct write grants');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name in ('attendance', 'enrollment_days', 'enrollment_days_current')
                       and grantee = 'anon'), 'anon: no grants at all');

-- ---------- Setup: host H, batch every day, 4 students ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000006a');
insert into t select 'batch', public.batch_save_v2('61111111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[
  {"phone":"9876500063","parent_name":"Neha Gupta","child_first_name":"Aarav"},
  {"phone":"9876500064","parent_name":"Sunita","child_first_name":"Riya"},
  {"phone":"9876500065","child_first_name":"Kabir"},
  {"phone":"9876500066","parent_name":"Kavita"}]'::jsonb) ->> 'added', '4', '4 students added');
reset role;
insert into t select 'e_' || lower(coalesce(s.child_first_name, s.parent_name)), e.id::text
  from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = pg_temp.v('batch')::uuid;
-- Link the two parents; move everyone's start back 40 days (history to test against).
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-00000000006c', consent_state = 'parent_confirmed' where parent_phone = '9876500063';
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-00000000006d', consent_state = 'parent_confirmed' where parent_phone = '9876500064';
update public.enrollment set joined_on = pg_temp.today() - 40 where batch_id = pg_temp.v('batch')::uuid;
update public.enrollment_days d set effective_from = pg_temp.today() - 40
  from public.enrollment e where e.id = d.enrollment_id and e.batch_id = pg_temp.v('batch')::uuid;

select is((select count(*)::int from public.enrollment_days d join public.enrollment e on e.id = d.enrollment_id where e.batch_id = pg_temp.v('batch')::uuid),
  4, 'a new enrolment gets a days row (= the batch''s days)');
select is((select days from public.enrollment_days where enrollment_id = pg_temp.v('e_aarav')::uuid), array[1,2,3,4,5,6,7]::smallint[], 'default days = all the batch''s days');
select throws_ok(format($$insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, absent_reason)
  select %L, e.id, e.student_id, pg_temp.today(), 'present', 'sick' from public.enrollment e where e.id = %L$$, pg_temp.v('batch'), pg_temp.v('e_aarav')),
  '23514', null, 'a reason is only allowed when absent (DB check)');
select throws_ok(format($$insert into public.enrollment_days (enrollment_id, days, effective_from) values (%L, '{}', pg_temp.today())$$, pg_temp.v('e_aarav')),
  '23514', null, 'days can''t be empty');

-- A Mon + Wed batch for H2: days outside the batch are refused.
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-00000000006b');
insert into t select 'batch2', public.batch_save_v2('62222222-0000-0000-0000-000000000002', null,
  '{"name":"Art · Mon Wed","days":[1,3],"start":"10:00","end":"11:00","age_band":"8-10","capacity":5,"fee":800,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch2')::uuid, '[{"phone":"9876500067","child_first_name":"Ishaan"}]'::jsonb) ->> 'added', '1', 'H2 adds one student');
select throws_ok($$select public.enrollment_days_set((select e.id from public.enrollment e where e.batch_id = pg_temp.v('batch2')::uuid), array[2])$$,
  '22023', null, 'a day the batch doesn''t run is refused (function)');
reset role;
insert into t select 'x_ishaan', e.id::text from public.enrollment e where e.batch_id = pg_temp.v('batch2')::uuid;
select throws_ok(format($$insert into public.enrollment_days (enrollment_id, days, effective_from) select e.id, '{2}', pg_temp.today() from public.enrollment e where e.batch_id = %L$$, pg_temp.v('batch2')),
  '23514', null, 'a day the batch doesn''t run is refused (DB trigger)');

-- ---------- Owner marks ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000006a');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.v('today')::date) -> 'rows'), 4, 'sheet: 4 expected today');
select is((public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.v('today')::date) -> 'rows' -> 0 ->> 'child'), 'Aarav', 'sheet sorted by name');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('today')::date,
  (select jsonb_agg(jsonb_build_object('e', v, 's', 'present')) from t where k like 'e\_%')) ->> 'present', '4', 'All present: 4 present');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('today')::date,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_kabir'), 's', 'absent'))) - 'ok',
  '{"absent": 1, "present": 3, "expected": 4}'::jsonb, 'one tap → 3 present · 1 absent');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('today')::date,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_kabir'), 's', 'absent', 'r', 'sick'))) ->> 'absent', '1', 'reason Sick saved');
select is((select absent_reason from public.attendance where enrollment_id = pg_temp.v('e_kabir')::uuid), 'sick', '…stored as sick');
select is((select marked_by::text from public.attendance where enrollment_id = pg_temp.v('e_kabir')::uuid), 'a0000000-0000-0000-0000-00000000006a', 'marked_by = the host');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('today')::date,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_kabir'), 's', 'absent', 'r', null))) ->> 'absent', '1', 'tap Sick again → cleared');
select is((select absent_reason from public.attendance where enrollment_id = pg_temp.v('e_kabir')::uuid), null, '…reason is empty');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":"present","r":"sick"}]')$$, pg_temp.v('batch'), pg_temp.v('today'), pg_temp.v('e_aarav')),
  '22023', null, 'a reason with present is refused');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('today')::date,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_kavita'), 's', null))) - 'ok',
  '{"absent": 1, "present": 2, "expected": 4}'::jsonb, 'undo to "not marked" deletes the row');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":"present"}]')$$, pg_temp.v('batch'), (pg_temp.v('today')::date + 1), pg_temp.v('e_aarav')),
  '22023', null, 'no future dates');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":"present"}]')$$, pg_temp.v('batch'), (pg_temp.v('today')::date - 31), pg_temp.v('e_aarav')),
  '22023', null, 'no more than 30 days back');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('today')::date - 30,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'present'))) ->> 'present', '1', '30 days back is allowed');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('wed_past')::date,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'absent'), jsonb_build_object('e', pg_temp.v('e_riya'), 's', 'present'))) ->> 'absent', '1', 'past day: marks saved');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.v('wed_past')::date,
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'present'))) ->> 'present', '2', 'past day: a mark can be changed');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":"present"}]')$$, pg_temp.v('batch'), pg_temp.v('today'),
  pg_temp.v('x_ishaan')), '22023', null, 'another host''s student can''t be marked in this batch');
select is(jsonb_array_length(public.attendance_absent(pg_temp.v('batch')::uuid, pg_temp.v('today')::date) -> 'rows'), 1, 'absent list: 1 (Kabir)');
select is((public.attendance_absent(pg_temp.v('batch')::uuid, pg_temp.v('today')::date) ->> 'host_first_name'), 'Priya', 'absent list: host first name');
select is((select (x ->> 'expected')::int || '/' || (x ->> 'present') || '/' || (x ->> 'absent')
             from jsonb_array_elements(public.attendance_batches('61111111-0000-0000-0000-000000000001', pg_temp.v('today')::date)) x),
  '4/2/1', 'Today counts: expected 4 · present 2 · absent 1');
reset role;

-- ---------- Each student's own days ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000006a');
select is(public.enrollment_days_set(pg_temp.v('e_kabir')::uuid, array[1]) ->> 'ok', 'true', 'Kabir → Mon only');
select is((select days from public.enrollment_days_current where enrollment_id = pg_temp.v('e_kabir')::uuid), array[1]::smallint[], 'current days = Mon');
select is((select effective_from::text from public.enrollment_days_current where enrollment_id = pg_temp.v('e_kabir')::uuid), pg_temp.v('today'), '…from today');
select ok(not exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.v('wed_next')::date) where enrollment_id = pg_temp.v('e_kabir')::uuid),
  'Mon only → not expected next Wednesday');
select ok(exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.v('mon_next')::date) where enrollment_id = pg_temp.v('e_kabir')::uuid),
  'Mon only → expected next Monday');
select ok(exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.v('wed_past')::date) where enrollment_id = pg_temp.v('e_kabir')::uuid),
  'past Wednesday: still expected (the old pattern was in force)');
select is(public.enrollment_days_set(pg_temp.v('e_kabir')::uuid, array[1, 3]) ->> 'ok', 'true', 'a second change on the same day replaces the first');
select is((select count(*)::int from public.enrollment_days where enrollment_id = pg_temp.v('e_kabir')::uuid), 2, '…one row per day (40 days ago + today)');
select throws_ok(format($$select public.enrollment_days_set(%L, array[]::int[])$$, pg_temp.v('e_kabir')), '22023', null, 'at least one day');
reset role;
-- Joined later / left earlier / trial.
update public.enrollment set joined_on = pg_temp.today() - 5 where id = pg_temp.v('e_riya')::uuid;
update public.enrollment set status = 'left', left_on = pg_temp.today() - 10 where id = pg_temp.v('e_kavita')::uuid;
update public.enrollment set status = 'trial' where id = pg_temp.v('e_aarav')::uuid;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000006a');
select ok(not exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.today() - 10) where enrollment_id = pg_temp.v('e_riya')::uuid),
  'joined 5 days ago → not expected 10 days ago');
select ok(not exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.today()) where enrollment_id = pg_temp.v('e_kavita')::uuid),
  'left 10 days ago → not expected today');
select ok(exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.today() - 12) where enrollment_id = pg_temp.v('e_kavita')::uuid),
  'left 10 days ago → still expected 12 days ago');
select ok(exists (select 1 from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.today()) where enrollment_id = pg_temp.v('e_aarav')::uuid),
  'trial students are expected');
reset role;
update public.enrollment set joined_on = pg_temp.today() - 40 where id = pg_temp.v('e_riya')::uuid;
update public.enrollment set status = 'active', left_on = null where id = pg_temp.v('e_kavita')::uuid;
update public.enrollment set status = 'active' where id = pg_temp.v('e_aarav')::uuid;

-- ---------- Seats per day ----------
-- Capacity 3. Kabir Mon+Wed, the others every day → busiest = 4 → over (0 left, never negative).
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000006a');
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":3,"fee":1500,"cycle":"monthly"}') ->> 'ok', 'true', 'capacity → 3');
select is(public.seats_left(pg_temp.v('batch')::uuid), 0, 'busiest day 4 for 3 seats → 0, never negative');
select is(public.enrollment_days_set(pg_temp.v('e_aarav')::uuid, array[2]) ->> 'ok', 'true', 'Aarav → Tue only');
select is(public.enrollment_days_set(pg_temp.v('e_riya')::uuid, array[2]) ->> 'ok', 'true', 'Riya → Tue only');
select is(public.enrollment_days_set(pg_temp.v('e_kavita')::uuid, array[1]) ->> 'ok', 'true', 'Kavita → Mon only');
-- Mon: Kabir + Kavita = 2 · Tue: Aarav + Riya = 2 · Wed: Kabir = 1 → busiest 2 → 1 seat left.
select is(public.seats_left(pg_temp.v('batch')::uuid), 1, 'busiest day decides: 3 − 2 = 1');
select is((public.batch_seats(pg_temp.v('batch')::uuid) ->> 'taken')::int, 2, 'host counter uses the same rule');
select is(public.enrollment_days_set(pg_temp.v('e_riya')::uuid, array[1, 2]) ->> 'ok', 'true', 'Riya → Mon Tue (Mon 3 = full, not over)');
select is(public.enrollment_days_set(pg_temp.v('e_aarav')::uuid, array[1, 2]) ->> 'problem', 'over', 'a change that takes Mon over 3 asks first');
select is((select days from public.enrollment_days_current where enrollment_id = pg_temp.v('e_aarav')::uuid), array[2]::smallint[], '…and nothing was saved');
select is(public.enrollment_days_set(pg_temp.v('e_aarav')::uuid, array[1, 2], true) ->> 'ok', 'true', 'with the confirm → saved');
select is(public.seats_left(pg_temp.v('batch')::uuid), 0, 'over → 0');
select is((public.roster_add(pg_temp.v('batch')::uuid, '[{"phone":"9876500068"}]'::jsonb) ->> 'problem'), 'over', 'add students counts per day too');
reset role;
set local role anon;
select is(public.seats_left(pg_temp.v('batch')::uuid), 0, 'logged out: seats_left works on a live page');
select is(pg_get_function_result('public.seats_left(uuid)'::regprocedure), 'integer', 'public seats function returns a number only');
select is((public.public_page(pg_temp.v('code')) -> 'batches' -> 0 ->> 'full'), 'true', 'public page: Full');
select is((select array(select jsonb_object_keys(public.public_page(pg_temp.v('code')) -> 'batches' -> 0) order by 1)),
  array['age_band', 'age_band_to', 'cycle', 'day_times', 'days', 'end', 'fee', 'full', 'name', 'new_from', 'seats_left', 'start'], 'public batch keys: no names, no day-by-day counts (S6d adds day_times; S10d adds age_band_to: the age range; R2b adds new_from: the Monday a new weekly time starts, Aditya 25 Dec 2026)');
select ok(public.public_page(pg_temp.v('code'))::text !~* '\m(aarav|riya|kabir|kavita|neha|sunita)\M|98765|present|absent|sick', 'public page JSON: no names, numbers or attendance');
reset role;

-- ---------- Batch days change ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000006a');
-- Capacity 10, batch Mon–Fri. Kabir (Mon Wed) keeps Mon Wed; Kavita (Mon) keeps Mon; Riya/Aarav (Mon Tue) keep theirs.
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · weekdays","days":[1,2,3,4,5],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'reset', '0', 'Sat/Sun removed: nobody left without days');
-- Drop Mon: Kavita (Mon only) → gets all new days; Kabir (Mon Wed) → Wed.
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · Tue–Fri","days":[2,3,4,5],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'reset', '1', 'Mon removed: 1 student had no days left → told');
select is((select days from public.enrollment_days_current where enrollment_id = pg_temp.v('e_kavita')::uuid), array[2,3,4,5]::smallint[], '…she gets all the new days');
select is((select days from public.enrollment_days_current where enrollment_id = pg_temp.v('e_kabir')::uuid), array[3]::smallint[], 'Kabir: Mon dropped → Wed');
-- Kavita has all days now. Add Sat → she follows; the others keep their own days.
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · Tue–Sat","days":[2,3,4,5,6],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'ok', 'true', 'Sat added');
select is((select days from public.enrollment_days_current where enrollment_id = pg_temp.v('e_kavita')::uuid), array[2,3,4,5,6]::smallint[], 'had all the days → gets Sat');
select is((select days from public.enrollment_days_current where enrollment_id = pg_temp.v('e_aarav')::uuid), array[2]::smallint[], 'own days (Tue) → unchanged');
select is((select count(*)::int from public.enrollment_days where enrollment_id = pg_temp.v('e_aarav')::uuid and effective_from < pg_temp.today()), 1, 'past pattern rows are never rewritten');
-- Capacity 1 with Sun added: Kavita follows to Sun = 1 → fine; any day with 2+ already over isn't "new". Make it over:
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · Tue–Sat","days":[2,3,4,5,6],"start":"16:30","end":"17:30","age_band":"5-7","capacity":2,"fee":1500,"cycle":"monthly"}') ->> 'ok', 'true', 'capacity → 2 (Tue already 3: S5 never asked on capacity)');
select is(public.enrollment_days_set(pg_temp.v('e_kabir')::uuid, array[3, 4, 5, 6]) ->> 'ok', 'true', 'Kabir → Wed–Sat (Sat 2)');
select is(public.enrollment_days_set(pg_temp.v('e_aarav')::uuid, array[2, 3, 4, 5, 6], true) ->> 'ok', 'true', 'Aarav → all days (with the confirm)');
-- Now 3 students (Kavita, Aarav, Kabir? no — Kabir is custom) … add Sun: Kavita + Aarav follow → Sun 2; then capacity 1 → over on a new day.
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · Tue–Sun","days":[2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":3,"fee":1500,"cycle":"monthly"}') ->> 'ok', 'true', 'Sun added within 3 seats');
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":1,"fee":1500,"cycle":"monthly"}') ->> 'problem', 'over',
  'a new day that goes over capacity asks first');
select is((select days from public.batch where id = pg_temp.v('batch')::uuid), array[2,3,4,5,6,7], '…and the batch is unchanged');
select is(public.batch_save_v2('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":3,"fee":1500,"cycle":"monthly","allow_over":true}') ->> 'ok', 'true', 'with the confirm → saved');
select is(public.batch_save('61111111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}')::text, pg_temp.v('batch'), 'S5 batch_save still works (Production until merge)');
reset role;

-- ---------- Who can see what ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-00000000006b');
select is((select count(*)::int from public.attendance), 0, 'another host: 0 attendance rows');
select is((select count(*)::int from public.enrollment_days d join public.enrollment e on e.id = d.enrollment_id where e.batch_id = pg_temp.v('batch')::uuid), 0, 'another host: 0 days rows of H''s students');
select is((select count(*)::int from public.expected_students(pg_temp.v('batch')::uuid, pg_temp.v('today')::date)), 0, 'another host: expected_students → nothing');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":"present"}]')$$, pg_temp.v('batch'), pg_temp.v('today'), pg_temp.v('e_aarav')),
  '42501', null, 'another host can''t write');
select throws_ok(format($$select public.attendance_sheet(%L, %L)$$, pg_temp.v('batch'), pg_temp.v('today')), '42501', null, 'another host can''t read the sheet');
select throws_ok(format($$select public.enrollment_days_set(%L, array[2])$$, pg_temp.v('e_aarav')), '42501', null, 'another host can''t change days');
select throws_ok($$insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), current_date, 'present')$$,
  '42501', null, 'no direct insert');
-- Riya's parent: same batch, different child.
select pg_temp.as_user('d0000000-0000-0000-0000-00000000006d');
select is((select count(*)::int from public.attendance where enrollment_id = pg_temp.v('e_aarav')::uuid), 0, 'a parent of a different child in the same batch: 0 of Aarav''s rows');
select is((select count(*)::int from public.enrollment_days where enrollment_id = pg_temp.v('e_aarav')::uuid), 0, '…and 0 of his days rows');
-- Aarav's parent.
select pg_temp.as_user('c0000000-0000-0000-0000-00000000006c');
select ok((select count(*) > 0 and bool_and(enrollment_id = pg_temp.v('e_aarav')::uuid) from public.attendance), 'linked parent: reads own child''s rows only');
select ok((select count(*) > 0 and bool_and(enrollment_id = pg_temp.v('e_aarav')::uuid) from public.enrollment_days), 'linked parent: reads own child''s days only');
select throws_ok(format($$select public.attendance_set(%L, %L, '[{"e":"%s","s":"present"}]')$$, pg_temp.v('batch'), pg_temp.v('today'), pg_temp.v('e_aarav')),
  '42501', null, 'linked parent can''t write');
reset role;
set local role anon;
select throws_ok('select * from public.attendance', '42501', null, 'logged out: attendance unreadable');
select throws_ok('select * from public.enrollment_days', '42501', null, 'logged out: enrollment_days unreadable');
select throws_ok(format($$select * from public.expected_students(%L, %L)$$, pg_temp.v('batch'), pg_temp.v('today')), '42501', null, 'logged out: expected_students refused');
reset role;

-- ---------- 90-day clean-up ----------
-- Kabir leaves 91 days ago (has attendance). The clean-up deletes his attendance and days rows.
update public.enrollment set status = 'left', left_on = pg_temp.today() - 91 where id = pg_temp.v('e_kabir')::uuid;
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
select e.batch_id, e.id, e.student_id, pg_temp.today() - 95, 'present' from public.enrollment e where e.id = pg_temp.v('e_kabir')::uuid
on conflict do nothing;
set local role service_role;
select ok(public.system_test_left_attendance('a0000000-0000-0000-0000-00000000006a') >= 1, 'preview test: leavers'' attendance is listed for deletion');
select ok(public.system_purge_left_students() >= 1, 'clean-up runs');
reset role;
select is((select count(*)::int from public.attendance where enrollment_id = pg_temp.v('e_kabir')::uuid), 0, 'leaver''s attendance deleted');
select is((select count(*)::int from public.enrollment_days where enrollment_id = pg_temp.v('e_kabir')::uuid), 0, 'leaver''s days deleted');
select ok((select n >= 1 from public.audit_log where action = 'attendance.purged' order by id desc limit 1), 'audit: one row with the count');

select * from finish();
rollback;
