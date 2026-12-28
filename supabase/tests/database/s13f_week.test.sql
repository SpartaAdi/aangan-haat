-- S13f · This week, tower demand, and a trial card that follows the class. Run: supabase test db (fresh database).
-- Proves, with a fixed clock (private.week_of takes the moment): own days only, a changed time, extra and second classes,
-- cancelled, leave, absent, accepted trials only, events only while On; India midnight; a month and year end; a line leaves
-- when its end time has passed; nobody gets another family's line; signed out gets nothing; no flat, phone or fee inside;
-- a tower only from 3 different people of it, only signed in, never on a tie, never a number.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 host · 2 parent (two children) · 3 another parent · 4-9 neighbours who ask
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('13f00000-0000-0000-0000-00000000000' || i)::uuid, '91987651330' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 9) i;
create function pg_temp.u(i int) returns uuid language sql as $$ select ('13f00000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select md5('s13f ' || p)::uuid $$;
create function pg_temp.as_user(i int) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.nobody() returns void language sql as $$ select set_config('request.jwt.claims', '{"role":"anon"}', true) $$;
-- The strip as short text, at an India time: "2026-12-30 16:30-17:30 class Chess Riya".
create function pg_temp.week(i int, at text) returns text[] language sql security definer as $$
  select coalesce(array_agg(concat_ws(' ', l ->> 'day', (l ->> 'start') || '-' || (l ->> 'end'), l ->> 'kind', l ->> 'n', l ->> 'title', coalesce(l ->> 'child', l ->> 'age_band'),
                                      '!' || (l ->> 'off'), '~' || (l ->> 'away')) order by o), '{}')
    from jsonb_array_elements(private.week_of(pg_temp.u(i), at::timestamp at time zone 'Asia/Kolkata')) with ordinality x(l, o) $$;
create function pg_temp.has(i int, at text, line text) returns boolean language sql as $$ select line = any (pg_temp.week(i, at)) $$;
create function pg_temp.sw(v text) returns void language sql security definer as $$ update private.app_setting set value = v where key = 'events' $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = pg_temp.u(1);
update public.profile set full_name = 'Neha Gupta', flat_no = 'A3-7071', tower_id = (select id from public.tower where code = 'A3') where id = pg_temp.u(2);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at)
values (pg_temp.id('page'), pg_temp.u(1), 'class', 'dance', 'Priya Classes', 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', now(), 'live', now());

-- Wed 30 Dec 2026 … Tue 5 Jan 2027. Chess Mon + Wed + Fri 16:30; Riya comes Wed only. Yoga Tue + Thu. Gone: archived.
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  (pg_temp.id('chess'), pg_temp.id('page'), 'Chess', '{1,3,5}', '16:30', '17:30', '5-7', 10, 98765, 'monthly'),
  (pg_temp.id('yoga'), pg_temp.id('page'), 'Yoga', '{2,4}', '07:00', '08:00', 'adults', 10, 98765, 'monthly');
insert into public.student (id, business_id, parent_profile_id, parent_phone, child_first_name, age_band, consent_state) values
  (pg_temp.id('riya'), pg_temp.id('page'), pg_temp.u(2), '9876513302', 'Riya', '5-7', 'parent_confirmed'),
  (pg_temp.id('kabir'), pg_temp.id('page'), pg_temp.u(2), '9876513302', 'Kabir', '8-10', 'parent_confirmed'),
  (pg_temp.id('zoya'), pg_temp.id('page'), pg_temp.u(3), '9876513303', 'Zoya', '5-7', 'parent_confirmed'),
  (pg_temp.id('unsure'), pg_temp.id('page'), pg_temp.u(3), '9876513303', 'Unsure', '5-7', 'host_only');
insert into public.enrollment (id, batch_id, student_id, status, joined_on) values
  (pg_temp.id('e-riya'), pg_temp.id('chess'), pg_temp.id('riya'), 'active', '2026-12-01'),
  (pg_temp.id('e-kabir'), pg_temp.id('chess'), pg_temp.id('kabir'), 'active', '2027-01-02'),
  (pg_temp.id('e-zoya'), pg_temp.id('chess'), pg_temp.id('zoya'), 'active', '2026-12-01'),
  (pg_temp.id('e-unsure'), pg_temp.id('chess'), pg_temp.id('unsure'), 'active', '2026-12-01');
insert into public.enrollment_days (enrollment_id, days, effective_from) values (pg_temp.id('e-riya'), '{3}', '2026-12-01')
  on conflict (enrollment_id, effective_from) do update set days = excluded.days; -- joining already wrote the class's own days

-- ---------- Shape ----------
select ok(not has_function_privilege('anon', 'public.my_week()', 'execute'), '@critical signed out can''t call my_week');
select ok(has_function_privilege('authenticated', 'public.my_week()', 'execute'), 'signed in can');
select ok(not has_function_privilege(r, f, 'execute'), '@critical ' || r || ' can''t call ' || f)
  from unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['private.week_of(uuid, timestamptz)', 'private.trial_day(public.trial_request)']) f;

