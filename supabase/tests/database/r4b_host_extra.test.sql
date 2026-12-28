-- R4b · host_extra: the extra tools and their one reminder. Only the owner reads a row, nobody writes one directly; another
-- host, a parent, a neighbour, an admin and a signed-out visitor get nothing; nobody loses a tool they had; a tool whose
-- admin switch is Off is never named; the reminder keeps its rhythm (14 days and 5 days of real use, only after a finished
-- job, never while something waits, 15 days, 30 days, stop; "Don't remind me" is final), and without a reason it says
-- nothing. private.clock() is pinned, so the rhythm is tested to the minute. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a4b00000-0000-0000-0000-0000000000a1', '919990004501', now(), 'authenticated', 'authenticated'),  -- A: class host, here before R4b
  ('b4b00000-0000-0000-0000-0000000000b1', '919990004502', now(), 'authenticated', 'authenticated'),  -- B: another class host, used everything
  ('c4b00000-0000-0000-0000-0000000000c1', '919990004503', now(), 'authenticated', 'authenticated'),  -- C: food
  ('d4b00000-0000-0000-0000-0000000000d1', '919990004504', now(), 'authenticated', 'authenticated'),  -- D: admin
  ('e4b00000-0000-0000-0000-0000000000e1', '919876504505', now(), 'authenticated', 'authenticated'),  -- E: parent
  ('f4b00000-0000-0000-0000-0000000000f1', '919876504506', now(), 'authenticated', 'authenticated'),  -- F: neighbour, no page
  ('a4b00000-0000-0000-0000-0000000000a2', '919990004507', now(), 'authenticated', 'authenticated');  -- S: services
select private.grant_admin_by_phone('919990004504');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.a() returns void language sql as $$ select pg_temp.as_user('a4b00000-0000-0000-0000-0000000000a1') $$;
create function pg_temp.b() returns void language sql as $$ select pg_temp.as_user('b4b00000-0000-0000-0000-0000000000b1') $$;
create function pg_temp.c() returns void language sql as $$ select pg_temp.as_user('c4b00000-0000-0000-0000-0000000000c1') $$;
create function pg_temp.s() returns void language sql as $$ select pg_temp.as_user('a4b00000-0000-0000-0000-0000000000a2') $$;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
insert into t values ('day', private.india_today()::text);
create function pg_temp.d(plus int) returns date language sql stable as $$ select v::date + plus from t where k = 'day' $$;
create function pg_temp.ts(plus int, hhmm text) returns timestamptz language sql stable as $$ select (pg_temp.d(plus) + hhmm::time) at time zone 'Asia/Kolkata' $$;
-- Moves "now" to a day after the release, at a time in India, and lets a host have marked attendance two minutes before.
create function pg_temp.at(plus int, hhmm text) returns void language plpgsql security definer as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$', pg_temp.ts(plus, hhmm)::text);
end $$;
create function pg_temp.work(plus int, hhmm text, who text default 'a') returns void language sql security definer as $$
  insert into public.host_message (business_id, batch_id, kind, body, created_by, created_at)
  select b.id, null, 'custom', 'Hello', b.owner_id, pg_temp.ts(plus, hhmm) from public.business b
   where b.id = case who when 'a' then '4b000000-0000-0000-0000-00000000000a' when 'b' then '4b000000-0000-0000-0000-00000000000b' when 'c' then '4b000000-0000-0000-0000-00000000000c' else '4b000000-0000-0000-0000-00000000000d' end::uuid
$$;
create function pg_temp.first_tool() returns text language sql as $$ select public.host_extra_reminder() -> 'tools' -> 0 ->> 'tool' $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

-- The release: today at 00:00 in India. A, B, C and S were live long before.
update private.app_setting set value = pg_temp.ts(0, '00:00')::text where key = 'extra_tools_since';
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, timings_note)
select v.id::uuid, v.owner::uuid, v.type, v.cat, v.name, 'tower', (select id from public.tower where code = 'B2'), 'A small business at home, every week.', now(), 'Mon to Fri'
  from (values ('4b000000-0000-0000-0000-00000000000a', 'a4b00000-0000-0000-0000-0000000000a1', 'class', 'dance', 'Asha''s Kathak'),
               ('4b000000-0000-0000-0000-00000000000b', 'b4b00000-0000-0000-0000-0000000000b1', 'class', 'art_craft', 'Bela''s Art'),
               ('4b000000-0000-0000-0000-00000000000c', 'c4b00000-0000-0000-0000-0000000000c1', 'food', 'tiffin', 'Charu''s Kitchen'),
               ('4b000000-0000-0000-0000-00000000000d', 'a4b00000-0000-0000-0000-0000000000a2', 'service', 'tailoring', 'Sona''s Stitching')) v(id, owner, type, cat, name);
