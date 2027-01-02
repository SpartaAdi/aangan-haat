-- F3 (A23) · Search finds dishes. Run: supabase test db.
-- Proves: a logged-out person can ask, and learns only what the public page already shows: the feed's own card and the
-- name of ONE dish that is switched on. Never a dish of a paused, draft or unapproved kitchen, never a dish that is
-- switched off, never one of a special menu that is not published, has closed or has ended. Spellings meet (case,
-- accents, Devanagari nukta); % and _ are letters, not wildcards; nobody can call the private helper.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000f3001', '919990093101', now(), 'authenticated', 'authenticated');
update public.profile set full_name = 'Asha Verma', flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-0000000f3001';

create function pg_temp.k(n int) returns uuid language sql immutable as $$ select ('f3000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.kitchen(n int, nm text, st text, fssai text) returns void language plpgsql as $$
begin
  insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at, fssai_no, fssai_status)
  values (pg_temp.k(n), 'a0000000-0000-0000-0000-0000000f3001', 'food', 'tiffin', nm, 'tower', (select id from public.tower where code = 'B2'),
          'Home-cooked, made fresh every day.', 'Mon–Sat · lunch', now(), '12345678901234', fssai);
  if st <> 'draft' then update public.business set status = 'live', published_at = now() where id = pg_temp.k(n); end if;
  if st = 'paused' then update public.business set status = 'paused', status_reason = 'host_asked' where id = pg_temp.k(n); end if;
end $$;
create function pg_temp.dish(n int, nm text, is_on boolean default true, srt int default 0, drp uuid default null) returns void language sql as $$
  insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens, is_on, sort, drop_id) values (pg_temp.k(n), nm, 12000, 'veg', '{none}', is_on, srt, drp) $$;
-- What a caller gets, boiled down: "kitchen number:dish" for every row of this test's own kitchens, in order.
create function pg_temp.found(variadic w text[]) returns text language sql as $$
  select coalesce(string_agg(right(e ->> 'id', 1) || ':' || (e ->> 'dish'), ' | ' order by right(e ->> 'id', 1)), '')
    from jsonb_array_elements(public.search_dishes(w)) e where e ->> 'id' like 'f3000000-%' $$;
create function pg_temp.mine(w text) returns jsonb language sql as $$
  select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(public.search_dishes(array[w])) e where e ->> 'id' like 'f3000000-%' $$;
grant execute on function pg_temp.k(int), pg_temp.found(text[]), pg_temp.mine(text) to anon, authenticated;

select pg_temp.kitchen(1, 'Asha''s Kitchen', 'live', 'checked');
select pg_temp.kitchen(2, 'Bina Rasoi', 'live', 'checked');
select pg_temp.kitchen(3, 'Paused Rasoi', 'paused', 'checked');
select pg_temp.kitchen(4, 'Draft Rasoi', 'draft', 'checked');
-- (A live kitchen without a checked FSSAI number can't exist: the table's own rule "live_has_basics" refuses it.)
select pg_temp.kitchen(5, 'Unchecked Rasoi', 'draft', 'pending');
select pg_temp.kitchen(6, 'Refused Rasoi', 'draft', 'rejected');
select pg_temp.kitchen(7, 'Festival Rasoi', 'live', 'checked');
select pg_temp.dish(1, 'Rajma chawal', true, 1);
select pg_temp.dish(1, 'Rajma-roti thali', true, 2);
select pg_temp.dish(1, 'Kaju katli', false, 3);
select pg_temp.dish(1, 'Café-style sandwich', true, 4);
select pg_temp.dish(2, 'छोले भटूरे', true, 1);
select pg_temp.dish(2, 'सब्ज़ी रोटी', true, 2);
select pg_temp.dish(2, 'मूँग दाल', true, 3);
select pg_temp.dish(3, 'Rajma special');
select pg_temp.dish(4, 'Rajma bowl');
select pg_temp.dish(5, 'Rajma tiffin');
select pg_temp.dish(6, 'Rajma plate');
-- Special menus: kitchen 2 has one that is written but not published; kitchen 7 one that is published and open.
insert into public.menu_drop (id, business_id, name, order_by, ends_on, published_at) values
  ('f3d00000-0000-0000-0000-000000000002', pg_temp.k(2), 'Holi box', now() + interval '2 days', (now() at time zone 'Asia/Kolkata')::date + 5, null),
  ('f3d00000-0000-0000-0000-000000000007', pg_temp.k(7), 'Diwali box', now() + interval '2 days', (now() at time zone 'Asia/Kolkata')::date + 5, now());
select pg_temp.dish(2, 'Gujiya', true, 9, 'f3d00000-0000-0000-0000-000000000002');
select pg_temp.dish(7, 'Besan laddoo', true, 1, 'f3d00000-0000-0000-0000-000000000007');

-- ---------- 1. Who may call what ----------
select ok(has_function_privilege('anon', 'public.search_dishes(text[])', 'execute'), 'a logged-out person may search dishes');
select ok(has_function_privilege('authenticated', 'public.search_dishes(text[])', 'execute'), 'and a signed-in one');
select ok(not has_function_privilege('anon', 'private.dish_fold(text)', 'execute') and not has_function_privilege('authenticated', 'private.dish_fold(text)', 'execute'), 'nobody calls the private helper');
select ok((select p.prosecdef and p.proconfig @> array['search_path=""'] and p.provolatile = 's' from pg_proc p where p.oid = 'public.search_dishes(text[])'::regprocedure),
          'the function runs with a fixed, empty search path and changes nothing');

