-- S13c run 1 · Scheduling: second class on one day, class for chosen students. Run: supabase test db (fresh database).
-- Proves: RLS on the 3 new tables and no way in through the view; Scheduling must be On to add; the date / time /
-- overlap / 2-a-day rules; marks in two classes on one date stay separate; a chosen-students class is invisible to
-- other parents; every reader counts both marks (per-class fee, parent, Updates, insights, export); one "present"
-- alert a day and no false "absent"; a slot with marks can't be removed or cleaned up; take-back, the 90-day clean-up
-- and deleting the page leave nothing behind; no unlisted function reads public.attendance alone.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000013c1', '919990001301', now(), 'authenticated', 'authenticated'),  -- H: host
  ('b0000000-0000-0000-0000-0000000013c2', '919990001302', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-0000000013c3', '919876501303', now(), 'authenticated', 'authenticated'),  -- P: Aarav's parent
  ('d0000000-0000-0000-0000-0000000013c4', '919876501304', now(), 'authenticated', 'authenticated');  -- P2: Riya's parent (same batch)
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-0000000013c1';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.h() returns void language sql as $$ select pg_temp.as_user('a0000000-0000-0000-0000-0000000013c1') $$;
create function pg_temp.h2() returns void language sql as $$ select pg_temp.as_user('b0000000-0000-0000-0000-0000000013c2') $$;
create function pg_temp.p() returns void language sql as $$ select pg_temp.as_user('c0000000-0000-0000-0000-0000000013c3') $$;
create function pg_temp.p2() returns void language sql as $$ select pg_temp.as_user('d0000000-0000-0000-0000-0000000013c4') $$;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
insert into t select 'today', private.india_today()::text;
create function pg_temp.d(plus int) returns date language sql as $$ select v::date + plus from t where k = 'today' $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('13c11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000013c1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('13c22222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000013c2', 'class', 'art_craft', 'Anil''s Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now());
update public.business set status = 'live', published_at = now();

-- ---------- Shape and RLS ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.batch_extra_slot'::regclass, 'public.extra_slot_student'::regclass,
  'public.attendance_extra'::regclass)), '@critical RLS on all three new tables');
select is((select array_agg(table_name || ':' || grantee || ':' || privilege_type) from information_schema.role_table_grants
  where table_name in ('batch_extra_slot', 'extra_slot_student', 'attendance_extra') and grantee in ('anon', 'authenticated', 'service_role')),
  array['batch_extra_slot:authenticated:SELECT'], 'the only grant: signed-in may select slots (own, by policy)');
select ok(not has_table_privilege('authenticated', 'private.attendance_all', 'select') and not has_table_privilege('anon', 'private.attendance_all', 'select')
  and not has_table_privilege('service_role', 'private.attendance_all', 'select'), '@critical the joined view is closed to everyone');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'private.attendance_all'::regclass), '… and doesn''t run as its owner');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname || '.' || p.proname) in ('public.host_extra_slot_create', 'public.host_extra_slot_remove', 'public.extra_slot_sheet',
    'public.extra_slot_set', 'public.extra_slot_absent', 'public.my_extra_slots', 'public.system_push_attendance_slot')
    and has_function_privilege('anon', p.oid, 'execute')), 'logged-out can run none of the new functions');
select ok(not has_function_privilege('authenticated', 'public.system_push_attendance_slot(uuid, uuid, uuid[])', 'execute'), 'the alert function is server-only');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname in ('normal_on', 'in_slot', 'slot_students', 'slot_nth', 'my_slot')
    and has_function_privilege('authenticated', p.oid, 'execute')), 'the helpers are private');