-- ---------- Own days, joining date, midnight, month end ----------
select is(pg_temp.week(2, '2026-12-30 10:00'), array['2026-12-30 16:30-17:30 class Chess Riya', '2027-01-04 16:30-17:30 class Chess Kabir'],
  'Riya only on her own Wednesday, Kabir only from the day he joined; across the month and year end');
select is(pg_temp.week(2, '2026-12-30 17:29'), pg_temp.week(2, '2026-12-30 10:00'), 'still there one minute before it ends');
select ok(not pg_temp.has(2, '2026-12-30 17:30', '2026-12-30 16:30-17:30 class Chess Riya'), 'gone once its end time has passed');
select ok(pg_temp.has(2, '2026-12-24 00:00', '2026-12-30 16:30-17:30 class Chess Riya'), 'at 00:00 in India the 7th day is in');
select ok(not pg_temp.has(2, '2026-12-23 23:59', '2026-12-30 16:30-17:30 class Chess Riya'), 'at 23:59 the night before it isn''t');
select ok(pg_temp.has(2, '2026-12-31 04:00', '2027-01-06 16:30-17:30 class Chess Riya'), '4 AM in India (still 30 Dec in London) already counts as the 31st');

-- ---------- Changed time, extra, second class, cancelled ----------
insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values (pg_temp.id('chess'), '2026-12-30', '18:00', '19:00');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2026-12-30 18:00-19:00 class Chess Riya'), 'a one-day change shows the new time');
insert into public.batch_extra_session (batch_id, session_date, start_time, end_time) values (pg_temp.id('chess'), '2027-01-02', '10:00', '11:00');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-02 10:00-11:00 extra Chess Riya') and pg_temp.has(2, '2026-12-30 10:00', '2027-01-02 10:00-11:00 extra Chess Kabir'), 'an extra class is for everyone in the class');
insert into public.batch_extra_slot (id, batch_id, session_date, start_time, end_time, picked_only) values
  (pg_temp.id('all'), pg_temp.id('chess'), '2027-01-04', '18:00', '19:00', false), (pg_temp.id('picked'), pg_temp.id('chess'), '2027-01-05', '18:00', '19:00', true);
insert into public.extra_slot_student (slot_id, enrollment_id) values (pg_temp.id('picked'), pg_temp.id('e-riya'));
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-04 18:00-19:00 slot 2 Chess Kabir'), 'a second class that day');
select is((select count(*)::int from unnest(pg_temp.week(2, '2026-12-30 10:00')) w where w like '2027-01-05 18:00%'), 1, 'chosen students only: one line');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-05 18:00-19:00 slot 1 Chess Riya'), '… for the chosen child');
select is((select count(*)::int from unnest(pg_temp.week(3, '2026-12-30 10:00')) w where w like '2027-01-05%'), 0, '@critical another family doesn''t see a chosen-students class');
insert into public.batch_cancel (batch_id, session_date) values (pg_temp.id('chess'), '2027-01-04');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-04 16:30-17:30 class Chess Kabir !cancelled'), 'a cancelled class is shown as Cancelled, not hidden');

-- ---------- Leave, Absent ----------
insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to) values
  (pg_temp.id('page'), pg_temp.id('chess'), pg_temp.id('e-riya'), pg_temp.id('riya'), 'leave', '2027-01-01', '2027-01-03'),
  (pg_temp.id('page'), pg_temp.id('chess'), pg_temp.id('e-riya'), pg_temp.id('riya'), 'absent', '2026-12-30', '2026-12-30');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2026-12-30 18:00-19:00 class Chess Riya ~absent'), 'Absent on its day');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-02 10:00-11:00 extra Chess Riya ~leave') and pg_temp.has(2, '2026-12-30 10:00', '2027-01-02 10:00-11:00 extra Chess Kabir'), 'On leave only for that child');
update public.attendance_notice set cancelled_at = now() where kind = 'absent' and enrollment_id = pg_temp.id('e-riya');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2026-12-30 18:00-19:00 class Chess Riya'), 'a taken-back Absent is gone');

