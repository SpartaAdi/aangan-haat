-- S-AUDIT 2a · Page content rules. Run: supabase test db.
-- Proves: the same words are refused by the app and the database (the list below also runs in
-- src/lib/host/content.test.ts); they are checked when text is typed, changed and published, on every page type, for
-- items, batches, events, drops and plans; harmless words pass; an old page can still change something else; a page
-- that was published keeps its type.
begin;
create extension if not exists pgtap with schema extensions;
select plan(259);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002b001', '919990082101', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-00000002b002', '919990082102', now(), 'authenticated', 'authenticated');
update public.profile set full_name = 'Host Asha', flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-00000002b001';
update public.profile set full_name = 'Host Bina', flat_status = 'verified', flat_no = 'A3-201' where id = 'a0000000-0000-0000-0000-00000002b002';
insert into public.host_agreement_acceptance (profile_id, version, locale)
select x, private.host_agreement_version(), 'en' from unnest(array['a0000000-0000-0000-0000-00000002b001', 'a0000000-0000-0000-0000-00000002b002']::uuid[]) x;
create function pg_temp.as_user(n int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000002b00' || n, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2b000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.as_user(int), pg_temp.pg(int) to authenticated, anon;
-- A page with everything the checklist asks for (food: number checked, declaration ticked, one item).
create function pg_temp.page(n int, o int, ty text, cat text, nm text) returns void language plpgsql as $$
declare uid uuid := ('a0000000-0000-0000-0000-00000002b00' || o)::uuid;
begin
  insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at, host_answers, fssai_status, fssai_no)
  values (pg_temp.pg(n), uid, ty, cat, nm, 'tower', (select id from public.tower where code = 'B2'), 'Small and careful, once a week, at home.', 'By appointment', now(),
          (select jsonb_object_agg(k, false) from unnest(private.host_state_keys(ty)) k), case ty when 'food' then 'checked' else 'none' end, case ty when 'food' then '12345678901234' end);
  insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at)
  select pg_temp.pg(n), 'live', 800, 600, 'pre', now(), now() from generate_series(1, 2);
end $$;
select pg_temp.page(1, 1, 'service', 'tailoring', 'Asha Tailoring');
select pg_temp.page(2, 1, 'food', 'snacks', 'Asha Kitchen');
select pg_temp.page(3, 1, 'class', 'art_craft', 'Asha Art');
select pg_temp.page(4, 2, 'made', 'candles', 'Bina Candles');
select pg_temp.page(5, 2, 'event', 'workshop', 'Bina Workshops');
create function pg_temp.st(n int) returns text language sql security definer as $$ select b.type || ' ' || b.status from public.business b where b.id = pg_temp.pg(n) $$;
grant execute on function pg_temp.st(int) to authenticated, anon;

