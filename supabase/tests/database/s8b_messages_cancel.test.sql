-- S8 Part B · messages, cancel one day, holidays. Run: supabase test db (fresh database).
-- Proves: batch_cancel / host_message / host_message_to have RLS; messages have no grants and no policies
-- (functions only); only the owner cancels (class days, today … +60, not once marked); a cancelled date has nobody
-- expected, no make-ups, no marks, no parent Running late / Absent today, no row in the parent's history, and the
-- parent's screen says so; seats unchanged; Remove brings it back; holidays (≤ 30 days, one batch or all classes,
-- marked days skipped); message_send: whole class / some / one, app parents vs one WhatsApp row per parent number
-- (no number in the result), another host's children refused, 500 characters, 20 a day; the number leaves only
-- through message_whatsapp_tap, for the sender only; a parent sees only messages to their own child (a parent of
-- another child in the same class gets nothing), another host and logged-out nothing; one phone alert per message;
-- opening the corner marks messages read; retention; the leaver purge removes message rows.
begin;
create extension if not exists pgtap with schema extensions;
select plan(70);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000008b1', '919990000091', now(), 'authenticated', 'authenticated'),  -- H: host
  ('b0000000-0000-0000-0000-0000000008b2', '919990000092', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-0000000008b3', '919876500093', now(), 'authenticated', 'authenticated'),  -- P: Aarav's parent (app)
  ('d0000000-0000-0000-0000-0000000008b4', '919876500094', now(), 'authenticated', 'authenticated');  -- P2: Riya's parent (app)
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-0000000008b1';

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
insert into t select 'other_dow', (((extract(isodow from private.india_today())::int) % 7) + 1)::text;
select pg_temp.at('17:00');

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('8b111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000008b1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('8b222222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000008b2', 'class', 'art_craft', 'Anil''s Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now());
update public.business set status = 'live', published_at = now() where id = '8b111111-0000-0000-0000-000000000001';
insert into t select 'code', page_code from public.business where id = '8b111111-0000-0000-0000-000000000001';

-- ---------- Shape ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.batch_cancel'::regclass, 'public.host_message'::regclass, 'public.host_message_to'::regclass)),
  'RLS on batch_cancel, host_message, host_message_to');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name in ('host_message', 'host_message_to')
                       and grantee in ('anon', 'authenticated', 'service_role')), 'no grants on messages for any API role');
select ok(not exists (select 1 from pg_policies where tablename in ('host_message', 'host_message_to')), 'messages: functions only');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'batch_cancel' and grantee = 'anon'), 'logged-out: nothing on batch_cancel');
select ok(not has_function_privilege('anon', 'public.message_send(uuid, uuid, uuid[], text, text)', 'execute'), 'logged-out can''t send');
select ok(not has_function_privilege('authenticated', 'public.system_push_message(uuid, uuid)', 'execute'), 'signed-in users can''t build message alerts');