-- ---------- Trials ----------
insert into public.trial_request (id, business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, status) values
  (pg_temp.id('t-self'), pg_temp.id('page'), pg_temp.id('yoga'), '2026-12-31', '07:00', '08:00', pg_temp.u(2), true, null, 'adults', 'accepted'),
  (pg_temp.id('t-ask'), pg_temp.id('page'), pg_temp.id('yoga'), '2027-01-05', '07:00', '08:00', pg_temp.u(2), false, 'Mira', '5-7', 'requested');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2026-12-31 07:00-08:00 trial Yoga adults'), 'an accepted trial for herself');
select is((select count(*)::int from unnest(pg_temp.week(2, '2026-12-30 10:00')) w where w like '%Mira%'), 0, 'a request still waiting is not in the list');
update public.trial_request set status = 'accepted' where id = pg_temp.id('t-ask');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-05 07:00-08:00 trial Yoga Mira'), 'once accepted, it is');
insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values (pg_temp.id('yoga'), '2027-01-05', '09:00', '10:00');
insert into public.batch_cancel (batch_id, session_date) values (pg_temp.id('yoga'), '2026-12-31');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-05 09:00-10:00 trial Yoga Mira'), 'the trial follows a changed time');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2026-12-31 07:00-08:00 trial Yoga adults !cancelled'), 'the trial says Cancelled');
update public.batch set days = '{6}' where id = pg_temp.id('yoga');
delete from public.batch_time_change where batch_id = pg_temp.id('yoga');
select ok(pg_temp.has(2, '2026-12-30 10:00', '2027-01-05 07:00-08:00 trial Yoga Mira'), 'the class moved to other weekdays: the accepted time stays');
-- The card says the same (real clock, so its own dates). The days above are taken out first: on 28 Dec 2026 "today + 3" is
-- the 31st, which was cancelled above, and this file fell for that one day.
delete from public.batch_cancel where batch_id = pg_temp.id('yoga');
update public.batch set days = '{1,2,3,4,5,6,7}' where id = pg_temp.id('yoga');
insert into public.trial_request (id, business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, status) values
  (pg_temp.id('t-card'), pg_temp.id('page'), pg_temp.id('yoga'), private.india_today() + 3, '07:00', '08:00', pg_temp.u(3), false, 'Zoya', '5-7', 'accepted');
insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values (pg_temp.id('yoga'), private.india_today() + 3, '09:00', '10:00');
select pg_temp.as_user(3);
select results_eq($$ select r ->> 'start', r ->> 'end', r -> 'off' from jsonb_array_elements(public.my_trials()) r $$, $$ values ('09:00', '10:00', 'false'::jsonb) $$, 'the trial card has the changed time');
insert into public.batch_cancel (batch_id, session_date) values (pg_temp.id('yoga'), private.india_today() + 3);
select is(public.my_trials() -> 0 -> 'off', 'true'::jsonb, 'the trial card says the class is cancelled');
update public.trial_request set status = 'declined', child_first_name = null where id = pg_temp.id('t-card');
select is(public.my_trials() -> 0 -> 'off', 'false'::jsonb, 'a declined one never says so');

-- ---------- Events: only while On ----------
insert into public.event (id, business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, price) values
  (pg_temp.id('camp'), pg_temp.id('page'), 'Winter camp', 'camp', '2026-12-29', '2027-01-01', '10:00', '12:00', 'home', '5-7', 98765),
  (pg_temp.id('talk'), pg_temp.id('page'), 'Talk', 'event', '2027-01-02', '2027-01-02', '15:00', '16:00', 'home', 'adults', 0);
insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values
  (pg_temp.id('camp'), pg_temp.u(2), 'going', 1, 1), (pg_temp.id('talk'), pg_temp.u(2), 'interested', 0, 0);
select pg_temp.sw('off');
select is((select count(*)::int from unnest(pg_temp.week(2, '2026-12-30 09:00')) w where w like '%event%'), 0, '@critical Events Off: no event line from the database');
select pg_temp.sw('on');
insert into public.host_tool (profile_id, tool, enabled) select pg_temp.u(1), 'events', true where exists (select 1 from information_schema.columns where table_name = 'host_tool' and column_name = 'enabled');
select is((select array_agg(w) from unnest(pg_temp.week(2, '2026-12-30 09:00')) w where w like '%event%'),
  array['2026-12-30 10:00-12:00 event Winter camp', '2026-12-31 10:00-12:00 event Winter camp', '2027-01-01 10:00-12:00 event Winter camp'],
  'On: a camp on each day still to come; Interested isn''t Going');
