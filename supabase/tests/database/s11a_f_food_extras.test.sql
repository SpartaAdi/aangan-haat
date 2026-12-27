-- S11a Part F · Food extras. Run: supabase test db (fresh database).
-- Proves: a food page can't go live with no menu item on (server, not only the screen); RLS on every new table
-- (logged-out sees nothing; another host can't read a seller's tiffin subscribers, dues or notices; a linked resident
-- sees only their own row, plan and notices; nobody but the follower sees a follow row; the seller gets a count only);
-- follow alerts: followers with alerts on, ≤ 1 per kitchen per follower per day, none with alerts off; drops: draft
-- items stay hidden, publish switches them on, "order by" closes them, the nightly job switches them off; tiffin:
-- a skip lowers that date's count by one, a pause covers every date in range, dues mark paid, invite links once.
begin;
create extension if not exists pgtap with schema extensions;
select plan(99);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000ff001', '919990022001', now(), 'authenticated', 'authenticated'),  -- S: food seller
  ('b0000000-0000-0000-0000-0000000ff002', '919990022002', now(), 'authenticated', 'authenticated'),  -- O: another host
  ('c0000000-0000-0000-0000-0000000ff003', '919990022003', now(), 'authenticated', 'authenticated'),  -- R: resident (alerts on)
  ('d0000000-0000-0000-0000-0000000ff004', '919990022004', now(), 'authenticated', 'authenticated');  -- Q: resident (alerts off)
update public.profile set flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-0000000ff001';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.today() returns date language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
grant execute on function pg_temp.today() to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_answers, host_states_at)
values ('11af0000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000ff001', 'food', 'cakes_bakes', 'Asha''s Kitchen', 'tower',
        (select id from public.tower where code = 'B2'), 'Home-cooked tiffin and festive sweets, made fresh.', 'Mon–Sat · lunch',
        '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now()),
       ('11af0000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000ff002', 'food', 'snacks', 'Other Snacks', 'tower',
        (select id from public.tower where code = 'A1'), null, null, null, null);
insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at) values
  ('11af0000-0000-0000-0000-000000000001', 'live', 800, 600, 'pre', now(), now()),
  ('11af0000-0000-0000-0000-000000000001', 'live', 800, 600, 'pre', now(), now());
update public.business set fssai_no = '12345678901234', fssai_status = 'checked' where id = '11af0000-0000-0000-0000-000000000001';
select page_code as code from public.business where id = '11af0000-0000-0000-0000-000000000001' \gset

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), 'RLS on ' || t)
  from unnest(array['kitchen_follow', 'menu_drop', 'tiffin_plan', 'tiffin_subscriber', 'tiffin_due', 'tiffin_notice']) t;
select ok(not exists (select 1 from information_schema.role_table_grants where grantee = 'anon'
                       and table_name in ('kitchen_follow', 'tiffin_plan', 'tiffin_subscriber', 'tiffin_due', 'tiffin_notice')),
          'logged-out: no grants on follows or tiffin tables');
select ok(not exists (select 1 from information_schema.role_table_grants where grantee in ('anon', 'authenticated')
                       and table_name in ('kitchen_follow', 'menu_drop', 'tiffin_plan', 'tiffin_subscriber', 'tiffin_due', 'tiffin_notice')
                       and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 'no direct writes for anyone');
select ok(not has_function_privilege('authenticated', 'public.system_push_follow(uuid, uuid, uuid)', 'execute'), 'only the server sends follow alerts');
select ok(not has_function_privilege('authenticated', 'public.system_food_extras_nightly()', 'execute'), 'only the nightly job ends drops');
select ok(not has_schema_privilege('authenticated', 'private', 'usage'), 'the private schema stays closed to signed-in users');

-- ---------- Part 1 · empty menu can't go live ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select lives_ok($$ select public.food_declaration_accept('11af0000-0000-0000-0000-000000000001', 'food-1') $$, 'declaration ticked');
reset role;
select is((select (private.checklist(b) ->> 'menu')::boolean from public.business b where b.id = '11af0000-0000-0000-0000-000000000001'),
          false, 'checklist: menu row not done with no item');
select is((select (private.checklist(b) ->> 'can_publish')::boolean from public.business b where b.id = '11af0000-0000-0000-0000-000000000001'),
          false, 'FSSAI checked + declaration, but no item on → can''t publish');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$ select public.business_publish('11af0000-0000-0000-0000-000000000001') $$, null, null, 'the server refuses Publish');
