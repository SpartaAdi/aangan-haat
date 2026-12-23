-- S13d2 · Competitions with certificates. Run: supabase test db (fresh database).
-- Proves: Off at merge and Off means Off (also straight from the database); a child's name is saved only with child-4 from the
-- person who said Going; never more entries than children; who reads a result (that parent, that host, nobody else); the host
-- can't enter a child or record before the start; every deletion path takes the entry and its result; downloads; what stays put.
-- The start, the 7 days and the 90 days use a fixed clock. Two taps at the same moment are proven with real connections in
-- tests/e2e/s13d2-competitions.spec.ts.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 H host (class page) · 2 H2 other host · 3 M admin · 4 E host of an event page
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('a0000000-0000-0000-0000-0000013d200' || i)::uuid, '9198765027' || lpad(i::text, 2, '0'), now(), 'authenticated', 'authenticated' from generate_series(1, 7) i
union all select ('b0000000-0000-0000-0000-0000013d200' || i)::uuid, '91999000237' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 4) i;
create function pg_temp.pid(i int) returns uuid language sql as $$ select ('a0000000-0000-0000-0000-0000013d200' || i)::uuid $$;
create function pg_temp.hid(i int) returns uuid language sql as $$ select ('b0000000-0000-0000-0000-0000013d200' || i)::uuid $$;
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true); end $$;
create function pg_temp.p(i int) returns void language sql as $$ select pg_temp.as_user(pg_temp.pid(i)) $$;
create function pg_temp.h(i int default 1) returns void language sql as $$ select pg_temp.as_user(pg_temp.hid(i)) $$;
create function pg_temp.nobody() returns void language sql as $$ select set_config('request.jwt.claims', '{"role":"anon"}', true) $$;
create function pg_temp.biz(i int default 1) returns uuid language sql as $$ select ('13d21111-0000-0000-0000-00000000000' || i)::uuid $$;

