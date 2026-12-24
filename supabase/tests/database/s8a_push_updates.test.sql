-- S8 Part A · phone alerts, the updates corner and "Yes, that's us". Run: supabase test db (fresh database).
-- Proves: push_subscription has RLS, no grants, no policies (functions only); a person subscribes only themselves;
-- the origin guard (a preview's origin never gets Production's phones and the other way round); no alert without the
-- alerts consent; one "present" alert per child per day, "absent" only after a present and only once, never for
-- absent alone, never for another day, never for another host's batch; a notice alerts its host once and never after
-- Undo; gone endpoints are deleted; the updates corner shows only the caller's own child; "Yes, that's us": another
-- number and an unconfirmed mobile see nothing, Yes twice is harmless, a left student / a closed page shows no card,
-- Not us hides it and the host sees it; logged-out gets nothing; the nightly purge.
begin;
create extension if not exists pgtap with schema extensions;
select plan(59);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000008a1', '919990000081', now(), 'authenticated', 'authenticated'),  -- H: host
  ('b0000000-0000-0000-0000-0000000008a2', '919990000082', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-0000000008a3', '919876500083', now(), 'authenticated', 'authenticated'),  -- P: Aarav's parent (linked)
  ('d0000000-0000-0000-0000-0000000008a4', '919876500084', now(), 'authenticated', 'authenticated'),  -- P2: Riya's parent (linked, same class)
  ('e0000000-0000-0000-0000-0000000008a5', '919876500085', now(), 'authenticated', 'authenticated'),  -- M: Kabir's number, not linked yet
  ('f0000000-0000-0000-0000-0000000008a6', '919876500086', null, 'authenticated', 'authenticated'),   -- U: Esha's number, unconfirmed
  ('f1000000-0000-0000-0000-0000000008a7', '919876500087', now(), 'authenticated', 'authenticated');  -- L: Meera's number, Meera left
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-0000000008a1';
update public.profile set full_name = 'Anil Kumar' where id = 'b0000000-0000-0000-0000-0000000008a2';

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
create function pg_temp.at(hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 ((private.india_today() + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
insert into t select 'today', private.india_today()::text;
select pg_temp.at('17:00');

-- alerts consent: P and H on, P2 off.
insert into public.consent (profile_id, purpose, granted, text_version, locale) values
  ('c0000000-0000-0000-0000-0000000008a3', 'alerts', true, 'v1', 'en'),
  ('a0000000-0000-0000-0000-0000000008a1', 'alerts', true, 'v1', 'en'),
  ('d0000000-0000-0000-0000-0000000008a4', 'alerts', false, 'v1', 'en');

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('8a111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000008a1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('8a222222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000008a2', 'class', 'art_craft', 'Anil''s Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now());

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = 'public.push_subscription'::regclass), 'RLS on push_subscription');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'push_subscription'
                       and grantee in ('anon', 'authenticated', 'service_role')), 'no grants on push_subscription for any API role');
select ok(not exists (select 1 from pg_policies where tablename = 'push_subscription'), 'no policies: functions only');
select has_column('public', 'student', 'parent_not_them_at', 'student.parent_not_them_at');
select ok(not has_function_privilege('authenticated', 'public.system_push_targets(uuid[], text)', 'execute'), 'signed-in users can''t list phones');
select ok(not has_function_privilege('authenticated', 'public.system_push_attendance(uuid, uuid, date, uuid[])', 'execute'), '… or build attendance alerts');
select ok(not has_function_privilege('anon', 'public.my_updates()', 'execute'), 'logged-out can''t open the updates corner');
select ok(not has_function_privilege('anon', 'public.roster_match_cards()', 'execute'), '… or see match cards');
select ok(not has_function_privilege('anon', 'public.push_subscribe(text, text, text, text)', 'execute'), '… or subscribe');

