-- S11a · Food bridge. Run: supabase test db (fresh database).
-- Proves: RLS on every new table (logged-out sees nothing private; another host can't read a seller's orders or
-- declaration; a resident reads only menu items that are on, on live pages); meat / fish / infant food refused on the
-- server (page and item); an item needs a veg/egg mark and an allergen choice; the publish gate (no checked number or
-- no current declaration → can't go live; both → it can; the live_has_basics constraint holds on direct writes);
-- the declaration is append-only and version-checked; the admin FSSAI decision is admin-only and audit-logged;
-- the prep list sums a day; "left today" follows the logged orders; unpaid / paid; 180-day retention.
begin;
create extension if not exists pgtap with schema extensions;
select plan(76);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000000f001', '919990011001', now(), 'authenticated', 'authenticated'),  -- S: food seller
  ('b0000000-0000-0000-0000-00000000f002', '919990011002', now(), 'authenticated', 'authenticated'),  -- O: another host
  ('c0000000-0000-0000-0000-00000000f003', '919990011003', now(), 'authenticated', 'authenticated');  -- A: admin
update public.profile set flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-00000000f001';
update public.profile set roles = array_append(roles, 'admin') where id = 'c0000000-0000-0000-0000-00000000f003';

create function pg_temp.as_user(uid text, aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal,
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
grant execute on function pg_temp.as_user(text, text) to authenticated, anon;

-- S's food page with every basic done (photos, bio, When, host states, flat, mobile); O's food page (a draft).
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_answers, host_states_at)
values ('11a00000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f001', 'food', 'cakes_bakes', 'Asha''s Bakes', 'tower',
        (select id from public.tower where code = 'B2'), 'Home-baked cakes and cookies, made to order.', 'Sat–Sun · 10 AM–6 PM',
        '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now()),
       ('11a00000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000f002', 'food', 'snacks', 'Other Snacks', 'tower',
        (select id from public.tower where code = 'A1'), null, null, null, null);
insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at) values
  ('11a00000-0000-0000-0000-000000000001', 'live', 800, 600, 'pre', now(), now()),
  ('11a00000-0000-0000-0000-000000000001', 'live', 800, 600, 'pre', now(), now());

select page_code as code from public.business where id = '11a00000-0000-0000-0000-000000000001' \gset

-- ---------- Shape: RLS on, no grants for logged-out on private tables ----------
select ok((select relrowsecurity from pg_class where oid = 'public.menu_item'::regclass), 'RLS on menu_item');
select ok((select relrowsecurity from pg_class where oid = 'public.food_order'::regclass), 'RLS on food_order');
select ok((select relrowsecurity from pg_class where oid = 'public.food_order_line'::regclass), 'RLS on food_order_line');
select ok((select relrowsecurity from pg_class where oid = 'public.food_declaration'::regclass), 'RLS on food_declaration');
select ok((select relrowsecurity from pg_class where oid = 'public.fssai_check'::regclass), 'RLS on fssai_check');
select ok(not exists (select 1 from information_schema.role_table_grants where grantee = 'anon'
                       and table_name in ('food_order', 'food_order_line', 'food_declaration', 'fssai_check')), 'logged-out: no grants on orders / declaration / FSSAI log');
select ok(not exists (select 1 from information_schema.role_table_grants where grantee in ('anon', 'authenticated')
                       and table_name in ('menu_item', 'food_order', 'food_order_line', 'food_declaration', 'fssai_check')
                       and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 'no direct writes for anyone');
select ok(not has_function_privilege('anon', 'public.food_order_add(uuid, text, text, text, date, text, jsonb)', 'execute'), 'logged-out can''t log orders');
select ok(not has_function_privilege('anon', 'public.admin_fssai_decide(uuid, text, text, text)', 'execute'), 'logged-out can''t decide FSSAI');
select ok(not has_function_privilege('authenticated', 'public.system_purge_food_orders()', 'execute'), 'only the nightly job purges orders');

-- ---------- Exclusions (server) ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Chicken biryani', 25000, '1 plate', 'veg', '{none}', null, null) $$,
                 '23514', 'food not allowed in V1', 'chicken biryani refused');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Fish fry', 20000, null, 'veg', '{none}', null, null) $$,
                 '23514', 'food not allowed in V1', 'fish refused');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Baby food puree', 9000, null, 'veg', '{none}', null, null) $$,
                 '23514', 'food not allowed in V1', 'infant food refused');