-- ---------- 1. Page text, by direct call ----------
set local role authenticated;
select pg_temp.as_user(1);
select throws_ok($$update public.business set name = 'Home Tiffin and Biryani' where id = pg_temp.pg(1)$$, '23514', 'food goes on a food page', '@critical service page: a food name is refused');
select throws_ok($$update public.business set bio = 'Fresh meals and rotis cooked every day.' where id = pg_temp.pg(1)$$, '23514', null, '@critical service page: food in About is refused');
select throws_ok($$update public.business set category = 'other', category_other = 'Dabba' where id = pg_temp.pg(1)$$, '23514', null, '@critical service page: food in "Other" is refused');
select throws_ok($$update public.business set category = 'tiffin' where id = pg_temp.pg(1)$$, '23514', null, '@critical service page: a food category is refused');
select throws_ok($$update public.business set timings_note = 'Lunch thali ready at 1 pm' where id = pg_temp.pg(1)$$, '23514', null, 'service page: food in When is refused');
select throws_ok($$insert into public.business (owner_id, type, category, name) values (auth.uid(), 'service', 'tailoring', 'Ghar ka khana')$$, null, null, 'a new service page with a food name is refused');
select throws_ok($$select public.catalog_item_save(pg_temp.pg(1), null, 'Chicken curry', 25000, 'plate', null, null, null, null)$$, '23514', null, '@critical service page: a food item is refused');
select throws_ok($$select public.catalog_item_save(pg_temp.pg(1), null, 'Special', 25000, 'per tiffin', null, null, null, null)$$, '23514', null, 'service page: food in the unit is refused');
select throws_ok($$select public.catalog_item_save(pg_temp.pg(1), null, 'Special', 25000, null, 'Veg thali', null, null, null)$$, '23514', null, 'service page: food in the note is refused');
select lives_ok($$select public.catalog_item_save(pg_temp.pg(1), null, 'Tiffin bags, stitched', 25000, 'each', 'Your cloth', null, null, null)$$, 'service page: a tiffin bag is not food');
select throws_ok($$update public.business set name = 'Asha Tiffin Service' where id = pg_temp.pg(3)$$, '23514', 'selling food goes on a food page', '@critical class page: selling food is refused');
select throws_ok($$update public.business set bio = 'Home food for you. Order now on WhatsApp.' where id = pg_temp.pg(3)$$, '23514', null, '@critical class page: taking orders in About is refused');
select lives_ok($$update public.business set name = 'Asha Baking Class', bio = 'Biryani workshop and baking class, in order to learn by doing.' where id = pg_temp.pg(3)$$, '@critical class page: a baking class is fine');
select lives_ok($$update public.business set name = 'Asha Art', bio = 'Small groups, once a week, at home.' where id = pg_temp.pg(3)$$, 'and back');
select throws_ok($$update public.business set name = 'Asha Murg Makhani' where id = pg_temp.pg(2)$$, '23514', 'food not allowed in V1', '@critical food page: meat in Hinglish is refused');
select throws_ok($$update public.business set bio = 'घर की मछली और चावल, रोज़ ताज़ा बनता है।' where id = pg_temp.pg(2)$$, '23514', null, '@critical food page: fish in Hindi in About is refused');
select lives_ok($$update public.business set bio = 'Pure veg home kitchen. No onion, garlic or meat.' where id = pg_temp.pg(2)$$, 'food page: "no meat" is fine');
select throws_ok($$select public.menu_item_save(pg_temp.pg(2), null, 'Special pulao', 25000, 'with chicken', 'veg', '{none}', null, null)$$, '23514', null, 'food page: meat in the unit is refused');
select lives_ok($$select public.menu_item_save(pg_temp.pg(2), null, 'Veg pulao', 25000, '1 plate', 'veg', '{none}', null, null)$$, 'food page: a veg item is fine');
select throws_ok($$select public.drop_save(pg_temp.pg(2), 'Sunday chicken', now() + interval '1 day', current_date + 3, array[(select id from public.menu_item where business_id = pg_temp.pg(2))])$$, '23514', null, 'food page: meat in a drop name is refused');
select throws_ok($$select public.tiffin_plan_save(pg_temp.pg(2), null, 'Mutton plan', 1, '{1,2}', 10000)$$, '23514', null, 'food page: meat in a plan name is refused');
select throws_ok($$update public.business set name = 'Asha Art B2-102' where id = pg_temp.pg(3)$$, '23514', null, '@critical a flat number in the name is refused');
select throws_ok($$update public.business set bio = 'Come to flat 1102 any evening for art.' where id = pg_temp.pg(3)$$, '23514', null, '@critical a flat number in About is refused');
select throws_ok($$update public.business set bio = 'Call me on 98765 43210 any evening.' where id = pg_temp.pg(3)$$, '23514', null, '@critical a phone number in About is refused');
select throws_ok($$update public.business set timings_note = 'Call ९८७६५४३२१० first' where id = pg_temp.pg(3)$$, '23514', null, 'a phone number in Hindi digits in When is refused');
select throws_ok($$select public.menu_item_save(pg_temp.pg(2), null, 'Poha, call 9876543210', 25000, null, 'veg', '{none}', null, null)$$, '23514', null, 'a phone number in an item is refused');
select throws_ok($$select public.business_trial_set(pg_temp.pg(3), true, 'Orders on WhatsApp')$$, '23514', null, 'class page: the trial note is checked');
select throws_ok($$select public.batch_save_v2(pg_temp.pg(3), null, '{"name":"Tiffin batch","days":[1],"start":"16:00","end":"17:00","age_band":"5-7","capacity":5,"fee":1000,"cycle":"monthly"}')$$, '23514', null, 'class page: a batch name is checked');
select lives_ok($$select public.batch_save_v2(pg_temp.pg(3), null, '{"name":"Grade 5, B2 tower","days":[1],"start":"16:00","end":"17:00","age_band":"5-7","capacity":5,"fee":1000,"cycle":"monthly"}')$$, 'class page: a normal batch name is fine');
select pg_temp.as_user(2);
select throws_ok($$update public.business set name = 'Bina Mithai' where id = pg_temp.pg(4)$$, '23514', 'food goes on a food page', 'made page: food is still refused');
select throws_ok($$update public.business set bio = 'Candles, and fresh cookies on weekends.' where id = pg_temp.pg(4)$$, '23514', null, 'made page: food in About is refused');
select lives_ok($$update public.business set bio = 'Honey-scented candles and cake toppers, made by hand.' where id = pg_temp.pg(4)$$, 'made page: a honey-scented candle is fine');
select throws_ok($$update public.business set name = 'Bina Catering' where id = pg_temp.pg(5)$$, '23514', null, 'events page: selling food is refused');
select lives_ok($$update public.business set bio = 'Rakhi thali decoration. Please bring your own tiffin.' where id = pg_temp.pg(5)$$, 'events page: "bring your own tiffin" is fine');
reset role;
select throws_ok($$insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band) values (pg_temp.pg(5), 'Home thali lunch', 'event', current_date + 5, current_date + 5, '10:00', '11:00', 'clubhouse', 'adults')$$, '23514', null, 'an event name is checked');
select throws_ok($$insert into public.event (business_id, name, about, kind, start_date, end_date, start_time, end_time, place, age_band) values (pg_temp.pg(5), 'Pottery', 'Order now', 'event', current_date + 5, current_date + 5, '10:00', '11:00', 'clubhouse', 'adults')$$, '23514', null, 'an event description is checked');
select lives_ok($$insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band) values (pg_temp.pg(5), 'Biryani workshop', 'event', current_date + 5, current_date + 5, '10:00', '11:00', 'clubhouse', 'adults')$$, 'a cooking workshop is fine');