select public.menu_item_save('11af0000-0000-0000-0000-000000000001', null, 'Kaju katli', 90000, '500 g', 'veg', '{tree_nuts,milk}', null, null, false) as off_item \gset
reset role;
select is((select (private.checklist(b) ->> 'can_publish')::boolean from public.business b where b.id = '11af0000-0000-0000-0000-000000000001'),
          false, 'an item that is off doesn''t count');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select public.menu_item_save('11af0000-0000-0000-0000-000000000001', null, 'Veg thali', 12000, '1 plate', 'veg', '{milk,gluten}', null, null) as thali \gset
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
-- R4a: a page that was never live also needs the admin's yes to the page itself (r4a_become_host.test.sql proves that rule).
reset role;
update public.business set sent_at = now(), page_ok_at = now() where owner_id is not null;
set local role authenticated;
select lives_ok($$ select public.business_publish('11af0000-0000-0000-0000-000000000001') $$, 'one item on → Publish works');
reset role;
select is((select status from public.business where id = '11af0000-0000-0000-0000-000000000001'), 'live', 'page is live');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select lives_ok(format($$ select public.menu_item_set_on(%L, false) $$, :'thali'), 'last item switched off on a live page');
reset role;
select is((select status from public.business where id = '11af0000-0000-0000-0000-000000000001'), 'live', 'Q4: the page stays live');
select is(jsonb_array_length(public.public_menu(:'code') -> 'items'), 0, 'public menu is empty ("Menu coming soon")');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select public.menu_item_set_on(:'thali', true);

-- ---------- Part 3 · follow ----------
select throws_ok($$ select public.follow_set('11af0000-0000-0000-0000-000000000001', true) $$, '22023', null, 'can''t follow your own kitchen');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000ff003');
select throws_ok($$ select public.follow_set('11af0000-0000-0000-0000-000000000002', true) $$, '22023', null, 'can''t follow a draft page');
select is(public.follow_set('11af0000-0000-0000-0000-000000000001', true), true, 'R follows');
select is(public.follow_set('11af0000-0000-0000-0000-000000000001', true), true, 'following twice is one row');
select is((select count(*)::int from public.kitchen_follow), 1, 'R sees R''s follow');
select is(public.follow_mine() -> 0 ->> 'name', 'Asha''s Kitchen', 'Profile lists it');
select pg_temp.as_user('d0000000-0000-0000-0000-0000000ff004');
select is(public.follow_set('11af0000-0000-0000-0000-000000000001', true), true, 'Q follows');
select is((select count(*)::int from public.kitchen_follow), 1, 'Q sees only Q''s own follow row');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select is((select count(*)::int from public.kitchen_follow), 0, 'the seller can''t read who follows');
select is(public.follow_count('11af0000-0000-0000-0000-000000000001'), 2, 'the seller gets a number: 2');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000ff002');
select throws_ok($$ select public.follow_count('11af0000-0000-0000-0000-000000000001') $$, '42501', null, 'another host can''t get the count');
set local role anon;
select throws_ok($$ select count(*) from public.kitchen_follow $$, '42501', null, 'logged-out: no follow rows');
reset role;

-- R: alerts on + a phone. Q: alerts off + a phone.
insert into public.consent (profile_id, purpose, granted, text_version, locale) values
  ('c0000000-0000-0000-0000-0000000ff003', 'alerts', true, 'v1', 'en'),
  ('d0000000-0000-0000-0000-0000000ff004', 'alerts', false, 'v1', 'en');
insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin) values
  ('c0000000-0000-0000-0000-0000000ff003', 'https://push.example/r', 'BPxxxxxxxxxxxxxxxxxxxxxxxxxx', 'authauthauth', 'http://localhost:3100'),
  ('d0000000-0000-0000-0000-0000000ff004', 'https://push.example/q', 'BPxxxxxxxxxxxxxxxxxxxxxxxxxx', 'authauthauth', 'http://localhost:3100');

