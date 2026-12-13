-- S9 Part A · resident discovery. Run: supabase test db (fresh database).
-- Proves: demand_request / saved_listing have RLS, no grants, no policies (functions only); feed_live / search_live
-- return live pages only (no draft, paused or unclaimed page) and no flat, phone, surname or child; search is case- and
-- accent-insensitive and takes % literally; tower_kids: a guest gets nothing, a resident gets only their own tower,
-- only counts ≥ 3 (Aditya, 12 Dec 2026: 1 or 2 children → nothing), only active confirmed children; demand_add: signed in only, 5 a day, the same
-- text twice in a day is one row; the stored text has phone numbers, emails, flats and residents' / children's names
-- replaced before admin sees it; demand_terms: known terms only, ≥ 2 different people, 90 days, never the raw text;
-- another user can't read anyone's demand rows; admin_demand is admin-only; saved: own saves only, live pages only,
-- a paused page shows as not live; retention deletes demand rows older than 180 days only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(58);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000009a1', '919990000901', now(), 'authenticated', 'authenticated'),  -- H: host (B2)
  ('b0000000-0000-0000-0000-0000000009a2', '919990000902', now(), 'authenticated', 'authenticated'),  -- R1: resident B2
  ('c0000000-0000-0000-0000-0000000009a3', '919990000903', now(), 'authenticated', 'authenticated'),  -- R2: resident A1
  ('d0000000-0000-0000-0000-0000000009a4', '919990000904', now(), 'authenticated', 'authenticated'),  -- P1: parent B2
  ('e0000000-0000-0000-0000-0000000009a5', '919990000905', now(), 'authenticated', 'authenticated'),  -- P2: parent B2
  ('f0000000-0000-0000-0000-0000000009a6', '919990000906', now(), 'authenticated', 'authenticated'),  -- P3: parent B2
  ('a1000000-0000-0000-0000-0000000009a7', '919990000907', now(), 'authenticated', 'authenticated');  -- N: no tower
update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2')
 where id = 'a0000000-0000-0000-0000-0000000009a1';
update public.profile set tower_id = (select id from public.tower where code = 'B2')
 where id in ('b0000000-0000-0000-0000-0000000009a2', 'd0000000-0000-0000-0000-0000000009a4', 'e0000000-0000-0000-0000-0000000009a5',
              'f0000000-0000-0000-0000-0000000009a6');
update public.profile set tower_id = (select id from public.tower where code = 'A1')
 where id = 'c0000000-0000-0000-0000-0000000009a3';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

-- Live Kathak (3 children, all from B2 parents), live Café Art (clubhouse, 1 child from B2), a paused page,
-- a draft page, an unclaimed admin draft.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at, status_reason) values
  ('9a000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000009a1', 'class', 'dance', 'Priya''s Kathak', 'tower',
   (select id from public.tower where code = 'B2'), 'Kathak for children, every week. 100% fun.', now(), 'live', now() - interval '2 days', null),
  ('9a000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-0000000009a1', 'class', 'art_craft', 'Café Art Club', 'clubhouse',
   null, 'Painting and drawing.', now(), 'live', now() - interval '1 day', null),
  ('9a000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-0000000009a1', 'class', 'music', 'Paused Music', 'tower',
   (select id from public.tower where code = 'B2'), 'Singing for children.', now(), 'paused', now(), 'host_asked');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio) values
  ('9a000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-0000000009a3', 'class', 'dance', 'Draft Dance', 'tower',
   (select id from public.tower where code = 'A1'), 'Not live yet.');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('9a100000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 'Kathak juniors', '{1,3}', '16:30', '17:30', '5-7', 10, 1500, 'monthly'),
  ('9a100000-0000-0000-0000-000000000002', '9a000000-0000-0000-0000-000000000002', 'Art', '{6}', '10:00', '11:00', '8-10', 5, 0, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  ('9a200000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', '9990000904', 'Neha', 'Aarav', '5-7', 'd0000000-0000-0000-0000-0000000009a4', 'parent_confirmed'),
  ('9a200000-0000-0000-0000-000000000002', '9a000000-0000-0000-0000-000000000001', '9990000905', 'Sunita', 'Riya', '5-7', 'e0000000-0000-0000-0000-0000000009a5', 'parent_confirmed'),
  ('9a200000-0000-0000-0000-000000000003', '9a000000-0000-0000-0000-000000000001', '9990000906', 'Kavita', 'Kabir', '5-7', 'f0000000-0000-0000-0000-0000000009a6', 'parent_confirmed'),
  ('9a200000-0000-0000-0000-000000000004', '9a000000-0000-0000-0000-000000000002', '9990000904', 'Neha', 'Aarav', '8-10', 'd0000000-0000-0000-0000-0000000009a4', 'parent_confirmed'),
  ('9a200000-0000-0000-0000-000000000005', '9a000000-0000-0000-0000-000000000002', '9990000999', 'Asha', 'Isha', '8-10', null, 'host_only');
insert into public.enrollment (batch_id, student_id, status) values
  ('9a100000-0000-0000-0000-000000000001', '9a200000-0000-0000-0000-000000000001', 'active'),
  ('9a100000-0000-0000-0000-000000000001', '9a200000-0000-0000-0000-000000000002', 'active'),
  ('9a100000-0000-0000-0000-000000000001', '9a200000-0000-0000-0000-000000000003', 'active'),
  ('9a100000-0000-0000-0000-000000000002', '9a200000-0000-0000-0000-000000000004', 'active'),
  ('9a100000-0000-0000-0000-000000000002', '9a200000-0000-0000-0000-000000000005', 'active');

select set_config('s9.art_code', (select page_code from public.business where id = '9a000000-0000-0000-0000-000000000002'), true);

-- ---------- Shape ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.demand_request'::regclass, 'public.saved_listing'::regclass)),
  'RLS on demand_request and saved_listing');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name in ('demand_request', 'saved_listing')
                       and grantee in ('anon', 'authenticated', 'service_role')), 'no grants on demand / saved for any API role');
