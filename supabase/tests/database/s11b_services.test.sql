-- S11b · Services + made-at-home. Run: supabase test db (fresh database).
-- Proves: a service / made page can't go live with no item on (server); already-live pages stay live; no-go words and
-- (made) food words are refused by the server; RLS on every new table (logged-out sees only items that are on, on live
-- pages; another host can't read a host's items, jobs or lines; a resident sees nothing from any log; no direct
-- writes); stock goes down only on a logged order, over-stock is refused, deleting puts it back; Away until shows
-- only until its date; the job log: Open → Done, Paid, unpaid list, export, 180-day purge.
begin;
create extension if not exists pgtap with schema extensions;
select plan(80);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000bb001', '919990033001', now(), 'authenticated', 'authenticated'),  -- S: service host
  ('b0000000-0000-0000-0000-0000000bb002', '919990033002', now(), 'authenticated', 'authenticated'),  -- M: made host
  ('c0000000-0000-0000-0000-0000000bb003', '919990033003', now(), 'authenticated', 'authenticated');  -- R: resident
update public.profile set flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-0000000bb001';
update public.profile set flat_status = 'verified', flat_no = 'A3-201' where id = 'b0000000-0000-0000-0000-0000000bb002';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create function pg_temp.today() returns date language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
grant execute on function pg_temp.today() to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_answers, host_states_at)
values ('11b00000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000bb001', 'service', 'tailoring', 'Riya Tailoring', 'tower',
        (select id from public.tower where code = 'B2'), 'Blouse stitching and alterations, neat and on time.', 'Mon–Sat · 11 AM – 6 PM',
        '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now()),
       ('11b00000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000bb002', 'made', 'candles', 'Meera Candles', 'tower',
        (select id from public.tower where code = 'A3'), 'Hand-poured soy candles in small batches.', 'Message me',
        '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now()),
       -- Already live before S11b with no items (Qd): must stay live.
       ('11b00000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-0000000bb002', 'service', 'pet_care', 'Meera Pet Sitting', 'tower',
        (select id from public.tower where code = 'A3'), 'Pet sitting while you travel, in your home.', 'By appointment',
        '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now());
insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at) values
  ('11b00000-0000-0000-0000-000000000001', 'live', 800, 600, 'pre', now(), now()),
  ('11b00000-0000-0000-0000-000000000001', 'live', 800, 600, 'pre', now(), now()),
  ('11b00000-0000-0000-0000-000000000002', 'live', 800, 600, 'pre', now(), now()),
  ('11b00000-0000-0000-0000-000000000002', 'live', 800, 600, 'pre', now(), now()),
  ('11b00000-0000-0000-0000-000000000003', 'live', 800, 600, 'pre', now(), now()),
  ('11b00000-0000-0000-0000-000000000003', 'live', 800, 600, 'pre', now(), now());
insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at)
  values ('11b00000-0000-0000-0000-000000000002', 'pending', 800, 600, 'pre', now());
update public.business set status = 'live', published_at = now() where id = '11b00000-0000-0000-0000-000000000003';
select page_code as code from public.business where id = '11b00000-0000-0000-0000-000000000001' \gset
select page_code as mcode from public.business where id = '11b00000-0000-0000-0000-000000000002' \gset
select id as live_photo from public.business_photo where business_id = '11b00000-0000-0000-0000-000000000002' and status = 'live' limit 1 \gset
select id as pending_photo from public.business_photo where business_id = '11b00000-0000-0000-0000-000000000002' and status = 'pending' \gset
select id as other_photo from public.business_photo where business_id = '11b00000-0000-0000-0000-000000000001' limit 1 \gset

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), 'RLS on ' || t)
  from unnest(array['catalog_item', 'catalog_job', 'catalog_job_line']) t;
select ok(not exists (select 1 from information_schema.role_table_grants where grantee = 'anon'
                       and table_name in ('catalog_job', 'catalog_job_line')), 'logged-out: no grants on the job log');
