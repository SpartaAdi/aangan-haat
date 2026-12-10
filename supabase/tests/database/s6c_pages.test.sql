-- S6c · several pages per login (limit 3, switcher list, deleting an empty draft) + joining date. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000006c1', '919990000061', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000006c2', '919990000062', now(), 'authenticated', 'authenticated');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated;
create temp table t (k text primary key, v text);
grant select on t to authenticated;
insert into t values ('today', private.india_today()::text);
create function pg_temp.d(n int) returns date language sql as $$ select (select v::date from t where k = 'today') + n $$;
grant execute on function pg_temp.d(int) to authenticated;

-- ---------- 1. three pages per person ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006c1');
set local role authenticated;
select lives_ok($$insert into public.business (id, type, category, name, location_kind, tower_id)
  values ('6c000000-0000-0000-0000-000000000001', 'class', 'dance', 'Dance with Asha', 'tower', (select id from public.tower where code = 'A1'))$$,
  'first page made by the person');
select lives_ok($$insert into public.business (id, type, category, name, location_kind, tower_id)
  values ('6c000000-0000-0000-0000-000000000002', 'class', 'art', 'Art with Asha', 'tower', (select id from public.tower where code = 'A1'))$$,
  'second page');
select lives_ok($$insert into public.business (id, type, category, name, location_kind, tower_id)
  values ('6c000000-0000-0000-0000-000000000003', 'service', 'tailoring', 'Stitching', 'tower', (select id from public.tower where code = 'A1'))$$,
  'third page');
select throws_ok($$insert into public.business (type, category, name, location_kind, tower_id)
  values ('service', 'tailoring', 'Fourth', 'tower', (select id from public.tower where code = 'A1'))$$,
  'P0005', null, 'a fourth page is refused');
reset role;
select lives_ok($$insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
  values ('6c000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-0000000006c1', 'class', 'music', 'Claimed page', 'tower', (select id from public.tower where code = 'A1'))$$,
  'a page written by the system (concierge claim, seed) is not blocked');

-- ---------- 2. the switcher list ----------
update public.business set status = 'live', published_at = now(), bio = 'Kathak and Bollywood for children.', host_states_at = now()
 where id = '6c000000-0000-0000-0000-000000000001';
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('6cb00000-0000-0000-0000-000000000001', '6c000000-0000-0000-0000-000000000001', 'Dance', '{1,2,3,4,5,6,7}', '18:30', '19:30', '5-7', 10, 1500, 'monthly'),
       ('6cb00000-0000-0000-0000-000000000002', '6c000000-0000-0000-0000-000000000002', 'Art', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1200, 'monthly');
insert into public.student (id, business_id, parent_phone, child_first_name, age_band)
values ('6c500000-0000-0000-0000-000000000009', '6c000000-0000-0000-0000-000000000002', '9990000069', 'Meera', '5-7');

select pg_temp.as_user('a0000000-0000-0000-0000-0000000006c1');
set local role authenticated;
select is((select count(*)::int from public.host_pages()), 4, 'host_pages lists all four of the person''s pages');
select is((select id from public.host_pages() limit 1), '6c000000-0000-0000-0000-000000000001'::uuid, 'the live page comes first');
select is((select can_delete from public.host_pages() where id = '6c000000-0000-0000-0000-000000000003'), true, 'an empty draft can be deleted');
select is((select can_delete from public.host_pages() where id = '6c000000-0000-0000-0000-000000000002'), false, 'a draft with a student cannot');
select is((select can_delete from public.host_pages() where id = '6c000000-0000-0000-0000-000000000001'), false, 'a live page cannot');

-- ---------- 3. deleting a draft ----------
select throws_ok($$select public.business_delete_draft('6c000000-0000-0000-0000-000000000001')$$, '55000', null, 'live page: refused');
select throws_ok($$select public.business_delete_draft('6c000000-0000-0000-0000-000000000002')$$, '55000', null, 'draft with students: refused');
select lives_ok($$select public.business_delete_draft('6c000000-0000-0000-0000-000000000003')$$, 'empty draft: deleted');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006c2');
select throws_ok($$select public.business_delete_draft('6c000000-0000-0000-0000-000000000004')$$, '42501', null, 'someone else''s page: refused');
select is((select count(*)::int from public.host_pages()), 0, 'another person sees none of these pages');
reset role;
select ok(not exists (select 1 from public.business where id = '6c000000-0000-0000-0000-000000000003'), 'the draft is gone');
select ok(exists (select 1 from public.audit_log where action = 'page.draft_deleted' and target = 'business:6c000000-0000-0000-0000-000000000003'), '… and audit_log has it');

-- ---------- 4. joining date ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006c1');
set local role authenticated;
select throws_ok($$select public.roster_add_joined('6cb00000-0000-0000-0000-000000000001', '[{"phone":"9990000061","child_first_name":"Aarav"}]', false, pg_temp.d(-61))$$,
  '22023', null, 'a joining date over 60 days back is refused');
select is((public.roster_add_joined('6cb00000-0000-0000-0000-000000000001', '[{"phone":"9990000061","child_first_name":"Aarav"}]', false, pg_temp.d(-7)) ->> 'ok')::boolean,
  true, 'added with a joining date a week back');
reset role;
insert into t select 'e', e.id::text from public.enrollment e join public.student s on s.id = e.student_id
 where e.batch_id = '6cb00000-0000-0000-0000-000000000001' and s.child_first_name = 'Aarav';
select is((select joined_on from public.enrollment where id = (select v::uuid from t where k = 'e')), pg_temp.d(-7), 'the enrolment starts on that date');
select ok(private.on_their_day((select v::uuid from t where k = 'e'), pg_temp.d(-7)), 'the child is expected on that day (can be marked)');

insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
select e.batch_id, e.id, e.student_id, pg_temp.d(-5), 'present' from public.enrollment e where e.id = (select v::uuid from t where k = 'e');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006c1');
set local role authenticated;
select is(public.enrollment_set_joined((select v::uuid from t where k = 'e'), pg_temp.d(-3)) ->> 'problem', 'marks',
  'moving it after a saved mark is blocked');
select is(public.enrollment_set_joined((select v::uuid from t where k = 'e'), pg_temp.d(-20)) ->> 'ok', 'true', 'moving it earlier works');
reset role;
select ok(private.on_their_day((select v::uuid from t where k = 'e'), pg_temp.d(-20)), '… and the child is expected from the new date');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006c2');
set local role authenticated;
select throws_ok($$select public.enrollment_set_joined((select v::uuid from t where k = 'e'), pg_temp.d(-1))$$, '42501', null, 'another host cannot change it');
reset role;

select * from finish();
rollback;