alter table public.business disable trigger user;
update public.business set status = 'live', published_at = now() - interval '100 days', fssai_no = case when type = 'food' then '12345678901234' end,
       fssai_status = case when type = 'food' then 'checked' else 'none' end where id::text like '4b000000-%';
alter table public.business enable trigger user;

-- ---------- Shape: nobody writes, only the owner reads ----------
select ok((select relrowsecurity from pg_class where oid = 'public.host_extra'::regclass), '@critical RLS on host_extra');
select is((select array_agg(distinct grantee::text || ' ' || privilege_type) from information_schema.role_table_grants
            where table_name = 'host_extra' and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')), array['authenticated SELECT'], '@critical a signed-in person may read, nothing else is granted');
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'host_extra%' and has_function_privilege('anon', p.oid, 'execute')), null, '@critical a signed-out visitor can call none of the functions');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and (p.proname like 'extra\_%' or p.proname = 'pause_offer')
                       and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), '@critical the helpers are private');
select throws_ok($$ insert into public.host_extra (profile_id, tool) values ('a4b00000-0000-0000-0000-0000000000a1', 'Bad Name') $$, '23514', null, 'a tool is a short name');

-- ---------- First read: nothing chosen, nothing used ----------
set local role authenticated;
select pg_temp.a();
select is((select string_agg(k || ':' || (v ->> 'on') || ':' || (v ->> 'new') || ':' || (v ->> 'ask'), ' ' order by k) from jsonb_each(public.host_extras()) e(k, v)),
  'discounts:false:false:true fee_types:false:false:true pause_fee:false:false:true poster:false:false:true second_class:false:false:true special_menu:false:false:true tiffin_list:false:false:true waitlist:false:false:true',
  '@critical eight tools, all Off; Levels, Families and Events are not named while Aangan''s switch is Off');
select is((select count(*)::int from public.host_extra), 0, 'looking stores nothing');

-- ---------- Nobody loses a tool ----------
reset role;
insert into public.host_tool (profile_id, tool, enabled) values ('b4b00000-0000-0000-0000-0000000000b1', 'scheduling', true);
insert into public.profile_feature (profile_id, feature, enabled) values ('b4b00000-0000-0000-0000-0000000000b1', 'poster', false), ('b4b00000-0000-0000-0000-0000000000b1', 'discounts', true);
insert into public.host_offer (profile_id, offer, target, dismissed, quiet_until) values ('c4b00000-0000-0000-0000-0000000000c1', 'waitlist', gen_random_uuid(), 1, now() + interval '20 days');
insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('4b000000-0000-0000-0000-00000000000c', 'Lunch', 1, array[1,2,3,4,5]::smallint[], 300000);
set local role authenticated;
select pg_temp.b();
select is((select string_agg(k, ' ' order by k) from jsonb_each(public.host_extras()) e(k, v) where v ->> 'on' = 'true'), 'discounts pause_fee second_class waitlist',
  'Scheduling On becomes three tools On; Discounts stays On; the poster she had switched Off stays Off');
select is((select string_agg(k, ' ') from jsonb_each(public.host_extras()) e(k, v) where v ->> 'new' = 'true'), null, 'nothing she already had is "New"');
select is((public.host_extras() -> 'poster' ->> 'ask'), 'false', 'a tool she switched Off herself rests first');
select pg_temp.c();
select is((select string_agg(k, ' ' order by k) from jsonb_each(public.host_extras()) e(k, v) where v ->> 'on' = 'true'), 'poster tiffin_list',
  'a kitchen keeps its poster and its tiffin list');
select is((public.host_extras() -> 'waitlist' ->> 'ask'), 'false', 'a "Not now" from before R4b still rests');
select pg_temp.s();
select is((select string_agg(k, ' ') from jsonb_each(public.host_extras()) e(k, v) where v ->> 'on' = 'true'), 'poster', 'a service page keeps its poster');