-- The guard: a function that reads public.attendance on its own undercounts second classes. New ones use
-- private.attendance_all, or are added here with a reason in docs/ARCHITECTURE.md.
select is((select array_agg(n.nspname || '.' || p.proname order by n.nspname, p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosrc ~ 'public\.attendance\M'),
  array['private.child_remove', 'private.day_students', 'public.attendance_absent', 'public.attendance_batches', 'public.attendance_parent_reason',
        'public.attendance_set', 'public.attendance_sheet', 'public.batch_cancel_set', 'public.batch_holiday_set', 'public.enrollment_makeups_month',
        'public.features_mine', 'public.host_extra_session_remove', 'public.makeup_add', 'public.makeup_remove', 'public.my_attendance',
        'public.system_purge_left_students', 'public.system_push_attendance', 'public.system_test_left_attendance'],
  'only the listed functions read the normal marks on their own');

-- ---------- Setup: H's monthly batch (Aarav, Riya, Dev) and per-class batch (Chirag); every weekday ----------
set local role authenticated;
select pg_temp.h();
insert into t select 'batch', public.batch_save_v2('13c11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak juniors","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'id';
insert into t select 'pc', public.batch_save_v2('13c11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak drop-in","days":[1,2,3,4,5,6,7],"start":"08:00","end":"09:00","age_band":"5-7","capacity":10,"fee":200,"cycle":"per_session"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[{"phone":"9876501303","parent_name":"Neha","child_first_name":"Aarav"},
  {"phone":"9876501304","parent_name":"Meera","child_first_name":"Riya"},{"phone":"9876501305","parent_name":"Sunita","child_first_name":"Dev"}]'::jsonb) ->> 'ok', 'true', 'three students');
select is(public.roster_add(pg_temp.v('pc')::uuid, '[{"phone":"9876501306","parent_name":"Asha","child_first_name":"Chirag"}]'::jsonb) ->> 'ok', 'true', 'one drop-in student');
reset role;
insert into t select 'e_' || lower(s.child_first_name), e.id::text from public.enrollment e join public.student s on s.id = e.student_id
 where s.child_first_name in ('Aarav', 'Riya', 'Dev', 'Chirag');
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-0000000013c3', consent_state = 'parent_confirmed' where child_first_name = 'Aarav';
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-0000000013c4', consent_state = 'parent_confirmed' where child_first_name = 'Riya';
create function pg_temp.mk(e text, s text) returns jsonb language sql as $$ select jsonb_build_array(jsonb_build_object('e', pg_temp.v(e), 's', s)) $$;
create function pg_temp.add(b text, plus int, st text, en text, who text[] default null) returns jsonb language sql as $$
  select public.host_extra_slot_create(pg_temp.v(b)::uuid, pg_temp.d(plus), st, en, (select array_agg(pg_temp.v(w)::uuid) from unnest(who) w)) $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

-- ---------- Adding: who, when, how many ----------
set local role authenticated;
select pg_temp.h();
select throws_ok($$ select pg_temp.add('batch', 0, '18:00', '19:00') $$, '55000', 'tool off', 'Scheduling Off: the database refuses too');
select public.host_tool_set('scheduling', true);
select pg_temp.h2();
select public.host_tool_set('scheduling', true);
select throws_ok($$ select pg_temp.add('batch', 0, '18:00', '19:00') $$, '42501', 'not yours', 'another host can''t add one');
select pg_temp.p();
select throws_ok($$ select pg_temp.add('batch', 0, '18:00', '19:00') $$, '42501', 'not yours', 'a parent can''t add one');
select throws_ok($$ insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time) values (pg_temp.v('batch')::uuid, pg_temp.d(0), '18:00', '19:00') $$, '42501', null, 'nobody writes the table directly');
select pg_temp.h();
select throws_ok($$ select pg_temp.add('batch', -1, '18:00', '19:00') $$, '22023', 'bad date', 'yesterday: refused');
select throws_ok($$ select pg_temp.add('batch', 61, '18:00', '19:00') $$, '22023', 'bad date', '61 days ahead: refused');
select throws_ok($$ select pg_temp.add('batch', 0, '19:00', '18:00') $$, '22023', 'bad times', 'end before start: refused');
select throws_ok($$ select pg_temp.add('batch', 0, '17:00', '18:00') $$, '23P01', 'overlaps', 'overlapping the normal class: refused');
select throws_ok($$ select pg_temp.add('batch', 0, '18:00', '19:00', array['e_chirag']) $$, '22023', 'not in this batch', 'a student of another batch: refused');
insert into t select 's1', pg_temp.add('batch', 0, '17:30', '18:30') ->> 'id';
select ok(pg_temp.v('s1') is not null, 'a second class right after the first is fine');
select throws_ok($$ select pg_temp.add('batch', 0, '18:00', '19:00') $$, '23P01', 'overlaps', 'overlapping the second class: refused');
insert into t select 's2', pg_temp.add('batch', 0, '19:00', '20:00', array['e_aarav']) ->> 'id';
select throws_ok($$ select pg_temp.add('batch', 0, '21:00', '22:00') $$, '54000', 'too many that day', 'a third extra one that day: refused');
insert into t select 'spc', pg_temp.add('pc', 0, '10:00', '11:00') ->> 'id';
select is((select count(*)::int from public.batch_extra_slot), 3, 'the owner reads her slots');
select pg_temp.h2();
select is((select count(*)::int from public.batch_extra_slot), 0, '@critical another host reads none');
select throws_ok($$ select public.extra_slot_sheet(pg_temp.v('s1')::uuid) $$, '42501', 'not yours', '@critical … nor the class list');
select throws_ok($$ select public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_aarav', 'present')) $$, '42501', 'not yours', '@critical … nor marks it');
select throws_ok($$ select public.extra_slot_absent(pg_temp.v('s1')::uuid) $$, '42501', 'not yours', '… nor its absent list');
select throws_ok($$ select public.host_extra_slot_remove(pg_temp.v('s1')::uuid) $$, '42501', 'not yours', '… nor removes it');
select pg_temp.p2();
select is((select count(*)::int from public.batch_extra_slot), 0, '@critical a parent reads no slot rows');
select throws_ok($$ select * from public.attendance_extra $$, '42501', null, '@critical … no marks table');
select throws_ok($$ select * from public.extra_slot_student $$, '42501', null, '@critical … no chosen list');
reset role;
set local role anon;
select throws_ok($$ select * from public.batch_extra_slot $$, '42501', null, '@critical logged-out: no slots');
select throws_ok($$ select * from public.attendance_extra $$, '42501', null, '@critical logged-out: no marks');
select throws_ok($$ select * from public.extra_slot_student $$, '42501', null, '@critical logged-out: no chosen list');
reset role;

-- ---------- Host lists ----------
set local role authenticated;
select pg_temp.h();
create function pg_temp.day() returns jsonb language sql as $$
  select r from jsonb_array_elements(public.attendance_batches('13c11111-0000-0000-0000-000000000001', pg_temp.d(0))) r where r ->> 'id' = pg_temp.v('batch') $$;
select is(jsonb_path_query_array(pg_temp.day(), '$.slots[*].n'), '[2, 3]'::jsonb, 'Today: 2nd and 3rd class, in order of time');
select is(jsonb_path_query_array(pg_temp.day(), '$.slots[*].expected'), '[3, 1]'::jsonb, 'whole batch expected in one, one chosen child in the other');
select is(jsonb_array_length(public.extra_slot_sheet(pg_temp.v('s1')::uuid) -> 'rows'), 3, 'second class: everyone on the list');
select is(jsonb_path_query_array(public.extra_slot_sheet(pg_temp.v('s2')::uuid), '$.rows[*].child'), '["Aarav"]'::jsonb, '@critical chosen class: only the chosen child on the list');
select throws_ok($$ select public.extra_slot_set(pg_temp.v('s2')::uuid, pg_temp.mk('e_riya', 'present')) $$, '22023', 'not expected in this class', 'a child who wasn''t chosen can''t be marked in it');

-- ---------- Marks in two classes on one day stay separate ----------
create function pg_temp.first(e text) returns text language sql as $$
  select r ->> 'status' from jsonb_array_elements(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.d(0)) -> 'rows') r where r ->> 'e' = pg_temp.v(e) $$;
create function pg_temp.second(e text) returns text language sql as $$
  select r ->> 'status' from jsonb_array_elements(public.extra_slot_sheet(pg_temp.v('s1')::uuid) -> 'rows') r where r ->> 'e' = pg_temp.v(e) $$;
select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0), pg_temp.mk('e_aarav', 'present'));
select is(public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_aarav', 'absent')) ->> 'absent', '1', 'Aarav: present in the first, absent in the second');
select is(pg_temp.first('e_aarav') || '/' || pg_temp.second('e_aarav'), 'present/absent', '@critical both marks are kept, apart');
select public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_aarav', null));
select ok(pg_temp.first('e_aarav') = 'present' and pg_temp.second('e_aarav') is null, '@critical "not marked" in the second leaves the first');
select public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_aarav', 'absent'));
select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0), pg_temp.mk('e_aarav', null));
select ok(pg_temp.first('e_aarav') is null and pg_temp.second('e_aarav') = 'absent', '@critical … and the other way round');
select is(jsonb_path_query_array(public.extra_slot_absent(pg_temp.v('s1')::uuid), '$.rows[*].child'), '["Aarav"]'::jsonb, 'Tell parents: the second class''s own absent list');
select is(jsonb_array_length(public.attendance_absent(pg_temp.v('batch')::uuid, pg_temp.d(0)) -> 'rows'), 0, '… and the first class''s stays empty');
select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0), pg_temp.mk('e_aarav', 'present'));
select is(pg_temp.day() -> 'present', '1', 'Today counts the first class alone');