select throws_ok($$ update public.business set name = 'Mutton Corner' where id = '11a00000-0000-0000-0000-000000000001' $$,
                 '23514', 'food not allowed in V1', 'a food page can''t be renamed to meat');
reset role;
select throws_ok($$ insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id)
                    values ('a0000000-0000-0000-0000-00000000f001', 'food', 'other', 'non-veg tiffin', 'My tiffin', 'tower', (select id from public.tower where code = 'B2')) $$,
                 '23514', 'food not allowed in V1', 'an "Other" category with non-veg refused');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select lives_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Fisherman''s pie (veg)', 20000, null, 'veg', '{milk}', null, null) $$,
                'whole words only: "Fisherman" is not "fish"');

-- ---------- Mandatory marks ----------
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Cookies', 15000, '250 g', 'veg', '{}', null, null) $$,
                 '23514', null, 'no allergen choice → refused');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Cookies', 15000, '250 g', null, '{none}', null, null) $$,
                 '23502', null, 'no veg/egg mark → refused');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Cookies', 15000, '250 g', 'veg', '{none,milk}', null, null) $$,
                 '23514', null, '"None of these" stands alone');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Cake', 50000, '1 kg', 'egg', '{milk}', null, null) $$,
                 '23514', null, 'egg mark must list egg');
select throws_ok($$ select public.menu_item_save('11a00000-0000-0000-0000-000000000001', null, 'Cake', 50000, '1 kg', 'veg', '{egg}', null, null) $$,
                 '23514', null, 'a veg item can''t list egg');
reset role;
insert into public.menu_item (id, business_id, name, price_paise, unit, veg_mark, allergens, max_per_day, sort) values
  ('11a10000-0000-0000-0000-000000000001', '11a00000-0000-0000-0000-000000000001', 'Chocolate cake', 50000, '1 kg', 'egg', '{egg,milk,gluten}', 5, 1),
  ('11a10000-0000-0000-0000-000000000002', '11a00000-0000-0000-0000-000000000001', 'Nankhatai', 25000, '500 g', 'veg', '{milk,gluten}', null, 2);
insert into public.menu_item (id, business_id, name, price_paise, veg_mark, allergens, is_on, sort) values
  ('11a10000-0000-0000-0000-000000000003', '11a00000-0000-0000-0000-000000000001', 'Plum cake', 60000, 'egg', '{egg}', false, 3);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
values ('11a00000-0000-0000-0000-000000000009', 'b0000000-0000-0000-0000-00000000f002', 'class', 'dance', 'O Dance', 'tower', (select id from public.tower where code = 'A1'));
select throws_ok($$ insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens)
                    values ('11a00000-0000-0000-0000-000000000009', 'Cookies', 100, 'veg', '{none}') $$,
                 '23514', 'menu items are for food pages', 'menu items only on food pages');

-- ---------- RLS: menu ----------
set local role anon;
select is((select count(*)::int from public.menu_item), 0, 'logged-out: draft page → no menu items');
select is(public.public_menu(:'code'), null, 'public_menu: draft page → nothing');
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-00000000f002');
select is((select count(*)::int from public.menu_item where business_id = '11a00000-0000-0000-0000-000000000001'), 0, 'another host: draft page''s items hidden');
select throws_ok($$ select public.menu_item_set_on('11a10000-0000-0000-0000-000000000001', false) $$, '42501', null, 'another host can''t switch an item');
select throws_ok($$ select public.menu_mine('11a00000-0000-0000-0000-000000000001') $$, '42501', null, 'another host can''t list the menu');
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select is((select count(*)::int from public.menu_item where business_id = '11a00000-0000-0000-0000-000000000001'), 4, 'the seller sees all her items (on and off)');

-- ---------- Publish gate ----------
select is((public.business_checklist('11a00000-0000-0000-0000-000000000001') ->> 'can_publish')::boolean, false, 'no number, no declaration → can''t publish');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$ select public.business_publish('11a00000-0000-0000-0000-000000000001') $$, '23514', 'checklist not done', 'publish refused without FSSAI');
select throws_ok($$ select public.fssai_submit('11a00000-0000-0000-0000-000000000001', '1234567890123') $$, '22023', null, '13 digits refused');
select lives_ok($$ select public.fssai_submit('11a00000-0000-0000-0000-000000000001', '1234 5678 9012 34') $$, '14 digits (spaces ignored) → pending');
select is(public.food_status('11a00000-0000-0000-0000-000000000001') ->> 'fssai_status', 'pending', 'the host sees "being checked"');
reset role;
select throws_ok($$ update public.business set status = 'live' where id = '11a00000-0000-0000-0000-000000000001' $$,
                 '23514', null, 'constraint: a food page can''t be live with a pending number (direct write)');