-- ---------- Setup: batch every day 16:30–17:30; Aarav (P), Riya (P2), Kabir + Esha (one WhatsApp number), Meera (left) ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008b1');
insert into t select 'batch', public.batch_save_v2('8b111111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'id';
-- A second batch on tomorrow's weekday only (for holidays and "not a class day").
insert into t select 'batch2', public.batch_save_v2('8b111111-0000-0000-0000-000000000001', null,
  jsonb_build_object('name', 'Kathak · weekly', 'days', jsonb_build_array(pg_temp.v('other_dow')::int), 'start', '10:00', 'end', '11:00',
                     'age_band', '5-7', 'capacity', 10, 'fee', 1000, 'cycle', 'monthly')) ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[
  {"phone":"9876500093","parent_name":"Neha","child_first_name":"Aarav"},
  {"phone":"9876500094","parent_name":"Sunita","child_first_name":"Riya"},
  {"phone":"9876500095","parent_name":"Kavita Rao","child_first_name":"Kabir"},
  {"phone":"9876500095","parent_name":"Kavita Rao","child_first_name":"Esha"},
  {"phone":"9876500097","parent_name":"Meera","child_first_name":"Meera"}]'::jsonb, true) ->> 'added', '5', '5 students added');
reset role;
insert into t select 'e_' || lower(s.child_first_name), e.id::text
  from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = pg_temp.v('batch')::uuid;
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-0000000008b3', consent_state = 'parent_confirmed'
 where id = (select student_id from public.enrollment where id = pg_temp.v('e_aarav')::uuid);
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-0000000008b4', consent_state = 'parent_confirmed'
 where id = (select student_id from public.enrollment where id = pg_temp.v('e_riya')::uuid);
update public.enrollment set joined_on = pg_temp.today() - 40 where batch_id = pg_temp.v('batch')::uuid;
update public.enrollment_days d set effective_from = pg_temp.today() - 40
  from public.enrollment e where e.id = d.enrollment_id and e.batch_id = pg_temp.v('batch')::uuid;
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('8b333333-0000-0000-0000-000000000003', '8b222222-0000-0000-0000-000000000002', 'Art', '{1,2,3,4,5,6,7}', '10:00', '11:00', '8-10', 5, 800, 'monthly');
set local role anon;
insert into t select 'seats_before', public.seats_left(pg_temp.v('batch')::uuid)::text;
reset role;

-- ---------- Cancel one day ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008b1');
select lives_ok($$select public.batch_time_change_set(pg_temp.v('batch')::uuid, pg_temp.today() + 7, '18:00', '19:00')$$, 'a one-day time change next week');
select throws_ok($$select public.batch_cancel_set(pg_temp.v('batch2')::uuid, pg_temp.today())$$, '22023', null, 'not a class day: refused');
select throws_ok($$select public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today() + 61)$$, '22023', null, 'more than 60 days ahead: refused');
select throws_ok($$select public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today() - 1)$$, '22023', null, 'a past day: refused');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000008b2');
select throws_ok($$select public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today())$$, '42501', null, 'another host can''t cancel');
select is((select count(*)::int from public.batch_cancel), 0, 'another host can''t read cancels');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008b1');
select is(public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today()) ->> 'ok', 'true', 'H cancels today');
select lives_ok($$select public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today())$$, 'cancelling twice is harmless');
select is(public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today() + 7) ->> 'ok', 'true', 'H cancels next week too');
select is((select count(*)::int from public.batch_time_change where batch_id = pg_temp.v('batch')::uuid and session_date = pg_temp.today() + 7), 0,
  '… which removes that day''s time change');
select is((select count(*)::int from public.batch_cancel where batch_id = pg_temp.v('batch')::uuid), 2, 'H reads own cancels');

select ok((public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) ->> 'cancelled')::boolean, 'Mark attendance: cancelled');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'rows'), 0, '… nobody expected');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'others'), 0, '… no make-up candidates');
select is((select (b ->> 'cancelled') || ':' || (b ->> 'expected') from jsonb_array_elements(public.attendance_batches('8b111111-0000-0000-0000-000000000001', pg_temp.today())) b
            where b ->> 'id' = pg_temp.v('batch')), 'true:0', 'Today: the class says cancelled, 0 expected');
select throws_ok($$select public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(), jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_aarav'), 's', 'present')))$$,
  '22023', null, 'no marks on a cancelled day');
select throws_ok($$select public.makeup_add(pg_temp.v('batch')::uuid, pg_temp.v('e_aarav')::uuid, pg_temp.today(), true)$$,
  '55000', null, 'no make-ups on a cancelled day');
reset role;
set local role anon;
select is(public.seats_left(pg_temp.v('batch')::uuid)::text, pg_temp.v('seats_before'), 'seats unchanged');
reset role;

set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000008b3');
select ok((public.my_attendance(pg_temp.v('e_aarav')::uuid) ->> 'cancelled_today')::boolean, 'parent: today is cancelled');
select is(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'cancels', jsonb_build_array(pg_temp.today(), pg_temp.today() + 7), 'parent: lists both cancelled dates');
select ok(not exists (select 1 from jsonb_array_elements(public.my_attendance(pg_temp.v('e_aarav')::uuid) -> 'rows') r where (r ->> 'date')::date = pg_temp.today()),
  'parent history / "This month" skip the cancelled day');
select throws_ok($$select public.notice_send(pg_temp.v('e_aarav')::uuid, 'absent', pg_temp.today(), null, null)$$, '22023', null, 'parent: no Absent today on a cancelled day');
select throws_ok($$select public.notice_send(pg_temp.v('e_aarav')::uuid, 'late', pg_temp.today(), null, null)$$, '22023', null, 'parent: no Running late either');
select ok(exists (select 1 from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 'k' = 'cancel'), 'parent: the cancel is in the updates corner');

