-- S10c Parts D + G · test alert, "another account" on this phone, and the "present" alert no longer used up while
-- the parent can't receive it. Run: supabase test db (fresh database).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000d1001', '919990003001', now(), 'authenticated', 'authenticated'),  -- H host
  ('c0000000-0000-0000-0000-0000000d1003', '919990003003', now(), 'authenticated', 'authenticated'),  -- P parent
  ('d0000000-0000-0000-0000-0000000d1004', '919990003004', now(), 'authenticated', 'authenticated');  -- Q another account, same phone

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
insert into t values ('today', private.india_today()::text);
create function pg_temp.today() returns date language sql as $$ select v::date from t where k = 'today' $$;
grant execute on function pg_temp.today() to authenticated, anon, service_role;
create function pg_temp.alerts() returns int language sql as $$
  select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-0000000d1001', '10dbb000-0000-0000-0000-000000000001',
    pg_temp.today(), array['10dee000-0000-0000-0000-000000000001']::uuid[]) where kind = 'present'
$$;
grant execute on function pg_temp.alerts() to service_role;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio)
values ('10d22222-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000d1001', 'class', 'chess', 'Chess', 'tower',
        (select id from public.tower where code = 'B2'), 'Chess for children, every day.');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('10dbb000-0000-0000-0000-000000000001', '10d22222-0000-0000-0000-000000000001', 'Chess', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
values ('10d55000-0000-0000-0000-000000000001', '10d22222-0000-0000-0000-000000000001', '9990003003', 'Neha', 'Aarav', '5-7',
        'c0000000-0000-0000-0000-0000000d1003', 'parent_confirmed');
insert into public.enrollment (id, batch_id, student_id, joined_on, status)
values ('10dee000-0000-0000-0000-000000000001', '10dbb000-0000-0000-0000-000000000001', '10d55000-0000-0000-0000-000000000001', pg_temp.today() - 10, 'active');
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by)
values ('10dbb000-0000-0000-0000-000000000001', '10dee000-0000-0000-0000-000000000001', '10d55000-0000-0000-0000-000000000001', pg_temp.today(), 'present',
        'a0000000-0000-0000-0000-0000000d1001');

-- ---------- Part G: not used up while the parent can't receive it ----------
set local role service_role;
select is(pg_temp.alerts(), 1, 'parent without alerts: the present row still comes back (the sender finds no phone)');
reset role;
select ok(not exists (select 1 from private.push_log where key like 'present:10dee000-0000-0000-0000-000000000001:%'), '… but the day''s alert is NOT used up');
set local role service_role;
select is(pg_temp.alerts(), 1, 'a later save can still alert');
reset role;

-- The parent turns alerts on (phone + choice)
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000d1003');
insert into public.consent (purpose, granted, text_version, locale) values ('alerts', true, 'v1', 'en');
select ok(public.push_subscribe('https://push.example.invalid/phone-1', 'BFakeFakeFakeFakeFakeFake', 'FakeFakeAuth', 'https://aangan-haat.vercel.app') is not null, 'P turns alerts on');
reset role;
set local role service_role;
select is(pg_temp.alerts(), 1, 'now reachable: the present alert goes out');
select is(pg_temp.alerts(), 0, '… once a day, as before');
reset role;

-- ---------- Part D: whose are this phone's alerts? ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000d1003');
select is(public.push_device_state('https://push.example.invalid/phone-1'), 'mine', 'P: this phone is mine');
select is(public.push_device_state('https://push.example.invalid/unknown'), 'none', 'P: an unknown phone is none');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000d1004');
select is(public.push_device_state('https://push.example.invalid/phone-1'), 'other', 'Q on the same phone: another account');

-- ---------- Part D: test alert ----------
select throws_ok($$ select public.push_test_target('https://push.example.invalid/phone-1') $$, 'P0002', 'not on', 'Q can''t send a test to P''s phone');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000d1003');
select is(public.push_test_target('https://push.example.invalid/phone-1') ->> 'endpoint', 'https://push.example.invalid/phone-1', 'P: test 1 goes to this phone only');
select lives_ok($$ select public.push_test_target('https://push.example.invalid/phone-1') $$, 'test 2');
select lives_ok($$ select public.push_test_target('https://push.example.invalid/phone-1') $$, 'test 3');
select lives_ok($$ select public.push_test_target('https://push.example.invalid/phone-1') $$, 'test 4');
select lives_ok($$ select public.push_test_target('https://push.example.invalid/phone-1') $$, 'test 5');
select throws_ok($$ select public.push_test_target('https://push.example.invalid/phone-1') $$, '54000', 'busy', 'the 6th test in a day is refused');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000d1004');
select lives_ok($$ select public.push_test_result('https://push.example.invalid/phone-1', 'gone') $$, 'Q reporting on P''s phone does nothing');
reset role;
select is((select count(*)::int from public.push_subscription where endpoint = 'https://push.example.invalid/phone-1'), 1, '… P''s phone is still there');
select is((select n from private.auth_event_count where event = 'push_test' and day = (now() at time zone 'Asia/Kolkata')::date), 5, 'push_test counted (no ids)');

-- ---------- Part G: outcomes are counted ----------
set local role service_role;
select public.system_push_result(array[]::text[], array['https://push.example.invalid/phone-1']);
select public.system_push_count('push_failed', 2);
select throws_ok($$ select public.system_push_count('push_sent', 1) $$, '22023', 'bad event', 'only allow-listed counters');
reset role;
select is((select n from private.auth_event_count where event = 'push_gone' and day = (now() at time zone 'Asia/Kolkata')::date), 1, 'push_gone counted');
select ok(not has_function_privilege('authenticated', 'public.system_push_count(text, integer)', 'execute'), 'signed-in people can''t write the counters');

select * from finish();
rollback;
