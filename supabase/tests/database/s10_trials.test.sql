-- S10 · free trials + parental consent. Run: supabase test db (fresh database).
-- Proves: trial_request has RLS, no grants, no policies (functions only); the switch is owner-only and off by default;
-- trial_slots is anon-safe (dates and times only, next 3 open dates, cancelled days and started classes skipped, full
-- days skipped, an accepted trial takes a seat that day only); booking needs a confirmed mobile, consent (child-1) for a
-- child, and is limited (3 open, one per child per page, 30 days after a decline); the consent row is logged with the
-- version, locale and request id, and nobody can write a child_data row directly; another host / another parent /
-- logged-out see nothing; the host never gets the parent's flat or phone; the host's flat reaches only the requester,
-- only after Accept and inside the window; decline / cancel / Not this time wipe the child's name at once; enrol makes
-- an active linked student; expiry and the 7-day end are settled nightly; the invite-link / "Yes, that's us" v2 doors
-- need consent; the one-time card; one alert per event; feed photo_count.
begin;
create extension if not exists pgtap with schema extensions;
select plan(102);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000a01', '919990000101', now(), 'authenticated', 'authenticated'),  -- H: host
  ('b0000000-0000-0000-0000-000000000a02', '919990000102', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-000000000a03', '919876500103', now(), 'authenticated', 'authenticated'),  -- P: parent
  ('d0000000-0000-0000-0000-000000000a04', '919876500104', now(), 'authenticated', 'authenticated');  -- P2: another parent
insert into auth.users (id, email, aud, role) values
  ('e0000000-0000-0000-0000-000000000a05', 'nophone@example.test', 'authenticated', 'authenticated');  -- G: no mobile
update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-000000000a01';
update public.profile set full_name = 'Neha Gupta', flat_no = 'A3-404' where id = 'c0000000-0000-0000-0000-000000000a03';
update public.profile set full_name = 'Sunita Rao' where id = 'd0000000-0000-0000-0000-000000000a04';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
grant execute on function pg_temp.v(text) to authenticated, anon, service_role;
-- Move "now" (private.clock) to a day offset from today, at an IST time.
create function pg_temp.at(plus int, hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 (((private.india_today() + plus) + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
create function pg_temp.d(plus int) returns date language sql as $$ select v::date + plus from t where k = 'today' $$;
grant execute on function pg_temp.d(int) to authenticated, anon, service_role;
insert into t select 'today', private.india_today()::text;
select pg_temp.at(0, '10:00');

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('10a11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000a01', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('10a22222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000a02', 'class', 'art_craft', 'Anil''s Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now());
update public.business set status = 'live', published_at = now();
insert into t select 'code', page_code from public.business where id = '10a11111-0000-0000-0000-000000000001';
insert into t select 'code2', page_code from public.business where id = '10a22222-0000-0000-0000-000000000002';

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = 'public.trial_request'::regclass), 'RLS on trial_request');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'trial_request'
                       and grantee in ('anon', 'authenticated', 'service_role')), 'no grants on trial_request for any API role');
select ok(not exists (select 1 from pg_policies where tablename = 'trial_request'), 'trial_request: functions only');
select ok(has_function_privilege('anon', 'public.trial_slots(text)', 'execute'), 'logged-out can read open slots');
select ok(not has_function_privilege('anon', 'public.trial_request_create(uuid, date, boolean, text, text, text, text)', 'execute'), 'logged-out can''t book');
select ok(not has_function_privilege('anon', 'public.my_trials()', 'execute'), 'logged-out: no my_trials');
select ok(not has_function_privilege('anon', 'public.host_trial_requests()', 'execute'), 'logged-out: no host requests');
select ok(not has_function_privilege('anon', 'public.my_children()', 'execute'), 'logged-out: no saved children');
select ok(not has_function_privilege('anon', 'public.my_trial_updates()', 'execute'), 'logged-out: no trial updates');
select ok(not has_function_privilege('authenticated', 'public.system_push_trial(uuid, uuid)', 'execute'), 'signed-in can''t build trial alerts');
select ok(not has_function_privilege('authenticated', 'public.system_purge_trials()', 'execute'), 'signed-in can''t run the trial purge');
select is((select offers_trial from public.business where id = '10a11111-0000-0000-0000-000000000001'), false, 'trials are off by default');

-- ---------- Setup: batch every day 16:30–17:30, 5–7 yrs, 2 seats; Aarav (another family) already a student ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
insert into t select 'batch', public.batch_save_v2('10a11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":2,"fee":1500,"cycle":"monthly"}') ->> 'id';
insert into t select 'adults', public.batch_save_v2('10a11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · adults","days":[1,2,3,4,5,6,7],"start":"19:00","end":"20:00","age_band":"adults","capacity":10,"fee":2000,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[{"phone":"9876500199","parent_name":"Meera","child_first_name":"Aarav"}]'::jsonb) ->> 'ok', 'true', 'one student');

-- ---------- The switch ----------
select pg_temp.as_user('b0000000-0000-0000-0000-000000000a02');
select throws_ok($$ select public.business_trial_set('10a11111-0000-0000-0000-000000000001', true, null) $$, '42501', null, 'another host can''t switch trials on');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.business_trial_set('10a11111-0000-0000-0000-000000000001', true, 'Call me on 98765 43210') ->> 'problem', 'note', 'a phone number in the note is refused');
select is(public.business_trial_set('10a11111-0000-0000-0000-000000000001', true, 'Comfortable clothes, a water bottle') ->> 'ok', 'true', 'owner switches trials on');
reset role;

