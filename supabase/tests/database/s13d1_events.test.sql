-- S13d1 run 1 · Events, workshops and camps. Run: supabase test db (fresh database).
-- Proves: RLS and no direct reads or writes; both switches start Off and Off means Off for a class page and an event page;
-- every rule of the form in the database; seats; one answer per person; who sees what (signed out, another resident, another
-- host, the goer, the host, the admin); page paused, cancelled, over; download, account deletion, page deletion, 90 days.
-- "Two people can't take the last seat" at the same moment is proven with two real connections in tests/e2e/s13d1-events.spec.ts.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 H host (class page) · 2 H2 other host · 3 M admin · 4 E host of an event page · 5 F food host
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('a0000000-0000-0000-0000-0000013d100' || i)::uuid, '9198765017' || lpad(i::text, 2, '0'), now(), 'authenticated', 'authenticated' from generate_series(1, 6) i
union all select ('b0000000-0000-0000-0000-0000013d100' || i)::uuid, '91999000137' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 5) i;
insert into auth.users (id, email, email_confirmed_at, aud, role) values ('a0000000-0000-0000-0000-0000013d1007', 'nophone-13d1@example.invalid', now(), 'authenticated', 'authenticated');
create function pg_temp.pid(i int) returns uuid language sql as $$ select ('a0000000-0000-0000-0000-0000013d100' || i)::uuid $$;
create function pg_temp.hid(i int) returns uuid language sql as $$ select ('b0000000-0000-0000-0000-0000013d100' || i)::uuid $$;
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true); end $$;
create function pg_temp.p(i int) returns void language sql as $$ select pg_temp.as_user(pg_temp.pid(i)) $$;
create function pg_temp.h(i int default 1) returns void language sql as $$ select pg_temp.as_user(pg_temp.hid(i)) $$;
create function pg_temp.nobody() returns void language sql as $$ select set_config('request.jwt.claims', '{"role":"anon"}', true) $$;
create function pg_temp.d(n int) returns text language sql security definer as $$ select (private.india_today() + n)::text $$;
create function pg_temp.biz(i int default 1) returns uuid language sql as $$ select ('13d11111-0000-0000-0000-00000000000' || i)::uuid $$;
create temp table kept (k text primary key, v text);
create function pg_temp.v(p text) returns uuid language sql security definer as $$ select v::uuid from pg_temp.kept where k = p $$;
create function pg_temp.keep(p text, q text) returns text language sql security definer as $$ insert into pg_temp.kept values (p, q) on conflict (k) do update set v = excluded.v returning v $$;
-- A good form; pass only what differs.
create function pg_temp.form(x jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Clay workshop', 'about', 'Make two pots.', 'kind', 'workshop', 'start_date', pg_temp.d(5), 'start_time', '16:00', 'end_time', '18:00',
                            'place', 'home', 'age_band', '5-7', 'age_band_to', '8-10', 'seats', '4', 'price', '300') || x $$;
create function pg_temp.save(x jsonb default '{}', e uuid default null, b int default 1) returns jsonb language sql as $$
  select public.host_event_save(pg_temp.biz(b), e, pg_temp.form(x)) $$;
create function pg_temp.problem(x jsonb, e uuid default null, b int default 1) returns text language sql as $$ select pg_temp.save(x, e, b) ->> 'problem' $$;
create function pg_temp.go(e text, a int, c int) returns text language sql as $$
  select case when (r ->> 'ok')::boolean then 'ok' else concat_ws(' ', r ->> 'problem', r ->> 'left') end from public.event_rsvp_set(pg_temp.v(e), 'going', a, c) r $$;
create function pg_temp.sw(v text) returns void language sql security definer as $$ update private.app_setting set value = v where key = 'events' $$;
create function pg_temp.people(e text) returns int language sql security definer as $$ select private.event_people(pg_temp.v(e)) $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = pg_temp.hid(1);
update public.profile set full_name = 'Esha Host', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = pg_temp.hid(4);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.hid(3);
update public.profile set full_name = 'Goer' || right(id::text, 1) || ' Surname', flat_no = 'A4-7071', tower_id = (select id from public.tower where code = 'A4')
 where id in (select pg_temp.pid(i) from generate_series(1, 7) i);