-- ---------- Part 4 · drops ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select throws_ok(format($$ select public.drop_save('11af0000-0000-0000-0000-000000000001', 'Diwali', now() + interval '2 days', pg_temp.today() - 1, array[%L]::uuid[]) $$, :'off_item'),
                 '22023', null, 'drop ends in the past → refused');
select throws_ok($$ select public.drop_save('11af0000-0000-0000-0000-000000000001', 'Diwali', now() + interval '2 days', (now() + interval '5 days')::date, '{}') $$,
                 '22023', null, 'a drop needs at least one item');
select public.drop_save('11af0000-0000-0000-0000-000000000001', 'Diwali menu', now() + interval '2 days', (now() at time zone 'Asia/Kolkata')::date + 5,
                        array[:'off_item']::uuid[]) as drop_id \gset
select is(public.drop_mine('11af0000-0000-0000-0000-000000000001') ->> 'published', 'false', 'saved as a draft');
reset role;
select is((select is_on from public.menu_item where id = :'off_item'), false, 'a draft drop''s items stay off');
select ok(not (public.public_menu(:'code') -> 'items') @> jsonb_build_array(jsonb_build_object('id', :'off_item')), 'nobody sees a draft drop''s items');
select is(public.public_menu(:'code') -> 'drop', 'null'::jsonb, 'no drop on the page yet');
select is((select count(*)::int from public.system_push_follow('a0000000-0000-0000-0000-0000000ff001', '11af0000-0000-0000-0000-000000000001', :'drop_id')),
          0, 'no alert for a draft drop');
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000ff002');
select throws_ok($$ select public.drop_publish('11af0000-0000-0000-0000-000000000001') $$, '42501', null, 'another host can''t publish her drop');
select is((select count(*)::int from public.menu_drop), 0, 'another host can''t read her draft drop');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select is(public.drop_publish('11af0000-0000-0000-0000-000000000001'), :'drop_id'::uuid, 'published');
reset role;
select is((select is_on from public.menu_item where id = :'off_item'), true, 'publish switches its items on');
select is(public.public_menu(:'code') -> 'drop' ->> 'name', 'Diwali menu', 'the page shows the drop');
select is(public.public_menu(:'code') -> 'drop' ->> 'closed', 'false', 'before "order by": open');

-- Follow alert: R (alerts on) yes; Q (alerts off) no; a second trigger the same day: nobody.
select is((select array_agg(profile_id::text) from public.system_push_follow('a0000000-0000-0000-0000-0000000ff001', '11af0000-0000-0000-0000-000000000001', :'drop_id')),
          array['c0000000-0000-0000-0000-0000000ff003'], 'drop publish → one alert, to the follower with alerts on');
select is((select count(*)::int from public.system_push_follow('a0000000-0000-0000-0000-0000000ff001', '11af0000-0000-0000-0000-000000000001', null)),
          0, '"Tell followers" the same day → no second alert');
select is((select count(*)::int from public.system_push_follow('b0000000-0000-0000-0000-0000000ff002', '11af0000-0000-0000-0000-000000000001', null)),
          0, 'only the page''s owner can trigger it');
delete from private.push_log where key like 'follow:%';
select is((select count(*)::int from public.system_push_follow('a0000000-0000-0000-0000-0000000ff001', '11af0000-0000-0000-0000-000000000001', null)),
          1, 'a new day → "Tell followers" alerts again');
-- Q turns alerts on later the same day: still gets one (the day was never spent on Q).
insert into public.consent (profile_id, purpose, granted, text_version, locale, decided_at) values ('d0000000-0000-0000-0000-0000000ff004', 'alerts', true, 'v1', 'en', now() + interval '1 second');
select is((select array_agg(profile_id::text) from public.system_push_follow('a0000000-0000-0000-0000-0000000ff001', '11af0000-0000-0000-0000-000000000001', null)),
          array['d0000000-0000-0000-0000-0000000ff004'], 'a follower who couldn''t get it earlier still can');