-- ---------- Slots (anon) ----------
set local role anon;
select pg_temp.as_user(null);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(public.trial_slots(pg_temp.v('code2')) ->> 'offers', 'false', 'a page without the switch offers nothing');
select is(jsonb_array_length(public.trial_slots(pg_temp.v('code')) -> 'batches'), 2, 'two batches with open slots');
insert into t select 'slots', public.trial_slots(pg_temp.v('code'))::text;
select is((select jsonb_array_length(b -> 'slots') from jsonb_array_elements(pg_temp.v('slots')::jsonb -> 'batches') b where b ->> 'id' = pg_temp.v('batch')), 3, 'next 3 dates');
select is((select b -> 'slots' -> 0 ->> 'date' from jsonb_array_elements(pg_temp.v('slots')::jsonb -> 'batches') b where b ->> 'id' = pg_temp.v('batch')),
          pg_temp.v('today'), 'today is the first slot (class at 16:30, now 10:00)');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(pg_temp.v('slots')::jsonb -> 'batches') b,
                  jsonb_array_elements(b -> 'slots') s, jsonb_object_keys(s) k), array['date', 'end', 'start'], 'a slot is a date and times only');
select ok(pg_temp.v('slots') !~ '(Aarav|9876500199|Meera|seats|B2-102)', 'no child, phone, flat or seat count in slots');
reset role;

-- Cancelled tomorrow → skipped; a class that has started → skipped.
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.batch_cancel_set(pg_temp.v('batch')::uuid, pg_temp.d(1)) ->> 'ok', 'true', 'cancel tomorrow');
reset role;
select is((select array_agg((s ->> 'date')::date) from jsonb_array_elements(private.trial_slot_list(pg_temp.v('batch')::uuid)) s),
          array[pg_temp.d(0), pg_temp.d(2), pg_temp.d(3)], 'a cancelled date is skipped');
select pg_temp.at(0, '16:31');
select is((select (s ->> 'date')::date from jsonb_array_elements(private.trial_slot_list(pg_temp.v('batch')::uuid)) s limit 1),
          pg_temp.d(2), 'a class that has started is not offered');
select pg_temp.at(0, '10:00');

-- ---------- Booking ----------
set local role authenticated;
select pg_temp.as_user('e0000000-0000-0000-0000-000000000a05');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, 'Riya', '5-7', 'child-1', 'en') ->> 'problem', 'no_phone', 'no confirmed mobile → no_phone');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, 'Riya', '5-7', 'child-1', 'en') ->> 'problem', 'own', 'a host can''t book her own class');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000a03');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, 'Riya', '5-7', null, 'en') ->> 'problem', 'consent', 'no consent → refused');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, 'Riya', '5-7', 'draft-1', 'en') ->> 'problem', 'consent', 'an unknown wording → refused');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, '', '5-7', 'child-1', 'en') ->> 'problem', 'child', 'a child needs a first name');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, 'Riya 2', '5-7', 'child-1', 'en') ->> 'problem', 'child', 'no digits in a child''s name');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(1), false, 'Riya', '5-7', 'child-1', 'en') ->> 'problem', 'slot', 'a cancelled date can''t be booked');
insert into t select 'riya', public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, ' Riya ', '8-10', 'child-1', 'hi') ->> 'id';
select isnt(pg_temp.v('riya'), null, 'Riya''s trial requested');
select results_eq($$ select purpose, granted, text_version, locale, subject_ref::text from public.consent where profile_id = (select auth.uid()) and purpose = 'child_data' $$,
  $$ values ('child_data'::text, true, 'child-1'::text, 'hi'::text, pg_temp.v('riya')) $$, 'consent logged: child_data, child-1, locale, the request');
