-- S-AUDIT 2a · The class box has its own wording version, child-5 ("Attendance is deleted 90 days after … leaves the
-- class"). The trial box stays on child-1, the waitlist on child-2. A take-back is saved under the words that were agreed
-- to. And the sentence is true for a child who leaves one of two classes. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002c001', '919990002201', now(), 'authenticated', 'authenticated'),  -- host
  ('a0000000-0000-0000-0000-00000002c002', '919990002202', now(), 'authenticated', 'authenticated'),  -- parent
  ('a0000000-0000-0000-0000-00000002c003', '919990002203', now(), 'authenticated', 'authenticated');  -- another parent
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2ac00000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.as_user(text), pg_temp.pg(int) to authenticated, anon;
-- The newest saved answer about one child: yes or no, version, language.
create function pg_temp.last(p uuid) returns text language sql security definer as $$
  select c.granted || ' ' || c.text_version || ' ' || c.locale from public.consent c
   where c.purpose = 'child_data' and c.subject_ref = p order by c.decided_at desc, c.id desc limit 1 $$;
grant execute on function pg_temp.last(uuid) to authenticated;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, host_states_at, timings_note, offers_trial) values
  (pg_temp.pg(1), 'a0000000-0000-0000-0000-00000002c001', 'class', 'dance', 'Consent Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'live', now(), now(), 'Weekdays', true);
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  (pg_temp.pg(11), pg_temp.pg(1), 'Juniors', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly'),
  (pg_temp.pg(12), pg_temp.pg(1), 'Weekend', '{6,7}', '10:00', '11:00', '5-7', 10, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  (pg_temp.pg(21), pg_temp.pg(1), '9990002202', null, 'Aarav', '5-7', null, 'host_only'),                                               -- "Yes, that's us"
  (pg_temp.pg(22), pg_temp.pg(1), '9990002203', null, 'Bina', '5-7', null, 'host_only'),                                                -- invite link
  (pg_temp.pg(23), pg_temp.pg(1), '9990002202', null, 'Chirag', '5-7', 'a0000000-0000-0000-0000-00000002c002', 'parent_confirmed'),      -- one-time card
  (pg_temp.pg(24), pg_temp.pg(1), '9990002202', null, 'Diya', '5-7', 'a0000000-0000-0000-0000-00000002c002', 'parent_confirmed'),        -- came from a trial
  (pg_temp.pg(25), pg_temp.pg(1), '9990002202', null, 'Esha', '5-7', 'a0000000-0000-0000-0000-00000002c002', 'parent_confirmed'),        -- came from the waitlist
  (pg_temp.pg(26), pg_temp.pg(1), '9990002202', null, 'Farhan', '5-7', 'a0000000-0000-0000-0000-00000002c002', 'parent_confirmed');      -- never answered
insert into public.enrollment (id, batch_id, student_id, joined_on, status)
select pg_temp.pg(n + 10), pg_temp.pg(11), pg_temp.pg(n), private.india_today() - 200, 'active' from generate_series(21, 26) n;
insert into public.roster_invite (student_id, created_by, token_hash, expires_at)
values (pg_temp.pg(22), 'a0000000-0000-0000-0000-00000002c001', private.token_hash('abcdefghijklmnopqrstuvwxyzABCDEF'), now() + interval '7 days');

-- ---------- Which words each box may save ----------
select ok(private.class_consent_version_ok('child-5'), '@critical the class box saves child-5');
select is(private.class_consent_version_ok(v), false, '@critical … and not ' || coalesce(v, 'nothing')) from unnest(array['child-1', 'child-2', 'child-3', 'child-4', '', null]) v;
select ok(private.child_consent_version_ok('child-1') and not private.child_consent_version_ok('child-5'), '@critical the trial box stays on child-1');
select ok(not has_function_privilege('authenticated', 'private.class_consent_version_ok(text)', 'execute'), 'not callable from outside');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002c002');
select is(public.roster_match_answer_v2(pg_temp.pg(21), true, 'child-1', 'hi'), 'consent', '@critical "Yes, that''s us" with the old words is refused');
select is(pg_temp.last(pg_temp.pg(21)), null, '… and nothing is saved');
select is(public.roster_match_answer_v2(pg_temp.pg(21), true, 'child-5', 'hi'), 'linked', '"Yes, that''s us" with the class words');
select is(pg_temp.last(pg_temp.pg(21)), 'true child-5 hi', '@critical … saved with their version and language');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002c003');
select is(public.roster_invite_accept_v2('abcdefghijklmnopqrstuvwxyzABCDEF', 'child-1', 'en'), 'consent', '@critical the invite link with the old words is refused');
select is(public.roster_invite_accept_v2('abcdefghijklmnopqrstuvwxyzABCDEF', 'child-5', 'en'), 'linked', 'the invite link with the class words');
select is(pg_temp.last(pg_temp.pg(22)), 'true child-5 en', '@critical … saved with their version and language');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002c002');
select is(public.consent_child_answer(pg_temp.pg(23), true, 'child-1', 'en'), 'consent', '@critical the one-time card with the old words is refused');
select is(public.consent_child_answer(pg_temp.pg(23), true, 'child-5', 'en'), 'ok', 'the one-time card with the class words');
select is(pg_temp.last(pg_temp.pg(23)), 'true child-5 en', '@critical … saved with their version');

-- ---------- The trial box keeps child-1 ----------
select is(public.trial_request_create(pg_temp.pg(11), (now() at time zone 'Asia/Kolkata')::date + 1, false, 'Gauri', '5-7', 'child-5', 'en') ->> 'problem', 'consent', '@critical a trial can''t save the class words');
reset role;
insert into public.trial_request (id, business_id, batch_id, requester_id, child_first_name, age_band, slot_date, slot_start, slot_end, status, child_student_id, decided_at) values
  (pg_temp.pg(41), pg_temp.pg(1), pg_temp.pg(11), 'a0000000-0000-0000-0000-00000002c002', null, '5-7', private.india_today() - 20, '17:00', '18:00', 'enrolled', pg_temp.pg(24), now()),
  (pg_temp.pg(42), pg_temp.pg(1), pg_temp.pg(11), 'a0000000-0000-0000-0000-00000002c002', 'Hriday', '5-7', private.india_today() + 2, '17:00', '18:00', 'requested', null, null);
select private.consent_child_log('a0000000-0000-0000-0000-00000002c002', pg_temp.pg(41), true, 'child-1', 'en');
select private.consent_child_log('a0000000-0000-0000-0000-00000002c002', pg_temp.pg(42), true, 'child-1', 'en');
select private.waitlist_consent_log('a0000000-0000-0000-0000-00000002c002', pg_temp.pg(25), true, 'child-2', 'en');
select throws_ok($$ select private.consent_child_log('a0000000-0000-0000-0000-00000002c002', pg_temp.pg(41), true, 'child-9', 'en') $$, '22023', null, 'an unknown version is refused');

-- ---------- Taking it back: under the words that were agreed to ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002c003');
select is(public.child_data_withdraw(pg_temp.pg(21), 'en'), 'gone', '@critical only the child''s own parent takes it back');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002c002');
select is(public.child_data_withdraw(pg_temp.pg(21), 'en') || ' ' || pg_temp.last(pg_temp.pg(21)), 'ok false child-5 en', '@critical class words → child-5');
select is(public.child_data_withdraw(pg_temp.pg(24), 'hi') || ' ' || pg_temp.last(pg_temp.pg(24)), 'ok false child-1 hi', '@critical came from a trial → child-1');
select is(public.child_data_withdraw(pg_temp.pg(25), 'en') || ' ' || pg_temp.last(pg_temp.pg(25)), 'ok false child-2 en', '@critical came from the waitlist → child-2');
select is(public.child_data_withdraw(pg_temp.pg(26), 'en') || ' ' || pg_temp.last(pg_temp.pg(26)), 'ok false child-5 en', 'never answered → the class words');
select is(public.child_data_withdraw(pg_temp.pg(42), 'en') || ' ' || pg_temp.last(pg_temp.pg(42)), 'ok false child-1 en', '@critical an open trial → child-1');
reset role;

-- ---------- "Attendance is deleted 90 days after … leaves the class", also with a second class at the same host ----------
insert into public.enrollment (id, batch_id, student_id, joined_on, status) values (pg_temp.pg(39), pg_temp.pg(12), pg_temp.pg(22), private.india_today() - 200, 'active');
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values
  (pg_temp.pg(11), pg_temp.pg(32), pg_temp.pg(22), private.india_today() - 100, 'present'),
  (pg_temp.pg(12), pg_temp.pg(39), pg_temp.pg(22), private.india_today() - 100, 'present');
update public.enrollment set status = 'left', left_on = private.india_today() - 89 where id = pg_temp.pg(32);
select public.system_purge_left_students();
select is((select count(*)::int from public.attendance where student_id = pg_temp.pg(22)), 2, '89 days after leaving one class: still there');
update public.enrollment set left_on = private.india_today() - 90 where id = pg_temp.pg(32);
select public.system_purge_left_students();
select is((select string_agg(batch_id::text, ',') from public.attendance where student_id = pg_temp.pg(22)), pg_temp.pg(12)::text, '@critical 90 days: that class''s attendance is gone, the other class''s stays');
select is((select child_first_name from public.student where id = pg_temp.pg(22)), 'Bina', '… and the child is still in the other class');

select * from finish();
rollback;