-- ---------- Setup: batch every day 16:30–17:30; Aarav (P), Riya (P2), Kabir (M's number), Esha (U's), Meera (L's, left) ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008a1');
insert into t select 'batch', public.batch_save_v2('8a111111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[
  {"phone":"9876500083","parent_name":"Neha","child_first_name":"Aarav"},
  {"phone":"9876500084","parent_name":"Sunita","child_first_name":"Riya"},
  {"phone":"9876500085","parent_name":"Kavita","child_first_name":"Kabir"},
  {"phone":"9876500086","parent_name":"Lata","child_first_name":"Esha"},
  {"phone":"9876500087","parent_name":"Meera Rao","child_first_name":"Meera"}]'::jsonb, true) ->> 'added', '5', '5 students added');
reset role;
insert into t select 'e_' || lower(s.child_first_name), e.id::text
  from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = pg_temp.v('batch')::uuid;
insert into t select 's_' || lower(s.child_first_name), s.id::text from public.student s where s.business_id = '8a111111-0000-0000-0000-000000000001';
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-0000000008a3', consent_state = 'parent_confirmed' where id = pg_temp.v('s_aarav')::uuid;
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-0000000008a4', consent_state = 'parent_confirmed' where id = pg_temp.v('s_riya')::uuid;
update public.enrollment set joined_on = pg_temp.today() - 40 where batch_id = pg_temp.v('batch')::uuid;
update public.enrollment_days d set effective_from = pg_temp.today() - 40
  from public.enrollment e where e.id = d.enrollment_id and e.batch_id = pg_temp.v('batch')::uuid;
update public.enrollment set status = 'left', left_on = pg_temp.today() - 1 where id = pg_temp.v('e_meera')::uuid;
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('8a333333-0000-0000-0000-000000000003', '8a222222-0000-0000-0000-000000000002', 'Art', '{1,2,3,4,5,6,7}', '10:00', '11:00', '8-10', 5, 800, 'monthly');

-- ---------- Subscribing ----------
set local role anon;
select throws_ok($$select public.push_subscribe('https://push.example.invalid/a', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'http://localhost:3000')$$,
  '42501', null, 'logged-out can''t subscribe (no execute)');
reset role;
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000008a3');
select ok(public.push_subscribe('https://push.example.invalid/p-prod', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'https://aangan-haat.vercel.app') is not null, 'P subscribes a phone on Production');
select ok(public.push_subscribe('https://push.example.invalid/p-prev', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'https://aangan-haat-git-seg-s8-x.vercel.app') is not null, '… and another on a preview');
select throws_ok($$select public.push_subscribe('http://insecure.example/x', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'https://aangan-haat.vercel.app')$$,
  '22023', null, 'a non-https endpoint is refused');
select ok(public.push_device_on('https://push.example.invalid/p-prod'), 'P: this phone is on');
select throws_ok($$select * from public.push_subscription$$, '42501', null, 'P can''t read the table directly');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000008a4');
select ok(public.push_subscribe('https://push.example.invalid/p2', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'https://aangan-haat.vercel.app') is not null, 'P2 subscribes (consent off)');
select is(public.push_device_on('https://push.example.invalid/p-prod'), false, 'P2 can''t see P''s phone');
select lives_ok($$select public.push_unsubscribe('https://push.example.invalid/p-prod')$$, 'P2 unsubscribing P''s endpoint…');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008a1');
select ok(public.push_subscribe('https://push.example.invalid/h', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'https://aangan-haat.vercel.app') is not null, 'H subscribes');
reset role;
select is((select count(*)::int from public.push_subscription where endpoint = 'https://push.example.invalid/p-prod'), 1, '… leaves P''s phone in place');

-- ---------- Origin guard + consent ----------
set local role service_role;
select is((select array_agg(endpoint order by endpoint) from public.system_push_targets(
  array['c0000000-0000-0000-0000-0000000008a3'::uuid], 'https://aangan-haat.vercel.app')),
  array['https://push.example.invalid/p-prod'], 'Production sends only to the Production phone');
select is((select array_agg(endpoint order by endpoint) from public.system_push_targets(
  array['c0000000-0000-0000-0000-0000000008a3'::uuid], 'https://aangan-haat-git-seg-s8-x.vercel.app')),
  array['https://push.example.invalid/p-prev'], 'a preview sends only to its own phone, never to Production''s');