select throws_ok($$ insert into public.consent (purpose, granted, text_version, locale) values ('child_data', true, 'child-1', 'en') $$,
  '42501', null, 'nobody writes a child_data consent row directly');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(2), false, 'riya', '5-7', 'child-1', 'en') ->> 'problem', 'already', 'one trial per child per page');
select is(public.my_children() -> 0 ->> 'name', 'Riya', 'saved children offer Riya');
insert into t select 'kabir', public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(2), false, 'Kabir', '5-7', 'child-1', 'en') ->> 'id';
insert into t select 'me', public.trial_request_create(pg_temp.v('adults')::uuid, pg_temp.d(0), true, 'ignored', null, null, 'en') ->> 'id';
select is((select count(*)::int from public.consent where profile_id = (select auth.uid()) and purpose = 'child_data'), 2, 'no child consent for "For me"');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(3), false, 'Esha', '5-7', 'child-1', 'en') ->> 'problem', 'max_open', 'max 3 open requests');
select is((public.my_trials() -> 0 ->> 'flat'), null, 'no flat before Accept');
reset role;
select is((select child_first_name from public.trial_request where id = pg_temp.v('me')::uuid), null, '"For me" stores no child');
select is((select age_band from public.trial_request where id = pg_temp.v('riya')::uuid), '8-10', 'a different band is kept as chosen');

-- ---------- Other people see nothing ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000a02');
select is(jsonb_array_length(public.host_trial_requests()), 0, 'another host sees no requests');
select throws_ok(format('select public.host_trial_decide(%L, true)', pg_temp.v('riya')), '42501', null, 'another host can''t accept');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000a04');
select is(jsonb_array_length(public.my_trials()), 0, 'another parent sees no trials');
select is(public.trial_request_cancel(pg_temp.v('riya')::uuid), 'gone', 'another parent can''t cancel');
select is(jsonb_array_length(public.my_children()), 0, 'another parent gets no saved children');

-- ---------- Host side ----------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.host_trial_waiting(), 3, 'three waiting');
insert into t select 'hreq', public.host_trial_requests()::text;
select is((select r ->> 'parent' from jsonb_array_elements(pg_temp.v('hreq')::jsonb) r where r ->> 'id' = pg_temp.v('riya')), 'Neha', 'host sees the parent''s first name');
select is((select r ->> 'child' from jsonb_array_elements(pg_temp.v('hreq')::jsonb) r where r ->> 'id' = pg_temp.v('riya')), 'Riya', 'host sees the child''s first name');
select ok(pg_temp.v('hreq') !~ '(A3-404|9876500103|Gupta|"A3")', 'host never gets the parent''s flat, tower, phone or surname');
select is(public.host_trial_decide(pg_temp.v('riya')::uuid, true) ->> 'state', 'accepted', 'Accept');
select is(public.host_trial_decide(pg_temp.v('riya')::uuid, true) ->> 'problem', 'gone', 'can''t accept twice');
reset role;

-- An accepted trial takes today's seat (2 seats: Aarav + Riya) → today is no longer offered; tomorrow+2 still is.
select is((select (s ->> 'date')::date from jsonb_array_elements(private.trial_slot_list(pg_temp.v('batch')::uuid)) s limit 1),
          pg_temp.d(2), 'a full day is not offered (accepted trial counts that day)');
select is(private.slot_taken(pg_temp.v('batch')::uuid, pg_temp.d(2)), 1, 'the trial takes a seat on its day only');

-- ---------- Address reveal ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-000000000a03');
select is((select r ->> 'flat' from jsonb_array_elements(public.my_trials()) r where r ->> 'id' = pg_temp.v('riya')), 'B2-102', 'the requester sees the host''s flat after Accept');
select is((select r ->> 'note' from jsonb_array_elements(public.my_trials()) r where r ->> 'id' = pg_temp.v('riya')), 'Comfortable clothes, a water bottle', '… and the note');
select is((select r ->> 'flat' from jsonb_array_elements(public.my_trials()) r where r ->> 'id' = pg_temp.v('kabir')), null, 'not for a request still waiting');
select is((select r ->> 'flat' from jsonb_array_elements(public.my_trial_updates()) r where r ->> 'id' = pg_temp.v('riya')), 'B2-102', '/updates: accepted, with the flat');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000a04');
select ok(public.my_trials()::text !~ 'B2-102' and public.my_trial_updates()::text !~ 'B2-102', 'another resident never gets the flat');
reset role;
select ok(not exists (select 1 from private.update_items('c0000000-0000-0000-0000-000000000a03') where k not in ('present', 'time', 'cancel', 'message')),
  'the S9d update_items is unchanged (no trial rows for the code on Production)');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select ok(public.trial_slots(pg_temp.v('code'))::text !~ 'B2-102' and public.public_page(pg_temp.v('code'))::text !~ 'B2-102', 'logged-out never gets the flat');