-- ---------- Parents ----------
select pg_temp.p();
select is(jsonb_path_query_array(public.my_attendance(pg_temp.v('e_aarav')::uuid), '$.slots[*].n'), '[2, 3]'::jsonb, 'Aarav''s parent sees both extra ones');
select is((select jsonb_agg(jsonb_build_array(r ->> 'start', r ->> 'status')) from jsonb_array_elements(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'rows') r
  where (r ->> 'date')::date = pg_temp.d(0)), '[["19:00", null], ["17:30", "absent"], ["16:30", "present"]]'::jsonb, 'three lines for the day, latest first');
select is((select count(*)::int from public.my_extra_slots()), 2, 'My activities: his two');
select lives_ok($$ select public.attendance_parent_reason((select (r ->> 'id')::uuid from jsonb_array_elements(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'rows') r
  where r ->> 'start' = '17:30'), 'sick') $$, 'the parent adds a reason to the second class''s absence');
select is((select r ->> 'reason' from jsonb_array_elements(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'rows') r where r ->> 'start' = '17:30'), 'sick', '… and it is saved');
select pg_temp.p2();
select is(jsonb_path_query_array(public.my_attendance(pg_temp.v('e_riya')::uuid), '$.slots[*].start'), '["17:30"]'::jsonb, '@critical the chosen class is hidden from a parent in the same batch');
select is((select array_agg(start_time) from public.my_extra_slots()), array['17:30'], '@critical … in My activities too');
select ok(not (public.my_attendance(pg_temp.v('e_riya')::uuid)::text like '%19:00%'), '@critical … and nowhere in what her screen receives');
select throws_ok($$ select public.my_attendance(pg_temp.v('e_aarav')::uuid) $$, '42501', null, 'nor another child''s class');
select pg_temp.p();
select throws_ok($$ select public.attendance_parent_reason(gen_random_uuid(), 'sick') $$, null, null, 'a made-up mark id: refused');