select is((select count(*)::int from public.system_push_targets(array['c0000000-0000-0000-0000-0000000008a3'::uuid], 'https://evil.example')), 0, 'an unknown origin gets nothing');
select is((select count(*)::int from public.system_push_targets(array['d0000000-0000-0000-0000-0000000008a4'::uuid], 'https://aangan-haat.vercel.app')), 0, 'alerts consent off → no phone');
reset role;

-- ---------- Attendance alerts ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008a1');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(),
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_riya'), 's', 'absent'))) ->> 'absent', '1', 'H marks Riya absent');
reset role;
set local role service_role;
select is((select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-0000000008a1', pg_temp.v('batch')::uuid, pg_temp.today(),
  array[pg_temp.v('e_riya')::uuid])), 0, 'absent alone: no alert');
reset role;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008a1');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(),
  (select jsonb_agg(jsonb_build_object('e', v, 's', 'present')) from t where k in ('e_aarav', 'e_riya', 'e_kabir'))) ->> 'present', '3', 'All present (3)');
reset role;
set local role service_role;
select is((select array_agg(profile_id::text || ':' || kind || ':' || child order by child) from public.system_push_attendance(
  'a0000000-0000-0000-0000-0000000008a1', pg_temp.v('batch')::uuid, pg_temp.today(),
  array[pg_temp.v('e_aarav')::uuid, pg_temp.v('e_riya')::uuid, pg_temp.v('e_kabir')::uuid, pg_temp.v('e_aarav')::uuid])),
  array['c0000000-0000-0000-0000-0000000008a3:present:Aarav', 'd0000000-0000-0000-0000-0000000008a4:present:Riya'],
  'All present: each linked parent once (Kabir has no app parent; duplicates ignored)');
select is((select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-0000000008a1', pg_temp.v('batch')::uuid, pg_temp.today(),
  array[pg_temp.v('e_aarav')::uuid])), 0, 'present again the same day: no second alert');
select is((select count(*)::int from public.system_push_attendance('b0000000-0000-0000-0000-0000000008a2', pg_temp.v('batch')::uuid, pg_temp.today(),
  array[pg_temp.v('e_riya')::uuid])), 0, 'another host can''t trigger alerts for this batch');
select is((select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-0000000008a1', pg_temp.v('batch')::uuid, pg_temp.today() - 1,
  array[pg_temp.v('e_aarav')::uuid])), 0, 'another day: no alert');
reset role;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008a1');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(),
  jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'absent'))) ->> 'absent', '1', 'H changes Aarav to absent');
reset role;
set local role service_role;
select is((select kind from public.system_push_attendance('a0000000-0000-0000-0000-0000000008a1', pg_temp.v('batch')::uuid, pg_temp.today(),
  array[pg_temp.v('e_aarav')::uuid])), 'absent', 'Present → Absent the same day: one "Update" alert');
select is((select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-0000000008a1', pg_temp.v('batch')::uuid, pg_temp.today(),
  array[pg_temp.v('e_aarav')::uuid])), 0, '… only once');
select lives_ok($$select public.system_push_result(array['https://push.example.invalid/p-prod'], array['https://push.example.invalid/p2'])$$, 'send result recorded');
reset role;
select is((select count(*)::int from public.push_subscription where endpoint = 'https://push.example.invalid/p2'), 0, 'a 404/410 endpoint is deleted');

-- ---------- Notice → host alert ----------
set local role authenticated;
select pg_temp.as_user('d0000000-0000-0000-0000-0000000008a4');
insert into t select 'notice', public.notice_send(pg_temp.v('e_riya')::uuid, 'leave', pg_temp.today() + 1, pg_temp.today() + 2, null) ->> 'id';
reset role;
set local role service_role;
select is((select profile_id::text || ':' || kind || ':' || child from public.system_push_notice('d0000000-0000-0000-0000-0000000008a4', pg_temp.v('notice')::uuid)),
  'a0000000-0000-0000-0000-0000000008a1:leave:Riya', 'a notice alerts its host, with child, kind and class only');