reset role;

-- ---------- Decline / cancel wipe the name ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.host_trial_decide(pg_temp.v('kabir')::uuid, false) ->> 'state', 'declined', 'Decline');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000a03');
select is((select r ->> 'state' from jsonb_array_elements(public.my_trials()) r where r ->> 'id' = pg_temp.v('kabir')), 'declined', 'parent sees declined');
select is(public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(3), false, 'Kabir', '5-7', 'child-1', 'en') ->> 'problem', 'declined', 'no new request for 30 days after a decline');
select is(public.trial_request_cancel(pg_temp.v('me')::uuid), 'cancelled', 'the parent cancels');
reset role;
select is((select child_first_name from public.trial_request where id = pg_temp.v('kabir')::uuid), null, 'declined → name wiped at once');
select is((select status from public.trial_request where id = pg_temp.v('me')::uuid), 'cancelled', 'cancelled');

-- ---------- Alerts ----------
select is((select kind || ':' || profile_id::text from public.system_push_trial('a0000000-0000-0000-0000-000000000a01', pg_temp.v('riya')::uuid)),
          'accepted:c0000000-0000-0000-0000-000000000a03', 'Accept → one alert to the parent');
select is((select count(*)::int from public.system_push_trial('a0000000-0000-0000-0000-000000000a01', pg_temp.v('riya')::uuid)), 0, '… only once');
select is((select count(*)::int from public.system_push_trial('d0000000-0000-0000-0000-000000000a04', pg_temp.v('riya')::uuid)), 0, 'nobody else can trigger it');

-- ---------- Enrol ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.host_trial_enrol(pg_temp.v('riya')::uuid) ->> 'problem', 'early', 'not before the class starts');
reset role;
select pg_temp.at(0, '17:40');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is((select r ->> 'decide' from jsonb_array_elements(public.host_trial_requests()) r where r ->> 'id' = pg_temp.v('riya')), 'true', 'after the class: Enrol? / Not this time');
insert into t select 'enrolled', public.host_trial_enrol(pg_temp.v('riya')::uuid, true)::text;
select is(pg_temp.v('enrolled')::jsonb ->> 'ok', 'true', 'Enrol');
reset role;
select results_eq(format($$ select e.status, e.joined_on, s.child_first_name, s.age_band, s.consent_state, s.parent_profile_id::text, s.parent_phone
                              from public.enrollment e join public.student s on s.id = e.student_id where e.id = %L $$, pg_temp.v('enrolled')::jsonb ->> 'enrollment'),
  $$ values ('active'::text, pg_temp.d(0), 'Riya'::text, '8-10'::text, 'parent_confirmed'::text, 'c0000000-0000-0000-0000-000000000a03'::text, '9876500103'::text) $$,
  'an active student from the trial date, linked to the parent');
select is((select status || ':' || coalesce(child_first_name, '-') from public.trial_request where id = pg_temp.v('riya')::uuid), 'enrolled:-', 'the request keeps no name');
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-000000000a03');
select is((select r ->> 'child' from jsonb_array_elements(public.my_trials()) r where r ->> 'id' = pg_temp.v('riya')), 'Riya', 'parent still sees whose trial it was');
select is((select r ->> 'flat' from jsonb_array_elements(public.my_trials()) r where r ->> 'id' = pg_temp.v('riya')), 'B2-102', 'the flat stays while the child is a student');
select is(jsonb_array_length(public.my_consent_cards()), 0, 'no confirm card for a child enrolled from a trial');
reset role;

-- ---------- Not this time + 7-day end + expiry (nightly) ----------
select pg_temp.at(0, '10:00');
update public.batch set capacity = 10 where id = pg_temp.v('batch')::uuid;  -- room for three more
set local role authenticated;
select pg_temp.as_user('d0000000-0000-0000-0000-000000000a04');
insert into t select 'esha', public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(2), false, 'Esha', '5-7', 'child-1', 'en') ->> 'id';
insert into t select 'dev', public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(3), false, 'Dev', '5-7', 'child-1', 'en') ->> 'id';
insert into t select 'ira', public.trial_request_create(pg_temp.v('batch')::uuid, pg_temp.d(0), false, 'Ira', '5-7', 'child-1', 'en') ->> 'id';
reset role;
select is((select kind || ':' || profile_id::text || ':' || coalesce(child, 'no name') from public.system_push_trial('d0000000-0000-0000-0000-000000000a04', pg_temp.v('esha')::uuid)),
          'new:a0000000-0000-0000-0000-000000000a01:no name', 'a new request → one alert to the host, without the child''s name');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.host_trial_decide(pg_temp.v('esha')::uuid, true) ->> 'state', 'accepted', 'accept Esha');
