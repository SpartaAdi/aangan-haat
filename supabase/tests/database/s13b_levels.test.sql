-- S13b run 1 · Levels and badges. Run: supabase test db (fresh database).
-- Proves: RLS and no direct reads or writes on the 5 new tables; the switch starts Off and Off blocks every save and
-- read, while the parent can still see that data exists and delete it; no level or badge without that parent's own yes
-- for that child and class; the host sees the same word for "no" and "not answered"; nobody else reads anything; Stop,
-- take-back, unlink, leaving + 90 days and account deletion remove it all; attendance badges match the real count and
-- nothing about them is stored; the level list can't lose or reorder a reached level; Undo keeps the old dates.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- H host · H2 other host · M admin · X resident · p1 … p6 parents
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('a0000000-0000-0000-0000-0000013b000' || i)::uuid, '919876501' || '4' || lpad(i::text, 2, '0'), now(), 'authenticated', 'authenticated' from generate_series(1, 6) i
union all select ('b0000000-0000-0000-0000-0000013b000' || i)::uuid, '91999000135' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 4) i;
create function pg_temp.pid(i int) returns uuid language sql as $$ select ('a0000000-0000-0000-0000-0000013b000' || i)::uuid $$;
create function pg_temp.hid(i int) returns uuid language sql as $$ select ('b0000000-0000-0000-0000-0000013b000' || i)::uuid $$; -- 1 H · 2 H2 · 3 M · 4 X
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true); end $$;
create function pg_temp.p(i int) returns void language sql as $$ select pg_temp.as_user(pg_temp.pid(i)) $$;
create function pg_temp.h(i int default 1) returns void language sql as $$ select pg_temp.as_user(pg_temp.hid(i)) $$;
create temp table t (k text primary key, v text) on commit drop;
create function pg_temp.v(key text) returns text language sql security definer as $$ select v from t where k = key $$;
create function pg_temp.d(n int) returns date language sql security definer as $$ select private.india_today() + n $$;
create function pg_temp.biz() returns uuid language sql as $$ select '13b11111-0000-0000-0000-000000000001'::uuid $$;
create function pg_temp.b(i int default 1) returns uuid language sql as $$ select ('13bb0000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.sid(i int) returns uuid language sql as $$ select ('13b50000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.eid(i int) returns uuid language sql as $$ select ('13be0000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.lid(n text) returns uuid language sql security definer as $$ select l.id from public.batch_level l where l.batch_id = pg_temp.b(1) and l.name = n $$;
-- Rows kept under one enrolment: yes / levels / badges.
create function pg_temp.kept(i int) returns text language sql security definer as $$
  select (select count(*) from public.progress_consent where enrollment_id = pg_temp.eid(i)) || '/' || (select count(*) from public.student_level where enrollment_id = pg_temp.eid(i))
      || '/' || (select count(*) from public.student_badge where enrollment_id = pg_temp.eid(i)) $$;
create function pg_temp.link(i int) returns text language sql as $$
  select s ->> 'link' from jsonb_array_elements(public.host_levels(pg_temp.b(1)) -> 'students') s where s ->> 'id' = pg_temp.eid(i)::text $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

update public.profile set full_name = 'Priya Sharma' where id = pg_temp.hid(1);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.hid(3);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at)
values (pg_temp.biz(), pg_temp.hid(1), 'class', 'dance', 'Priya''s Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now(), 'live', now()),
       ('13b22222-0000-0000-0000-000000000002', pg_temp.hid(2), 'class', 'art_craft', 'Anil''s Art', 'tower', (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now(), 'live', now());
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values (pg_temp.b(1), pg_temp.biz(), 'Juniors', '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 30, 1500, 'monthly'),
       (pg_temp.b(2), pg_temp.biz(), 'Seniors', '{1,3}', '18:30', '19:30', '8-10', 30, 1500, 'monthly');
-- 1 Aarav · 2 Myra · 3 not linked · 4 the host's own child · 5 an adult student · 6 on a trial · 7 Aarav again, in the second class
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  (pg_temp.sid(1), pg_temp.biz(), '9876501401', 'Neha', 'Aarav', '5-7', pg_temp.pid(1), 'parent_confirmed'),
  (pg_temp.sid(2), pg_temp.biz(), '9876501402', 'Ravi', 'Myra', '5-7', pg_temp.pid(2), 'parent_confirmed'),
  (pg_temp.sid(3), pg_temp.biz(), '9876501403', 'Asha', 'Kabir', '5-7', null, 'host_only'),
  (pg_temp.sid(4), pg_temp.biz(), '9990001351', 'Priya', 'Tara', '5-7', pg_temp.hid(1), 'parent_confirmed'),
  (pg_temp.sid(5), pg_temp.biz(), '9876501405', 'Meena', null, 'adults', pg_temp.pid(5), 'parent_confirmed'),
  (pg_temp.sid(6), pg_temp.biz(), '9876501406', 'Dev', 'Ira', '5-7', pg_temp.pid(6), 'parent_confirmed');
insert into public.enrollment (id, batch_id, student_id, joined_on, status)
select pg_temp.eid(i), pg_temp.b(1), pg_temp.sid(i), pg_temp.d(-200), case when i = 6 then 'trial' else 'active' end from generate_series(1, 6) i;
insert into public.enrollment (id, batch_id, student_id, joined_on) values (pg_temp.eid(7), pg_temp.b(2), pg_temp.sid(1), pg_temp.d(-200));

-- ---------- Shape and RLS ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.progress_consent'::regclass, 'public.batch_level'::regclass, 'public.student_level'::regclass,
  'public.student_badge'::regclass, 'public.tool_offer'::regclass)), '@critical RLS on all five new tables');
select is((select count(*)::int from information_schema.role_table_grants where table_name in ('progress_consent', 'batch_level', 'student_level', 'student_badge', 'tool_offer')
  and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')), 0, '@critical no direct reads or writes for anyone');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname ~ 'progress|level|student_badge|tool_offer' and has_function_privilege('anon', p.oid, 'execute')), 0, '@critical logged-out can call none of the new functions');
select is((select array_agg(p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname ~ 'level|progress|attended|badge' and has_function_privilege('authenticated', p.oid, 'execute')), null, 'the helpers are private');

-- ---------- Off means off ----------
select is((select value from private.app_setting where key = 'levels_badges'), 'off', '@critical the switch starts Off');
-- Even with the host's own switch already On in the database.
insert into public.host_tool (profile_id, tool, enabled) values (pg_temp.hid(1), 'levels_badges', true);
set local role authenticated;
select pg_temp.h(1);
select throws_ok($$ select public.host_tool_set('levels_badges', true) $$, '42501', 'not available', '@critical Off: a host can''t turn the tool on');
select is(public.features_all_mine() #>> '{tools,levels_badges}', 'false', '@critical Off: the tool reads as Off');
select is(public.features_all_mine() #>> '{available,levels_badges}', 'false', 'Off: More tools has no switch for it');
select is(public.host_levels(pg_temp.b()), null, '@critical Off: nothing for the host');
select is(public.host_levels_state(pg_temp.b()), '{"on": false, "offer": false}'::jsonb, '@critical Off: no row, no offer');
select throws_ok($$ select public.host_levels_save(pg_temp.b(), '[{"name":"Level 1"}]') $$, '55000', 'off', '@critical Off: no level list saved');
select throws_ok($$ select public.student_badge_set(pg_temp.eid(1), 'stage', true) $$, '55000', 'off', '@critical Off: no badge saved');
select throws_ok($$ select public.student_level_set(pg_temp.eid(1), gen_random_uuid()) $$, '55000', 'off', '@critical Off: no level saved');
select pg_temp.p(1);
select is(public.progress_row(pg_temp.eid(1)), null, '@critical Off: no row for the parent');
select is(public.my_progress(pg_temp.eid(1)), null, '@critical Off: no screen');
select is(public.progress_agree(pg_temp.eid(1), 'child-3', 'en'), false, '@critical Off: a direct call can''t save a yes');
select is(pg_temp.kept(1), '0/0/0', '… and nothing was saved');

-- ---------- The admin switch ----------
select pg_temp.h(1);
select throws_ok($$ select public.admin_levels_set(true) $$, '42501', 'admin only', '@critical a host can''t touch the switch');
select throws_ok($$ select public.admin_levels() $$, '42501', 'admin only', '… or read it');
select pg_temp.h(3);
select is(public.admin_levels(), false, 'admin reads Off');
select lives_ok($$ select public.admin_levels_set(true) $$, 'admin turns it On');
reset role;
select is((select action || ':' || reason from public.audit_log order by id desc limit 1), 'settings.levels_badges:on', 'in the audit log');
update public.host_tool set enabled = false where profile_id = pg_temp.hid(1);
set local role authenticated;
select pg_temp.p(1);
select is(public.progress_agree(pg_temp.eid(1), 'child-3', 'en'), false, '@critical the host''s own switch Off: no yes saved either');
select pg_temp.h(1);
select lives_ok($$ select public.host_tool_set('levels_badges', true) $$, 'the host turns the tool on');
select is(public.features_all_mine() #>> '{tools,levels_badges}', 'true', 'On');
select pg_temp.h(4);
select throws_ok($$ select public.host_tool_set('levels_badges', true) $$, '42501', null, 'not for someone with no page');

-- ---------- The level list ----------
select pg_temp.h(1);
select is(public.host_levels_save(pg_temp.b(), '[{"name":"Level 1","meaning":"First steps"},{"name":"Level 2","meaning":"Short dance"},{"name":"Level 3"}]'), '{"ok": true}'::jsonb, 'three levels saved');
select is(public.host_levels_save(pg_temp.b(), (select jsonb_agg(jsonb_build_object('name', 'L' || i)) from generate_series(1, 11) i)) ->> 'problem', 'many', 'ten at most');
select is(public.host_levels_save(pg_temp.b(), '[{"name":"1234567890123456789012345678901"}]') ->> 'problem', 'name', '30 letters at most');
select is(public.host_levels_save(pg_temp.b(), '[{"name":"  "}]') ->> 'problem', 'name', 'no empty name');
select is(public.host_levels_save(pg_temp.b(), '[{"name":"A"},{"name":"a "}]') ->> 'problem', 'twice', 'no name twice');
select is(public.host_levels_save(pg_temp.b(), jsonb_build_array(jsonb_build_object('name', 'A', 'meaning', repeat('x', 101)))) ->> 'problem', 'meaning', '100 letters at most');
select is(public.host_levels_save(pg_temp.b(), '[{"id":"13b00000-0000-0000-0000-000000000009","name":"A"}]') ->> 'problem', 'changed', 'only this class''s levels');
select pg_temp.h(2);
select throws_ok($$ select public.host_levels_save(pg_temp.b(), '[]') $$, '42501', null, '@critical another host can''t change the list');
select throws_ok($$ select public.host_levels(pg_temp.b()) $$, '42501', null, '@critical … or read it');
select throws_ok($$ select public.host_levels_state(pg_temp.b()) $$, '42501', null, '… or its state');

-- ---------- No level or badge without that parent's yes ----------
select pg_temp.h(1);
select is(pg_temp.link(1), 'waiting', 'linked, no answer: waiting');
select is(pg_temp.link(3), 'invite', 'not linked: invite');
select is(pg_temp.link(4), 'own', 'the host''s own child');
select is(pg_temp.link(6), null, 'a trial student isn''t in the list');
select throws_ok($$ select public.student_level_set(pg_temp.eid(1), pg_temp.lid('Level 2')) $$, '55000', 'waiting', '@critical no answer: no level');
select throws_ok($$ select public.student_badge_set(pg_temp.eid(1), 'stage', true) $$, '55000', 'waiting', '@critical no answer: no badge');
select throws_ok($$ select public.student_level_set(pg_temp.eid(3), pg_temp.lid('Level 2')) $$, '55000', 'waiting', '@critical not linked: no level');
select is(public.progress_agree(pg_temp.eid(1), 'child-3', 'en'), false, '@critical the host can''t say yes for a parent');
select is(public.progress_agree(pg_temp.eid(3), 'child-3', 'en'), false, '@critical … nor for an unlinked student');
select is(public.progress_agree(pg_temp.eid(4), 'child-3', 'en'), false, '@critical … nor for her own child on her own page');
select is(public.progress_row(pg_temp.eid(4)), null, '… and sees no row for it');
select throws_ok($$ select public.student_level_set(pg_temp.eid(4), pg_temp.lid('Level 2')) $$, '55000', 'waiting', '@critical … so no level there');
select throws_ok(format($$ insert into public.student_level values (%L, %L, current_date) $$, pg_temp.eid(1), pg_temp.lid('Level 2')), '42501', null, '@critical no direct write');
reset role;
select throws_ok(format($$ insert into public.student_level values (%L, %L, current_date) $$, pg_temp.eid(1), pg_temp.lid('Level 2')), '23503', null, '@critical the database itself refuses a level without a yes');
select throws_ok(format($$ insert into public.student_badge values (%L, 'stage', current_date) $$, pg_temp.eid(1)), '23503', null, '@critical … and a badge');
set local role authenticated;
select pg_temp.p(2);
select is(public.progress_agree(pg_temp.eid(1), 'child-3', 'en'), false, '@critical another parent can''t say yes for Aarav');
select pg_temp.p(6);
select is(public.progress_agree(pg_temp.eid(6), 'child-3', 'en'), false, 'on a trial: not yet');
select pg_temp.p(1);
select is(public.progress_row(pg_temp.eid(1)), '{"child": "Aarav", "adult": false}'::jsonb, 'the parent has the row');
select is(public.my_progress(pg_temp.eid(1)) ->> 'state', 'ask', 'the screen asks');
select throws_ok($$ select public.progress_agree(pg_temp.eid(1), 'child-2', 'en') $$, '22023', null, 'only the child-3 sentence');
select throws_ok($$ select public.progress_agree(pg_temp.eid(1), 'progress-self-1', 'en') $$, '22023', null, '… not the adult one');
reset role;
insert into t select 'consents', count(*)::text from public.consent;
set local role authenticated;
select pg_temp.p(1);
select is(public.progress_agree(pg_temp.eid(1), 'child-3', 'hi'), true, 'the parent says yes');
select is(public.progress_agree(pg_temp.eid(1), 'child-3', 'hi'), true, 'a double tap is one yes');
reset role;
select is((select text_version || ':' || locale from public.progress_consent where enrollment_id = pg_temp.eid(1)), 'child-3:hi', 'kept with its words and language');
select is((select count(*)::text from public.consent), pg_temp.v('consents'), '@critical public.consent is untouched');
set local role authenticated;
select pg_temp.h(1);
select is(pg_temp.link(1), 'ok', 'the host can record now');
select lives_ok($$ select public.student_level_set(pg_temp.eid(1), pg_temp.lid('Level 2')) $$, 'Level 2');
select lives_ok($$ select public.student_badge_set(pg_temp.eid(1), 'stage', true) $$, 'Performed on stage');
select throws_ok($$ select public.student_badge_set(pg_temp.eid(1), 'best', true) $$, '22023', null, '@critical only the three plain facts');
select throws_ok($$ select public.student_level_set(pg_temp.eid(7), pg_temp.lid('Level 2')) $$, '55000', 'waiting', '@critical the same child in another class: needs its own yes');
select is(pg_temp.kept(1), '1/1/1', 'one yes, one level (no made-up date for Level 1), one badge');

-- ---------- Who can read ----------
select pg_temp.p(1);
select is(public.my_progress(pg_temp.eid(1)) #>> '{levels,0,name}', 'Level 2', 'the parent sees Level 2');
select is((public.my_progress(pg_temp.eid(1)) #>> '{levels,0,on}')::date, pg_temp.d(0), '… with today''s date');
select is(public.my_progress(pg_temp.eid(1)) #>> '{badges,0,badge}', 'stage', '… and the badge');
select ok(public.my_progress(pg_temp.eid(1))::text !~ 'Myra|Kabir|Tara', '@critical no other child''s name');
select pg_temp.p(2);
select is(public.my_progress(pg_temp.eid(1)), null, '@critical another parent in the class: nothing');
select is(public.progress_row(pg_temp.eid(1)), null, '@critical … no row');
select throws_ok($$ select public.host_levels(pg_temp.b()) $$, '42501', null, '@critical … not the host''s list');
select throws_ok($$ select * from public.student_level $$, '42501', null, '@critical … no table');
select pg_temp.h(4);
select is(public.my_progress(pg_temp.eid(1)), null, '@critical a resident: nothing');
select pg_temp.h(2);
select throws_ok($$ select public.host_levels(pg_temp.b()) $$, '42501', null, '@critical another host: nothing');
select throws_ok($$ select public.student_level_set(pg_temp.eid(1), null) $$, '42501', null, '@critical … and can''t write');
select pg_temp.h(3);
select is(public.my_progress(pg_temp.eid(1)), null, '@critical an admin: nothing');
select throws_ok($$ select public.host_levels(pg_temp.b()) $$, '42501', null, '@critical … not the host''s list');
select throws_ok($$ select * from public.progress_consent $$, '42501', null, '@critical … no table, so not who said yes');
select throws_ok($$ select * from public.student_badge $$, '42501', null, '@critical … nor badges');
reset role; set local role anon;
select throws_ok($$ select * from public.progress_consent $$, '42501', null, '@critical logged-out: no table');
select throws_ok($$ select public.my_progress(pg_temp.eid(1)) $$, '42501', null, '@critical … no function');
reset role;

-- ---------- Up, down, Undo ----------
update public.progress_consent set agreed_at = now() - interval '40 days' where enrollment_id = pg_temp.eid(1);
update public.student_level set reached_on = pg_temp.d(-20) where enrollment_id = pg_temp.eid(1);
set local role authenticated;
select pg_temp.h(1);
create temp table u (k text, was jsonb) on commit drop;
insert into u select 'up', public.student_level_set(pg_temp.eid(1), pg_temp.lid('Level 3'));
select is(pg_temp.kept(1), '1/2/1', 'Level 3 on top of Level 2');
insert into u select 'down', public.student_level_set(pg_temp.eid(1), pg_temp.lid('Level 1'));
reset role;
select is((select string_agg(l.name, ',') from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = pg_temp.eid(1)), 'Level 1', 'moving down removes the higher ones');
set local role authenticated;
select pg_temp.h(1);
select lives_ok($$ select public.student_progress_undo(pg_temp.eid(1), (select was from u where k = 'down')) $$, 'Undo');
reset role;
select is((select string_agg(l.name || ':' || (k.reached_on - pg_temp.d(0)), ',' order by l.sort) from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = pg_temp.eid(1)),
  'Level 2:-20,Level 3:0', 'Undo puts back the exact old dates');
set local role authenticated;
select pg_temp.h(1);
select throws_ok(format($$ select public.student_progress_undo(pg_temp.eid(1), '{"levels":[{"id":"%s","on":"2020-01-01"}],"badges":[]}') $$, pg_temp.lid('Level 1')), '22023', 'bad date', 'no date before the parent''s yes');
select throws_ok(format($$ select public.student_progress_undo(pg_temp.eid(1), '{"levels":[{"id":"%s","on":"2999-01-01"}],"badges":[]}') $$, pg_temp.lid('Level 1')), '22023', 'bad date', '… or in the future');

-- A reached level: reworded yes, removed or reordered no.
create function pg_temp.lv(n text, as_name text default null) returns jsonb language sql as $$ select jsonb_build_object('id', pg_temp.lid(n), 'name', coalesce(as_name, n)) $$;
select is(public.host_levels_save(pg_temp.b(), jsonb_build_array(pg_temp.lv('Level 1'), pg_temp.lv('Level 3'))) ->> 'problem', 'reached', 'a reached level can''t be removed');
select is(public.host_levels_save(pg_temp.b(), jsonb_build_array(pg_temp.lv('Level 1'), pg_temp.lv('Level 3'), pg_temp.lv('Level 2'))) ->> 'problem', 'order', '… or swapped');
select is(public.host_levels_save(pg_temp.b(), jsonb_build_array('{"name":"Start"}'::jsonb, pg_temp.lv('Level 2', 'Second'), pg_temp.lv('Level 3'))), '{"ok": true}'::jsonb, 'reword one, drop an unreached one, add one');
select pg_temp.p(1);
select is(public.my_progress(pg_temp.eid(1)) #>> '{levels,1,name}', 'Second', 'the parent sees the new words');
select pg_temp.h(1);
select is(jsonb_array_length(public.host_levels(pg_temp.b(2)) -> 'others'), 1, 'copy from another of her classes');

-- ---------- Attendance badges: the real count, never stored ----------
reset role;
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
select pg_temp.b(1), pg_temp.eid(1), pg_temp.sid(1), pg_temp.d(-n), 'present' from generate_series(1, 9) n;
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values
  (pg_temp.b(1), pg_temp.eid(1), pg_temp.sid(1), pg_temp.d(-10), 'absent'), (pg_temp.b(1), pg_temp.eid(2), pg_temp.sid(2), pg_temp.d(-1), 'present');
set local role authenticated; select pg_temp.p(1);
select is(public.my_progress(pg_temp.eid(1)) -> 'attended', '[]'::jsonb, '9 classes: no badge, and no hint');
reset role;
insert into t select 'rows', (select count(*) from public.student_badge)::text;
insert into public.batch_extra_slot (id, batch_id, session_date, start_time, end_time) values ('13b70000-0000-0000-0000-000000000001', pg_temp.b(1), pg_temp.d(-1), '18:00', '19:00');
insert into public.attendance_extra (slot_id, batch_id, enrollment_id, student_id, session_date, status) values ('13b70000-0000-0000-0000-000000000001', pg_temp.b(1), pg_temp.eid(1), pg_temp.sid(1), pg_temp.d(-1), 'present');
select is((select count(*)::int from private.attendance_all a where a.enrollment_id = pg_temp.eid(1) and a.status = 'present'), 10, 'a second class counts');
set local role authenticated; select pg_temp.p(1);
select is(public.my_progress(pg_temp.eid(1)) -> 'attended', jsonb_build_array(jsonb_build_object('n', 10, 'on', pg_temp.d(-1))), '10 classes attended, dated the day it was reached');
select pg_temp.h(1);
select ok(public.host_levels(pg_temp.b())::text !~ 'attended', 'the host''s screen doesn''t show them as badges');
reset role;
select is((select count(*)::text from public.student_badge), pg_temp.v('rows'), 'nothing about them is stored');

-- ---------- An adult student ----------
set local role authenticated; select pg_temp.p(5);
select is(public.progress_row(pg_temp.eid(5)) ->> 'adult', 'true', 'an adult student has the row');
select throws_ok($$ select public.progress_agree(pg_temp.eid(5), 'child-3', 'en') $$, '22023', null, 'not with a parent''s sentence');
select is(public.progress_agree(pg_temp.eid(5), 'progress-self-1', 'en'), true, 'her own yes');

-- ---------- Off again: hidden, kept, still deletable ----------
reset role; update private.app_setting set value = 'off' where key = 'levels_badges';
set local role authenticated; select pg_temp.p(1);
select is(public.my_progress(pg_temp.eid(1)) ->> 'state', 'held', 'Off: the parent sees that something is kept');
select ok(not (public.my_progress(pg_temp.eid(1)) ?| array['levels', 'badges', 'attended']), '@critical … never what');
select is(public.my_consents() #>> '{progress,0,class}', 'Juniors', 'its own line in What you agreed to');
select is(jsonb_array_length(public.my_data_export() -> 'progress'), 4, 'Download my data still has it: 2 levels, 1 badge, 10 classes');
select pg_temp.h(1);
select is(jsonb_array_length(public.my_data_export() -> 'class_levels'), 3, 'the host''s download has her levels');
select is(jsonb_array_length(public.my_data_export() -> 'levels_recorded'), 3, '… and what she recorded');
select is(public.my_data_export() ->> 'progress_agreed', null, '… not who agreed');
select pg_temp.p(2);
select is(public.progress_stop(pg_temp.eid(1)), false, '@critical another parent can''t stop it');
select is(public.my_data_export() ->> 'progress', null, '@critical … nor download it');
select is(pg_temp.kept(1), '1/2/1', 'all still there');

-- ---------- Stop ----------
select pg_temp.p(1);
select is(public.progress_stop(pg_temp.eid(1)), true, '@critical Stop works while the switch is Off');
select is(pg_temp.kept(1), '0/0/0', '@critical yes, levels and badges are gone at once');
reset role;
select is((select count(*)::int from private.attendance_all where enrollment_id = pg_temp.eid(1)), 11, '@critical attendance is untouched');
select is((select status from public.enrollment where id = pg_temp.eid(1)), 'active', '@critical … and the place in the class');
select is((select consent_state from public.student where id = pg_temp.sid(1)), 'parent_confirmed', '@critical … and the child''s details');
select is((select action || ':' || target from public.audit_log order by id desc limit 1), 'progress.stopped:business:' || pg_temp.biz(), 'logged without a name');
update private.app_setting set value = 'on' where key = 'levels_badges';
set local role authenticated; select pg_temp.h(1);
select is(pg_temp.link(1) || pg_temp.link(2), 'waitingwaiting', '@critical stopped and never answered look the same to the host');
select throws_ok($$ select public.student_level_set(pg_temp.eid(1), pg_temp.lid('Second')) $$, '55000', 'waiting', '@critical after Stop: no level');

-- ---------- Every other way out ----------
reset role;
create function pg_temp.fill(i int) returns void language plpgsql security definer as $$
begin
  insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) select e.id, s.parent_profile_id, 'child-3', 'en' from public.enrollment e join public.student s on s.id = e.student_id where e.id = pg_temp.eid(i);
  insert into public.student_level values (pg_temp.eid(i), pg_temp.lid('Second'), pg_temp.d(0));
  insert into public.student_badge values (pg_temp.eid(i), 'project', pg_temp.d(0));
end $$;
select pg_temp.fill(1); select pg_temp.fill(2);
update public.student set parent_profile_id = null where id = pg_temp.sid(2);
select is(pg_temp.kept(2), '0/0/0', '@critical unlinked: gone');
update public.student set parent_profile_id = pg_temp.pid(2) where id = pg_temp.sid(2);
select pg_temp.fill(2);
update public.student set parent_profile_id = pg_temp.pid(3) where id = pg_temp.sid(2);
select is(pg_temp.kept(2), '0/0/0', '@critical linked to someone else: gone');
select pg_temp.fill(2);
delete from auth.users where id = pg_temp.pid(3);
select is(pg_temp.kept(2), '0/0/0', '@critical the parent''s account deleted: gone');
set local role authenticated; select pg_temp.p(1);
select is(public.child_data_withdraw(pg_temp.sid(1), 'en')::text, 'ok', 'details taken back');
reset role;
select is(pg_temp.kept(1), '0/0/0', '@critical … levels and badges too');

-- Leaving: 90 days after leaving THAT class, though still in another one here.
update public.student set parent_profile_id = pg_temp.pid(2), consent_state = 'parent_confirmed' where id = pg_temp.sid(2);
insert into public.enrollment (batch_id, student_id, joined_on) values (pg_temp.b(2), pg_temp.sid(2), pg_temp.d(-200));
select pg_temp.fill(2);
update public.enrollment set status = 'left', left_on = pg_temp.d(-89) where id = pg_temp.eid(2);
select lives_ok($$ select public.system_purge_left_students() $$, 'the nightly job, day 89');
select is(pg_temp.kept(2), '1/1/1', 'day 89: still there');
update public.enrollment set left_on = pg_temp.d(-90) where id = pg_temp.eid(2);
select lives_ok($$ select public.system_purge_left_students() $$, 'day 90');
select is(pg_temp.kept(2), '0/0/0', '@critical 90 days after leaving: gone');
select is((select purged_at from public.student where id = pg_temp.sid(2)), null, '… while the child''s other class goes on');

-- ---------- O2: offered after 4 marked classes, "Not now" twice = for good ----------
delete from public.host_tool where profile_id = pg_temp.hid(1);
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) select pg_temp.b(1), pg_temp.eid(5), pg_temp.sid(5), pg_temp.d(-n), 'absent' from generate_series(1, 3) n;
set local role authenticated; select pg_temp.h(1);
select is(public.host_levels_state(pg_temp.b()) ->> 'offer', 'false', '3 marked classes: not yet');
reset role;
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values (pg_temp.b(1), pg_temp.eid(5), pg_temp.sid(5), pg_temp.d(-4), 'present');
set local role authenticated; select pg_temp.h(1);
select is(public.host_levels_state(pg_temp.b()), '{"on": false, "offer": true}'::jsonb, 'never used, 4+ marked classes: offered');
select is(public.host_levels_state(pg_temp.b(2)) ->> 'offer', 'false', 'a class with no marks: not offered');
select lives_ok($$ select public.tool_offer_dismiss('levels', pg_temp.b()) $$, 'Not now');
select is(public.host_levels_state(pg_temp.b()) ->> 'offer', 'false', 'quiet');
select throws_ok($$ select public.tool_offer_dismiss('levels', '13bb0000-0000-0000-0000-0000000000ff') $$, '42501', null, 'own classes only');
select throws_ok($$ select public.tool_offer_dismiss('other', pg_temp.b()) $$, '22023', null, 'known offers only');
reset role; update public.tool_offer set quiet_until = now() - interval '1 minute';
set local role authenticated; select pg_temp.h(1);
select is(public.host_levels_state(pg_temp.b()) ->> 'offer', 'true', '30 days later: once more');
select lives_ok($$ select public.tool_offer_dismiss('levels', pg_temp.b()) $$, 'Not now again');
reset role;
select is((select dismissed || ':' || coalesce(quiet_until::text, 'never') from public.tool_offer), '2:never', 'for good');

select * from finish();
rollback;