-- ---------- Only the owner ----------
select pg_temp.a();
select is((select count(*)::int from public.host_extra), 0, '@critical another host sees none of these rows');
select throws_ok($$ insert into public.host_extra (profile_id, tool, is_on) values ('a4b00000-0000-0000-0000-0000000000a1', 'waitlist', true) $$, '42501', null, '@critical no direct insert, not even her own');
select throws_ok($$ update public.host_extra set is_on = false $$, '42501', null, '@critical no direct update');
select throws_ok($$ delete from public.host_extra $$, '42501', null, '@critical no direct delete');
select pg_temp.as_user('e4b00000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from public.host_extra), 0, '@critical a parent sees nothing');
select pg_temp.as_user('f4b00000-0000-0000-0000-0000000000f1');
select is((select count(*)::int from public.host_extra), 0, '@critical a neighbour sees nothing');
select throws_ok($$ select public.host_extra_set('waitlist', true) $$, '42501', 'hosts only', '@critical somebody without a page can''t switch a tool');
select throws_ok($$ select public.host_extra_answer('waitlist', 'not_now') $$, '42501', 'hosts only', '@critical nor answer for one');
select is(public.host_extra_reminder(), null, 'and gets no reminder');
select pg_temp.as_user('d4b00000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.host_extra), 0, '@critical an admin sees nothing');
reset role; set local role anon;
select throws_ok($$ select count(*) from public.host_extra $$, '42501', null, '@critical a signed-out visitor sees nothing');
select throws_ok($$ select public.host_extras() $$, '42501', null, '@critical and can''t ask');

-- ---------- The switch, "New", and the old tables in step ----------
reset role; set local role authenticated;
select pg_temp.a();
select lives_ok($$ select public.host_extra_set('waitlist', true) $$, 'A turns the waitlist On');
select is(public.host_extras() -> 'waitlist', '{"on": true, "new": true, "ask": false}'::jsonb, 'On, and "New"');
select is(public.host_extras() -> 'pause_fee' ->> 'on', 'false', 'the other two that used to share the switch stay Off');
select is((select enabled from public.host_tool where tool = 'scheduling'), true, 'the app before R4b sees Scheduling On');
select lives_ok($$ select public.host_extra_used('waitlist') $$, 'opened once');
select is(public.host_extras() -> 'waitlist' ->> 'new', 'false', '"New" is gone');
select lives_ok($$ select public.host_extra_set('waitlist', false) $$, 'Off again');
select is((select enabled from public.host_tool where tool = 'scheduling'), false, 'and Off in the old table');
select lives_ok($$ select public.host_extra_set('waitlist', true) $$, 'On once more');
select is(public.host_extras() -> 'waitlist' ->> 'new', 'false', 'a tool she knows isn''t "New" again');
select lives_ok($$ select public.host_extra_set('waitlist', false) $$, 'Off');
select throws_ok($$ select public.host_extra_set('Way too odd!', true) $$, '22023', 'bad tool', 'a made-up name is refused');
select throws_ok($$ select public.host_extra_set('reminder', true) $$, '22023', 'bad tool', 'the rhythm isn''t a switch');
select throws_ok($$ select public.host_extra_set(null, true) $$, '22023', 'bad tool', 'no name, no switch');
select throws_ok($$ select public.host_extra_set('waitlist', null) $$, '22023', 'bad tool', 'no value, no switch');
-- One of three Off keeps the other two.
select pg_temp.b();
select lives_ok($$ select public.host_extra_set('second_class', false) $$, 'B hides Second class only');
select is((select string_agg(k, ' ' order by k) from jsonb_each(public.host_extras()) e(k, v) where v ->> 'on' = 'true'), 'discounts pause_fee waitlist', 'Waitlist and Pause a fee stay On');
select is((select enabled from public.host_tool where tool = 'scheduling'), true, 'and the old switch too');
-- The app before R4b switches: host_extra follows.
select lives_ok($$ select public.host_tool_set('scheduling', false) $$, 'the old app turns Scheduling Off');
select is((select string_agg(k, ' ') from jsonb_each(public.host_extras()) e(k, v) where v ->> 'on' = 'true'), 'discounts', 'all three are Off here');
select lives_ok($$ select public.feature_set('poster', true) $$, 'the old app turns the poster On');
select is(public.host_extras() -> 'poster' ->> 'on', 'true', 'On here too');
select lives_ok($$ select public.feature_set('nudge', true) $$, 'the old "Got it" still works');
select is((select count(*)::int from public.host_extra where tool = 'nudge'), 0, 'and is no tool');

-- ---------- An admin switch that is Off: never named, never usable ----------
select throws_ok($$ select public.host_extra_set('levels_badges', true) $$, '42501', 'not available', '@critical Levels can''t be turned on while Aangan''s switch is Off');
select throws_ok($$ select public.host_extra_answer('events', 'not_now') $$, '42501', 'not available', '@critical nor answered');
reset role;
insert into public.host_tool (profile_id, tool, enabled) values ('b4b00000-0000-0000-0000-0000000000b1', 'levels_badges', true), ('b4b00000-0000-0000-0000-0000000000b1', 'events', true);
set local role authenticated;
select pg_temp.b();
select ok(public.host_extras()::text !~ 'levels|famil|event|competition', '@critical a tool with its admin switch Off is never named, even with an old row');
reset role;
update private.app_setting set value = 'on' where key in ('levels_badges', 'families_campaigns');
set local role authenticated;
select pg_temp.b();
select is(public.host_extras() -> 'levels_badges' ->> 'on', 'true', 'with Aangan''s switch On her own switch counts again');
select is(public.host_extras() -> 'families_campaigns' ->> 'on', 'false', 'Families is named, and Off');
select ok(public.host_extras()::text !~ 'event|competition', '@critical Events still isn''t');
select lives_ok($$ select public.host_extra_set('families_campaigns', true) $$, 'B turns Families On');
select is((select enabled from public.host_tool where tool = 'families_campaigns'), true, 'the old table has it');
reset role;
update private.app_setting set value = 'off' where key in ('levels_badges', 'families_campaigns');

-- ---------- The guards of the three tools that were one ----------
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('4b000000-0000-0000-0001-000000000001', '4b000000-0000-0000-0000-00000000000a', 'Beginners', array[1,2,3,4,5,6,7], '16:00', '17:00', '5-7', 2, 1500, 'monthly'),
  ('4b000000-0000-0000-0001-000000000002', '4b000000-0000-0000-0000-00000000000a', 'Seniors', array[1,3], '18:00', '19:00', '11-13', 20, 1500, 'monthly');
insert into public.student (id, business_id, parent_name, parent_phone, child_first_name, age_band) values
  ('4b000000-0000-0000-0002-000000000001', '4b000000-0000-0000-0000-00000000000a', 'Neha', '9876501001', 'Aarav', '5-7'),
  ('4b000000-0000-0000-0002-000000000002', '4b000000-0000-0000-0000-00000000000a', 'Ravi', '9876501002', 'Diya', '5-7'),
  ('4b000000-0000-0000-0002-000000000003', '4b000000-0000-0000-0000-00000000000a', 'Neha', '9876501001', 'Kabir', '11-13');
insert into public.enrollment (id, batch_id, student_id, joined_on, created_at) values
  ('4b000000-0000-0000-0003-000000000001', '4b000000-0000-0000-0001-000000000001', '4b000000-0000-0000-0002-000000000001', private.india_today() - 60, now() - interval '60 days'),
  ('4b000000-0000-0000-0003-000000000002', '4b000000-0000-0000-0001-000000000001', '4b000000-0000-0000-0002-000000000002', private.india_today() - 60, now() - interval '60 days');
insert into t select 'code', page_code from public.business where id = '4b000000-0000-0000-0000-00000000000a';
set local role authenticated;
select pg_temp.a();
select throws_ok(format($$ select public.host_extra_slot_create('4b000000-0000-0000-0001-000000000001', %L, '20:00', '21:00') $$, pg_temp.d(1)), '55000', 'tool off', 'Second class Off: refused');
select lives_ok($$ select public.host_extra_set('waitlist', true) $$, 'the waitlist alone is On');
select throws_ok(format($$ select public.host_extra_slot_create('4b000000-0000-0000-0001-000000000001', %L, '20:00', '21:00') $$, pg_temp.d(1)), '55000', 'tool off', 'still refused: each tool has its own switch');
reset role; set local role anon;
select is(jsonb_array_length(public.waitlist_open((select v from t where k = 'code'))), 1, 'neighbours can join the waitlist of the full batch');
reset role; set local role authenticated;
select pg_temp.a();
select lives_ok($$ select public.host_extra_set('second_class', true) $$, 'Second class On');
select lives_ok($$ select public.host_extra_set('waitlist', false) $$, 'the waitlist Off');
select lives_ok(format($$ select public.host_extra_slot_create('4b000000-0000-0000-0001-000000000001', %L, '20:00', '21:00') $$, pg_temp.d(1)), 'a second class is saved');
reset role; set local role anon;
select is(public.waitlist_open((select v from t where k = 'code')), '[]'::jsonb, 'and nobody can join a waitlist');
reset role;
delete from public.batch_extra_slot where batch_id = '4b000000-0000-0000-0001-000000000001';
delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';
delete from public.host_tool where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';

-- ---------- Reasons: her own records only ----------
set local role authenticated;
select pg_temp.a();
select is(public.host_extra_offer('waitlist', '4b000000-0000-0000-0001-000000000001'), '{"target": "4b000000-0000-0000-0001-000000000001", "batch": "Beginners", "n": 2, "seats": 2}'::jsonb, 'a full batch is a reason');
select is(public.host_extra_offer('waitlist', '4b000000-0000-0000-0001-000000000002'), null, 'a batch with free seats isn''t');
select is(public.host_extra_offer('discounts'), null, 'no two children of one parent: no reason');
select is(public.host_extra_offer('poster'), null, 'nobody opened the page from WhatsApp: no reason');
select is(public.host_extra_offer('levels_badges'), null, '@critical nothing about a tool with its admin switch Off');
reset role;
insert into public.enrollment (id, batch_id, student_id, joined_on) values ('4b000000-0000-0000-0003-000000000003', '4b000000-0000-0000-0001-000000000002', '4b000000-0000-0000-0002-000000000003', private.india_today() - 10);
insert into public.page_open_count (business_id, day, source, n) values ('4b000000-0000-0000-0000-00000000000a', private.india_today(), 'wa', 2);
set local role authenticated;
select pg_temp.a();
select is(public.host_extra_offer('discounts'), '{"target": "4b000000-0000-0000-0003-000000000003", "child": "Kabir", "other": "Aarav"}'::jsonb, 'two children with the same parent are');
select is(public.host_extra_offer('discounts', '4b000000-0000-0000-0003-000000000002'), null, 'not for the child of another parent');
select is(public.host_extra_offer('poster'), null, 'opened twice: not yet');
select pg_temp.b();
select is(public.host_extra_offer('waitlist', '4b000000-0000-0000-0001-000000000001'), null, '@critical another host gets no answer about this batch');
select is(public.host_extra_offer('discounts', '4b000000-0000-0000-0003-000000000003'), null, '@critical nor about this child');
reset role;
update public.page_open_count set n = 3 where business_id = '4b000000-0000-0000-0000-00000000000a';
set local role authenticated;
select pg_temp.a();
select is(public.host_extra_offer('poster') ->> 'n', '3', 'opened three times: a reason');
-- Food: the same person on 5 days in two weeks.
reset role;
delete from public.tiffin_plan where business_id = '4b000000-0000-0000-0000-00000000000c';
delete from public.host_extra where profile_id = 'c4b00000-0000-0000-0000-0000000000c1';
insert into public.food_order (business_id, customer_name, tower_id, pickup_on, created_at) select '4b000000-0000-0000-0000-00000000000c', 'Kapil', 3, private.india_today() - g, now() - interval '40 days' from generate_series(0, 3) g;
insert into public.food_order (business_id, customer_name, tower_id, pickup_on, created_at) values ('4b000000-0000-0000-0000-00000000000c', 'Kapil', 4, private.india_today() - 5, now() - interval '40 days');
set local role authenticated;
select pg_temp.c();
select is(public.host_extra_offer('tiffin_list'), null, 'four days, and a namesake in another tower: no reason');
reset role;
insert into public.food_order (business_id, customer_name, tower_id, pickup_on, created_at) values ('4b000000-0000-0000-0000-00000000000c', ' kapil ', 3, private.india_today() - 13, now() - interval '40 days');
set local role authenticated;
select pg_temp.c();
select is(public.host_extra_offer('tiffin_list'), '{"target": "4b000000-0000-0000-0000-00000000000c", "customer": "kapil", "days": 5}'::jsonb, 'five days in two weeks: a reason, with the name she wrote and the days');
select is(public.host_extra_offer('special_menu') ->> 'target', '4b000000-0000-0000-0000-00000000000c', 'no special menu running: the app may look for a festival');

-- ---------- The regular reminder: when it may speak ----------
reset role;
select pg_temp.work(g, '10:00') from generate_series(0, 3) g; -- 4 days of real use
select pg_temp.at(13, '18:00'); select pg_temp.work(13, '17:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'day 13 after the release: silent, though five days were worked and a batch is full');
reset role; select pg_temp.at(14, '00:30'); select pg_temp.work(14, '00:28');
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', 'day 14: it may ask, and the full batch comes first');
reset role; delete from public.host_message where created_at < pg_temp.ts(2, '00:00');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'only four days of real use: silent');
reset role; select pg_temp.work(g, '10:00') from generate_series(0, 1) g; select pg_temp.at(14, '12:00');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'no job finished in the last ten minutes: silent (she only opened the app)');
reset role; select pg_temp.work(14, '11:58');
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', 'after a finished job it may');
-- Something waits.
reset role;
insert into public.attendance_notice (id, business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to) values
  ('4b000000-0000-0000-0004-000000000001', '4b000000-0000-0000-0000-00000000000a', '4b000000-0000-0000-0001-000000000001', '4b000000-0000-0000-0003-000000000001', '4b000000-0000-0000-0002-000000000001', 'absent', pg_temp.d(15), pg_temp.d(15));
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a parent''s note waits: silent');
reset role; update public.attendance_notice set seen_at = now() where id = '4b000000-0000-0000-0004-000000000001';
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', 'the note was seen: it may ask');
reset role;
insert into public.trial_request (id, business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, age_band)
values ('4b000000-0000-0000-0005-000000000001', '4b000000-0000-0000-0000-00000000000a', '4b000000-0000-0000-0001-000000000002', pg_temp.d(16), '18:00', '19:00', 'e4b00000-0000-0000-0000-0000000000e1', true, 'adults');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a trial waits: silent');
reset role; delete from public.trial_request where id = '4b000000-0000-0000-0005-000000000001';
insert into public.due (business_id, enrollment_id, period, base, amount, parent_said_at) values ('4b000000-0000-0000-0000-00000000000a', '4b000000-0000-0000-0003-000000000001', date_trunc('month', pg_temp.d(0))::date, 1500, 1500, now());
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a parent says they paid: silent');
reset role; delete from public.due where business_id = '4b000000-0000-0000-0000-00000000000a';

-- ---------- 15 days, 30 days, stop ----------
set local role authenticated; select pg_temp.a();
select lives_ok($$ select public.host_extra_answer('waitlist', 'shown', true) $$, 'shown on day 14');
select is(public.host_extra_reminder(), null, 'once shown, it is quiet');
reset role; select pg_temp.at(29, '11:59'); select pg_temp.work(29, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a minute before 15 days are over: quiet');
reset role; select pg_temp.at(29, '12:00');
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', 'after 15 days it may ask again (it was only closed, not answered)');
select lives_ok($$ select public.host_extra_answer('waitlist', 'shown', true), public.host_extra_answer('waitlist', 'not_now', true), public.host_extra_answer('waitlist', 'not_now', true) $$, 'shown, then "Not now", tapped twice');
select is((select no_count::int from public.host_extra where tool = 'reminder'), 1, 'a double tap counts once');
select is(public.host_extra_offer('waitlist', '4b000000-0000-0000-0001-000000000001'), null, 'the same offer on the batch rests too');
reset role; select pg_temp.at(44, '12:00'); select pg_temp.work(44, '11:58');
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', '15 days after the first "Not now"');
select lives_ok($$ select public.host_extra_answer('waitlist', 'shown', true), public.host_extra_answer('waitlist', 'not_now', true) $$, 'a second "Not now" in a row');
reset role; select pg_temp.at(73, '12:00'); select pg_temp.work(73, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'day 29 after the second: quiet');
reset role; select pg_temp.at(74, '12:00'); select pg_temp.work(74, '11:58');
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', '30 days after the second');
select lives_ok($$ select public.host_extra_answer('waitlist', 'shown', true), public.host_extra_answer('waitlist', 'not_now', true) $$, 'a third "Not now"');
reset role; select pg_temp.at(700, '12:00'); select pg_temp.work(700, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'after the third it stops, also two years later');

-- Turn on ends the row of "Not now", and the reminder rests 15 days.
reset role; delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a1'; delete from public.host_tool where profile_id = 'a4b00000-0000-0000-0000-0000000000a1'; select pg_temp.at(100, '12:00'); select pg_temp.work(100, '11:58');
set local role authenticated; select pg_temp.a();
select lives_ok($$ select public.host_extra_answer('waitlist', 'shown', true), public.host_extra_answer('waitlist', 'not_now', true) $$, 'one "Not now"');
reset role; select pg_temp.at(115, '12:00'); select pg_temp.work(115, '11:58');
set local role authenticated; select pg_temp.a();
select lives_ok($$ select public.host_extra_set('waitlist', true) $$, 'then Turn on');
select is((select no_count::int from public.host_extra where tool = 'reminder'), 0, 'the row is broken');
select is(public.host_extra_reminder(), null, 'and the next one is 15 days away');
-- "Not now" on the screen of the job pushes the reminder too.
reset role; delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a1'; delete from public.host_tool where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';
set local role authenticated; select pg_temp.a();
select lives_ok($$ select public.host_extra_answer('discounts', 'not_now') $$, '"Not now" on a student''s card');
select is((select no_count::int from public.host_extra where tool = 'reminder'), 0, 'doesn''t count against the reminder');
select is(public.host_extra_reminder(), null, 'but gives 15 quiet days');

-- ---------- "Don't remind me" is final, everywhere ----------
select lives_ok($$ select public.host_extra_answer('poster', 'never') $$, '"Don''t remind me"');
reset role; select pg_temp.at(2000, '12:00'); select pg_temp.work(2000, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'no reminder, ever');
select is((select string_agg(k, ' ') from jsonb_each(public.host_extras()) e(k, v) where v ->> 'ask' = 'true'), null, 'and no tool may be suggested on any screen');
select is(public.host_extra_offer('waitlist', '4b000000-0000-0000-0001-000000000001'), null, 'not even at a full batch');
select is(public.host_waitlist_state('4b000000-0000-0000-0001-000000000001') ->> 'offer', 'false', 'the old question asks the same rule');
select lives_ok($$ select public.host_extra_set('discounts', true) $$, 'she can still turn one On herself');
reset role; select pg_temp.at(2100, '12:00'); select pg_temp.work(2100, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'and that doesn''t bring the reminder back');

-- ---------- No reason, no reminder ----------
reset role; delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a1'; delete from public.host_tool where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';
update public.batch set capacity = 30 where id = '4b000000-0000-0000-0001-000000000001';
delete from public.page_open_count where business_id = '4b000000-0000-0000-0000-00000000000a';
update public.enrollment set discount_pct = 10, discount_reason = 'Sibling' where id = '4b000000-0000-0000-0003-000000000003';
insert into public.profile_feature (profile_id, feature, enabled) values ('a4b00000-0000-0000-0000-0000000000a1', 'discounts', false) on conflict (profile_id, feature) do update set enabled = false;
select pg_temp.at(20, '12:00'); select pg_temp.work(20, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'nothing fits: nothing is shown');

-- ---------- On, but not used for 30 days ----------
select lives_ok($$ select public.host_extra_set('second_class', true), public.host_extra_used('second_class') $$, 'Second class On and opened');
reset role; select pg_temp.at(49, '11:59'); select pg_temp.work(49, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a minute before 30 days: silent');
reset role; select pg_temp.at(50, '12:00'); select pg_temp.work(50, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), '{"hide": "second_class", "tools": []}'::jsonb, 'after 30 days: one offer to hide it');
select lives_ok($$ select public.host_extra_answer('second_class', 'keep') $$, '"Keep it"');
reset role; select pg_temp.at(500, '12:00'); select pg_temp.work(500, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'it isn''t asked again');
select is(public.host_extras() -> 'second_class' ->> 'on', 'true', 'and it is still On');
reset role; update public.host_extra set quiet_until = null where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';
insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time) values ('4b000000-0000-0000-0001-000000000001', pg_temp.d(480), '20:00', '21:00');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a tool that is really in use is never offered to hide');
reset role; delete from public.batch_extra_slot where batch_id = '4b000000-0000-0000-0001-000000000001';
set local role authenticated; select pg_temp.a();
select lives_ok($$ select public.host_extra_answer('second_class', 'hide') $$, '"Hide it"');
select is(public.host_extras() -> 'second_class', '{"on": false, "new": false, "ask": false}'::jsonb, 'Off, and not suggested again');

-- ---------- Turned Off by hand ----------
reset role; delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a1'; delete from public.host_tool where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';
update public.batch set capacity = 2 where id = '4b000000-0000-0000-0001-000000000001';
select pg_temp.at(600, '12:00'); select pg_temp.work(600, '11:58');
set local role authenticated; select pg_temp.a();
select lives_ok($$ select public.host_extra_set('waitlist', true), public.host_extra_set('waitlist', false) $$, 'On, then Off by hand');
select is(public.host_extra_offer('waitlist'), null, 'it rests 30 days, also at a full batch');
reset role; select pg_temp.at(630, '12:00'); select pg_temp.work(630, '11:58');
set local role authenticated; select pg_temp.a();
select isnt(public.host_extra_offer('waitlist'), null, 'then the moment of need may ask again');
select is(public.host_extra_reminder(), null, 'the regular reminder never does');

-- ---------- New hosts, kitchens, services ----------
reset role; delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a1'; delete from public.host_tool where profile_id = 'a4b00000-0000-0000-0000-0000000000a1';
update public.batch set capacity = 2 where id = '4b000000-0000-0000-0001-000000000001';
alter table public.business disable trigger user;
update public.business set published_at = pg_temp.ts(640, '12:00') where id = '4b000000-0000-0000-0000-00000000000a';
alter table public.business enable trigger user;
select pg_temp.at(654, '11:59'); select pg_temp.work(654, '11:58');
set local role authenticated; select pg_temp.a();
select is(public.host_extra_reminder(), null, 'a new host: the 14 days start at the first live page');
reset role; select pg_temp.at(654, '12:00');
set local role authenticated; select pg_temp.a();
select is(pg_temp.first_tool(), 'waitlist', '14 days later it may ask');
reset role; select pg_temp.work(g, '10:00', 'c'), pg_temp.work(g, '10:00', 'd') from generate_series(0, 5) g; select pg_temp.at(20, '12:00');
select pg_temp.work(20, '11:58', 'c'), pg_temp.work(20, '11:58', 'd');
delete from public.food_order where business_id = '4b000000-0000-0000-0000-00000000000c';
insert into public.food_order (business_id, customer_name, tower_id, pickup_on) select '4b000000-0000-0000-0000-00000000000c', 'Kapil', 3, pg_temp.d(20) - g from generate_series(0, 4) g;
insert into public.page_open_count (business_id, day, source, n) values ('4b000000-0000-0000-0000-00000000000d', private.india_today(), 'wa', 9);
delete from public.host_extra where profile_id = 'a4b00000-0000-0000-0000-0000000000a2';
set local role authenticated; select pg_temp.c();
select is((select jsonb_agg(x ->> 'tool') from jsonb_array_elements(public.host_extra_reminder() -> 'tools') x), '["tiffin_list", "special_menu"]'::jsonb, 'a kitchen: the tiffin list first, then a festival');
select pg_temp.s();
select is(public.host_extra_reminder(), null, 'a service page gets no regular reminder');

-- ---------- Download my data, and deleting the account ----------
reset role; select pg_temp.at(20, '12:00');
delete from public.host_extra where profile_id = 'b4b00000-0000-0000-0000-0000000000b1';
set local role authenticated; select pg_temp.b();
select lives_ok($$ select public.host_extra_set('waitlist', true), public.host_extra_answer('poster', 'not_now'), public.host_extra_answer('poster', 'never') $$, 'B: one On, one "Not now", then "Don''t remind me"');
select is((select string_agg((x ->> 'tool') || ':' || coalesce(x ->> 'on', '-') || ':' || (x ->> 'not_now') || ':' || coalesce((x ->> 'no_suggestion_until' = 'never again')::text, '-'), ' ' order by x ->> 'tool')
            from jsonb_array_elements(public.my_data_export() -> 'extra_tools') x),
  'Poster and QR:-:1:false Reminder:-:0:true Waitlist:true:0:-', 'Download my data shows what is On and what was closed');
select pg_temp.c();
select ok(coalesce((public.my_data_export() -> 'extra_tools')::text, '') !~ 'Reminder', '@critical and never another host''s rows');
reset role;
select is(private.nothing_hangs_on('b4b00000-0000-0000-0000-0000000000b1'), false, 'a row here protects the account from the nightly clean-up');
delete from auth.users where id = 'b4b00000-0000-0000-0000-0000000000b1';
select is((select count(*)::int from public.host_extra where profile_id = 'b4b00000-0000-0000-0000-0000000000b1'), 0, '@critical deleting the account deletes the rows');

select * from finish();
rollback;