-- ---------- Money and every reader ----------
select pg_temp.h();
select public.attendance_set(pg_temp.v('pc')::uuid, pg_temp.d(0), pg_temp.mk('e_chirag', 'present'));
select public.extra_slot_set(pg_temp.v('spc')::uuid, pg_temp.mk('e_chirag', 'present'));
create function pg_temp.due(c text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.fees_month('13c11111-0000-0000-0000-000000000001', date_trunc('month', pg_temp.d(0))::date) -> 'rows') r where r ->> 'child' = c $$;
select is((pg_temp.due('Chirag') ->> 'amount')::int, 400, '@critical per class: two marks on one day = two class fees');
select is((pg_temp.due('Chirag') ->> 'sessions')::int, 2, '… two classes counted');
select is((pg_temp.due('Aarav') ->> 'amount')::int, 1500, '@critical monthly: unchanged');
-- Marks now: present ×3 (Aarav 1st, Chirag ×2), absent ×1 (Aarav 2nd).
select is((select jsonb_build_array(c -> 'value', c -> 'base') from jsonb_array_elements(public.host_insights('13c11111-0000-0000-0000-000000000001', date_trunc('month', pg_temp.d(0))::date) -> 'cards') c
  where c ->> 'key' = 'attendance'), '[3, 4]'::jsonb, 'Insights counts both classes');
select is((select jsonb_agg(r ->> 'class_time' order by r ->> 'class_time') from jsonb_array_elements(public.my_data_export() -> 'attendance') r),
  '["10:00–11:00", "17:30–18:30", null, null]'::jsonb, 'host''s Excel: every mark, second classes with their time');
select pg_temp.p();
select is((select jsonb_agg(jsonb_build_array(r ->> 'status', r ->> 'class_time')) from jsonb_array_elements(public.my_data_export() -> 'children_attendance') r),
  '[["present", null], ["absent", "17:30–18:30"]]'::jsonb, 'parent''s Excel: both marks');