select ok(not exists (select 1 from pg_policies where tablename in ('demand_request', 'saved_listing')), 'demand / saved: functions only');
select ok(not has_function_privilege('anon', 'public.demand_add(text, text)', 'execute'), 'logged-out can''t ask');
select ok(not has_function_privilege('anon', 'public.tower_kids()', 'execute'), 'logged-out gets no tower counts');
select ok(not has_function_privilege('anon', 'public.save_toggle(uuid)', 'execute'), 'logged-out can''t save');
select ok(not has_function_privilege('authenticated', 'public.system_purge_demand()', 'execute'), 'signed-in users can''t purge');

-- ---------- Feed and search (guest) ----------
set local role anon;
select is(jsonb_array_length(public.feed_live()), 2, 'guest feed: the 2 live pages only (no paused, draft or admin draft)');
select ok(not (public.feed_live()::text ~* 'paused music|draft dance'), 'no paused or draft page in the feed');
select ok(not (public.feed_live()::text ~* 'B2-102|99900009|\msharma\M|\maarav\M|\mriya\M|\mkabir\M|\misha\M|\mneha\M|\msunita\M|\mkavita\M|parent'),
  'feed: no flat, phone, surname, child or parent anywhere');
select is((select array_agg(k order by k) from jsonb_object_keys(public.feed_live() -> 0) k),
  array['audience','batches','category','category_other','code','host_first_name','id','location_kind','name','photo','photo_count','published_at','tower','type'],
  'a card has only public_page facts');
select is(public.feed_live() -> 1 ->> 'host_first_name', 'Priya', 'host first name only');
select is((select (b -> 'batches' -> 0 ->> 'seats_left')::int from jsonb_array_elements(public.feed_live()) b where b ->> 'name' = 'Priya''s Kathak'), 7,
  'seats left = capacity − busiest day');
select is(jsonb_array_length(public.search_live('{KATHAK}', '{}')), 1, 'search is case-insensitive');
select is(public.search_live('{cafe}', '{}') -> 0 ->> 'name', 'Café Art Club', 'search is accent-insensitive');
select is(jsonb_array_length(public.search_live('{}', '{dance}')), 1, 'category match: the live dance page only (draft dance hidden)');
select is(jsonb_array_length(public.search_live('{music}', '{music}')), 0, 'paused page never found');
select is(jsonb_array_length(public.search_live('{not live}', '{}')), 0, 'draft page never found by its bio');
select is(jsonb_array_length(public.search_live('{100%}', '{}')), 1, '% is taken literally (matches "100% fun")');
select is(jsonb_array_length(public.search_live('{%}', '{}')), 0, 'a lone % matches nothing (too short)');
select is(public.search_live('{}', '{}'), '[]'::jsonb, 'empty search → nothing');
reset role;

-- ---------- Children from your tower ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000009a2');
select is((public.tower_kids() ->> '9a000000-0000-0000-0000-000000000001')::int, 3, 'B2 resident: 3 children from B2 in Kathak');
select ok(not (public.tower_kids() ? '9a000000-0000-0000-0000-000000000002'), 'Art has 1 child from B2 → nothing shown');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000009a3');
select is(public.tower_kids(), '{}'::jsonb, 'A1 resident: no A1 children → nothing; B2''s count never leaves the server');
select pg_temp.as_user('a1000000-0000-0000-0000-0000000009a7');
select is(public.tower_kids(), '{}'::jsonb, 'resident with no tower: nothing');
reset role;
update public.enrollment set status = 'left', left_on = private.india_today() where student_id = '9a200000-0000-0000-0000-000000000002';
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000009a2');
select is(public.tower_kids(), '{}'::jsonb, 'one child left → 2 from B2 → nothing (below 3)');
reset role;
update public.enrollment set status = 'active', left_on = null where student_id = '9a200000-0000-0000-0000-000000000002';

