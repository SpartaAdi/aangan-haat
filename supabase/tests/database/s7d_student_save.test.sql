-- S7d · One Save on the student screen: student_save applies only the changed parts, all-or-nothing. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000007d1', '919990000071', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000007d2', '919990000072', now(), 'authenticated', 'authenticated');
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

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
values ('7d000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000007d1', 'class', 'dance', 'Dance with Asha', 'tower', (select id from public.tower where code = 'A1'));
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('7db00000-0000-0000-0000-000000000001', '7d000000-0000-0000-0000-000000000001', 'Dance', '{1,2,3}', '18:30', '19:30', '5-7', 1, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band) values
  ('7d500000-0000-0000-0000-000000000001', '7d000000-0000-0000-0000-000000000001', '9990000071', 'Neha', 'Aarav', '5-7'),
  ('7d500000-0000-0000-0000-000000000002', '7d000000-0000-0000-0000-000000000001', '9990000072', 'Ritu', 'Riya', '5-7');
insert into public.enrollment (id, batch_id, student_id, joined_on) values
  ('7de00000-0000-0000-0000-000000000001', '7db00000-0000-0000-0000-000000000001', '7d500000-0000-0000-0000-000000000001', pg_temp.d(-15)),
  ('7de00000-0000-0000-0000-000000000002', '7db00000-0000-0000-0000-000000000001', '7d500000-0000-0000-0000-000000000002', pg_temp.d(-15));
insert into t select 'audit', count(*)::text from public.audit_log;

-- ---------- 1. who can call it ----------
select ok(not has_function_privilege('anon', 'public.student_save(uuid, jsonb, boolean)', 'execute'), 'logged-out visitors cannot call student_save');

select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
-- Seat 1 per day: Aarav Mon only, Riya Tue only.
select is(public.enrollment_days_set('7de00000-0000-0000-0000-000000000001', array[1], true) ->> 'ok', 'true', 'setup: Aarav Mon only');
select is(public.enrollment_days_set('7de00000-0000-0000-0000-000000000002', array[2], true) ->> 'ok', 'true', 'setup: Riya Tue only');

select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d2');
select throws_ok($$select public.student_save('7de00000-0000-0000-0000-000000000001', '{"status":"trial"}')$$, '42501', null, 'another host cannot save this student');

-- ---------- 2. everything in one Save ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
select is(public.student_save('7de00000-0000-0000-0000-000000000001', '{}') ->> 'ok', 'true', 'nothing changed: ok, nothing touched');
select is(public.student_save('7de00000-0000-0000-0000-000000000001', jsonb_build_object(
  'status', 'trial',
  'joined_on', pg_temp.d(-10),
  'discount', jsonb_build_object('pct', 10, 'off', null, 'reason', 'sibling'),
  'details', jsonb_build_object('parent_name', 'Neha S', 'child_first_name', 'Aaru', 'age_band', '8-10'))) ->> 'ok', 'true',
  'status + joining date + discount + names saved together');
reset role;
select is((select status from public.enrollment where id = '7de00000-0000-0000-0000-000000000001'), 'trial', '… status is Trial');
select is((select joined_on from public.enrollment where id = '7de00000-0000-0000-0000-000000000001'), pg_temp.d(-10), '… joining date moved');
select is((select discount_pct from public.enrollment where id = '7de00000-0000-0000-0000-000000000001'), 10, '… 10% discount');
select is((select child_first_name || '/' || parent_name || '/' || age_band from public.student where id = '7d500000-0000-0000-0000-000000000001'), 'Aaru/Neha S/8-10', '… names and age group');

-- ---------- 3. over capacity: asks first, nothing saved; with the confirm, all saved ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.student_save('7de00000-0000-0000-0000-000000000001', '{"days":[1,2],"discount":{"pct":20,"off":null,"reason":null}}') ->> 'problem', 'over',
  'adding Tue (full) asks first');
reset role;
select is((select discount_pct from public.enrollment where id = '7de00000-0000-0000-0000-000000000001'), 10, '… and the discount in the same Save was not saved');
select is(private.days_on('7de00000-0000-0000-0000-000000000001', pg_temp.d(0)), array[1]::smallint[], '… nor the days');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.student_save('7de00000-0000-0000-0000-000000000001', '{"days":[1,2],"discount":{"pct":20,"off":null,"reason":null}}', true) ->> 'ok', 'true',
  'with the confirm → saved');
reset role;
select is(private.days_on('7de00000-0000-0000-0000-000000000001', pg_temp.d(0)), array[1, 2]::smallint[], '… days Mon Tue');
select is((select discount_pct from public.enrollment where id = '7de00000-0000-0000-0000-000000000001'), 20, '… discount 20%');

-- ---------- 4. joining date after a saved mark: refused, the rest rolled back ----------
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
values ('7db00000-0000-0000-0000-000000000001', '7de00000-0000-0000-0000-000000000001', '7d500000-0000-0000-0000-000000000001', pg_temp.d(-5), 'present');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.student_save('7de00000-0000-0000-0000-000000000001', jsonb_build_object('status', 'active', 'joined_on', pg_temp.d(-3),
  'discount', jsonb_build_object('pct', null, 'off', null, 'reason', null))) ->> 'problem', 'marks', 'joining date after a mark → "marks"');
reset role;
select is((select status || '/' || discount_pct from public.enrollment where id = '7de00000-0000-0000-0000-000000000001'), 'trial/20',
  '… the status and discount in the same Save were rolled back');

-- ---------- 5. a bad part refuses the whole Save ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select throws_ok($$select public.student_save('7de00000-0000-0000-0000-000000000001',
  '{"details":{"parent_name":"Changed","child_first_name":"Aaru","age_band":"8-10"},"discount":{"pct":12,"off":null,"reason":null}}')$$,
  '22023', null, '12% is not a chip: the whole Save is refused');
select throws_ok($$select public.student_save('7de00000-0000-0000-0000-000000000001', '{"details":{"parent_name":"Neha","child_first_name":"Aaru","age_band":"99"}}')$$,
  '22023', null, 'bad age group refused');
select throws_ok($$select public.student_save('7de00000-0000-0000-0000-000000000001', '{"fee":1}')$$, '22023', null, 'an unknown part is refused');
reset role;
select is((select parent_name from public.student where id = '7d500000-0000-0000-0000-000000000001'), 'Neha S', '… the name was not changed');

-- ---------- 6. Left, with other parts in the same Save ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.student_save('7de00000-0000-0000-0000-000000000002', '{"status":"left","days":[2,3],"discount":{"pct":5,"off":null,"reason":null}}', true) ->> 'ok', 'true',
  'Left + days + discount in one Save');
reset role;
select is((select status || '/' || discount_pct || '/' || (left_on = pg_temp.d(0)) from public.enrollment where id = '7de00000-0000-0000-0000-000000000002'), 'left/5/true',
  '… Left from today, discount kept');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.student_save('7de00000-0000-0000-0000-000000000002', '{"status":"active"}') ->> 'ok', 'true', 'back to Active');
reset role;

-- ---------- 7. audit rows: the same as the one-part saves (none) ----------
select is((select count(*)::int from public.audit_log), (select v::int from t where k = 'audit'), 'no audit rows added, same as the one-part saves');

select * from finish();
rollback;