set local role authenticated;

-- Admin decision: admin only, audit-logged.
select pg_temp.as_user('b0000000-0000-0000-0000-00000000f002', 'aal2');
select throws_ok($$ select public.admin_fssai_decide('11a00000-0000-0000-0000-000000000001', 'checked') $$, '42501', 'admin only', 'a host can''t decide');
select pg_temp.as_user('c0000000-0000-0000-0000-00000000f003', 'aal2');
select is((select count(*)::int from public.admin_fssai_list(true)), 1, 'admin queue: one pending');
select throws_ok($$ select public.admin_fssai_decide('11a00000-0000-0000-0000-000000000001', 'rejected') $$, '22023', 'reason needed', 'reject needs a reason');
select lives_ok($$ select public.admin_fssai_decide('11a00000-0000-0000-0000-000000000001', 'checked') $$, 'admin: checked');
reset role;
select is((select count(*)::int from public.audit_log where action = 'fssai.checked' and target = 'business:11a00000-0000-0000-0000-000000000001'
            and actor_kind = 'admin'), 1, 'audit row for the decision');
select is((select count(*)::int from public.fssai_check where business_id = '11a00000-0000-0000-0000-000000000001'), 2, 'log: submitted + checked');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select is((public.business_checklist('11a00000-0000-0000-0000-000000000001') ->> 'can_publish')::boolean, false, 'checked number but no declaration → still can''t publish');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$ select public.business_publish('11a00000-0000-0000-0000-000000000001') $$, '23514', 'checklist not done', 'publish refused without the declaration');
select throws_ok($$ select public.food_declaration_accept('11a00000-0000-0000-0000-000000000001', 'food-0') $$, '22023', 'old wording', 'an old wording version can''t be logged');
select pg_temp.as_user('b0000000-0000-0000-0000-00000000f002');
select throws_ok($$ select public.food_declaration_accept('11a00000-0000-0000-0000-000000000001', 'food-1') $$, '42501', null, 'another host can''t declare for her');
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select lives_ok($$ select public.food_declaration_accept('11a00000-0000-0000-0000-000000000001', 'food-1') $$, 'declaration food-1 accepted');
select is((select text_version from public.food_declaration where business_id = '11a00000-0000-0000-0000-000000000001'), 'food-1', 'logged with its version');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
-- R4a: a page that was never live also needs the admin's yes to the page itself (r4a_become_host.test.sql proves that rule).
reset role;
update public.business set sent_at = now(), page_ok_at = now() where owner_id is not null;
set local role authenticated;
select lives_ok($$ select public.business_publish('11a00000-0000-0000-0000-000000000001') $$, 'checked number + declaration → publishes');
select is((select status from public.business where id = '11a00000-0000-0000-0000-000000000001'), 'live', 'the food page is live');
select throws_ok($$ select public.fssai_submit('11a00000-0000-0000-0000-000000000001', '99999999999999') $$, '55000', 'page is live', 'a live page keeps its checked number');
reset role;
select throws_ok($$ update public.food_declaration set text_version = 'food-9' $$, '42501', null, 'declaration: no edits');
select throws_ok($$ delete from public.food_declaration $$, '42501', null, 'declaration: no deletes while the page exists');

-- ---------- Public menu on the live page ----------
set local role anon;
select is((select count(*)::int from public.menu_item), 3, 'logged-out: only the 3 items that are on, on live pages (plum cake is off)');
select is(public.public_menu(:'code') ->> 'fssai_no', '12345678901234', 'public menu shows the checked number');
select is(jsonb_array_length(public.public_menu(:'code') -> 'items'), 3,
          'public menu lists the 3 items that are on (cake, nankhatai, veg pie)');

-- ---------- Orders: RLS, prep list, left today, paid ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select lives_ok($$ select public.food_order_add('11a00000-0000-0000-0000-000000000001', 'Meera', 'A3', '204', ((now() at time zone 'Asia/Kolkata')::date), '5 PM',
                   '[{"item":"11a10000-0000-0000-0000-000000000001","qty":2},{"item":"11a10000-0000-0000-0000-000000000002","qty":1}]') $$, 'order 1 logged');