-- A fixed clock. "Now" is noon on day 0; `at` moves both the moment and India's date.
create temp table base as select private.india_today() as day;
create function pg_temp.d(n int) returns text language sql security definer as $$ select (day + n)::text from pg_temp.base $$;
create function pg_temp.at(n int, t text default '12:00') returns void language plpgsql security definer as $$
declare m timestamptz := (((select day from pg_temp.base) + n)::text || ' ' || t)::timestamp at time zone 'Asia/Kolkata';
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$', m::text);
  execute format('create or replace function private.india_today() returns date language sql stable set search_path = '''' as $f$ select %L::date $f$', (select day from pg_temp.base) + n);
end $$;

create temp table kept (k text primary key, v text);
create function pg_temp.v(p text) returns uuid language sql security definer as $$ select v::uuid from pg_temp.kept where k = p $$;
create function pg_temp.keep(p text, q text) returns text language sql security definer as $$ insert into pg_temp.kept values (p, q) on conflict (k) do update set v = excluded.v returning v $$;
create function pg_temp.form(x jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Drawing competition', 'about', 'Bring your colours.', 'kind', 'event', 'start_date', pg_temp.d(5), 'start_time', '16:00', 'end_time', '18:00',
                            'place', 'clubhouse', 'age_band', '5-7', 'age_band_to', '8-10', 'seats', '', 'price', '', 'competition', 'true') || x $$;
create function pg_temp.save(x jsonb default '{}', e uuid default null, b int default 1) returns jsonb language sql as $$ select public.host_event_save(pg_temp.biz(b), e, pg_temp.form(x)) $$;
create function pg_temp.problem(x jsonb, e uuid default null, b int default 1) returns text language sql as $$ select pg_temp.save(x, e, b) ->> 'problem' $$;
create function pg_temp.go(e text, a int, c int, ans text default 'going') returns text language sql as $$
  select case when (r ->> 'ok')::boolean then 'ok' else concat_ws(' ', r ->> 'problem', r ->> 'left') end from public.event_rsvp_set(pg_temp.v(e), ans, a, c) r $$;
create function pg_temp.enter(e text, child text, version text default 'child-4', loc text default 'en') returns text language sql as $$
  select case when (r ->> 'ok')::boolean then 'ok' else r ->> 'problem' end from public.event_entry_add(pg_temp.v(e), child, version, loc) r $$;
create function pg_temp.entry(e text, child text) returns uuid language sql security definer as $$
  select x.id from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = pg_temp.v(e) and x.child_first_name = child $$;
create function pg_temp.entries(e text) returns text language sql security definer as $$
  select coalesce(string_agg(x.child_first_name || ':' || coalesce(x.result, '-'), ' ' order by x.child_first_name), '') from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = pg_temp.v(e) $$;
create function pg_temp.res(e text, x jsonb) returns jsonb language sql as $$ select public.host_event_results(pg_temp.v(e), x) $$;
create function pg_temp.sw(k text, w text) returns void language sql security definer as $$ update private.app_setting set value = w where key = k $$;
create function pg_temp.mk(e text, b int, n int, kids int default 2) returns void language plpgsql security definer as $$
declare id uuid;
begin
  insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, competition)
  values (pg_temp.biz(b), 'Comp ' || e, 'event', pg_temp.d(n)::date, pg_temp.d(n)::date, '16:00', '18:00', 'clubhouse', '5-7', true) returning event.id into id;
  perform pg_temp.keep(e, id::text);
end $$;
create function pg_temp.page(i int) returns jsonb language sql security definer as $$ select public.public_page((select page_code from public.business where id = pg_temp.biz(i))) $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = pg_temp.hid(1);
update public.profile set full_name = 'Other Host' where id = pg_temp.hid(2);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.hid(3);
update public.profile set full_name = 'Esha Host', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = pg_temp.hid(4);
update public.profile set full_name = 'Goer' || right(id::text, 1) || ' Surname', flat_no = 'A4-7071', tower_id = (select id from public.tower where code = 'A4') where id in (select pg_temp.pid(i) from generate_series(1, 7) i);
insert into public.business (id, owner_id, type, category, category_other, name, location_kind, tower_id, bio, timings_note, host_states_at, status, published_at)
select pg_temp.biz(i), pg_temp.hid(i), ty, 'other', 'Clay', 'Page ' || i, 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', 'Weekends', now(), 'live', now()
  from (values (1, 'class'), (2, 'class'), (4, 'event')) q(i, ty);
insert into public.host_tool (profile_id, tool, enabled) values (pg_temp.hid(1), 'events', true), (pg_temp.hid(2), 'events', true);
select pg_temp.at(0);

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = 'public.event_entry'::regclass), '@critical RLS on event_entry');
select is((select count(*)::int from information_schema.role_table_grants where table_name = 'event_entry' and grantee in ('anon', 'authenticated', 'service_role')), 0, '@critical no direct reads or writes for anyone');
select ok(not has_function_privilege('anon', f, 'execute'), '@critical signed out can''t call ' || f)
  from unnest(array['public.event_entry_add(uuid, text, text, text)', 'public.event_entry_remove(uuid)', 'public.event_certificate(uuid)', 'public.host_event_results(uuid, jsonb)',
                    'public.admin_competitions_set(boolean)', 'public.host_event(uuid)', 'public.my_consents()', 'public.my_data_export()']) f;
select ok(not has_function_privilege('authenticated', f, 'execute'), '@critical nobody calls the helper ' || f)
  from unnest(array['private.competitions_available()', 'private.competitions_on(public.business)', 'private.entry_closes(public.event)']) f;
select is((select value from private.app_setting where key = 'competitions'), 'off', '@critical Off at merge');
select is((select array_agg(column_name::text order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'event_entry'),
  array['agreed_at', 'child_first_name', 'id', 'locale', 'result', 'result_on', 'rsvp_id', 'text_version'], '@critical nothing else is kept: no age, surname, school, marks or remarks');

-- ---------- Off means Off ----------
insert into public.event (id, business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, competition)
values ('13d2e000-0000-0000-0000-000000000001', pg_temp.biz(1), 'Quiet one', 'event', pg_temp.d(3)::date, pg_temp.d(3)::date, '16:00', '18:00', 'clubhouse', '5-7', true);
insert into kept values ('off', '13d2e000-0000-0000-0000-000000000001');
create function pg_temp.silent(why text) returns setof text language plpgsql as $$
begin
  perform pg_temp.p(1);
  return next is(pg_temp.go('off', 1, 2), 'ok', why || ': it is a normal event');
  return next ok(public.event_info(pg_temp.v('off'))::text !~* 'compet|entr|enter', '@critical ' || why || ': the event says nothing of it');
  return next is(pg_temp.enter('off', 'Aarav'), 'gone', '@critical ' || why || ': no entry');
  return next ok(public.my_events()::text !~* 'compet|entr', '@critical ' || why || ': nothing in My activities');
  perform pg_temp.h();
  return next ok(public.host_event(pg_temp.v('off'))::text !~* 'compet|entr', '@critical ' || why || ': nothing on the host''s screen');
  return next is(public.features_all_mine() #>> '{available,competitions}', 'false', '@critical ' || why || ': no tick on the form');
  return next throws_ok($q$ select pg_temp.res('off', '{}') $q$, '55000', 'off', '@critical ' || why || ': no results');
  return next is(pg_temp.save('{"name":"Sent anyway"}') ->> 'ok', 'true', why || ': a form that sends the tick is saved');
  return next ok(pg_temp.page(1)::text !~* 'compet|entr(y|ies)', '@critical ' || why || ': nothing on her page');
end $$;
grant execute on function pg_temp.silent(text) to authenticated;
select pg_temp.sw('events', 'on');
set local role authenticated;
select pg_temp.silent('competitions Off');
reset role;
select is((select count(*)::int from public.event where name like 'Sent anyway%' and competition), 0, '@critical … as a normal event');
delete from public.event where name like 'Sent anyway%';
select pg_temp.sw('competitions', 'on');
select pg_temp.sw('events', 'off');
set local role authenticated;
select pg_temp.p(1);
select is(public.event_info(pg_temp.v('off')), null, '@critical Events Off: not even the event');
select is(pg_temp.enter('off', 'Aarav'), 'gone', '@critical Events Off, Competitions On: still no entry');
select pg_temp.h();
select is(public.features_all_mine() #>> '{available,competitions}', 'false', '@critical Competitions works only with Events');
select throws_ok($$ select public.admin_competitions_set(true) $$, '42501', 'admin only', '@critical only an admin flips the switch');
reset role;
select pg_temp.sw('events', 'on');
select pg_temp.sw('competitions', 'off');
set local role authenticated;
select pg_temp.h(3);
select is(public.admin_events() ->> 'competitions', 'false', 'the admin sees Off');
select lives_ok($$ select public.admin_competitions_set(true) $$, 'the admin turns it on');
select is(public.admin_events() ->> 'competitions', 'true', 'and On');
reset role;
select ok(exists (select 1 from public.audit_log where action = 'settings.competitions' and actor_id = pg_temp.hid(3)), 'the switch is in the audit log');
update public.host_tool set enabled = false where profile_id = pg_temp.hid(1) and tool = 'events';
set local role authenticated;
select pg_temp.p(1);
select is(pg_temp.enter('off', 'Aarav'), 'gone', '@critical her own Events tool Off: no entry');
reset role;
update public.host_tool set enabled = true where profile_id = pg_temp.hid(1) and tool = 'events';

-- ---------- The tick ----------
set local role authenticated;
select pg_temp.h();
select is(pg_temp.problem('{"kind":"workshop"}'), 'competition', 'a workshop can''t be a competition');
select is(pg_temp.problem(jsonb_build_object('kind', 'camp', 'end_date', pg_temp.d(6))), 'competition', 'nor a camp');
select is(pg_temp.problem('{"age_band":"adults"}'), 'competition', 'nor an adults-only event');
select ok(pg_temp.keep('draw', pg_temp.save() ->> 'id') is not null, 'an Event children can come to can');
reset role;
select throws_ok(format($$ insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, competition) values (%L, 'x', 'workshop', '2027-05-01', '2027-05-01', '10:00', '12:00', 'home', '5-7', true) $$, pg_temp.biz()), '23514', null, 'the table itself refuses a workshop');
set local role authenticated;
select pg_temp.h();
select is(pg_temp.save('{"competition":"false"}', pg_temp.v('draw')) ->> 'ok', 'true', 'before anyone enters she can take the tick off');
select ok(not public.host_event(pg_temp.v('draw')) ?| array['competition', 'can_enter', 'enter_until'], 'and it is a normal event');
select is(pg_temp.save('{}', pg_temp.v('draw')) ->> 'ok', 'true', 'and put it back');
select is((public.host_event_save(pg_temp.biz(), pg_temp.v('draw'), pg_temp.form() - 'competition')) ->> 'ok', 'true', 'the old app sends no tick at all');
select is(public.host_event(pg_temp.v('draw')) ->> 'competition', 'true', '… and it stays a competition');

-- ---------- Entering a child ----------
select is(pg_temp.enter('draw', 'Aarav'), 'not_going', '@critical the host can''t enter a child');
select is(pg_temp.go('draw', 1, 1), 'own', '@critical and can''t say Going to her own event');
select pg_temp.p(1);
select is(pg_temp.enter('draw', 'Aarav'), 'not_going', '@critical not without an answer');
select is(pg_temp.go('draw', 0, 0, 'interested'), 'ok', 'Interested');
select is(pg_temp.enter('draw', 'Aarav'), 'not_going', '@critical not while only Interested');
select is(pg_temp.go('draw', 1, 0), 'ok', 'Going without a child');
select is(pg_temp.enter('draw', 'Aarav'), 'count', '@critical no children coming, no entry');
select is(pg_temp.go('draw', 1, 2), 'ok', 'Going with 2 children');
select is(pg_temp.enter('draw', 'Aarav', v), 'consent', '@critical refused without child-4: ' || coalesce(v, 'nothing')) from unnest(array[null, '', 'child-1', 'child-2', 'child-3', 'child-5']) v;
select is(pg_temp.enter('draw', 'Aarav', 'child-4', 'fr'), 'consent', '@critical and without a language');
select is(pg_temp.enter('draw', c), 'child', 'not a first name: ' || coalesce(c, 'nothing')) from unnest(array[null, '', '   ', 'Aarav 9876501234', 'Aarav2', 'B2-1187', repeat('a', 31)]) c;
select is(pg_temp.entries('draw'), '', '@critical after all of that nothing is saved');
select is(pg_temp.enter('draw', ' Aarav '), 'ok', 'entered, with the yes');
select is(pg_temp.enter('draw', 'aarav'), 'twice', 'one entry per child, whatever the capitals');
select is(pg_temp.enter('draw', 'Zoya', 'child-4', 'hi'), 'ok', 'the second child, in Hindi');
select is(pg_temp.enter('draw', 'Kabir'), 'count', '@critical never more than the children coming');
select is(pg_temp.go('draw', 1, 1), 'entries 2', '@critical the number can''t go below the entries');
select is(pg_temp.go('draw', 2, 3), 'ok', 'it can go up');
select is(pg_temp.go('draw', 1, 2), 'ok', 'and back');
reset role;
select is((select array_agg(child_first_name || ' ' || text_version || ' ' || locale || ' ' || coalesce(result, '-') order by child_first_name) from public.event_entry), array['Aarav child-4 en -', 'Zoya child-4 hi -'], '@critical the name, the yes and its language; no result');
select is((select count(*)::int from public.consent where profile_id = pg_temp.pid(1)) + (select count(*)::int from public.progress_consent where profile_id = pg_temp.pid(1)), 0, '@critical no other consent is written or changed');

-- ---------- Who sees it ----------
set local role authenticated;
select pg_temp.p(1);
select is((select jsonb_agg(x - 'id' order by x ->> 'child') from jsonb_array_elements(public.event_info(pg_temp.v('draw')) -> 'entries') x),
  '[{"child":"Aarav","result":null},{"child":"Zoya","result":null}]'::jsonb, 'the parent sees their own');
select is((public.event_info(pg_temp.v('draw')) ->> 'can_enter') || ' ' || (public.event_info(pg_temp.v('draw')) ->> 'enter_until'), 'true ' || pg_temp.d(12), 'and until when');
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')), null, 'no certificate before a result');
select pg_temp.p(2);
select is(pg_temp.go('draw', 1, 1), 'ok', 'person 2 is going too');
select is(public.event_info(pg_temp.v('draw')) -> 'entries', '[]'::jsonb, '@critical another person going sees no entry of others');
select is(pg_temp.enter('draw', 'Ishaan'), 'ok', 'person 2 enters a child');
select pg_temp.h();
select is((select jsonb_agg(jsonb_build_object('n', g ->> 'name', 't', g ->> 'tower', 'c', (select string_agg(x ->> 'child', ',' order by x ->> 'child') from jsonb_array_elements(g -> 'entries') x)) order by g ->> 'name') from jsonb_array_elements(public.host_event(pg_temp.v('draw')) -> 'going') g),
  '[{"n":"Goer1","t":"A4","c":"Aarav,Zoya"},{"n":"Goer2","t":"A4","c":"Ishaan"}]'::jsonb, '@critical the host: the child''s first name beside the parent''s first name and tower');
select ok(public.host_event(pg_temp.v('draw'))::text !~ '7071|1187|Surname' and (select bool_and((select array_agg(k order by k) from jsonb_object_keys(x) k) = array['child', 'id', 'result']) from jsonb_array_elements(public.host_event(pg_temp.v('draw')) -> 'going') g, jsonb_array_elements(g -> 'entries') x),
  '@critical no flat, surname or age');
create function pg_temp.blind(who text) returns setof text language plpgsql as $$
declare a uuid := pg_temp.entry('draw', 'Aarav');
begin
  return next is(public.event_certificate(a), null, '@critical ' || who || ': the certificate isn''t here');
  return next ok(coalesce(public.event_info(pg_temp.v('draw'))::text, '') !~ 'Aarav|Zoya', '@critical ' || who || ': no name on the event');
  return next is((select count(*)::int from jsonb_array_elements(coalesce(public.event_info(pg_temp.v('draw')) -> 'entries', '[]')) x where x ->> 'child' <> 'Ishaan'), 0, '@critical ' || who || ': no result but their own child''s');
  return next throws_ok($q$ select * from public.event_entry $q$, '42501', null, '@critical ' || who || ': no direct read');
  return next throws_ok($q$ select public.host_event(pg_temp.v('draw')) $q$, '42501', 'not yours', '@critical ' || who || ': not the host''s list');
  return next throws_ok($q$ select pg_temp.res('draw', '{}') $q$, '42501', 'not yours', '@critical ' || who || ': can''t record');
  return next ok(coalesce(public.my_data_export()::text, '') || coalesce(public.my_consents()::text, '') !~ 'Aarav|Zoya', '@critical ' || who || ': not in their download or consents');
  return next is(public.event_entry_remove(a), true, who || ': taking back somebody else''s answers the same');
  return next ok(pg_temp.entry('draw', 'Aarav') is not null, '@critical … and removes nothing');
end $$;
grant execute on function pg_temp.blind(text) to authenticated;

-- ---------- Results ----------
select is(pg_temp.res('draw', jsonb_build_object(pg_temp.entry('draw', 'Aarav'), 'first')) ->> 'problem', 'early', '@critical no result before the start');
reset role;
select pg_temp.at(5, '15:59');
set local role authenticated;
select is(pg_temp.res('draw', jsonb_build_object(pg_temp.entry('draw', 'Aarav'), 'first')) ->> 'problem', 'early', '@critical not a minute before');
reset role;
select pg_temp.at(5, '16:00');
set local role authenticated;
select pg_temp.h();
select is(pg_temp.save('{"start_time":"15:30"}', pg_temp.v('draw')) ->> 'ok', 'true', 'before a result is saved she can still correct the start');
select is(pg_temp.save('{}', pg_temp.v('draw')) ->> 'ok', 'true', 'and back');
select is(pg_temp.res('draw', jsonb_build_object(pg_temp.entry('draw', 'Aarav'), 'first', pg_temp.entry('draw', 'Ishaan'), 'first', pg_temp.entry('draw', 'Zoya'), '')),
  '{"ok":true,"changed":false}'::jsonb, 'from the start: two share a place, one stays empty');
select is(pg_temp.entries('draw'), 'Aarav:first Ishaan:first Zoya:-', 'saved');
select throws_ok(format('select pg_temp.res(''draw'', %L)', x), '22023', 'bad results', 'only the four words: ' || x)
  from unnest(array[jsonb_build_object(pg_temp.entry('draw', 'Aarav'), 'winner')::text, '{"Aarav":"first"}', '[]']) x;
select pg_temp.p(1);
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')),
  jsonb_build_object('child', 'Aarav', 'result', 'first', 'event_id', pg_temp.v('draw'), 'event', 'Drawing competition', 'date', pg_temp.d(5), 'host', 'Priya', 'page', 'Page 1'),
  '@critical the certificate has only these fields');
select is(public.event_certificate(pg_temp.entry('draw', 'Ishaan')), null, '@critical not another family''s');
select is((select x ->> 'result' from jsonb_array_elements(public.event_info(pg_temp.v('draw')) -> 'entries') x where x ->> 'child' = 'Aarav'), 'first', 'the event shows it too');
select ok(public.event_info(pg_temp.v('draw'))::text !~ 'Ishaan', '@critical and never another child');
select pg_temp.p(2);
select pg_temp.blind('another person going');
select pg_temp.p(3);
select pg_temp.blind('a neighbour');
select pg_temp.h(2);
select pg_temp.blind('another host');
select pg_temp.h(3);
select pg_temp.blind('the admin');
select ok(public.admin_events()::text !~ 'Aarav|Zoya|Ishaan|entr(y|ies)', '@critical the admin''s list: no name, no number of entries');
select pg_temp.h();
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')), null, '@critical the host doesn''t open certificates');
set local role anon;
select pg_temp.nobody();
select ok(public.event_info(pg_temp.v('draw'))::text !~ 'Aarav|Zoya|Ishaan|entr(y|ies)|enter' and pg_temp.page(1)::text !~ 'Aarav|Zoya|Ishaan|entries|"result', '@critical signed out: no name, no result, no number');
select is(public.event_info(pg_temp.v('draw')) ->> 'competition', 'true', 'only that it is a competition');
select throws_ok($$ select public.event_certificate(gen_random_uuid()) $$, '42501', null, '@critical signed out: no certificate');
select throws_ok($$ select * from public.event_entry $$, '42501', null, '@critical signed out: no direct read');
set local role authenticated;

-- ---------- What stays put ----------
select pg_temp.h();
select is(pg_temp.problem('{"competition":"false"}', pg_temp.v('draw')), 'entered', 'with a child entered the tick stays');
select is(pg_temp.problem('{"kind":"workshop"}', pg_temp.v('draw')), 'entered', 'and the kind');
select is(pg_temp.problem('{"start_time":"15:00"}', pg_temp.v('draw')), 'scored', 'with a result the start stays');
select is(pg_temp.problem(jsonb_build_object('start_date', pg_temp.d(6)), pg_temp.v('draw')), 'scored', 'and the date');
select is(pg_temp.save('{"about":"New words","end_time":"19:00"}', pg_temp.v('draw')) ->> 'ok', 'true', 'the words and the end can still change');
select is(pg_temp.save('{}', pg_temp.v('draw')) ->> 'ok', 'true', 'back');
reset role;
select pg_temp.sw('competitions', 'off');
set local role authenticated;
select is(pg_temp.problem('{"start_time":"15:00"}', pg_temp.v('draw')), 'fixed', 'Off: the same rules, in words that say nothing of competitions');
select is(pg_temp.problem('{"kind":"workshop"}', pg_temp.v('draw')), 'fixed', 'Off: the kind too');
select is(pg_temp.save('{"competition":"false"}', pg_temp.v('draw')) ->> 'ok', 'true', 'Off: other changes are saved');
select pg_temp.p(1);
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')), null, '@critical Off: no certificate');
select ok((public.event_info(pg_temp.v('draw')) - 'name')::text !~ 'Aarav|compet|entr|enter', '@critical Off: the event says nothing');
select is((select string_agg((x ->> 'child') || ' ' || (x ->> 'version') || ' ' || (x ->> 'event') || ' ' || (x ->> 'certificate'), ', ' order by x ->> 'child') from jsonb_array_elements(public.my_consents() -> 'competitions') x),
  'Aarav child-4 Drawing competition false, Zoya child-4 Drawing competition false', '@critical Off: What you agreed to still lists both');
select ok(public.my_data_export() ->> 'my_entries' ~ 'Aarav.*1st place', '@critical Off: still in the parent''s download');
select pg_temp.h();
select ok(public.my_data_export() ->> 'entry_results' ~ 'Aarav.*1st place', '@critical Off: still in the host''s download');
reset role;
select pg_temp.sw('competitions', 'on');
select is((select competition from public.event where id = pg_temp.v('draw')), true, 'Off changed nothing: it is still a competition');
update public.business set status = 'paused', status_reason = 'other' where id = pg_temp.biz();
update public.host_tool set enabled = false where profile_id = pg_temp.hid(1) and tool = 'events';
set local role authenticated;
select pg_temp.p(1);
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')) ->> 'child', 'Aarav', 'her page paused and her tool Off: a certificate stays');
reset role;
update public.host_tool set enabled = true where profile_id = pg_temp.hid(1) and tool = 'events';
set local role authenticated;
select is(pg_temp.enter('draw', 'Kabir'), 'gone', 'paused: no new entry');
select ok(public.event_info(pg_temp.v('draw')) ->> 'can_enter' = 'false' and public.event_info(pg_temp.v('draw')) ->> 'entries' ~ 'Aarav', 'paused: the parent still sees and can take back');

-- ---------- Take back: also paused, Off and after the event ----------
select is(public.event_entry_remove(pg_temp.entry('draw', 'Zoya')), true, '@critical paused page: Take back works');
reset role;
select pg_temp.sw('competitions', 'off');
select pg_temp.sw('events', 'off');
select pg_temp.at(9);
set local role authenticated;
select pg_temp.p(2);
select is(public.event_entry_remove(pg_temp.entry('draw', 'Ishaan')), true, '@critical every switch Off and after the event: Take back works');
select is(public.my_consents() -> 'competitions', '[]'::jsonb, 'and it leaves What you agreed to');
reset role;
select is(pg_temp.entries('draw'), 'Aarav:first', '@critical name, yes and result are gone, and only theirs');
select pg_temp.sw('events', 'on');
select pg_temp.sw('competitions', 'on');
update public.business set status = 'live', status_reason = null where id = pg_temp.biz();
set local role authenticated;

-- ---------- She saves while a parent takes it back ----------
select pg_temp.h();
select is(pg_temp.res('draw', jsonb_build_object(pg_temp.entry('draw', 'Aarav'), 'part', gen_random_uuid(), 'second')), '{"ok":true,"changed":true}'::jsonb, 'an entry taken back is skipped: "The list has changed"');
select is(pg_temp.entries('draw'), 'Aarav:part', 'the rest is saved, and she can correct a place');
select is((public.host_event(pg_temp.v('draw')) ->> 'can_enter') || ' ' || (public.host_event(pg_temp.v('draw')) ->> 'enter_until'), 'true ' || pg_temp.d(12), 'she sees until when a family can still enter a child');
select is(pg_temp.res('draw', jsonb_build_object(pg_temp.entry('draw', 'Aarav'), '')) ->> 'ok', 'true', 'back to Not recorded');
reset role;
select is((select result_on from public.event_entry where child_first_name = 'Aarav'), null, 'then no date either');

-- ---------- 7 days ----------
set local role authenticated;
select pg_temp.p(2);
select is(pg_temp.enter('draw', 'Ishaan'), 'ok', '4 days after: a parent can still say yes');
select is(public.my_events() -> 0 ->> 'state', 'over', 'and it is still in My activities');
select is(public.event_entry_remove(pg_temp.entry('draw', 'Ishaan')), true, 'taken back');
reset role;
select pg_temp.at(12, '17:59');
set local role authenticated;
select is(pg_temp.enter('draw', 'Ishaan'), 'ok', '7 days after the end, a minute before: yes');
reset role;
select pg_temp.at(12, '18:00');
set local role authenticated;
select pg_temp.p(1);
select is(pg_temp.enter('draw', 'Kabir'), 'late', '@critical 7 days are over: no more entries');
select is(public.event_info(pg_temp.v('draw')) ->> 'can_enter', 'false', 'and the event says so');
select is(public.my_events(), '[]'::jsonb, 'and it leaves My activities');
select pg_temp.h();
select is(pg_temp.res('draw', jsonb_build_object(pg_temp.entry('draw', 'Aarav'), 'third', pg_temp.entry('draw', 'Ishaan'), 'part')) ->> 'ok', 'true', 'she can still record and correct');

-- ---------- 90 days ----------
reset role;
select pg_temp.at(94);
set local role authenticated;
select pg_temp.p(1);
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')) ->> 'result', 'third', 'day 89: still there, with the latest result');
reset role;
select pg_temp.at(95);
set local role authenticated;
select is(public.event_certificate(pg_temp.entry('draw', 'Aarav')), null, '@critical day 90: no certificate, even before the nightly job');
select pg_temp.h();
select ok(public.host_event(pg_temp.v('draw'))::text !~ 'Aarav|Ishaan' and coalesce(public.my_data_export() ->> 'entry_results', '') !~ 'Aarav', '@critical day 90: nothing for the host either');
select is(pg_temp.res('draw', '{}') ->> 'problem', 'gone', 'and nothing to record');
reset role;
set local role service_role;
select ok(public.system_purge_events() >= 2, '@critical day 90: the nightly job');
reset role;
select is(pg_temp.entries('draw'), '', '@critical deletes the entries and results with the answers');

-- ---------- Every other way out ----------
select pg_temp.at(0);
select pg_temp.mk(e, b, 2) from (values ('w1', 4), ('w2', 4), ('w3', 4), ('w4', 4), ('w5', 1), ('w6', 4)) q(e, b);
create function pg_temp.in_with(i int, e text) returns text language plpgsql as $$ begin perform pg_temp.p(i); perform pg_temp.go(e, 1, 2); return pg_temp.enter(e, 'Kid' || chr(64 + i)); end $$;
grant execute on function pg_temp.in_with(int, text) to authenticated;
set local role authenticated;
select is(pg_temp.in_with(i, e), 'ok', 'entered in ' || e) from (values (3, 'w1'), (4, 'w1'), (3, 'w2'), (4, 'w3'), (3, 'w5'), (5, 'w4'), (6, 'w6')) q(i, e);
select pg_temp.p(3);
select is(public.event_rsvp_cancel(pg_temp.v('w1')), 'cancelled', 'person 3 cancels Going');
select is(pg_temp.entries('w1'), 'KidD:-', '@critical their entry is gone; another family''s stays');
select is(pg_temp.go('w2', 0, 0, 'interested'), 'ok', 'person 3 changes to Interested');
select is(pg_temp.entries('w2'), '', '@critical that entry is gone too');
select pg_temp.h(4);
select is(public.host_event_cancel(pg_temp.v('w3')) ->> 'ok', 'true', 'the host cancels');
select is(pg_temp.entries('w3'), '', '@critical all entries of that event are gone');
select is(jsonb_array_length(public.host_event(pg_temp.v('w3')) -> 'going'), 1, 'she still has the list to tell people');
select pg_temp.p(5);
select lives_ok($$ select public.account_delete_request() $$, 'a parent asks to delete the account');
select is(pg_temp.entries('w4'), '', '@critical the entry goes at once');
select pg_temp.h(1);
select lives_ok($$ select public.account_delete_request() $$, 'a host asks to delete the account');
select is(pg_temp.entries('w5'), '', '@critical entries to her events go at once');
reset role;
delete from public.business where id = pg_temp.biz(4);
select is((select count(*)::int from public.event_entry), 0, '@critical a deleted page takes the last one');

-- ---------- Logs and alerts ----------
select ok(not exists (select 1 from public.audit_log a where a::text ~ 'Aarav|Zoya|Ishaan|Kid[A-F]|1st place'), '@critical no audit line has a child''s name or a result');
select ok(not exists (select 1 from public.audit_log a where a.actor_id in (select pg_temp.pid(i) from generate_series(1, 7) i) and a.action like 'event%'), '@critical and none says who entered a child');

select * from finish();
rollback;