select ok(not exists (select 1 from information_schema.role_table_grants where grantee in ('anon', 'authenticated')
                       and table_name in ('catalog_item', 'catalog_job', 'catalog_job_line')
                       and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 'no direct writes for anyone');
select ok(not has_function_privilege('authenticated', 'public.system_purge_catalog_jobs()', 'execute'), 'only the nightly job purges jobs');
select ok(not has_function_privilege('anon', 'public.catalog_job_add(uuid, text, text, text, date, text, jsonb)', 'execute'), 'logged-out can''t log a job');

-- ---------- Publish gate ----------
select is((select (private.checklist(b) ->> 'items')::boolean from public.business b where b.id = '11b00000-0000-0000-0000-000000000001'),
          false, 'checklist: items row not done with no item');
select is((select (private.checklist(b) ->> 'can_publish')::boolean from public.business b where b.id = '11b00000-0000-0000-0000-000000000001'),
          false, 'everything else done, no item → can''t publish');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000bb001');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$ select public.business_publish('11b00000-0000-0000-0000-000000000001') $$, '23514', null, 'business_publish refuses a service page with no item');
select lives_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000001', null, 'Blouse stitching', 45000, 'per blouse', 'Lining extra', null, null, null, false) $$,
                'item saved switched off');
reset role;
select is((select (private.checklist(b) ->> 'can_publish')::boolean from public.business b where b.id = '11b00000-0000-0000-0000-000000000001'),
          false, 'an item that is off doesn''t count');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000bb001');
select lives_ok($$ select public.catalog_item_set_on((select id from public.catalog_item where name = 'Blouse stitching'), true) $$, 'switched on');
select lives_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000001', null, 'Hem alteration', 15000, '30 min', null, null, null, null) $$, 'second service');
select lives_ok($$ select public.business_set_where('11b00000-0000-0000-0000-000000000001', false, true) $$, 'I come to your home');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
-- R4a: a page that was never live also needs the admin's yes to the page itself (r4a_become_host.test.sql proves that rule).
reset role;
update public.business set sent_at = now(), page_ok_at = now() where owner_id is not null;
set local role authenticated;
select lives_ok($$ select public.business_publish('11b00000-0000-0000-0000-000000000001') $$, 'with an item on, it publishes');
reset role;
select is((select status from public.business where id = '11b00000-0000-0000-0000-000000000001'), 'live', 'service page is live');
select is((select status from public.business where id = '11b00000-0000-0000-0000-000000000003'), 'live', 'a page live before S11b with no items stays live');
select is((select (private.checklist(b) ->> 'catalog_on')::int from public.business b where b.id = '11b00000-0000-0000-0000-000000000003'), 0, '… and shows 0 items');
select is((select (private.checklist(b) ->> 'items') from public.business b where b.type = 'class' limit 1), null, 'class pages get no items row');

-- ---------- Public catalogue + RLS on catalog_item ----------
set local role anon;
select is(jsonb_array_length(public.public_catalog(:'code') -> 'items'), 2, 'logged-out: the 2 items that are on');
select is(public.public_catalog(:'code') -> 'serves_at', '["visit"]'::jsonb, 'logged-out: where = I come to your home');
select is((select count(*)::int from public.catalog_item), 2, 'logged-out: table shows only on items of live pages');
-- Without the random item ids: "102" turns up in one about 1 time in 200. (Null would fail ok(), so an empty answer can't pass.)
select ok(public.public_catalog(:'code')::text !~ 'B2-102'
          and ((public.public_catalog(:'code') - 'items')::text || (select jsonb_agg(i - 'id') from jsonb_array_elements(public.public_catalog(:'code') -> 'items') i)::text) !~ '102', 'no flat in the public catalogue');
select is(public.public_catalog(:'mcode'), null, 'a draft made page has no public catalogue');
reset role;

-- ---------- No-go words (server) ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000bb001');
select throws_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000001', null, 'Physiotherapy at home', 50000, '45 min', null, null, null, null) $$,
                 '23514', 'not allowed on Aangan', 'item name "Physiotherapy" refused');
select throws_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000001', null, 'Pick-up from daycare', 20000, null, null, null, null, null) $$,
                 '23514', 'not allowed on Aangan', 'item name "daycare" refused');
select throws_ok($$ update public.business set bio = 'Evening creche for toddlers, safe and fun.' where id = '11b00000-0000-0000-0000-000000000001' $$,
                 '23514', 'not allowed on Aangan', 'bio "creche" refused');
select throws_ok($$ update public.business set category = 'other', category_other = 'Insurance advice' where id = '11b00000-0000-0000-0000-000000000001' $$,
                 '23514', 'not allowed on Aangan', '"Other" category "Insurance" refused');
select throws_ok($$ insert into public.business (type, category, name) values ('service', 'other_x', 'Second-hand furniture') $$,
                 null, null, 'a new page named "Second-hand …" is refused');
select lives_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000001', null, 'Aromatherapy-style steam iron', 5000, null, null, null, null, null, false) $$,
                'whole words only: "Aromatherapy" passes');