-- After "order by": closed. After "drop ends": the nightly job switches the items off.
update public.menu_drop set order_by = now() - interval '1 minute' where id = :'drop_id';
select is(public.public_menu(:'code') -> 'drop' ->> 'closed', 'true', 'after "order by": closed');
select ok((public.public_menu(:'code') -> 'items') @> jsonb_build_array(jsonb_build_object('id', :'off_item', 'closed', true)), 'its items say closed');
select ok((public.public_menu(:'code') -> 'items') @> jsonb_build_array(jsonb_build_object('id', :'thali', 'closed', false)), 'standing items stay open');
select is(public.system_food_extras_nightly() ->> 'drops_ended', '0', 'nightly before "drop ends": nothing ends');
update public.menu_drop set order_by = now() - interval '3 days', ends_on = pg_temp.today() - 1 where id = :'drop_id';
select is(public.system_food_extras_nightly() ->> 'drops_ended', '1', 'nightly after "drop ends": the drop ends');
select is((select is_on::text || ' ' || coalesce(drop_id::text, 'none') from public.menu_item where id = :'off_item'), 'false none',
          'its items are off and back on the standing menu');
select is(public.public_menu(:'code') -> 'drop', 'null'::jsonb, 'the page no longer shows the drop');

-- ---------- Part 2 · tiffin ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select public.tiffin_plan_save('11af0000-0000-0000-0000-000000000001', null, 'Lunch tiffin', 1, array[1,2,3,4,5,6,7], 300000) as plan \gset
select public.tiffin_sub_save('11af0000-0000-0000-0000-000000000001', null, :'plan', 'Kavya', 'b2', '1203', pg_temp.today() - 3) as sub_k \gset
select public.tiffin_sub_save('11af0000-0000-0000-0000-000000000001', null, :'plan', 'Rohan', 'A3', null, pg_temp.today() - 3) as sub_r \gset
select public.tiffin_sub_save('11af0000-0000-0000-0000-000000000001', null, :'plan', 'Later', 'A1', null, pg_temp.today() + 30) as sub_l \gset
select throws_ok(format($$ select public.tiffin_sub_save('11af0000-0000-0000-0000-000000000001', null, %L, 'X', 'Z9', null, pg_temp.today()) $$, :'plan'),
                 '22023', null, 'unknown tower refused');
select is((public.food_day('11af0000-0000-0000-0000-000000000001', pg_temp.today() + 1) -> 'tiffin' -> 0 ->> 'count')::int, 2,
          'tomorrow: 2 tiffins (the third starts later)');
select public.tiffin_invite_create(:'sub_k') as tok \gset
select is(public.tiffin_invite_accept(:'tok'), 'own', 'the seller can''t link herself');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000ff003');
select is(public.tiffin_invite_accept('bad'), 'invalid', 'a bad link is refused');
select is(public.tiffin_invite_accept(:'tok'), 'linked', 'R opens the link → linked');
select is(public.tiffin_invite_accept(:'tok'), 'invalid', 'the link works once');
select is(jsonb_array_length(public.tiffin_mine()), 1, 'R sees R''s plan');
select ok(public.tiffin_mine() -> 0 ->> 'flat' is null and position('1203' in public.tiffin_mine()::text) = 0, 'R''s view never carries the flat');
select is((select count(*)::int from public.tiffin_subscriber), 1, 'R reads only their own subscriber row');
select is((select count(*)::int from public.tiffin_plan), 1, 'R reads only their own plan');
select is((select count(*)::int from public.tiffin_due), 0, 'R can''t read dues');
select throws_ok(format($$ select public.tiffin_notice_add(%L, 'skip', pg_temp.today() + 1, null) $$, :'sub_r'), '42501', null, 'R can''t send for Rohan');
select throws_ok(format($$ select public.tiffin_notice_add(%L, 'skip', pg_temp.today() - 1, null) $$, :'sub_k'), '22023', null, 'no skip in the past');
select lives_ok(format($$ select public.tiffin_notice_add(%L, 'skip', pg_temp.today() + 1, null) $$, :'sub_k'), 'R sends a skip for tomorrow');
select is((select count(*)::int from public.tiffin_notice), 1, 'R reads R''s notice');
select throws_ok($$ select public.tiffin_roster('11af0000-0000-0000-0000-000000000001') $$, '42501', null, 'R can''t open the roster');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ff001');
select is((public.food_day('11af0000-0000-0000-0000-000000000001', pg_temp.today() + 1) -> 'tiffin' -> 0 ->> 'count')::int, 1,
          'tomorrow''s prep list: one fewer tiffin');