update public.profile set full_name = 'Other Host' where id = pg_temp.hid(2);
insert into public.business (id, owner_id, type, category, category_other, name, location_kind, tower_id, bio, timings_note, host_states_at, status, published_at)
select pg_temp.biz(i), pg_temp.hid(i), ty, 'other', 'Clay', 'Page ' || i, 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', 'Weekends', now(), 'live', now()
  from (values (1, 'class'), (2, 'class'), (4, 'event'), (5, 'service')) q(i, ty);
insert into public.business_photo (id, business_id, status, width, height, review_mode, submitted_at, moved_at) values
  ('13d1f000-0000-0000-0000-000000000001', pg_temp.biz(1), 'live', 800, 600, 'pre', now(), now()),
  ('13d1f000-0000-0000-0000-000000000003', pg_temp.biz(2), 'live', 800, 600, 'pre', now(), now());
insert into public.business_photo (id, business_id, status, width, height, submitted_at) values
  ('13d1f000-0000-0000-0000-000000000002', pg_temp.biz(1), 'pending', 800, 600, now());

-- ---------- Shape ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.event'::regclass, 'public.event_rsvp'::regclass)), '@critical RLS on both tables');
select is((select count(*)::int from information_schema.role_table_grants where table_name in ('event', 'event_rsvp') and grantee in ('anon', 'authenticated', 'service_role')), 0, '@critical no direct reads or writes for anyone');
select ok(not has_function_privilege('anon', f, 'execute'), '@critical signed out can''t call ' || f)
  from unnest(array['public.event_rsvp_set(uuid, text, int, int)', 'public.event_rsvp_cancel(uuid)', 'public.my_events()', 'public.host_events(uuid)', 'public.host_event(uuid)',
                    'public.host_event_save(uuid, uuid, jsonb)', 'public.host_event_cancel(uuid)', 'public.admin_events()', 'public.admin_events_set(boolean)', 'public.system_purge_events()']) f;
select ok(not has_function_privilege('authenticated', 'public.system_purge_events()', 'execute'), 'only the nightly job cleans up');
select ok(not has_function_privilege('authenticated', 'private.event_people(uuid)', 'execute'), '@critical nobody can ask for the headcount directly');
select is((select value from private.app_setting where key = 'events'), 'off', '@critical Off at merge');