update public.event set status = 'cancelled', cancelled_at = now() where id = pg_temp.id('camp');
select ok(pg_temp.has(2, '2026-12-30 09:00', '2026-12-31 10:00-12:00 event Winter camp !cancelled'), 'a cancelled event says so');

-- ---------- Privacy ----------
select is(pg_temp.week(3, '2026-12-30 10:00') = pg_temp.week(2, '2026-12-30 10:00'), false, 'two families, two lists');
select is((select count(*)::int from unnest(pg_temp.week(3, '2026-12-30 10:00')) w where w ~ 'Riya|Kabir|Mira|camp|Unsure'), 0, '@critical never another family''s child, trial or event, nor a child not confirmed yet');
select is((select count(*)::int from unnest(pg_temp.week(1, '2026-12-30 10:00')) w), 0, '@critical the host has no family lines here');
select is(private.week_of(null, now()), '[]'::jsonb, '@critical nobody → nothing');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(private.week_of(pg_temp.u(2), '2026-12-30 09:00+05:30')) l, jsonb_object_keys(l) k),
  array['age_band', 'away', 'child', 'day', 'end', 'kind', 'n', 'off', 'start', 'thing', 'title'], '@critical only these fields: no flat, phone, fee, host or page');
select ok(private.week_of(pg_temp.u(2), '2026-12-30 09:00+05:30')::text !~ 'B2-1187|A3-7071|9876513|98765[^0-9]|Gupta|Sharma', '@critical no flat, number, fee or surname in the words');
set local role authenticated;
select pg_temp.as_user(3);
select is((select count(*)::int from jsonb_array_elements(public.my_week()) l where l ->> 'child' is distinct from 'Zoya'), 0, '@critical called directly: only the caller''s own child');
set local role anon;
select pg_temp.nobody();
select throws_ok('select public.my_week()', '42501', null, '@critical signed out is refused');
reset role;
delete from public.student where id = pg_temp.id('riya');
update public.enrollment set status = 'left', left_on = '2026-12-29' where id = pg_temp.id('e-kabir');
select is((select count(*)::int from unnest(pg_temp.week(2, '2026-12-30 10:00')) w where w ~ 'Riya|Kabir'), 0, 'removed or left: gone from the list');
update public.batch set active = false, archived_at = now() where id = pg_temp.id('chess');
select is((select count(*)::int from unnest(pg_temp.week(3, '2026-12-30 10:00')) w where w ~ 'Chess'), 0, 'an archived class is gone');

-- ---------- What neighbours ask for: the tower ----------
delete from public.demand_request;
update public.profile set tower_id = (select id from public.tower where code = 'B2') where id in (pg_temp.u(4), pg_temp.u(5), pg_temp.u(6));
update public.profile set tower_id = (select id from public.tower where code = 'A3') where id in (pg_temp.u(2), pg_temp.u(7), pg_temp.u(8));
create function pg_temp.ask(i int, w text, ago int default 0) returns void language sql security definer as $$
  insert into public.demand_request (profile_id, text, term, day, created_at) values (pg_temp.u(i), w || ' ' || ago, w, private.india_today() - ago, now() - make_interval(days => ago)) $$;
create function pg_temp.dance() returns jsonb language sql as $$ select l from jsonb_array_elements(public.demand_terms()) l where l ->> 'term' = 'swimming' $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
select pg_temp.ask(4, 'swimming'), pg_temp.ask(5, 'swimming'), pg_temp.ask(5, 'swimming', 1), pg_temp.ask(5, 'swimming', 2), pg_temp.ask(7, 'swimming');
select pg_temp.ask(6, 'swimming', 91);
select pg_temp.as_user(3);
select is(pg_temp.dance(), '{"term": "swimming", "n": 3}'::jsonb, '@critical two people of a tower (one asked 3 times) and an ask older than 90 days: no tower');
select pg_temp.ask(6, 'swimming');
select is(pg_temp.dance(), '{"term": "swimming", "n": 4, "tower": "B2"}'::jsonb, '@critical from 3 different people: the tower, never how many');
select pg_temp.nobody();
select is(pg_temp.dance(), '{"term": "swimming", "n": 4}'::jsonb, '@critical signed out: no tower in the data');
select pg_temp.ask(2, 'swimming'), pg_temp.ask(8, 'swimming');
select pg_temp.as_user(3);
select is(pg_temp.dance(), '{"term": "swimming", "n": 6}'::jsonb, '@critical two towers with as many: none');
select pg_temp.ask(1, 'swimming');
select is(pg_temp.dance() ->> 'tower', 'B2', 'the one with the most');

select * from finish();
rollback;