-- ---------- 2. The type of a page ----------
insert into public.food_declaration (business_id, accepted_by, text_version) select pg_temp.pg(2), 'a0000000-0000-0000-0000-00000002b001', private.food_declaration_version();
set local role authenticated;
select pg_temp.as_user(1);
select lives_ok($$update public.business set type = 'made', category = 'gifts' where id = pg_temp.pg(1)$$, 'a page that was never published can change its type');
select lives_ok($$update public.business set type = 'service', category = 'tailoring' where id = pg_temp.pg(1)$$, 'and back');
select throws_ok($$update public.business set type = 'food', category = 'snacks', bio = 'Chicken every day, cooked at home.' where id = pg_temp.pg(1)$$, '23514', null, 'a new type is checked with that type''s rules');
-- R4a: a page that was never live also needs the admin's yes to the page itself (r4a_become_host.test.sql proves that rule).
reset role;
update public.business set sent_at = now(), page_ok_at = now() where owner_id is not null;
set local role authenticated;
select lives_ok($$select public.business_publish(pg_temp.pg(3))$$, 'the class page is published');
select throws_ok($$update public.business set type = 'food', category = 'snacks' where id = pg_temp.pg(3)$$, '23514', 'the type is fixed', '@critical a live page keeps its type');
select lives_ok($$select public.business_hide(pg_temp.pg(3))$$, 'hidden again');
select throws_ok($$update public.business set type = 'food', category = 'snacks' where id = pg_temp.pg(3)$$, '23514', 'the type is fixed', '@critical a page that was published once keeps its type');
select lives_ok($$select public.business_publish(pg_temp.pg(2))$$, 'the food page is published');
select throws_ok($$update public.business set type = 'class', category = 'art_craft' where id = pg_temp.pg(2)$$, '23514', 'the type is fixed', '@critical a food page that was published stays a food page');
select is(pg_temp.st(3) || ', ' || pg_temp.st(2), 'class draft, food live', 'nothing changed');
reset role;