-- ---------- Off means Off ----------
set local role authenticated;
select pg_temp.h();
select is(public.features_all_mine() #>> '{available,events}', 'false', 'Off: More tools has no switch for it');
select throws_ok($$ select public.host_tool_set('events', true) $$, '42501', 'not available', '@critical Off: a host can''t turn the tool on');
select throws_ok($$ select pg_temp.save() $$, '55000', 'off', '@critical Off: no event on a class page');
select is(public.host_events(pg_temp.biz()), null, '@critical Off: no list');
select pg_temp.h(4);
select throws_ok($$ select pg_temp.save('{}', null, 4) $$, '55000', 'off', '@critical Off: no event on an event page');
select is(public.host_events(pg_temp.biz(4)), null, '@critical Off: no list for an event page');
select ok(not public.public_page((select page_code from public.business where id = pg_temp.biz(4))) ? 'events' and public.public_page((select page_code from public.business where id = pg_temp.biz(4))) ->> 'state' = 'live', '@critical Off: the event page answers exactly as before');
select throws_ok($$ select public.admin_events_set(true) $$, '42501', 'admin only', 'only an admin flips the switch');
select throws_ok($$ select public.admin_events() $$, '42501', 'admin only', 'only an admin reads the counts');

-- ---------- Admin On: event page works, class page still needs the host's own switch ----------
select pg_temp.h(3);
select lives_ok($$ select public.admin_events_set(true) $$, 'admin turns Events on');
select pg_temp.h();
select is(public.features_all_mine() #>> '{available,events}', 'true', 'More tools shows the switch');
select is(public.features_all_mine() #>> '{tools,events}', 'false', 'still Off for the host');
select throws_ok($$ select pg_temp.save() $$, '55000', 'off', '@critical host switch Off: no event on her class page');
select pg_temp.h(5);
select throws_ok($$ select public.host_tool_set('events', true) $$, '42501', 'not available', 'no class page: no tool');
select throws_ok($$ select pg_temp.save('{}', null, 5) $$, '55000', 'off', 'a service page can''t have events');
select pg_temp.h();
select lives_ok($$ select public.host_tool_set('events', true) $$, 'the host turns it on');
select is(public.features_all_mine() #>> '{tools,events}', 'true', 'both On');

-- ---------- The form's rules ----------
select throws_ok($$ select pg_temp.save('{}', null, 2) $$, '42501', 'not your page', '@critical not on another host''s page');
select is(pg_temp.problem(x::jsonb), want, 'refused: ' || why) from (values
  ('{"name":""}', 'name', 'no name'), ('{"name":"Call 9876501234"}', 'name', 'a phone number in the name'), ('{"name":"Clay at B2-1187"}', 'name', 'a flat in the name'),
  ('{"about":"WhatsApp 98765 01234"}', 'about', 'a phone number in the text'), ('{"about":"Come to B2/1187"}', 'about', 'a flat in the text'),
  ('{"kind":"party"}', 'kind', 'another kind'), ('{"start_date":"2027-02-31"}', 'date', 'a day that doesn''t exist'), ('{"start_date":""}', 'date', 'no date'),
  ('{"start_time":""}', 'time', 'no start time'), ('{"end_time":"16:00"}', 'time', 'ends when it starts'),
  ('{"end_time":"20:01"}', 'hours', 'over 4 hours when children can come'), ('{"place":"terrace"}', 'place', 'another place'), ('{"age_band":"all"}', 'ages', 'no age group'),
  ('{"seats":"0"}', 'seats', 'no seats'), ('{"seats":"501"}', 'seats', 'too many seats'), ('{"seats":"-1"}', 'seats', 'negative seats'),
  ('{"price":"100001"}', 'price', 'over the price limit'), ('{"price":"1.5"}', 'price', 'paise'),
  ('{"photo":"13d1f000-0000-0000-0000-000000000002"}', 'photo', 'a photo not reviewed yet'), ('{"photo":"13d1f000-0000-0000-0000-000000000003"}', 'photo', 'another page''s photo')) q(x, want, why);
select is(pg_temp.problem(jsonb_build_object('start_date', pg_temp.d(-1))), 'past', 'refused: yesterday');
select is(pg_temp.problem(jsonb_build_object('start_date', pg_temp.d(366))), 'far', 'refused: over a year away');
select is(pg_temp.problem(jsonb_build_object('kind', 'camp', 'end_date', pg_temp.d(4))), 'date', 'refused: a camp that ends before it starts');
select is(pg_temp.problem(jsonb_build_object('kind', 'camp', 'end_date', pg_temp.d(19))), 'days', 'refused: a camp of 15 days');
reset role;
select throws_ok(format($$ insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band) values (%L, 'x', 'event', '2027-05-01', '2027-05-01', '10:00', '14:01', 'home', '5-7') $$, pg_temp.biz()), '23514', null, 'the table itself refuses over 4 hours with children');
select throws_ok(format($$ insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band) values (%L, 'x', 'camp', '2027-05-01', '2027-05-15', '10:00', '12:00', 'home', '5-7') $$, pg_temp.biz()), '23514', null, 'the table itself refuses 15 days');
set local role authenticated;
select pg_temp.h();

-- ---------- Create ----------
select ok(pg_temp.keep('clay', pg_temp.save('{"photo":"13d1f000-0000-0000-0000-000000000001"}') ->> 'id') is not null, 'a workshop with 4 seats is saved');
select ok(pg_temp.keep('camp', pg_temp.save(jsonb_build_object('name', 'Summer camp', 'kind', 'camp', 'end_date', pg_temp.d(18), 'end_time', '20:00', 'seats', '', 'price', '', 'place', 'clubhouse', 'about', '')) ->> 'id') is not null, 'a camp: 14 days, 4 hours a day, no limit, free');
select ok(pg_temp.keep('adults', pg_temp.save('{"name":"Adults day","age_band":"adults","start_time":"09:00","end_time":"18:00"}') ->> 'id') is not null, 'adults only: 9 hours is fine');
select is((public.event_info(pg_temp.v('adults')) ->> 'age_band_to'), null, 'adults have no upper age group');

-- ---------- Public ----------
set local role anon;
select pg_temp.nobody();
select is(public.event_info(pg_temp.v('clay')) - 'id' - 'page_id' - 'code',
  jsonb_build_object('name', 'Clay workshop', 'about', 'Make two pots.', 'kind', 'workshop', 'start_date', pg_temp.d(5), 'end_date', pg_temp.d(5), 'start', '16:00', 'end', '18:00', 'place', 'home', 'tower', 'B2',
    'age_band', '5-7', 'age_band_to', '8-10', 'price', 300, 'seats_left', 4, 'photo', '13d1f000-0000-0000-0000-000000000001', 'state', 'open', 'page', 'Page 1', 'host', 'Priya', 'own', false, 'mine', null),
  '@critical signed out: only these fields');
select is(public.event_info(pg_temp.v('camp')) ->> 'tower', null, 'clubhouse: no tower');
select is(public.event_info(gen_random_uuid()), null, 'an unknown event: nothing');
reset role;
create function pg_temp.page_events(i int) returns jsonb language sql security definer as $$ select public.public_page((select page_code from public.business where id = pg_temp.biz(i))) -> 'events' $$;
grant execute on function pg_temp.page_events(int) to anon, authenticated;
set local role anon;
select is((select string_agg(x ->> 'name', ', ' order by x ->> 'name') from jsonb_array_elements(pg_temp.page_events(1)) x), 'Adults day, Clay workshop, Summer camp', 'Coming up on her page');

-- ---------- Going and Interested ----------
set local role authenticated;
select pg_temp.p(1);
select is(pg_temp.go('clay', 0, 1), 'people', 'at least one adult');
select is(pg_temp.go('clay', 7, 0), 'people', 'at most 6 adults');
select is(pg_temp.go('clay', 1, 7), 'people', 'at most 6 children');
select is(pg_temp.go('adults', 1, 1), 'adults_only', 'no children at an adults'' event');
select is(pg_temp.go('clay', 1, 1), 'ok', 'person 1: 1 adult, 1 child');
select is(public.event_info(pg_temp.v('clay')) -> 'mine', '{"answer":"going","adults":1,"children":1}'::jsonb, 'they see their own answer');
select is(public.event_info(pg_temp.v('clay')) ->> 'seats_left', '2', 'every person takes a seat');
select is(pg_temp.go('clay', 2, 1), 'ok', 'they change it');
select is(pg_temp.people('clay'), 3, 'still one answer');
select pg_temp.p(2);
select is(pg_temp.go('clay', 1, 1), 'seats 1', '@critical 2 people don''t fit in 1 seat');
select is(pg_temp.go('clay', 1, 0), 'ok', 'the last seat');
select pg_temp.p(3);
select is(pg_temp.go('clay', 1, 0), 'full 0', '@critical Full');
select is(public.event_rsvp_set(pg_temp.v('clay'), 'interested', null, null) ->> 'ok', 'true', 'Full still takes Interested');
select is(pg_temp.people('clay'), 4, 'Interested takes no seat');
select pg_temp.p(1);
select is(pg_temp.go('clay', 2, 1), 'ok', 'saving the same numbers again when Full is fine');
select is(pg_temp.go('clay', 3, 1), 'seats 3', 'but not more');
select pg_temp.p(7);
select is(pg_temp.go('camp', 1, 0), 'no_phone', '@critical Going needs a confirmed mobile');
select is(public.event_rsvp_set(pg_temp.v('camp'), 'interested', null, null) ->> 'ok', 'true', 'Interested doesn''t');
select pg_temp.h();
select is(pg_temp.go('clay', 1, 0), 'own', 'not to your own event');
select throws_ok($$ select public.event_rsvp_set(pg_temp.v('clay'), 'maybe', 1, 0) $$, '22023', 'bad answer', 'only two answers');

-- ---------- Who sees who is going ----------
select is((select jsonb_agg(g order by g ->> 'name') from jsonb_array_elements(public.host_event(pg_temp.v('clay')) -> 'going') g),
  '[{"name":"Goer1","tower":"A4","adults":2,"children":1,"phone":"9876501701"},{"name":"Goer2","tower":"A4","adults":1,"children":0,"phone":"9876501702"}]'::jsonb,
  '@critical the host sees first name, tower, numbers and mobile; no surname, flat or Interested name');
select is((public.host_event(pg_temp.v('clay')) ->> 'interested') || ' ' || (public.host_event(pg_temp.v('clay')) ->> 'people'), '1 4', 'and the counts');
select ok(public.host_event(pg_temp.v('clay'))::text !~ '7071|1187|Surname', '@critical no flat or surname, hers or theirs');
select pg_temp.h(2);
select throws_ok($$ select public.host_event(pg_temp.v('clay')) $$, '42501', 'not yours', '@critical another host: nothing');
select throws_ok($$ select public.host_events(pg_temp.biz()) $$, '42501', 'not your page', '@critical another host: no list');
select throws_ok($$ select public.host_event_cancel(pg_temp.v('clay')) $$, '42501', 'not yours', '@critical another host can''t cancel it');
select lives_ok($$ select public.host_tool_set('events', true) $$, 'also with her own Events on');
select throws_ok($$ select public.host_event_save(pg_temp.biz(2), pg_temp.v('clay'), pg_temp.form()) $$, '42501', 'not yours', '@critical another host can''t edit it');
select pg_temp.p(4);
select throws_ok($$ select public.host_event(pg_temp.v('clay')) $$, '42501', 'not yours', '@critical another resident: nothing');
select throws_ok($$ select * from public.event_rsvp $$, '42501', null, '@critical no direct read');
select ok(public.event_info(pg_temp.v('clay'))::text !~ 'Goer|98765017|7071|1187|people|interested', '@critical another resident sees nobody, no count, no flat');
select is(public.event_info(pg_temp.v('clay')) ->> 'seats_left', '0', 'only that it is full');
select is(public.my_events(), '[]'::jsonb, 'and has nothing in My activities');
set local role anon;
select pg_temp.nobody();
select throws_ok($$ select * from public.event_rsvp $$, '42501', null, '@critical signed out: no direct read');
select ok(public.event_info(pg_temp.v('clay'))::text !~ 'Goer|98765017|7071|1187|people|interested' and pg_temp.page_events(1)::text !~ 'Goer|98765017|7071|1187|people|interested', '@critical signed out: nobody, on either screen');
set local role authenticated;
select pg_temp.h(3);
select is((select jsonb_agg(x - 'id') from jsonb_array_elements(public.admin_events() -> 'events') x where x ->> 'name' = 'Clay workshop'),
  jsonb_build_array(jsonb_build_object('page', 'Page 1', 'name', 'Clay workshop', 'date', pg_temp.d(5), 'status', 'on', 'people', 4, 'interested', 1)), 'admin: events and counts');
select ok(public.admin_events()::text !~ 'Goer|98765017', '@critical admin: no names or numbers');
select throws_ok($$ select public.host_event(pg_temp.v('clay')) $$, '42501', 'not yours', '@critical admin can''t open her list either');

-- ---------- My activities, change, take back ----------
select pg_temp.p(1);
select is((select jsonb_agg(x - 'id') from jsonb_array_elements(public.my_events()) x),
  jsonb_build_array(jsonb_build_object('name', 'Clay workshop', 'kind', 'workshop', 'start_date', pg_temp.d(5), 'end_date', pg_temp.d(5), 'start', '16:00', 'end', '18:00', 'place', 'home', 'tower', 'B2',
    'age_band', '5-7', 'age_band_to', '8-10', 'page', 'Page 1', 'host', 'Priya', 'adults', 2, 'children', 1, 'state', 'open')), 'You''re going');
select pg_temp.p(2);
select is(public.event_rsvp_cancel(pg_temp.v('clay')), 'cancelled', 'person 2 takes it back');
select is(public.event_rsvp_cancel(pg_temp.v('clay')), 'gone', 'twice is harmless');
select is(pg_temp.people('clay'), 3, 'the seat is free again');

-- ---------- Edit ----------
select pg_temp.h();
select is(pg_temp.save('{"about":"New words"}', pg_temp.v('clay')) ->> 'changed', 'false', 'new words only: no message offered');
select is(pg_temp.save('{"start_time":"15:00"}', pg_temp.v('clay')) ->> 'changed', 'true', 'a new time: offer the message');
select is(pg_temp.save('{"start_time":"15:00","place":"clubhouse"}', pg_temp.v('clay')) ->> 'changed', 'true', 'a new place too');
select is(pg_temp.save('{"seats":"2"}', pg_temp.v('clay')) - 'ok', '{"problem":"taken","taken":3}'::jsonb, 'seats can''t go below the people going');
select is(pg_temp.problem('{"age_band":"adults"}', pg_temp.v('clay')), 'children', 'can''t become adults-only while a child is coming');
select is(pg_temp.save('{}', pg_temp.v('clay')) ->> 'ok', 'true', 'back to how it was');

-- ---------- At most 10 upcoming ----------
select ok(bool_and((pg_temp.save(jsonb_build_object('name', 'More ' || i)) ->> 'ok')::boolean), 'up to 10') from generate_series(4, 10) i;
select is(pg_temp.problem('{}'), 'limit', 'the 11th is refused');
select is(jsonb_array_length(public.host_events(pg_temp.biz()) -> 'events'), 10, 'she has 10');

-- ---------- Page paused, tool Off, admin Off ----------
reset role;
update public.business set status = 'paused', status_reason = 'other' where id = pg_temp.biz();
set local role authenticated;
select pg_temp.p(4);
select is(public.event_info(pg_temp.v('clay')), null, 'paused page: not available');
select is(pg_temp.go('camp', 1, 0), 'gone', 'paused page: no new answers');
select pg_temp.p(1);
select is(public.my_events() -> 0 ->> 'state', 'page_off', 'someone going still sees it, marked');
select pg_temp.h();
select is(pg_temp.problem('{}'), 'page', 'paused page: no new event');
select is(jsonb_array_length(public.host_event(pg_temp.v('clay')) -> 'going'), 1, 'she can still see and message who is going');
reset role;
update public.business set status = 'live', status_reason = null where id = pg_temp.biz();
update public.host_tool set enabled = false where profile_id = pg_temp.hid(1) and tool = 'events';
set local role authenticated;
select pg_temp.p(1);
select is(public.event_info(pg_temp.v('clay')), null, '@critical host switch Off: not available, even to someone going');
select is(public.my_events(), '[]'::jsonb, 'host switch Off: no row');
reset role;
update public.host_tool set enabled = true where profile_id = pg_temp.hid(1) and tool = 'events';
select pg_temp.sw('off');
set local role authenticated;
select pg_temp.p(1);
select is(public.event_info(pg_temp.v('clay')), null, '@critical admin Off: not available');
select is(pg_temp.go('clay', 1, 0), 'gone', '@critical admin Off: no answers');
select is(public.my_events(), '[]'::jsonb, '@critical admin Off: no row');
select is(public.my_data_export() -> 'my_events' -> 0 ->> 'event', 'Clay workshop', '@critical admin Off: still in the download');
select pg_temp.h();
select throws_ok($$ select public.host_event(pg_temp.v('clay')) $$, '55000', 'off', '@critical admin Off: no host list');
select throws_ok($$ select public.host_event_cancel(pg_temp.v('clay')) $$, '55000', 'off', '@critical admin Off: no cancelling');
select is(pg_temp.page_events(1), null, '@critical admin Off: nothing on her page');
reset role;
select is((select count(*)::int from public.event where business_id = pg_temp.biz()), 10, 'nothing was deleted');
select pg_temp.sw('on');

-- ---------- Started, over, cancelled ----------
insert into public.event (id, business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, seats) values
  ('13d1e000-0000-0000-0000-000000000001', pg_temp.biz(4), 'Camp now', 'camp', private.india_today() - 1, private.india_today() + 1, '10:00', '12:00', 'home', '5-7', 9),
  ('13d1e000-0000-0000-0000-000000000002', pg_temp.biz(4), 'Long ago', 'event', private.india_today() - 90, private.india_today() - 90, '10:00', '12:00', 'home', '5-7', 9),
  ('13d1e000-0000-0000-0000-000000000003', pg_temp.biz(4), 'Day 89', 'event', private.india_today() - 89, private.india_today() - 89, '10:00', '12:00', 'home', '5-7', 9);
insert into public.event_rsvp (event_id, profile_id, answer, adults, children)
select ('13d1e000-0000-0000-0000-00000000000' || i)::uuid, pg_temp.pid(5), 'going', 1, 2 from generate_series(1, 3) i;
insert into kept values ('now', '13d1e000-0000-0000-0000-000000000001');
set local role authenticated;
select pg_temp.p(4);
select is(pg_temp.go('now', 1, 0), 'started', 'begun: no more answers');
select is(public.event_info('13d1e000-0000-0000-0000-000000000003'), null, 'over: not available');
select pg_temp.p(5);
select is(public.event_rsvp_cancel(pg_temp.v('now')), 'started', 'begun: too late to cancel');
select is(public.event_info('13d1e000-0000-0000-0000-000000000003') ->> 'state', 'over', 'someone who went can still open it');
select is(jsonb_array_length(public.my_events()), 1, 'My activities keeps it until it is over');
select pg_temp.h(4);
select is(public.host_event_save(pg_temp.biz(4), pg_temp.v('now'), pg_temp.form(jsonb_build_object('kind', 'camp', 'start_date', pg_temp.d(-1), 'end_date', pg_temp.d(2), 'start_time', '10:00', 'end_time', '12:00', 'seats', '9'))) ->> 'ok', 'true', 'a running camp can get another day');
select is(pg_temp.problem(jsonb_build_object('kind', 'camp', 'start_date', pg_temp.d(-2), 'end_date', pg_temp.d(2)), pg_temp.v('now'), 4), 'past', 'but not start earlier');
select is((select x ->> 'people' from jsonb_array_elements(public.host_events(pg_temp.biz(4)) -> 'events') x where x ->> 'name' = 'Long ago'), null, 'after 90 days no number, never a made-up 0');
select is(jsonb_array_length(public.host_event('13d1e000-0000-0000-0000-000000000002') -> 'going'), 0, '@critical and no names, even before the nightly job');
select pg_temp.h();
select is(public.host_event_cancel(pg_temp.v('clay')) ->> 'ok', 'true', 'she cancels');
select is(public.host_event_cancel(pg_temp.v('clay')) ->> 'problem', 'over', 'once');
select is(pg_temp.problem('{}', pg_temp.v('clay')), 'over', 'it can''t be brought back');
select is(jsonb_array_length(public.host_event(pg_temp.v('clay')) -> 'going'), 1, 'she still has the list to message');
select ok(pg_temp.page_events(1)::text !~ 'Clay workshop', 'gone from her page');
select pg_temp.p(1);
select is(public.my_events() -> 0 ->> 'state', 'cancelled', 'someone going sees Cancelled');
select is(public.event_info(pg_temp.v('clay')) ->> 'state', 'cancelled', 'and can open it');
select pg_temp.p(3);
select is(public.event_info(pg_temp.v('clay')), null, 'it disappears for everyone else, Interested too');
select is(pg_temp.go('clay', 1, 0), 'gone', 'and takes no answers');

-- ---------- Download, deletion, 90 days ----------
select pg_temp.p(5);
select is(jsonb_array_length(public.my_data_export() -> 'my_events'), 3, '@critical a person''s own answers are in the download');
select is(public.my_data_export() -> 'my_events' -> 0 ->> 'children_n', '2', 'with the number of children');
select pg_temp.h(4);
select ok(public.my_data_export() ->> 'events' ~ 'people_going' and public.my_data_export()::text !~ 'Goer', '@critical a host''s download has headcounts, no names');
reset role;
set local role service_role;
select is(public.system_purge_events(), 1, '@critical day 90: the answers go');
reset role;
select is((select count(*)::int from public.event_rsvp where profile_id = pg_temp.pid(5)), 2, 'day 89 and later stay');
select is((select count(*)::int from public.event where id = '13d1e000-0000-0000-0000-000000000002'), 1, 'the event stays');
set local role authenticated;
select pg_temp.p(5);
select lives_ok($$ select public.account_delete_request() $$, 'a person asks to delete the account');
reset role;
select is((select count(*)::int from public.event_rsvp where profile_id = pg_temp.pid(5)), 0, '@critical their answers go at once');
select is(pg_temp.people('now'), 0, '@critical and the seats are free');
set local role authenticated;
select pg_temp.p(1);
select is(pg_temp.go('camp', 1, 1), 'ok', 'person 1 joins the camp');
select pg_temp.h();
select lives_ok($$ select public.account_delete_request() $$, 'the host asks to delete the account');
reset role;
select is((select count(*)::int from public.event where business_id = pg_temp.biz()), 0, '@critical her events go at once');
select is((select count(*)::int from public.event_rsvp r where not exists (select 1 from public.event e where e.id = r.event_id) or r.profile_id = pg_temp.pid(1)), 0, '@critical with every answer to them');
insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values (pg_temp.v('now'), pg_temp.pid(6), 'going', 1, 0);
delete from auth.users where id = pg_temp.pid(6);
select is(pg_temp.people('now'), 0, '@critical deleting the sign-in itself takes the answer too');
insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values (pg_temp.v('now'), pg_temp.pid(2), 'going', 1, 0);
delete from public.business where id = pg_temp.biz(4);
select is((select count(*)::int from public.event) + (select count(*)::int from public.event_rsvp), 0, '@critical a deleted page takes its events and answers');
select ok(not exists (select 1 from public.audit_log a where a.actor_id in (select pg_temp.pid(i) from generate_series(1, 7) i) and a.action like 'event%'), '@critical no audit row says who went to what');

select * from finish();
rollback;