-- ---------- Demand box ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000009a2');
select is(public.demand_add('Swimming for 6 year old', 'swimming'), 'ok', 'R1 asks for swimming');
select is(public.demand_add('swimming for 6 YEAR old', 'swimming'), 'ok', 'same text again today → ok');
select is(public.demand_add('', 'x'), 'empty', 'empty text refused');
select is(public.demand_add(repeat('a', 81), 'x'), 'long', 'over 80 characters refused');
select is(public.demand_add('Evening yoga', 'yoga'), 'ok', '2');
select is(public.demand_add('Sunday tiffin', 'tiffin'), 'ok', '3');
select is(public.demand_add('Kurta stitching', 'tailoring'), 'ok', '4');
select is(public.demand_add('Flat B2-102 Priya cooks, call 98765 43210', 'flat b2-102 priya cooks'), 'ok', '5');
select is(public.demand_add('Chess on Sunday', 'chess'), 'limit', 'a 6th different ask today → limit');
select is(public.demand_terms(), '[]'::jsonb, 'one person asking shows nothing (k-anonymous)');
select throws_ok($$ select count(*) from public.demand_request $$, '42501', null, 'a resident can''t read demand rows');
select throws_ok($$ select public.admin_demand() $$, '42501', null, 'admin_demand refused for a resident');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000009a3');
select is(public.demand_add('swim coach', 'swimming'), 'ok', 'R2 asks for swimming too');
select is(public.demand_add('Flat B2-102 Priya cooks, call 98765 43210', 'flat b2-102 priya cooks'), 'ok', 'R2 types the same free text');
select is(public.demand_terms(), '[{"n": 2, "term": "swimming"}]'::jsonb,
  'swimming · 2 neighbours; the free text asked by 2 people is never shown (unknown term)');
reset role;
select is((select count(*)::int from public.demand_request where profile_id = 'b0000000-0000-0000-0000-0000000009a2'), 5,
  'R1 has 5 rows (the repeat was one row)');
select is((select text from public.demand_request where profile_id = 'b0000000-0000-0000-0000-0000000009a2' and text like 'Flat%'),
  'Flat [flat] [name] cooks, call [phone]', 'stored text: flat, host''s name and phone replaced before admin sees it');
select ok(not exists (select 1 from public.demand_request where text ~* 'priya|98765|b2-102' or term ~* 'priya|98765|b2-102'),
  'no name, phone or flat in any stored text or term');
select is(private.demand_scrub('Aarav needs a tutor, mail neha@x.in, b2 102'), '[name] needs a tutor, mail [email], [flat]',
  'children''s names (from host lists), emails and flats written with a space are replaced too');
set local role anon;
select is(jsonb_array_length(public.demand_terms()), 1, 'guests see the same counts (terms only)');
select ok(not (public.demand_terms()::text ~* 'year|coach|priya|b2-102'), 'no raw text reaches residents');
reset role;
update public.demand_request set created_at = now() - interval '91 days' where profile_id = 'c0000000-0000-0000-0000-0000000009a3';
set local role anon;
select is(public.demand_terms(), '[]'::jsonb, 'an ask older than 90 days no longer counts');
reset role;

-- ---------- Retention ----------
update public.demand_request set created_at = now() - interval '181 days' where profile_id = 'c0000000-0000-0000-0000-0000000009a3';
select is(public.system_purge_demand(), 2, 'nightly purge deletes the 2 rows older than 180 days');
select is((select count(*)::int from public.demand_request), 5, 'newer rows are kept');

-- ---------- Saved ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000009a2');
select is(public.save_toggle('9a000000-0000-0000-0000-000000000001'), true, 'save a live page');
select is(public.save_add(current_setting('s9.art_code')), true, 'save by code after sign-in');
select throws_ok($$ select public.save_toggle('9a000000-0000-0000-0000-000000000004') $$, 'P0002', null, 'a draft page can''t be saved');
select is(jsonb_array_length(public.my_saved()), 2, 'my saves: 2');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000009a3');
select is(public.my_saved(), '[]'::jsonb, 'another person sees none of R1''s saves');
select throws_ok($$ select count(*) from public.saved_listing $$, '42501', null, 'saved_listing can''t be read directly');
reset role;
update public.business set status = 'paused', status_reason = 'host_asked' where id = '9a000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000009a2');
select is((select (s ->> 'live')::boolean from jsonb_array_elements(public.my_saved()) s where s ->> 'name' = 'Priya''s Kathak'), false,
  'a paused saved page shows as not live (No longer taking students)');
select is(public.save_toggle('9a000000-0000-0000-0000-000000000001'), false, 'Remove still works on a paused page');
reset role;

select * from finish();
rollback;