select is(public.host_trial_decide(pg_temp.v('dev')::uuid, true) ->> 'state', 'accepted', 'accept Dev');
reset role;
select pg_temp.at(2, '18:00');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.host_trial_close(pg_temp.v('esha')::uuid) ->> 'ok', 'true', 'Not this time');
reset role;
select is((select status || ':' || coalesce(child_first_name, '-') from public.trial_request where id = pg_temp.v('esha')::uuid), 'ended:-', '… ends it and wipes the name at once');
select pg_temp.at(5, '18:00');
select is((select private.trial_state(r) from public.trial_request r where id = pg_temp.v('ira')::uuid), 'expired', 'unanswered → expired at the class start');
select pg_temp.at(11, '09:00');
select is(public.system_purge_trials() ->> 'ended', '1', 'nightly: an accepted trial not enrolled ends 7 days after its date');
select results_eq(format($$ select status, child_first_name from public.trial_request where id in (%L, %L) order by status $$, pg_temp.v('dev'), pg_temp.v('ira')),
  $$ values ('ended'::text, null::text), ('expired'::text, null::text) $$, 'ended and expired: names wiped');
select ok(not exists (select 1 from public.trial_request where status not in ('requested', 'accepted') and child_first_name is not null), 'no closed request keeps a name');
select ok(exists (select 1 from public.audit_log where action = 'trial.ended' and n = 1 and actor_kind = 'system'), 'audit: counts only');
select pg_temp.at(0, '10:00');

-- ---------- Consent on the other doors + one-time card ----------
-- Sunita's child Kiaan was added by the host; she is matched by phone ("Yes, that's us").
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000a01');
select is(public.roster_add(pg_temp.v('batch')::uuid, '[{"phone":"9876500104","parent_name":"Sunita","child_first_name":"Kiaan"}]'::jsonb, true) ->> 'ok', 'true', 'host adds Kiaan');
reset role;
insert into t select 'kiaan', s.id::text from public.student s where s.child_first_name = 'Kiaan';
set local role authenticated;
select pg_temp.as_user('d0000000-0000-0000-0000-000000000a04');
select is(public.roster_match_answer_v2(pg_temp.v('kiaan')::uuid, true, null, 'en'), 'consent', '"Yes, that''s us" needs the consent box');
select is((select parent_profile_id from public.student where id = pg_temp.v('kiaan')::uuid), null, '… nothing linked without it');
select is(public.roster_match_answer_v2(pg_temp.v('kiaan')::uuid, true, 'child-1', 'en'), 'linked', 'with consent → linked');
select is((select count(*)::int from public.consent where profile_id = (select auth.uid()) and purpose = 'child_data' and subject_ref = pg_temp.v('kiaan')::uuid), 1, '… and logged for Kiaan');
select is(public.roster_invite_accept_v2('x', null, 'en'), 'consent', 'the invite link needs the consent box');
reset role;
-- A child linked before S10 (no consent row) gets the one-time card.
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-000000000a03', consent_state = 'parent_confirmed'
 where child_first_name = 'Aarav';
insert into t select 'aarav', s.id::text from public.student s where s.child_first_name = 'Aarav';
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-000000000a03');
select is(public.my_consent_cards() -> 0 ->> 'child', 'Aarav', 'one-time card for a child linked before S10');
select is(public.consent_child_answer(pg_temp.v('aarav')::uuid, false, 'child-1', 'en'), 'ok', '"Not now" is logged');
select is(jsonb_array_length(public.my_consent_cards()), 0, '… and the card doesn''t come back');
select is((select parent_profile_id::text from public.student where id = pg_temp.v('aarav')::uuid), 'c0000000-0000-0000-0000-000000000a03', '"Not now" deletes nothing');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000a04');
select is(public.consent_child_answer(pg_temp.v('aarav')::uuid, true, 'child-1', 'en'), 'gone', 'only the child''s own parent answers');
reset role;

-- ---------- Feed photo count ----------
select ok(private.live_card('10a11111-0000-0000-0000-000000000001') ? 'photo_count', 'feed cards carry photo_count');
select is((private.live_card('10a11111-0000-0000-0000-000000000001') ->> 'photo_count')::int, 0, 'live photos only (none here)');

select * from finish();
rollback;