select is((public.food_day('11af0000-0000-0000-0000-000000000001', pg_temp.today() + 1) -> 'tiffin' -> 0 ->> 'off')::int, 1, '… and shows 1 off');
select is((public.food_day('11af0000-0000-0000-0000-000000000001', pg_temp.today() + 2) -> 'tiffin' -> 0 ->> 'count')::int, 2, 'the day after is back to 2');
-- The seller adds a pause for Rohan (not linked): every date in range drops by one.
select lives_ok(format($$ select public.tiffin_notice_add(%L, 'pause', pg_temp.today() + 2, pg_temp.today() + 4) $$, :'sub_r'), 'seller pauses Rohan for 3 days');
select is((select array_agg((public.food_day('11af0000-0000-0000-0000-000000000001', pg_temp.today() + d) -> 'tiffin' -> 0 ->> 'count')::int order by d)
             from generate_series(2, 5) d), array[1, 1, 1, 2], 'pause covers every date in range, then back');
select is(jsonb_array_length(public.tiffin_roster('11af0000-0000-0000-0000-000000000001') -> 'notices'), 2, 'roster lists both notices');
select ok((public.tiffin_roster('11af0000-0000-0000-0000-000000000001') -> 'subs') @> '[{"name": "Kavya", "flat": "1203", "linked": true}]', 'the seller sees the flat and "linked"');
-- Dues: one row per subscriber with a tiffin this month (Later starts next month only if today+30 is next month).
select ok(jsonb_array_length(public.tiffin_dues('11af0000-0000-0000-0000-000000000001')) >= 2, 'this month''s dues are made on first look');
select is(jsonb_array_length(public.tiffin_dues('11af0000-0000-0000-0000-000000000001')), jsonb_array_length(public.tiffin_dues('11af0000-0000-0000-0000-000000000001')),
          'looking again makes no second row');
select (select d.id from public.tiffin_due d where d.subscriber_id = :'sub_k') as due_k \gset
select is((select amount_paise from public.tiffin_due where id = :'due_k'), 300000, 'at the plan''s price');
select lives_ok(format($$ select public.tiffin_due_set(%L, 'upi', 250000) $$, :'due_k'), 'mark paid by UPI with a changed amount');
select ok(not (public.tiffin_dues('11af0000-0000-0000-0000-000000000001') @> jsonb_build_array(jsonb_build_object('id', :'due_k'))), 'a paid due leaves the list');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000ff002');
select is((select count(*)::int from public.tiffin_plan), 0, 'another host: no plans');
select is((select count(*)::int from public.tiffin_subscriber), 0, 'another host: no subscribers');
select is((select count(*)::int from public.tiffin_due), 0, 'another host: no dues');
select is((select count(*)::int from public.tiffin_notice), 0, 'another host: no notices');
select throws_ok(format($$ select public.tiffin_due_set(%L, null) $$, :'due_k'), '42501', null, 'another host can''t change her dues');
select throws_ok(format($$ select public.tiffin_notice_add(%L, 'skip', pg_temp.today() + 1, null) $$, :'sub_r'), '42501', null, 'another host can''t send a notice');
select throws_ok($$ select public.tiffin_dues('11af0000-0000-0000-0000-000000000001') $$, '42501', null, 'another host can''t open her Payments');
set local role anon;
select throws_ok($$ select count(*) from public.tiffin_subscriber $$, '42501', null, 'logged-out: no subscribers');
select throws_ok($$ select count(*) from public.tiffin_notice $$, '42501', null, 'logged-out: no notices');
select throws_ok($$ select count(*) from public.tiffin_due $$, '42501', null, 'logged-out: no dues');
select throws_ok($$ select count(*) from public.tiffin_plan $$, '42501', null, 'logged-out: no plans');
select is((select count(*)::int from public.menu_drop), 0, 'logged-out: no drop on a page that has none running');
reset role;

-- Retention: notices that ended 180+ days ago go in the nightly job.
insert into public.tiffin_notice (subscriber_id, business_id, kind, from_on, to_on) values (:'sub_r', '11af0000-0000-0000-0000-000000000001', 'skip', pg_temp.today() - 200, pg_temp.today() - 200);
select is((public.system_food_extras_nightly() ->> 'notices')::int, 1, 'old notices purged');

select * from finish();
rollback;
