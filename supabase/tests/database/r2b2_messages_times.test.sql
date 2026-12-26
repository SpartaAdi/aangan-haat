-- Redesign R2b (part 2) · a message only to the page and batch shown, sent once, "Last time", every week from Monday.
-- Run: supabase test db (fresh database). The day is fixed inside this test: Friday, 25 Dec 2026.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create or replace function private.india_today() returns date language sql stable set search_path = '' as $$ select coalesce(nullif(current_setting('t.today', true), ''), '2026-12-25')::date $$;

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000c01', '919990000c01', now(), 'authenticated', 'authenticated'),  -- host Priya, two pages
  ('b0000000-0000-0000-0000-000000000c02', '919990000c02', now(), 'authenticated', 'authenticated'),  -- another host
  ('c0000000-0000-0000-0000-000000000c03', '919990000c03', now(), 'authenticated', 'authenticated'),  -- Aarav's parent (Evening)
  ('d0000000-0000-0000-0000-000000000c04', '919990000c04', now(), 'authenticated', 'authenticated');  -- Diya's parent (Drawing, the other page)
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.host() returns void language sql as $$ select pg_temp.as_user('a0000000-0000-0000-0000-000000000c01') $$;
create function pg_temp.other() returns void language sql as $$ select pg_temp.as_user('b0000000-0000-0000-0000-000000000c02') $$;
create function pg_temp.k(n int) returns uuid language sql as $$ select ('eeeeeeee-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio) values
  ('c2b11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000c01', 'class', 'dance', 'Priya''s Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.'),
  ('c2b11111-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000c01', 'class', 'art_craft', 'Priya''s Art', 'tower', (select id from public.tower where code = 'B2'), 'Art for children, every week.'),
  ('c2b11111-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000c02', 'class', 'dance', 'Meena''s Dance', 'tower', (select id from public.tower where code = 'B3'), 'Dance for children, every week.');
insert into public.batch (id, business_id, name, days, start_time, end_time, day_times, age_band, capacity, fee_amount, fee_cycle) values
  ('c2b0b000-0000-0000-0000-000000000001', 'c2b11111-0000-0000-0000-000000000001', 'Evening', '{2,5}', '17:00', '18:00', null, '5-7', 10, 1500, 'monthly'),
  ('c2b0b000-0000-0000-0000-000000000002', 'c2b11111-0000-0000-0000-000000000001', 'Two times', '{1,3,5}', '09:00', '10:00', '{"5":["11:00","12:00"]}', '5-7', 10, 1500, 'monthly'),
  ('c2b0b000-0000-0000-0000-000000000003', 'c2b11111-0000-0000-0000-000000000002', 'Drawing', '{2,5}', '17:00', '18:00', null, '5-7', 10, 700, 'monthly'),
  ('c2b0b000-0000-0000-0000-000000000004', 'c2b11111-0000-0000-0000-000000000003', 'Meena''s', '{2,5}', '17:00', '18:00', null, '5-7', 10, 700, 'monthly'),
  ('c2b0b000-0000-0000-0000-000000000005', 'c2b11111-0000-0000-0000-000000000001', 'Nobody yet', '{2,5}', '19:00', '20:00', null, '5-7', 10, 700, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  ('c2b05000-0000-0000-0000-000000000001', 'c2b11111-0000-0000-0000-000000000001', '9990001001', 'Neha', 'Aarav', '5-7', 'c0000000-0000-0000-0000-000000000c03', 'parent_confirmed'),
  ('c2b05000-0000-0000-0000-000000000002', 'c2b11111-0000-0000-0000-000000000001', '9990001002', 'Ritu Rao', 'Bina', '5-7', null, 'host_only'),
  ('c2b05000-0000-0000-0000-000000000003', 'c2b11111-0000-0000-0000-000000000001', '9990001002', 'Ritu Rao', 'Chirag', '5-7', null, 'host_only'),
  ('c2b05000-0000-0000-0000-000000000004', 'c2b11111-0000-0000-0000-000000000002', '9990001004', 'Asha', 'Diya', '5-7', 'd0000000-0000-0000-0000-000000000c04', 'parent_confirmed'),
  ('c2b05000-0000-0000-0000-000000000005', 'c2b11111-0000-0000-0000-000000000003', '9990001005', 'Mala', 'Esha', '5-7', null, 'host_only');
insert into public.enrollment (id, batch_id, student_id, joined_on, status) values
  ('c2b0e000-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', 'c2b05000-0000-0000-0000-000000000001', '2026-12-01', 'active'),
  ('c2b0e000-0000-0000-0000-000000000002', 'c2b0b000-0000-0000-0000-000000000001', 'c2b05000-0000-0000-0000-000000000002', '2026-12-01', 'active'),
  ('c2b0e000-0000-0000-0000-000000000003', 'c2b0b000-0000-0000-0000-000000000001', 'c2b05000-0000-0000-0000-000000000003', '2026-12-01', 'trial'),
  ('c2b0e000-0000-0000-0000-000000000004', 'c2b0b000-0000-0000-0000-000000000003', 'c2b05000-0000-0000-0000-000000000004', '2026-12-01', 'active'),
  ('c2b0e000-0000-0000-0000-000000000005', 'c2b0b000-0000-0000-0000-000000000004', 'c2b05000-0000-0000-0000-000000000005', '2026-12-01', 'active'),
  ('c2b0e000-0000-0000-0000-000000000006', 'c2b0b000-0000-0000-0000-000000000002', 'c2b05000-0000-0000-0000-000000000002', '2026-12-01', 'active');

-- ---------- who may ----------
select ok(not has_function_privilege('anon', 'public.class_tell(uuid,uuid,uuid,uuid[],text,text,jsonb,boolean)', 'execute'), 'signed out: can''t send');
select ok(not has_function_privilege('anon', 'public.message_sent(uuid)', 'execute'), 'signed out: can''t read what a message reached');
select ok(not has_function_privilege('anon', 'public.message_last(uuid)', 'execute'), 'signed out: no "Last time"');
select ok(not has_function_privilege('anon', 'public.batch_time_weekly(uuid,integer,text,text)', 'execute'), 'signed out: can''t change a weekly time');
select ok(not has_function_privilege('anon', 'public.my_times_from()', 'execute'), 'signed out: no times of anybody''s classes');
select pg_temp.other();
select throws_ok($$ select public.class_tell(pg_temp.k(90), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Hello') $$, '42501', null, 'another host can''t write to her parents');
select throws_ok($$ select public.class_tell(pg_temp.k(90), 'c2b11111-0000-0000-0000-000000000003', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Hello') $$, '42501', null, '… not through their own page either');
select throws_ok($$ select public.message_last('c2b11111-0000-0000-0000-000000000001') $$, '42501', null, '… and doesn''t see her last message');
select throws_ok($$ select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000001', null, '18:00', '19:00') $$, '42501', null, '… and can''t move her class');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000c03');
select throws_ok($$ select public.class_tell(pg_temp.k(90), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Hello') $$, '42501', null, 'a parent can''t send as the host');
select throws_ok($$ select public.message_last('c2b11111-0000-0000-0000-000000000001') $$, '42501', null, 'a parent has no "Last time"');
select is((select count(*)::int from public.host_message), 0, 'nothing went out');

-- ---------- only the page and batch shown ----------
select pg_temp.host();
select throws_ok($$ select public.class_tell(pg_temp.k(1), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000003', null, 'custom', 'Hello') $$, '42501', null, 'her other page''s batch: refused on this page');
select throws_ok($$ select public.class_tell(pg_temp.k(1), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000003', null, 'cancel', 'Off', '{"op":"cancel","date":"2026-12-29"}') $$, '42501', null, '… and its class stays on');
select is((select count(*)::int from public.batch_cancel), 0, '… nothing is cancelled');
select is(public.class_tell(pg_temp.k(1), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Bring your ghungroos.', null, true) - 'id', '{"ok": true, "sent": true, "again": false}'::jsonb, 'to the Evening batch');
select results_eq($$ select enrollment_id from public.host_message_to where message_id = pg_temp.k(1) order by 1 $$,
                  $$ values ('c2b0e000-0000-0000-0000-000000000001'::uuid), ('c2b0e000-0000-0000-0000-000000000002'), ('c2b0e000-0000-0000-0000-000000000003') $$, 'exactly that batch, no other batch, no other page');
select is(public.class_tell(pg_temp.k(2), 'c2b11111-0000-0000-0000-000000000001', null, null, 'custom', 'Happy new year.', null, true) ->> 'sent', 'true', 'all my classes');
select is((select count(*)::int from public.host_message_to t join public.enrollment e on e.id = t.enrollment_id join public.batch x on x.id = e.batch_id where t.message_id = pg_temp.k(2) and x.business_id <> 'c2b11111-0000-0000-0000-000000000001'), 0, '"All my classes" is this page only');
select is((select count(*)::int from public.host_message_to where message_id = pg_temp.k(2)), 4, '… every child of this page');
select is(public.class_tell(pg_temp.k(3), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', array['c2b0e000-0000-0000-0000-000000000002', 'c2b0e000-0000-0000-0000-000000000004']::uuid[], 'custom', 'Bina''s fee is still open.', null, true) ->> 'sent', 'true', 'to one parent');
select is((select array_agg(enrollment_id) from public.host_message_to where message_id = pg_temp.k(3)), array['c2b0e000-0000-0000-0000-000000000002']::uuid[], '… a child of the other page is never added');

-- ---------- sent once ----------
select is(public.class_tell(pg_temp.k(1), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Bring your ghungroos.', null, true) ->> 'again', 'true', 'a second tap: the same answer');
select is((select count(*)::int from public.host_message), 3, '… and no second message');
select pg_temp.other();
select throws_ok($$ select public.class_tell(pg_temp.k(1), 'c2b11111-0000-0000-0000-000000000003', 'c2b0b000-0000-0000-0000-000000000004', null, 'custom', 'Hello') $$, '42501', null, 'another host can''t use her key');
select throws_ok($$ select public.message_sent(pg_temp.k(1)) $$, 'P0002', null, '… nor read what it reached');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000c03');
select throws_ok($$ select public.message_sent(pg_temp.k(1)) $$, 'P0002', null, 'a parent can''t read who else got it');

-- ---------- the screen after sending ----------
select pg_temp.host();
select is(public.message_sent(pg_temp.k(1)) -> 'app', '1'::jsonb, 'one parent on Aangan');
select is(public.message_sent(pg_temp.k(1)) -> 'whatsapp', '[{"e": "c2b0e000-0000-0000-0000-000000000002", "tail": "1002", "child": "Bina", "parent": "Ritu", "tapped": false}]'::jsonb, 'one row per number, last 4 digits only');
select public.message_whatsapp_tap(pg_temp.k(1), 'c2b0e000-0000-0000-0000-000000000002');
select is(public.message_sent(pg_temp.k(1)) -> 'whatsapp' -> 0 -> 'tapped', 'true'::jsonb, '"Opened" is still there later');

-- ---------- ★8 Last time ----------
select results_eq($$ select v ->> 'batch', v ->> 'body' from jsonb_array_elements(public.message_last('c2b11111-0000-0000-0000-000000000001')) v order by 2 $$,
                  $$ values ('c2b0b000-0000-0000-0000-000000000001', 'Bring your ghungroos.'), (null, 'Happy new year.') $$, 'her own words to the whole batch; never the note about one child''s fee');
select is(public.message_last('c2b11111-0000-0000-0000-000000000002'), '[]'::jsonb, 'nothing from her other page');
select public.message_send('c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000002', null, 'custom', 'From the app of before.');
select is(jsonb_array_length(public.message_last('c2b11111-0000-0000-0000-000000000001')), 2, 'a message of the older app can''t be told apart: not offered');

-- ---------- No class, once, with its message ----------
select is(public.class_tell(pg_temp.k(4), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'cancel', 'No class on Tue, 29 Dec.', '{"op":"cancel","date":"2026-12-29"}') ->> 'sent', 'true', 'cancel and tell');
select results_eq($$ select batch_id, session_date from public.batch_cancel $$, $$ values ('c2b0b000-0000-0000-0000-000000000001'::uuid, '2026-12-29'::date) $$, 'only that batch, only that date');
select is(jsonb_array_length(public.message_last('c2b11111-0000-0000-0000-000000000001')), 2, 'a ready message is never "Last time"');
select throws_ok($$ select public.class_tell(pg_temp.k(5), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'cancel', 'No class.', '{"op":"cancel","date":"2026-12-30"}') $$, '22023', null, 'no class that day: refused');
select is((select count(*)::int from public.host_message where id = pg_temp.k(5)), 0, '… and nobody is told');
select is(public.class_tell(pg_temp.k(6), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'On after all.', '{"op":"on","date":"2026-12-29"}') ->> 'sent', 'true', 'on after all');
select is((select count(*)::int from public.batch_cancel), 0, '… the class is back');
select is(public.class_tell(pg_temp.k(7), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000005', null, 'cancel', 'No class.', '{"op":"cancel","date":"2026-12-29"}') ->> 'why', 'nobody', 'a batch without students: saved, nobody to tell');
select is((select count(*)::int from public.batch_cancel where batch_id = 'c2b0b000-0000-0000-0000-000000000005'), 1, '… the class is off all the same');

-- ---------- Extra class, once ----------
select is(public.class_tell(pg_temp.k(8), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Extra class.', '{"op":"extra","date":"2026-12-26","start":"17:00","end":"18:00"}') ->> 'sent', 'true', 'extra class and tell');
select is(public.class_tell(pg_temp.k(8), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Extra class.', '{"op":"extra","date":"2026-12-26","start":"17:00","end":"18:00"}') ->> 'again', 'true', 'a second tap');
select is((select count(*)::int from public.batch_extra_session), 1, '… one class');
select is((select count(*)::int from public.host_message where id = pg_temp.k(8)), 1, '… one message');
select throws_ok($$ select public.class_tell(pg_temp.k(9), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Extra class.', '{"op":"extra","date":"2026-12-26","start":"17:00","end":"18:00"}') $$, '23505', null, 'the same class from another screen: refused');
-- Row 28: a second class of one batch, and a third on the day, beside another batch's.
insert into public.host_tool (profile_id, tool, enabled) values ('a0000000-0000-0000-0000-000000000c01', 'scheduling', true) on conflict (profile_id, tool) do update set enabled = true;
insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only) values ('c2b0b000-0000-0000-0000-000000000002', '2026-12-26', '08:00', '09:00', false);
select is(public.class_tell(pg_temp.k(10), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', array['c2b0e000-0000-0000-0000-000000000002']::uuid[], 'custom', 'Extra class.', '{"op":"extra","slot":true,"date":"2026-12-26","start":"18:00","end":"19:00"}') ->> 'sent', 'true', 'a second class that day, for one student');
select is((select count(*)::int from public.host_message_to where message_id = pg_temp.k(10)), 1, '… only that parent is told');
select is(public.class_tell(pg_temp.k(11), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Extra class.', '{"op":"extra","slot":true,"date":"2026-12-26","start":"19:00","end":"20:00"}') ->> 'sent', 'true', 'a third');
select is((select count(*)::int from public.batch_extra_slot where batch_id = 'c2b0b000-0000-0000-0000-000000000002'), 1, 'the other batch''s extra class is still there');
select is((select jsonb_array_length(v -> 'slots') from jsonb_array_elements(public.attendance_batches('c2b11111-0000-0000-0000-000000000001', '2026-12-26')) v where v ->> 'name' = 'Evening'), 2, 'all three stand on that day');
select throws_ok($$ select public.class_tell(pg_temp.k(12), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Off.', jsonb_build_object('op', 'slot_off', 'id', (select id from public.batch_extra_slot where batch_id = 'c2b0b000-0000-0000-0000-000000000002'))) $$, '42501', null, 'removing: never another batch''s class');
select is(public.class_tell(pg_temp.k(12), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Off.', jsonb_build_object('op', 'slot_off', 'id', (select id from public.batch_extra_slot where picked_only))) ->> 'sent', 'true', 'the chosen student''s class is taken back');
select is((select count(*)::int from public.host_message_to where message_id = pg_temp.k(12)), 1, '… and only that parent hears it');

-- ---------- Only this day ----------
select is(public.class_tell(pg_temp.k(13), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'time', 'New time.', '{"op":"time","date":"2027-01-05","start":"16:00","end":"17:00"}') ->> 'sent', 'true', 'only this day');
select results_eq($$ select start_time, end_time, day_times, times_before from public.batch where id = 'c2b0b000-0000-0000-0000-000000000001' $$, $$ values ('17:00', '18:00', null::jsonb, null::jsonb) $$, 'the weekly time didn''t move (row 17)');

-- ---------- Every week, from Monday ----------
select is(public.class_tell(pg_temp.k(14), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'time', 'From Monday.', '{"op":"weekly","start":"18:00","end":"19:00"}') - 'id',
  '{"ok": true, "sent": true, "again": false, "from": "2026-12-28", "start": "18:00", "end": "19:00", "kept": [{"date": "2027-01-05", "start": "16:00", "end": "17:00"}]}'::jsonb, 'every week, from Mon 28 Dec; the date that is already set stays and is named');
select results_eq($$ select d, private.batch_start_on('c2b0b000-0000-0000-0000-000000000001', d::date) from unnest(array['2026-12-22', '2026-12-25', '2026-12-29', '2027-01-01', '2027-01-05']) d $$,
                  $$ values ('2026-12-22', '17:00'), ('2026-12-25', '17:00'), ('2026-12-29', '18:00'), ('2027-01-01', '18:00'), ('2027-01-05', '16:00') $$, 'this week keeps its time, today too (row 29)');
select is((select count(*)::int from private.update_items('c0000000-0000-0000-0000-000000000c03') i where i.k = 'time'), 1, 'the parent reads one "time changed": the one date that was changed, not this week');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000c03');
select is(public.my_times_from(), '{"c2b0e000-0000-0000-0000-000000000001": "2026-12-28"}'::jsonb, 'her own child''s class says from when');
select is(public.my_attendance('c2b0e000-0000-0000-0000-000000000001') -> 'batch' ->> 'new_from', '2026-12-28', '… on the class screen too');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000c04');
select is(public.my_times_from(), '{}'::jsonb, 'another parent sees nothing of it');
select pg_temp.host();
select is(public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000001', null, '18:00', '19:00') ->> 'problem', 'same', 'the same time again: nothing to change');
select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000001', null, '19:00', '20:00');
select results_eq($$ select private.batch_start_on('c2b0b000-0000-0000-0000-000000000001', '2026-12-25'), private.batch_start_on('c2b0b000-0000-0000-0000-000000000001', '2026-12-29') $$, $$ values ('17:00', '19:00') $$, 'changed once more: this week still at its first time');
select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000001', null, '17:00', '18:00');
select is((select times_before from public.batch where id = 'c2b0b000-0000-0000-0000-000000000001'), null, 'taken back before Monday: nothing waits');

-- Different times on different days: only the picked weekday.
select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000002', 5, '15:00', '16:00');
select results_eq($$ select d, private.batch_start_on('c2b0b000-0000-0000-0000-000000000002', d::date) from unnest(array['2026-12-25', '2026-12-28', '2026-12-30', '2027-01-01']) d $$,
                  $$ values ('2026-12-25', '11:00'), ('2026-12-28', '09:00'), ('2026-12-30', '09:00'), ('2027-01-01', '15:00') $$, 'Friday moves, Monday and Wednesday don''t');
select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000002', 1, '08:00', '09:00');
select results_eq($$ select start_time, day_times, times_before from public.batch where id = 'c2b0b000-0000-0000-0000-000000000002' $$,
                  $$ values ('08:00', '{"3": ["09:00", "10:00"], "5": ["15:00", "16:00"]}'::jsonb, '{"days": {"1": ["09:00", "10:00"], "5": ["11:00", "12:00"]}, "until": "2026-12-28"}'::jsonb) $$, 'two days waiting for the same Monday');
select throws_ok($$ select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000002', 2, '15:00', '16:00') $$, '22023', null, 'not a class day');
-- Edit batch: at once, this week too, only for the day it changes.
select public.batch_set_day_times('c2b0b000-0000-0000-0000-000000000002', '{"3": ["09:00", "10:00"], "5": ["14:00", "15:00"]}');
select results_eq($$ select private.batch_start_on('c2b0b000-0000-0000-0000-000000000002', '2026-12-25'), private.usual_start('c2b0b000-0000-0000-0000-000000000002', '2026-12-21') $$, $$ values ('14:00', '09:00') $$, 'Edit moves Friday at once; Monday''s change still waits');
select public.batch_save_v2('c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000002', '{"name":"Two times a week","days":[1,3,5],"start":"08:00","end":"09:00","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}');
select is((select times_before -> 'days' from public.batch where id = 'c2b0b000-0000-0000-0000-000000000002'), '{"1": ["09:00", "10:00"]}'::jsonb, 'a new name changes no time');
-- The Monday has come.
select set_config('t.today', '2026-12-28', true);
select is(private.times_from((select times_before from public.batch where id = 'c2b0b000-0000-0000-0000-000000000002')), null, 'on that Monday the line goes away');
select is(private.batch_start_on('c2b0b000-0000-0000-0000-000000000002', '2026-12-28'), '08:00', '… and the new time holds');
select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000002', 1, '07:00', '08:00');
select is((select times_before from public.batch where id = 'c2b0b000-0000-0000-0000-000000000002'), '{"days": {"1": ["08:00", "09:00"]}, "until": "2027-01-04"}'::jsonb, 'changed on a Monday: from the next one');
select set_config('t.today', '2026-12-27', true);
select public.batch_time_weekly('c2b0b000-0000-0000-0000-000000000003', null, '18:00', '19:00');
select is((select times_before ->> 'until' from public.batch where id = 'c2b0b000-0000-0000-0000-000000000003'), '2026-12-28', 'on a Sunday: from tomorrow');
select set_config('t.today', '2026-12-25', true);

-- ---------- 20 a day: the class is saved, nobody is told, and it says so ----------
select public.rate_limit_hit('message_send', md5('a0000000-0000-0000-0000-000000000c01'), 20, 86400) from generate_series(1, 20);
select is(public.class_tell(pg_temp.k(20), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'holiday', 'Holiday.', '{"op":"holiday","from":"2027-01-12","to":"2027-01-15"}') - 'id', '{"ok": true, "sent": false, "why": "busy", "days": 2, "batches": 1}'::jsonb, 'holiday saved, no alert');
select is((select count(*)::int from public.host_message where id = pg_temp.k(20)), 0, '… no message');
select throws_ok($$ select public.class_tell(pg_temp.k(21), 'c2b11111-0000-0000-0000-000000000001', 'c2b0b000-0000-0000-0000-000000000001', null, 'custom', 'Hello.') $$, '54000', null, 'only a message: refused');

select * from finish();
rollback;