select pg_temp.as_user('a0000000-0000-0000-0000-0000000008b1');
select lives_ok($$select public.batch_cancel_remove(pg_temp.v('batch')::uuid, pg_temp.today())$$, 'Remove under "Coming up"');
select is(jsonb_array_length(public.attendance_sheet(pg_temp.v('batch')::uuid, pg_temp.today()) -> 'rows'), 5 - 0, 'back on: 5 expected (Meera not left yet)');
select is(public.attendance_set(pg_temp.v('batch')::uuid, pg_temp.today(), jsonb_build_array(jsonb_build_object('e', pg_temp.v('e_riya'), 's', 'present'))) ->> 'present',
  '1', 'H marks Riya');
select throws_ok($$select public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.today())$$, '55006', null, 'a day someone is marked for can''t be cancelled');

-- ---------- Holidays ----------
select throws_ok($$select public.batch_holiday_set('8b111111-0000-0000-0000-000000000001', null, pg_temp.today(), pg_temp.today() + 30)$$, '22023', null, 'longer than 30 days: refused');
select throws_ok($$select public.batch_holiday_set('8b111111-0000-0000-0000-000000000001', null, pg_temp.today() + 50, pg_temp.today() + 61)$$, '22023', null, 'past +60: refused');
select is(public.batch_holiday_set('8b111111-0000-0000-0000-000000000001', pg_temp.v('batch2')::uuid, pg_temp.today() + 1, pg_temp.today() + 14) ->> 'days', '2', 'one batch: its 2 class days in two weeks');
select is(public.batch_holiday_set('8b111111-0000-0000-0000-000000000001', null, pg_temp.today(), pg_temp.today() + 2) - 'ok', '{"days": 2, "batches": 1}'::jsonb,
  'all my classes: today skipped (marked), +1 and +2 for the daily; the weekly''s +1 was already off');
reset role;
delete from public.batch_cancel where batch_id in (pg_temp.v('batch')::uuid, pg_temp.v('batch2')::uuid) and session_date > pg_temp.today();

-- ---------- Messages ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008b1');
select throws_ok($$select public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, null, 'fee', 'Fees due')$$, '22023', null, 'the fee kind stays on the Fees screen');
select throws_ok($$select public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, null, 'custom', repeat('x', 501))$$, '22023', null, 'more than 500 characters: refused');
select throws_ok($$select public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, null, 'custom', '   ')$$, '22023', null, 'empty: refused');
select throws_ok($$select public.message_send('8b222222-0000-0000-0000-000000000002'::uuid, '8b333333-0000-0000-0000-000000000003', null, 'custom', 'Hello')$$, '42501', null, 'another host''s batch: refused');
insert into t select 'm_all', public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, null, 'holiday', 'No class on Friday — Diwali. See you Monday!')::text;
select is((pg_temp.v('m_all')::jsonb ->> 'app')::int, 2, 'whole class: 2 parents on the app');
select is(jsonb_array_length(pg_temp.v('m_all')::jsonb -> 'whatsapp'), 2, '… 2 WhatsApp parents (Kabir + Esha share one number; Meera)');
select ok(not (pg_temp.v('m_all') ~ '98765'), '… and no phone number in the result');
select is((select string_agg(w ->> 'child', ',' order by w ->> 'child') from jsonb_array_elements(pg_temp.v('m_all')::jsonb -> 'whatsapp') w), 'Esha,Meera',
  '… one row per parent number');
insert into t select 'm_one', (public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, array[pg_temp.v('e_aarav')::uuid], 'custom', 'Aarav did very well today.') ->> 'id');
select throws_ok($$select public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, array['8b333333-0000-0000-0000-000000000003'::uuid], 'custom', 'Hi')$$,
  '22023', null, 'children of another batch: nobody to send to');

-- WhatsApp: the number only on tap, for the sender only.
insert into t select 'm_all_id', pg_temp.v('m_all')::jsonb ->> 'id';
insert into t select 'wa_e', (pg_temp.v('m_all')::jsonb -> 'whatsapp' -> 0 ->> 'e');
select is(public.message_whatsapp_tap(pg_temp.v('m_all_id')::uuid, pg_temp.v('wa_e')::uuid),
  jsonb_build_object('phone', '919876500095', 'text', 'No class on Friday — Diwali. See you Monday!'), 'tap → that parent''s number + the text');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000008b2');