-- ---------- 3. A page from before the rules ----------
alter table public.business disable trigger user;
alter table public.catalog_item disable trigger user;
alter table public.batch disable trigger user;
update public.business set name = 'Asha Tiffin' where id = pg_temp.pg(1);
insert into public.catalog_item (id, business_id, kind, name, price_paise, is_on) values (pg_temp.pg(91), pg_temp.pg(1), 'service', 'Mutton curry', 20000, false);
update public.business set type = 'class', category = 'tiffin', name = 'Asha Art' where id = pg_temp.pg(3);
alter table public.business enable trigger user;
alter table public.catalog_item enable trigger user;
alter table public.batch enable trigger user;
set local role authenticated;
select pg_temp.as_user(1);
select lives_ok($$update public.business set bio = 'Blouses and falls, ready in three days.' where id = pg_temp.pg(1)$$, 'an old page can still change something else');
select lives_ok($$select public.catalog_item_save(pg_temp.pg(1), pg_temp.pg(91), 'Mutton curry', 30000, null, null, null, null, null, null)$$, 'an old item can still change its price');
select throws_ok($$select public.catalog_item_set_on(pg_temp.pg(91), true)$$, '23514', null, 'but it can''t be switched on');
select throws_ok($$select public.business_publish(pg_temp.pg(1))$$, '23514', 'food goes on a food page', '@critical an old name is checked again when publishing');
select lives_ok($$update public.business set name = 'Asha Tailoring' where id = pg_temp.pg(1)$$, 'the name is put right');
select lives_ok($$select public.business_publish(pg_temp.pg(1))$$, '@critical and the page is published');
select throws_ok($$select public.business_publish(pg_temp.pg(3))$$, '23514', null, 'an old category is checked again when publishing');
reset role;