select lives_ok($$ select public.food_order_add('11a00000-0000-0000-0000-000000000001', 'Ravi', 'b14', null, ((now() at time zone 'Asia/Kolkata')::date), null,
                   '[{"item":"11a10000-0000-0000-0000-000000000001","qty":1}]') $$, 'order 2 logged (tower in any case, no flat)');
select lives_ok($$ select public.food_order_add('11a00000-0000-0000-0000-000000000001', 'Sana', 'A1', null, ((now() at time zone 'Asia/Kolkata')::date) + 1, null,
                   '[{"item":"11a10000-0000-0000-0000-000000000002","qty":4}]') $$, 'order 3 logged for tomorrow');
select throws_ok($$ select public.food_order_add('11a00000-0000-0000-0000-000000000001', 'X', 'Z9', null, ((now() at time zone 'Asia/Kolkata')::date), null,
                   '[{"item":"11a10000-0000-0000-0000-000000000001","qty":1}]') $$, '22023', 'pick a tower', 'unknown tower refused');
select is(public.food_day('11a00000-0000-0000-0000-000000000001', ((now() at time zone 'Asia/Kolkata')::date)) -> 'prep',
          '[{"name": "Chocolate cake", "qty": 3}, {"name": "Nankhatai", "qty": 1}]'::jsonb, 'prep list sums today''s orders');
select is((select (e ->> 'left')::int from jsonb_array_elements(public.menu_mine('11a00000-0000-0000-0000-000000000001')) e where e ->> 'name' = 'Chocolate cake'),
          2, 'max 5 a day, 3 logged → 2 left');
select is(jsonb_array_length(public.food_unpaid('11a00000-0000-0000-0000-000000000001')), 3, 'three unpaid');
select lives_ok($$ select public.food_order_set_paid((select id from public.food_order where customer_name = 'Meera'), 'upi') $$, 'mark paid (UPI)');
select lives_ok($$ select public.food_order_set_status((select id from public.food_order where customer_name = 'Meera'), 'collected') $$, 'mark collected');
select is(jsonb_array_length(public.food_unpaid('11a00000-0000-0000-0000-000000000001')), 2, 'Payments: the other two');
select is((select count(*)::int from public.food_export('11a00000-0000-0000-0000-000000000001')), 4, 'export: one row per line');
select pg_temp.as_user('b0000000-0000-0000-0000-00000000f002');
select is((select count(*)::int from public.food_order), 0, 'another host can''t read her orders');
select is((select count(*)::int from public.food_order_line), 0, 'another host can''t read her order lines');
select throws_ok($$ select public.food_day('11a00000-0000-0000-0000-000000000001', ((now() at time zone 'Asia/Kolkata')::date)) $$, '42501', null, 'another host can''t open her day');
select throws_ok($$ select public.food_order_set_paid((select id from public.food_order limit 1), 'cash') $$, null, null, 'another host can''t mark her orders');
select is((select count(*)::int from public.food_declaration), 0, 'another host can''t read her declaration');
select throws_ok($$ select public.business_set_upi('11a00000-0000-0000-0000-000000000001', 'x@okaxis') $$, '42501', null, 'another host can''t set her UPI ID');
select pg_temp.as_user('a0000000-0000-0000-0000-00000000f001');
select lives_ok($$ select public.business_set_upi('11a00000-0000-0000-0000-000000000001', 'asha@okicici') $$, 'a food seller saves her own UPI ID');
select is(public.food_upi('11a00000-0000-0000-0000-000000000001'), 'asha@okicici', 'and reads it back for Payments');
reset role;

-- ---------- Retention: 180 days after pickup ----------
update public.food_order set pickup_on = ((now() at time zone 'Asia/Kolkata')::date) - 181 where customer_name = 'Sana';
select is(public.system_purge_food_orders(), 1, 'nightly job deletes orders 180 days after pickup');
select is((select count(*)::int from public.food_order_line l join public.food_order o on o.id = l.order_id where o.customer_name = 'Sana'), 0, 'their lines go too');

-- A page deleted for good (S7d, closed + 90 days) takes its declaration with it.
delete from public.business where id = '11a00000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.food_declaration where business_id = '11a00000-0000-0000-0000-000000000001'), 0, 'declaration goes with its page');

select * from finish();
rollback;