select throws_ok($$select public.message_whatsapp_tap(pg_temp.v('m_all_id')::uuid, pg_temp.v('wa_e')::uuid)$$, 'P0002', null, 'another host can''t get the number');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000008b4');
select throws_ok($$select public.message_whatsapp_tap(pg_temp.v('m_all_id')::uuid, pg_temp.v('wa_e')::uuid)$$, 'P0002', null, 'a parent can''t either');
reset role;
select ok((select whatsapp_tapped_at is not null from public.host_message_to where message_id = pg_temp.v('m_all_id')::uuid and enrollment_id = pg_temp.v('wa_e')::uuid),
  'the row is ticked');

-- Who sees what.
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000008b3');
select is((select count(*)::int from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 'k' = 'message'), 2, 'P sees both messages to Aarav');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000008b4');
select is((select string_agg(i ->> 'body', '|') from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 'k' = 'message'),
  'No class on Friday — Diwali. See you Monday!', 'P2 (another child, same class) sees only the whole-class message, not Aarav''s');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000008b2');
select is((select count(*)::int from jsonb_array_elements(public.my_updates() -> 'items') i where i ->> 'k' = 'message'), 0, 'another host sees no messages');
select throws_ok($$select * from public.host_message$$, '42501', null, 'no direct reads of messages');
reset role;
set local role anon;
select throws_ok($$select public.my_updates()$$, '42501', null, 'logged-out: nothing');
reset role;

-- One phone alert per message, to app parents only.
set local role service_role;
select is((select array_agg(profile_id::text order by profile_id) from public.system_push_message('a0000000-0000-0000-0000-0000000008b1', pg_temp.v('m_all_id')::uuid)),
  array['c0000000-0000-0000-0000-0000000008b3', 'd0000000-0000-0000-0000-0000000008b4'], 'alert: each app parent once');
select is((select count(*)::int from public.system_push_message('a0000000-0000-0000-0000-0000000008b1', pg_temp.v('m_all_id')::uuid)), 0, '… only once');
select is((select count(*)::int from public.system_push_message('b0000000-0000-0000-0000-0000000008b2', pg_temp.v('m_one')::uuid)), 0, 'another actor can''t trigger it');
reset role;

-- Opening the corner marks messages read.
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000008b3');
select lives_ok($$select public.updates_read()$$, 'P opens the corner');
reset role;
select is((select count(*)::int from public.host_message_to where parent_profile_id = 'c0000000-0000-0000-0000-0000000008b3' and read_at is null), 0, '… messages read');

-- 20 a day.
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000008b1');
select lives_ok($$select public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, array[pg_temp.v('e_riya')::uuid], 'custom', 'Note ' || g) from generate_series(1, 18) g$$, '20 messages in a day');
select throws_ok($$select public.message_send('8b111111-0000-0000-0000-000000000001'::uuid, pg_temp.v('batch')::uuid, array[pg_temp.v('e_riya')::uuid], 'custom', 'One more')$$, '54000', null, 'the 21st: refused');
reset role;

-- ---------- Retention ----------
update public.host_message set created_at = now() - interval '91 days' where id = pg_temp.v('m_one')::uuid;
insert into public.batch_cancel (batch_id, session_date) values (pg_temp.v('batch')::uuid, pg_temp.today() - 31);
set local role service_role;
select is(public.system_purge_messages(), 1, 'nightly: a message older than 90 days goes');
reset role;
select is((select count(*)::int from public.host_message_to where message_id = pg_temp.v('m_one')::uuid), 0, '… with its recipients');
select is((select count(*)::int from public.batch_cancel where session_date = pg_temp.today() - 31), 0, '… cancelled dates 30 days after the date');
-- The leaver purge removes the child's message rows.
update public.enrollment set status = 'left', left_on = pg_temp.today() - 100 where id = pg_temp.v('e_meera')::uuid;
set local role service_role;
select ok(public.system_test_left_messages('a0000000-0000-0000-0000-0000000008b1') >= 1, 'preview clean-up counts Meera''s message rows');
select ok(public.system_purge_left_students() >= 1, 'leaver purge runs');
reset role;
select is((select count(*)::int from public.host_message_to where enrollment_id = pg_temp.v('e_meera')::uuid), 0, '… and removes Meera''s message rows');

select * from finish();
rollback;