-- ---------- 2. A logged-out person ----------
set local role anon;
select is(pg_temp.found('rajma'), '1:Rajma chawal', '@critical "rajma" finds the one live, checked kitchen with it, and names the dish; never the paused one, nor a draft whose number is unchecked or refused');
select is(jsonb_array_length(pg_temp.mine('rajma')), 1, 'two dishes of one kitchen match: still one row for it');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.mine('rajma') -> 0) k), array['card', 'dish', 'id'], '@critical a row holds the card, the dish''s name and the page id, nothing else');
select is(pg_temp.mine('rajma') -> 0 -> 'card',
          (select c from jsonb_array_elements(public.feed_live()) c where c ->> 'id' = pg_temp.k(1)::text),
          '@critical the card is the very card Home shows for that page');
select ok(pg_temp.mine('rajma')::text !~ 'B2-102|9999009|Verma', '@critical no flat, phone or surname in the answer');
select is(pg_temp.found('kaju'), '', '@critical a dish that is switched off is never found');
select is(pg_temp.found('katli'), '', 'by none of its words');
select is(pg_temp.found('RAJMA'), '1:Rajma chawal', 'capital letters');
select is(pg_temp.found('raj'), '1:Rajma chawal', 'the start of a word is enough');
select is(pg_temp.found('ajma'), '', 'the middle of a word is not');
select is(pg_temp.found('chawal'), '1:Rajma chawal', 'a later word of the name');
select is(pg_temp.found('roti'), '1:Rajma-roti thali', 'a word after a hyphen (the Hindi रोटी is the app''s list to add)');
select is(pg_temp.found('cafe'), '1:Café-style sandwich', 'an accent in the name');
select is(pg_temp.found('and'), '', '"and" does not find "sandwich"');
select is(pg_temp.found('छोले'), '2:छोले भटूरे', '@critical a dish written in Hindi is found in Hindi');
select is(pg_temp.found('सब्जी'), '2:सब्ज़ी रोटी', 'typed without the dot under ज');
select is(pg_temp.found('मूंग'), '2:मूँग दाल', 'typed with a dot for the moon sign');
select is(pg_temp.found('rajma', 'छोले'), '1:Rajma chawal | 2:छोले भटूरे', 'several words: every kitchen that has one of them');
select is(pg_temp.found('%'), '', '% is a letter, not "anything"');
select is(pg_temp.found('_____'), '', 'so is _');
select is(pg_temp.found('r_jma'), '', 'inside a word too');
select is(pg_temp.found('r'), '', 'one letter finds nothing');
select is(public.search_dishes('{}'), '[]'::jsonb, 'no words: nothing');
select is(public.search_dishes(null), '[]'::jsonb, 'null: nothing');
select is(pg_temp.found('gujiya'), '', '@critical a dish of a special menu that is not published is not found');
select is(pg_temp.found('laddoo'), '7:Besan laddoo', 'a dish of a published, open special menu is found');
select throws_ok($$ select private.dish_fold('x') $$, '42501', null, 'the private helper is closed');
reset role;

-- ---------- 3. Things change ----------
update public.menu_drop set order_by = now() - interval '1 minute' where id = 'f3d00000-0000-0000-0000-000000000007';
set local role anon;
select is(pg_temp.found('laddoo'), '', '@critical once a special menu''s "order by" has passed its dishes are not found');
reset role;
update public.menu_drop set order_by = now() + interval '1 day', ended_at = now() where id = 'f3d00000-0000-0000-0000-000000000007';
set local role anon;
select is(pg_temp.found('laddoo'), '', 'nor after it has ended');
reset role;
update public.menu_item set is_on = false where business_id = pg_temp.k(1) and name = 'Rajma chawal';
set local role anon;
select is(pg_temp.found('rajma'), '1:Rajma-roti thali', 'the first dish switched off: the next matching one is named');
reset role;
update public.business set status = 'paused', status_reason = 'host_asked' where id = pg_temp.k(1);
set local role anon;
select is(pg_temp.found('rajma'), '', '@critical the kitchen pauses: its dishes are gone from search at once');
select is(pg_temp.found('thali'), '', 'all of them');
reset role;
update public.business set status = 'live' where id = pg_temp.k(1);
select throws_ok($$ update public.business set fssai_status = 'rejected' where id = pg_temp.k(1) $$, '23514', null,
                 '@critical the database refuses a live kitchen without a checked FSSAI number, so search can never meet one');
update public.business set fssai_status = 'checked' where id = pg_temp.k(5);
update public.business set status = 'live', published_at = now() where id = pg_temp.k(5);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-0000000f3001', 'role', 'authenticated')::text, true);
select is(pg_temp.found('rajma'), '1:Rajma-roti thali | 5:Rajma tiffin', 'a signed-in person gets the same as a guest: every live, checked kitchen, and only those');
reset role;

select * from finish();
rollback;