-- ---------- Alerts: one "present" a day, never a false "absent" ----------
reset role;
set local role service_role;
create function pg_temp.push1(e text) returns text language sql as $$ select string_agg(kind, ',') from public.system_push_attendance('a0000000-0000-0000-0000-0000000013c1', pg_temp.v('batch')::uuid, pg_temp.d(0), array[pg_temp.v(e)::uuid]) $$;
create function pg_temp.push2(e text) returns int language sql as $$ select count(*)::int from public.system_push_attendance_slot('a0000000-0000-0000-0000-0000000013c1', pg_temp.v('s1')::uuid, array[pg_temp.v(e)::uuid]) $$;
grant execute on function pg_temp.push1(text), pg_temp.push2(text) to authenticated;
select is(pg_temp.push2('e_aarav'), 0, 'absent in the second class: never an alert');
select is(pg_temp.push1('e_aarav'), 'present', 'present in the first: the day''s alert');
select is(pg_temp.push1('e_aarav'), 'present', 'no phone to receive it: the key isn''t spent (S10c rule, unchanged)');
reset role;
insert into public.consent (profile_id, purpose, granted, text_version, locale) select id, 'alerts', true, 'v1', 'en'
  from public.profile where id in ('c0000000-0000-0000-0000-0000000013c3', 'd0000000-0000-0000-0000-0000000013c4');
insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin) select id, 'https://push.example.com/' || id, repeat('a', 40), repeat('b', 16), 'https://aanganhaat.com'
  from public.profile where id in ('c0000000-0000-0000-0000-0000000013c3', 'd0000000-0000-0000-0000-0000000013c4');
set local role service_role;
select is(pg_temp.push1('e_aarav'), 'present', 'with a phone: sent, and the key is spent');
reset role; set local role authenticated; select pg_temp.h();
select public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_aarav', 'present'));
select public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_riya', 'present'));
select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0), pg_temp.mk('e_riya', 'absent'));
reset role; set local role service_role;
select is(pg_temp.push2('e_aarav'), 0, '@critical a second "present" the same day: no alert');
select is(pg_temp.push2('e_riya'), 1, 'Riya''s only "present" is in the second class: one alert');
select is(pg_temp.push2('e_riya'), 0, '… once');
select is(pg_temp.push1('e_riya'), null, '@critical … and her absence in the first class isn''t sent as a correction');
select is((select count(*)::int from public.system_push_attendance_slot('b0000000-0000-0000-0000-0000000013c2', pg_temp.v('s1')::uuid, array[pg_temp.v('e_riya')::uuid])), 0, 'another host can''t trigger one');
reset role; set local role authenticated; select pg_temp.h();
select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0), pg_temp.mk('e_aarav', 'absent'));
reset role; set local role service_role;
select is(pg_temp.push1('e_aarav'), 'absent', 'a real correction in the first class still goes out');
reset role; set local role authenticated; select pg_temp.h();
select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.d(0), pg_temp.mk('e_aarav', 'present'));
select pg_temp.p();
select is((select count(*)::int from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 'k' = 'present'), 2, 'Updates shows both "present" lines');
select is((select count(*)::int from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 't2' = '17:30' and i ->> 't3' = '18:30'), 1, '… one with the second class''s time');