select is((select count(*)::int from public.system_push_notice('d0000000-0000-0000-0000-0000000008a4', pg_temp.v('notice')::uuid)), 0, '… once');
select is((select count(*)::int from public.system_push_notice('c0000000-0000-0000-0000-0000000008a3', pg_temp.v('notice')::uuid)), 0, 'another parent can''t trigger it');
reset role;

-- ---------- Updates corner ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000008a3');
select ok(not exists (select 1 from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 'child' <> 'Aarav'), 'P sees only Aarav''s lines');
select ok((public.my_updates() ->> 'linked')::boolean, 'P is linked');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000008a4');
select is((select array_agg(distinct i ->> 'child') from jsonb_array_elements(public.my_updates() -> 'items') i), array['Riya'],
  'P2 (another child in the same class) sees only Riya''s lines');
select ok(public.updates_unread() >= 1, 'P2 has unread updates');
select lives_ok($$select public.updates_read()$$, 'opening the corner marks all read');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000008a2');
select is(jsonb_array_length(public.my_updates() -> 'items'), 0, 'another host sees no updates');
select is(public.updates_unread(), null, '… and no bell');

-- ---------- "Yes, that's us" ----------
select pg_temp.as_user('f0000000-0000-0000-0000-0000000008a6');
select is(jsonb_array_length(public.roster_match_cards()), 0, 'unconfirmed mobile: no card');
select pg_temp.as_user('f1000000-0000-0000-0000-0000000008a7');
select is(jsonb_array_length(public.roster_match_cards()), 0, 'a left student: no card');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000008a3');
select ok(not exists (select 1 from jsonb_array_elements(public.roster_match_cards()) c where c ->> 'child' = 'Kabir'), 'another number: no card for Kabir');
select pg_temp.as_user('e0000000-0000-0000-0000-0000000008a5');
select is(public.roster_match_cards(), jsonb_build_array(jsonb_build_object('student', pg_temp.v('s_kabir'), 'host', 'Priya', 'class', 'Kathak · daily', 'child', 'Kabir')),
  'matching mobile: one card with host first name, class and child first name only');
select is(public.roster_match_answer_v2(pg_temp.v('s_kabir')::uuid, true, 'child-5', 'en'), 'linked', 'Yes → linked');
select is(public.roster_match_answer_v2(pg_temp.v('s_kabir')::uuid, true, 'child-5', 'en'), 'linked', 'Yes twice is harmless');
reset role;
select is((select consent_state || ':' || parent_profile_id from public.student where id = pg_temp.v('s_kabir')::uuid),
  'parent_confirmed:e0000000-0000-0000-0000-0000000008a5', '… same result as the invite link');
-- Esha's number confirms now; she answers Not us.
update auth.users set phone_confirmed_at = now() where id = 'f0000000-0000-0000-0000-0000000008a6';
set local role authenticated;
select pg_temp.as_user('f0000000-0000-0000-0000-0000000008a6');
select is(public.roster_match_answer_v2(pg_temp.v('s_esha')::uuid, false, 'child-5', 'en'), 'not_us', 'Not us');
select is(jsonb_array_length(public.roster_match_cards()), 0, '… card hidden');
reset role;
select ok((select parent_not_them_at is not null and parent_phone = '9876500086' from public.student where id = pg_temp.v('s_esha')::uuid),
  'the host sees "Parent says this isn''t them"; the number is kept');
-- A closed page shows no card.
update public.student set parent_not_them_at = null where id = pg_temp.v('s_esha')::uuid;
update public.business set closed_at = now() where id = '8a111111-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.as_user('f0000000-0000-0000-0000-0000000008a6');
select is(jsonb_array_length(public.roster_match_cards()), 0, 'a closed page: no card');
reset role;

-- ---------- Nightly purge ----------
update public.push_subscription set last_ok_at = now() - interval '61 days' where endpoint = 'https://push.example.invalid/p-prev';
set local role service_role;
select is(public.system_purge_push(), 1, 'nightly: a phone not OK for 60 days is forgotten');
reset role;

select * from finish();
rollback;