-- ---------- 4. The words, one by one: page type, text, what it is refused for (null = fine), the word ----------
create temp table words (n serial, ty text, txt text, kind text, word text);
insert into words (ty, txt, kind, word) values
-- WORDS (content.test.ts reads the rows between the two marks)
  ('service', 'Home Tiffin and Biryani', 'made_food', 'Tiffin'),
  ('service', 'Chicken curry', 'made_food', null),
  ('service', 'चिकन करी', 'made_food', 'चिकन'),
  ('service', 'घर का खाना', 'made_food', 'खाना'),
  ('service', 'Physiotherapy at home', 'nogo', 'Physiotherapy'),
  ('service', 'Second-hand books', 'nogo', 'Second-hand'),
  ('service', 'Crèche', 'nogo', 'Crèche'),
  ('service', 'Aromatherapy candles', null, null),
  ('service', 'Kitchen cleaning', null, null),
  ('service', 'Pet food and dog walking', null, null),
  ('service', 'Fish tank cleaning', null, null),
  ('service', 'I look after dogs, cats and fish', null, null),
  ('service', 'Chocolate waxing', null, null),
  ('service', 'Food photography', null, null),
  ('service', 'Infant photography', null, null),
  ('service', 'Meal planning for families', null, null),
  ('service', 'चिकनकारी कुर्ता', null, null),
  ('service', 'चिकन की कढ़ाई', null, null),
  ('service', 'गूगल मीट', null, null),
  ('made', 'Mango achaar', 'made_food', 'achaar'),
  ('made', 'Chocolate cake', 'made_food', null),
  ('made', 'Diwali dry fruit hamper', 'made_food', 'dry fruit'),
  ('made', 'मिठाई का डिब्बा', 'made_food', 'मिठाई'),
  ('made', 'Soy candles', null, null),
  ('made', 'Cakewalk-style planter', null, null),
  ('made', 'Home sweet home sign', null, null),
  ('made', 'Decorated pooja thali', null, null),
  ('made', 'पूजा की थाली', null, null),
  ('made', 'Cookie jars and cake stands', null, null),
  ('made', 'Curry leaf plant', null, null),
  ('made', 'Candles made to order', null, null),
  ('class', 'Baking class', null, null),
  ('class', 'Biryani workshop', null, null),
  ('class', 'Eggless cakes and cookies class', null, null),
  ('class', 'Learn in order to grow', null, null),
  ('class', 'Numbers in ascending order', null, null),
  ('class', 'Bring your own tiffin and water', null, null),
  ('class', 'Tiffin break at 11', null, null),
  ('class', 'Yoga, two hours after meals', null, null),
  ('class', 'Rakhi thali decoration workshop', null, null),
  ('class', 'Meals included', null, null),
  ('class', 'Tiffin service', 'class_food', 'Tiffin'),
  ('class', 'टिफ़िन सेवा', 'class_food', 'टिफिन'),
  ('class', 'Dabba for office', 'class_food', 'Dabba'),
  ('class', 'Healthy meals', 'class_food', 'meals'),
  ('class', 'Gujarati thali', 'class_food', 'thali'),
  ('class', 'Catering for parties', 'class_food', 'Catering'),
  ('class', 'Order now', 'class_food', 'Order'),
  ('class', 'Pre-orders open', 'class_food', 'Pre-orders'),
  ('class', 'Biryani ₹200 per plate', 'class_food', 'per plate'),
  ('event', 'अभी ऑर्डर करें', 'class_food', 'ऑर्डर'),
  ('event', 'Diwali party', null, null),
  ('food', 'Chicken biryani', 'food_rules', 'Chicken'),
  ('food', 'Non-veg thali', 'food_rules', 'Non-veg'),
  ('food', 'Baby food puree', 'food_rules', 'Baby food'),
  ('food', 'Murgh makhani', 'food_rules', 'Murgh'),
  ('food', 'Machli fry', 'food_rules', 'Machli'),
  ('food', 'Gosht korma', 'food_rules', 'Gosht'),
  ('food', 'मुर्ग़ मखनी', 'food_rules', 'मुर्ग'),
  ('food', 'झींगा मसाला', 'food_rules', 'झींगा'),
  ('food', 'कीमा पाव', 'food_rules', 'कीमा'),
  ('food', 'नॉन-वेज थाली', 'food_rules', 'नॉन-वेज'),
  ('food', 'No beef, chicken biryani', 'food_rules', 'chicken'),
  ('food', 'No chicken? Try our chicken biryani', 'food_rules', 'chicken'),
  ('food', 'Our chicken is not spicy', 'food_rules', 'chicken'),
  ('food', 'No onion, garlic or meat', null, null),
  ('food', 'Pure veg. No meat, no fish.', null, null),
  ('food', 'No meat, fish or egg', null, null),
  ('food', 'Meat-free kitchen', null, null),
  ('food', 'Meat and fish are not cooked here', null, null),
  ('food', 'मछली नहीं बनती', null, null),
  ('food', 'Fisherman pie (veg)', null, null),
  ('food', 'Egg biryani, eggless cake', null, null),
  ('class', 'B2-102', 'flat', 'B2-102'),
  ('class', 'b2 - 102', 'flat', 'b2 - 102'),
  ('class', 'B 2-102', 'flat', 'B 2-102'),
  ('class', 'B2 102', 'flat', 'B2 102'),
  ('class', 'B2102', 'flat', 'B2102'),
  ('class', 'B2–1102', 'flat', 'B2-1102'),
  ('class', '102, Tower B2', 'flat', '102, Tower B2'),
  ('food', 'Flat no. 1102', 'flat', 'Flat no. 1102'),
  ('made', 'फ्लैट 1102', 'flat', 'फ्लैट 1102'),
  ('class', 'Grade 5', null, null),
  ('class', 'B2 tower', null, null),
  ('class', '₹1500', null, null),
  ('class', 'B2 since 2019', null, null),
  ('class', 'Batch A1 2026', null, null),
  ('class', 'For a 5-10 year old', null, null),
  ('class', 'Flat 20% off', null, null),
  ('class', 'Fees 1500, Tower B2', null, null),
  ('class', 'German A1-A2', null, null),
  ('made', 'A4-80 gsm paper', null, null),
  ('class', 'Call 98765 43210 before 10 am', 'phone', '98765 43210'),
  ('service', '+91-98765-43210', 'phone', null),
  ('food', '98 76 54 32 10', 'phone', '98 76 54 32 10'),
  ('class', '९८७६५४३२१०', 'phone', '9876543210'),
  ('class', 'Grades 6 7 8 9 10 11 12', null, null),
  ('class', 'Ages 6-7 7-8 8-9 9-10 2026', null, null),
  ('food', 'FSSAI 22812345678901', null, null),
  ('class', 'Home-delivery of snacks', 'class_food', null),
  ('class', 'Cloud-kitchen', 'class_food', null),
  ('class', '100 per-plate', 'class_food', null),
  ('class', '_Tiffin_ service', 'class_food', null),
  ('class', '2meals a day', 'class_food', null),
  ('class', 'Ti⁡ffin', 'class_food', null),
  ('class', 'Ti️ffin', 'class_food', null),
  ('class', 'T͏iffin', 'class_food', null),
  ('class', 'Lunch and dinner', 'class_food', null),
  ('class', 'ghar ka khana', 'class_food', null),
  ('class', '₹120/plate', 'class_food', null),
  ('class', 'Pickles for sale', 'class_food', null),
  ('class', 'We sell homemade cakes', 'class_food', null),
  ('class', 'टिफिनों की सेवा', 'class_food', null),
  ('class', 'थालियाँ', 'class_food', null),
  ('class', 'fresh_biryani_tiffin', 'class_food', null),
  ('service', 'Dry-fruit boxes', 'made_food', null),
  ('service', 'Lunch-box', 'made_food', null),
  ('service', 'Gulab-jamun', 'made_food', null),
  ('service', 'Kaju katli', 'made_food', null),
  ('service', 'Chakli', 'made_food', null),
  ('service', 'Peda', 'made_food', null),
  ('service', 'Thepla', 'made_food', null),
  ('service', 'Dal chawal', 'made_food', null),
  ('service', 'Granola', 'made_food', null),
  ('service', 'Rasmalai', 'made_food', null),
  ('service', 'गुजिया', 'made_food', null),
  ('service', 'Homemade lunch and dinner', 'made_food', null),
  ('service', 'मिठाइयों का डिब्बा', 'made_food', null),
  ('service', 'रोटियां', 'made_food', null),
  ('made', 'Dry-fruit hampers', 'made_food', null),
  ('made', 'Gulab-jamun', 'made_food', null),
  ('made', 'Granola jars', 'made_food', null),
  ('made', 'काजू कतली', 'made_food', null),
  ('food', 'Baby-food', 'food_rules', null),
  ('food', 'Rogan-josh', 'food_rules', null),
  ('food', 'मछलियां', 'food_rules', null),
  ('food', 'Chicken keema', 'food_rules', null),
  ('class', 'Ph9876543210', 'phone', null),
  ('class', '98765/43210', 'phone', null),
  ('class', '9 8 7 6 5 4 3 2 1 0', 'phone', null),
  ('class', '98765_43210', 'phone', null),
  ('class', '9️⃣8️⃣7️⃣6️⃣5️⃣4️⃣3️⃣2️⃣1️⃣0️⃣', 'phone', null),
  ('class', '৯৮৭৬৫৪৩২১০', 'phone', null),
  ('class', '0091 98765 43210', 'phone', null),
  ('class', '0124-4567890', 'phone', null),
  ('class', 'B02-102', 'flat', null),
  ('class', '1102, B2', 'flat', null),
  ('class', 'B2 (102)', 'flat', null),
  ('class', 'B2.102', 'flat', null),
  ('class', 'B2-102A', 'flat', null),
  ('class', 'Flat 1902', 'flat', null),
  ('class', 'B2 2003', 'flat', null),
  ('class', 'Flat no. 1402', 'flat', null),
  ('made', 'Kundan maang tikka', null, null),
  ('made', 'Laddu Gopal dresses', null, null),
  ('made', 'लड्डू गोपाल की पोशाक', null, null),
  ('made', 'Lucknowi chicken kurti', null, null),
  ('made', 'Alcohol ink coasters', null, null),
  ('made', 'Honey''s Boutique', null, null),
  ('made', 'Honey and oats soap', null, null),
  ('made', 'Roti covers', null, null),
  ('made', 'Ghee batti for pooja', null, null),
  ('made', 'Chocolate brown saree', null, null),
  ('made', 'Brass thali', null, null),
  ('made', 'Karva chauth thali', null, null),
  ('made', 'Preschool busy books', null, null),
  ('made', 'Cake box packaging', null, null),
  ('made', 'Any candle flat 199 this week', null, null),
  ('service', 'Pet day care', null, null),
  ('service', 'Cake smash photoshoot', null, null),
  ('service', 'Cake table decoration', null, null),
  ('service', 'Sandwich maker repair', null, null),
  ('service', 'Honey Beauty Parlour', null, null),
  ('service', 'Food menu card design', null, null),
  ('service', 'Rates 650 - 850 - 1250', null, null),
  ('service', 'Tailoring in B2 since 2019', null, null),
  ('class', 'Kids tiffin recipes', null, null),
  ('class', 'Gujarati thali cooking class', null, null),
  ('class', 'Quick meals cooking class', null, null),
  ('class', 'Maths: order and sequence', null, null),
  ('class', 'Light meal one hour before', null, null),
  ('class', 'टिफिन साथ लाएँ', null, null),
  ('class', 'Classes 6-7 7-8 8-9 9-10', null, null),
  ('class', 'Batch 2026-27', null, null),
  ('class', 'B2 1500 per month', null, null),
  ('food', 'Soya keema', null, null),
  ('food', 'सोया कीमा', null, null),
  ('food', 'Not suitable for infants', null, null),
  ('food', 'We don''t cook meat or fish', null, null),
  ('food', 'Free from meat and egg', null, null),
  ('service', 'Home bakery', 'made_food', null),
  ('service', 'Khaana', 'made_food', null),
  ('service', 'Cold coffee', 'made_food', null),
  ('class', 'Takeaway', 'class_food', null),
  ('class', 'Home delivered food', 'class_food', null),
  ('made', 'Bread basket', null, null),
  ('made', 'Honey bee brooch', null, null),
  ('class', 'Key takeaway: a little every day', null, null),
  ('food', 'Crab apple jam', null, null),
  ('made', 'Coffee mugs', null, null),
  ('class', 'A1 batch', null, null),
  ('class', '26/01/2027 show', null, null),
  ('service', '₹1,500 - ₹2,500', null, null),
  ('service', 'B12 vitamin advice', null, null)
-- END
;
select is(private.content_problem(ty, txt), case when kind is null then null else array[kind, coalesce(word, (private.content_problem(ty, txt))[2])] end, ty || ': ' || txt) from words order by n;
select ok(not has_function_privilege('authenticated', 'private.content_problem(text, text)', 'execute'), 'the word check is not callable from outside');
select * from finish();
rollback;