-- ---------- Remove, class cancelled, holiday ----------
select pg_temp.h();
select throws_ok($$ select public.host_extra_slot_remove(pg_temp.v('s1')::uuid) $$, '55006', 'already marked', 'remove once marked: refused');
select is(public.host_extra_slot_remove(pg_temp.v('s2')::uuid) -> 'to', jsonb_build_array(pg_temp.v('e_aarav')), 'an unmarked one goes, and says who to tell');
insert into t select 's5', pg_temp.add('batch', 5, '18:00', '19:00') ->> 'id';
select is(jsonb_path_query_array(public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.d(5)), '$.slots[*].start'), '["18:00"]'::jsonb, 'Class cancelled says the second class is still on');
reset role;
select ok(exists (select 1 from public.batch_extra_slot where id = pg_temp.v('s5')::uuid), '… and it is');
set local role authenticated; select pg_temp.h();
select throws_ok($$ select pg_temp.add('batch', 5, '20:00', '21:00') $$, '22023', 'no class that day', 'a day without its normal class uses the normal extra class');
select is(pg_temp.add('batch', 5, '16:30', '17:30', array['e_riya']) ->> 'n', '1', '… but a chosen-students class may go there');
select throws_ok($$ select public.host_extra_session_create(pg_temp.v('batch')::uuid, pg_temp.d(5), '18:30', '19:30') $$, '23P01', 'overlaps', 'a normal extra class can''t overlap a slot');
select pg_temp.add('batch', 6, '18:00', '19:00');
select is(public.batch_holiday_set('13c11111-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid, pg_temp.d(5), pg_temp.d(6)) ->> 'slots', '3', 'a holiday removes the unmarked ones and says how many');
reset role;
select is((select count(*)::int from public.batch_extra_slot where batch_id = pg_temp.v('batch')::uuid and session_date > pg_temp.d(0)), 0, '… they are gone');

-- ---------- Switched Off again: nothing is lost ----------
set local role authenticated; select pg_temp.h();
select public.host_tool_set('scheduling', false);
select is(jsonb_array_length(pg_temp.day() -> 'slots'), 1, 'Off: the saved second class still shows');
select lives_ok($$ select public.extra_slot_set(pg_temp.v('s1')::uuid, pg_temp.mk('e_dev', 'present')) $$, '… and can still be marked');
reset role;

-- ---------- Clean-up, take-back, deletion ----------
insert into public.batch_extra_slot (id, batch_id, session_date, start_time, end_time) values
  ('13c50000-0000-0000-0000-000000000001', pg_temp.v('batch')::uuid, pg_temp.d(-40), '18:00', '19:00'),   -- no marks: goes
  ('13c50000-0000-0000-0000-000000000002', pg_temp.v('batch')::uuid, pg_temp.d(-40), '20:00', '21:00');   -- a mark: stays
insert into public.attendance_extra (slot_id, batch_id, enrollment_id, student_id, session_date, status)
select '13c50000-0000-0000-0000-000000000002', e.batch_id, e.id, e.student_id, pg_temp.d(-40), 'present' from public.enrollment e where e.id = pg_temp.v('e_dev')::uuid;
insert into public.extra_slot_student values ('13c50000-0000-0000-0000-000000000002', pg_temp.v('e_aarav')::uuid), ('13c50000-0000-0000-0000-000000000002', pg_temp.v('e_dev')::uuid);
set local role service_role;
select lives_ok($$ select public.system_purge_messages() $$, 'nightly clean-up runs');
reset role;
select is((select array_agg(right(id::text, 1) order by id) from public.batch_extra_slot where id::text like '13c5%'), array['2'], '@critical only the slot without marks is cleaned up');
select throws_ok($$ delete from public.batch_extra_slot where id = '13c50000-0000-0000-0000-000000000002'; set constraints all immediate $$, '23503', null, '@critical even a direct delete can''t take marks with it');
set constraints all deferred;
select private.child_remove((select student_id from public.enrollment where id = pg_temp.v('e_aarav')::uuid), 'c0000000-0000-0000-0000-0000000013c3');
select is((select count(*)::int from public.attendance_extra where enrollment_id = pg_temp.v('e_aarav')::uuid)
        + (select count(*)::int from public.extra_slot_student where enrollment_id = pg_temp.v('e_aarav')::uuid), 0, '@critical take-back clears both new tables for that child');
select ok(exists (select 1 from public.attendance_extra where enrollment_id = pg_temp.v('e_riya')::uuid), '… and no other child''s marks');
update public.enrollment set status = 'left', left_on = pg_temp.d(-91), joined_on = pg_temp.d(-120) where id = pg_temp.v('e_dev')::uuid;
set local role service_role;
select ok(public.system_purge_left_students() >= 1, '90-day clean-up runs');
reset role;
select is((select count(*)::int from public.attendance_extra where enrollment_id = pg_temp.v('e_dev')::uuid)
        + (select count(*)::int from public.extra_slot_student where enrollment_id = pg_temp.v('e_dev')::uuid), 0, '@critical … and leaves nothing of a leaver in the new tables');
-- The page, not the login: Postgres re-checks links of rows made in this same transaction when marked_by is emptied.
-- Deleting the login (rows already saved) was checked by hand on 22 Dec 2026: all three tables end empty.
select lives_ok($$ delete from public.business where owner_id = 'a0000000-0000-0000-0000-0000000013c1'; set constraints all immediate $$, 'deleting the host''s page works with marks in slots');
select is((select count(*)::int from public.attendance_extra) + (select count(*)::int from public.batch_extra_slot), 0, '… and takes both tables'' rows with it');

select * from finish();
rollback;