reset role;
select ok(private.service_blocked('Day care'), '"Day care" is a no-go word');
select ok(not private.service_blocked('Candle care tips'), '"care" alone is fine');
select ok(private.made_food('Mango achaar'), '"achaar" is a food word');
select ok(not private.made_food('Soy candles'), 'candles are not food');
select ok(not private.service_blocked(null), 'null is fine');

-- ---------- Made-at-home: modes, photo, food words ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000bb002');
select throws_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000002', null, 'Mango achaar', 25000, 'jar', null, 3, null, null) $$,
                 '23514', 'food goes on a food page', 'made: food word refused with the food-page sentence');
select throws_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000002', null, 'Lavender candle', 35000, null, null, 3, 5, null) $$,
                 '23514', null, 'made: stock AND made-to-order at once refused');
select throws_ok($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000002', null, 'Lavender candle', 35000, null, null, null, null, null) $$,
                 '23514', null, 'made: neither stock nor made-to-order refused');
select throws_ok(format($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000002', null, 'Rose candle', 30000, null, null, 3, null, %L) $$, :'other_photo'),
                 '42501', null, 'made: another page''s photo refused');
select lives_ok(format($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000002', null, 'Lavender candle', 35000, null, null, 3, null, %L) $$, :'live_photo'),
                'made: "3 in stock" with an approved photo');
select lives_ok(format($$ select public.catalog_item_save('11b00000-0000-0000-0000-000000000002', null, 'Name plate', 90000, null, 'Your name painted', null, 5, %L) $$, :'pending_photo'),
                'made: "Made to order · ready in 5 days" with a photo still under review');
select throws_ok($$ update public.business set name = 'Meera Cakes & Candles' where id = '11b00000-0000-0000-0000-000000000002' $$,
                 '23514', 'food goes on a food page', 'made page renamed with a food word refused');
select throws_ok($$ select public.business_set_where('11b00000-0000-0000-0000-000000000002', true, false) $$, '22023', null, 'where is for service pages only');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select lives_ok($$ select public.business_publish('11b00000-0000-0000-0000-000000000002') $$, 'made page publishes');
reset role;
set local role anon;
select is((select (i ->> 'stock')::int from jsonb_array_elements(public.public_catalog(:'mcode') -> 'items') i where i ->> 'name' = 'Lavender candle'), 3, 'public: 3 in stock');
select is((select (i ->> 'lead')::int from jsonb_array_elements(public.public_catalog(:'mcode') -> 'items') i where i ->> 'name' = 'Name plate'), 5, 'public: ready in 5 days');
select ok((select i ->> 'photo' from jsonb_array_elements(public.public_catalog(:'mcode') -> 'items') i where i ->> 'name' = 'Lavender candle') is not null,
          'public: the approved photo shows');
select is((select i ->> 'photo' from jsonb_array_elements(public.public_catalog(:'mcode') -> 'items') i where i ->> 'name' = 'Name plate'), null,
          'public: a photo under review stays hidden');
select ok(not (public.public_catalog(:'mcode') -> 'items' -> 0 ? 'photo_set'), 'public: the host''s photo choice isn''t exposed');
reset role;

-- ---------- Job log: stock, status, paid, delete ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000bb002');
select throws_ok(format($$ select public.catalog_job_add('11b00000-0000-0000-0000-000000000002', 'Asha', 'B7', null, %L, null,
                        jsonb_build_array(jsonb_build_object('item', (select id from public.catalog_item where name = 'Lavender candle'), 'qty', 4))) $$, pg_temp.today()),
                 '23514', 'only 3 in stock', 'over-stock refused with the number left');
select lives_ok(format($$ select public.catalog_job_add('11b00000-0000-0000-0000-000000000002', 'Asha', 'B7', '1203', %L, 'Gift wrap',
                        jsonb_build_array(jsonb_build_object('item', (select id from public.catalog_item where name = 'Lavender candle'), 'qty', 3))) $$, pg_temp.today()),
                'logged an order for 3');
reset role;
select is((select stock::int from public.catalog_item where name = 'Lavender candle'), 0, 'stock went down to 0');
set local role anon;
select is((select (i ->> 'stock')::int from jsonb_array_elements(public.public_catalog(:'mcode') -> 'items') i where i ->> 'name' = 'Lavender candle'), 0, 'public: 0 = Sold out');
reset role;
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000bb002');
select is(jsonb_array_length(public.catalog_jobs('11b00000-0000-0000-0000-000000000002')), 1, 'the log lists the order');
select is((public.catalog_jobs('11b00000-0000-0000-0000-000000000002') -> 0 ->> 'total')::int, 105000, 'total = 3 × ₹350');
select is((public.catalog_jobs('11b00000-0000-0000-0000-000000000002') -> 0 ->> 'flat'), '1203', 'the host sees the flat she typed');
select lives_ok($$ select public.catalog_job_set_status((select id from public.catalog_job where customer_name = 'Asha'), 'done') $$, 'Done');
select is(jsonb_array_length(public.catalog_unpaid('11b00000-0000-0000-0000-000000000002')), 1, 'unpaid lists it');
select lives_ok($$ select public.catalog_job_set_paid((select id from public.catalog_job where customer_name = 'Asha'), 'upi') $$, 'Paid by UPI');
select is(jsonb_array_length(public.catalog_unpaid('11b00000-0000-0000-0000-000000000002')), 0, 'paid leaves the unpaid list');
select is((select count(*)::int from public.catalog_export('11b00000-0000-0000-0000-000000000002')), 1, 'export: one row per line');
select throws_ok($$ select public.catalog_job_set_status((select id from public.catalog_job where customer_name = 'Asha'), 'collected') $$, '22023', null, 'bad status refused');

-- ---------- RLS: another host, a resident ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000bb001');
select is((select count(*)::int from public.catalog_job), 0, 'another host reads no jobs');
select is((select count(*)::int from public.catalog_job_line), 0, 'another host reads no job lines');
select throws_ok($$ select public.catalog_jobs('11b00000-0000-0000-0000-000000000002') $$, '42501', null, 'another host can''t list her jobs');
select throws_ok($$ select public.catalog_job_set_paid((select id from public.catalog_job limit 1), 'cash') $$, null, null, 'another host can''t touch her jobs');
select throws_ok($$ select public.catalog_item_set_on((select id from public.catalog_item where name = 'Name plate'), false) $$, '42501', null, 'another host can''t switch her items');
select is((select count(*)::int from public.catalog_item where business_id = '11b00000-0000-0000-0000-000000000002' and not is_on), 0, 'another host sees none of her off items');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000bb003');
select is((select count(*)::int from public.catalog_job), 0, 'a resident reads no jobs');
select is((select count(*)::int from public.catalog_job_line), 0, 'a resident reads no job lines');
select throws_ok($$ select public.catalog_unpaid('11b00000-0000-0000-0000-000000000002') $$, '42501', null, 'a resident can''t list unpaid');
reset role;

-- ---------- Delete puts stock back ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000bb002');
select lives_ok($$ select public.catalog_job_delete((select id from public.catalog_job where customer_name = 'Asha')) $$, 'order deleted');
reset role;
select is((select stock::int from public.catalog_item where name = 'Lavender candle'), 3, 'stock back to 3');

-- ---------- Away until ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000bb001');
select throws_ok(format($$ select public.business_set_away('11b00000-0000-0000-0000-000000000001', %L) $$, pg_temp.today() - 1), '22023', null, 'a past date refused');
select lives_ok(format($$ select public.business_set_away('11b00000-0000-0000-0000-000000000001', %L) $$, pg_temp.today() + 1), 'away until tomorrow');
reset role;
set local role anon;
select is((public.public_catalog(:'code') ->> 'away_until')::date, pg_temp.today() + 1, 'public: away until tomorrow');
reset role;
-- The date passing (no job needed): set it to yesterday directly.
update public.business set away_until = pg_temp.today() - 1 where id = '11b00000-0000-0000-0000-000000000001';
set local role anon;
select is(public.public_catalog(:'code') ->> 'away_until', null, 'after the date it clears itself (read-time)');
reset role;

-- ---------- Purge after 180 days ----------
insert into public.catalog_job (business_id, customer_name, tower_id, job_on)
  values ('11b00000-0000-0000-0000-000000000001', 'Old', (select id from public.tower where code = 'A1'), pg_temp.today() - 181),
         ('11b00000-0000-0000-0000-000000000001', 'Recent', (select id from public.tower where code = 'A1'), pg_temp.today() - 179);
select is(public.system_purge_catalog_jobs(), 1, 'purge deletes the one older than 180 days');
select is((select customer_name from public.catalog_job where business_id = '11b00000-0000-0000-0000-000000000001'), 'Recent', 'the 179-day job stays');

select * from finish();
rollback;
