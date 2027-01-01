-- F2 (A22) · Changing a page's name. Run: supabase test db.
-- Proves: only the owner can rename her page; the same word guard reads the new name; the length limit holds; a rename of
-- a published page writes exactly one audit line without any name in it; an unchanged name and a never-published draft
-- write none; the page's code (its address and its printed QR) never changes; nobody can call the log function or write
-- the log themselves.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000f2001', '919990092101', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000f2002', '919990092102', now(), 'authenticated', 'authenticated');
update public.profile set full_name = 'Host Asha', flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-0000000f2001';
update public.profile set full_name = 'Host Bina', flat_status = 'verified', flat_no = 'A3-201' where id = 'a0000000-0000-0000-0000-0000000f2002';
insert into public.host_agreement_acceptance (profile_id, version, locale)
select x, private.host_agreement_version(), 'en' from unnest(array['a0000000-0000-0000-0000-0000000f2001', 'a0000000-0000-0000-0000-0000000f2002']::uuid[]) x;
create function pg_temp.as_user(n int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-0000000f200' || n, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('f2000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.as_user(int), pg_temp.pg(int) to authenticated, anon;
create function pg_temp.page(n int, o int, ty text, cat text, nm text, live boolean) returns void language plpgsql as $$
declare uid uuid := ('a0000000-0000-0000-0000-0000000f200' || o)::uuid;
begin
  insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at, host_answers)
  values (pg_temp.pg(n), uid, ty, cat, nm, 'tower', (select id from public.tower where code = 'B2'), 'Small and careful, once a week, at home.', 'By appointment', now(),
          (select jsonb_object_agg(k, false) from unnest(private.host_state_keys(ty)) k));
  if live then update public.business set status = 'live', published_at = now() where id = pg_temp.pg(n); end if;
end $$;
select pg_temp.page(1, 1, 'class', 'art_craft', 'Asha Art', true);
select pg_temp.page(2, 2, 'service', 'tailoring', 'Bina Tailoring', true);
select pg_temp.page(3, 1, 'made', 'candles', 'Asha Candles', false);
-- What the tests read with the owner's eyes closed: the row itself and the log.
create function pg_temp.nm(n int) returns text language sql security definer as $$ select b.name from public.business b where b.id = pg_temp.pg(n) $$;
create function pg_temp.code(n int) returns text language sql security definer as $$ select b.page_code from public.business b where b.id = pg_temp.pg(n) $$;
create function pg_temp.logged(p int) returns text language sql security definer as $$
  select coalesce(string_agg(a.actor_kind || ' ' || right(a.actor_id::text, 1) || ' ' || a.n::text || ' ' || coalesce(a.reason, '-'), ',' order by a.id), '')
  from public.audit_log a where a.action = 'page.renamed' and a.target = 'business:' || pg_temp.pg(p)::text $$;
create function pg_temp.log_text() returns text language sql security definer as $$ select coalesce(string_agg(a::text, ' '), '') from public.audit_log a where a.action = 'page.renamed' $$;
grant execute on function pg_temp.nm(int), pg_temp.code(int), pg_temp.logged(int), pg_temp.log_text() to authenticated, anon;
create temp table code_before as select pg_temp.code(1) as c;
grant select on code_before to authenticated, anon;

-- ---------- 1. The owner ----------
set local role authenticated;
select pg_temp.as_user(1);
select lives_ok($$update public.business set name = 'Asha Art & Craft Studio' where id = pg_temp.pg(1)$$, '@critical the owner renames her published page');
select is(pg_temp.nm(1), 'Asha Art & Craft Studio', 'the new name is saved');
select is(pg_temp.logged(1), 'user 1 1 -', '@critical one audit line: who, which page, no reason');
select is(pg_temp.code(1), (select c from code_before), '@critical the page code is the same: old links and printed QR codes still open the page');
select lives_ok($$update public.business set name = 'Asha Art & Craft Studio' where id = pg_temp.pg(1)$$, 'saving the same name again works');
select lives_ok($$update public.business set name = '  Asha Art & Craft Studio ' where id = pg_temp.pg(1)$$, 'and with spaces around it');
select is(pg_temp.logged(1), 'user 1 1 -', 'an unchanged name writes no second line');
select lives_ok($$update public.business set bio = 'Small groups, once a week, at my home.' where id = pg_temp.pg(1)$$, 'another change to the page');
select is(pg_temp.logged(1), 'user 1 1 -', 'writes no rename line');

-- ---------- 2. The same checks as the other words ----------
select throws_ok($$update public.business set name = 'Asha Art B2-102' where id = pg_temp.pg(1)$$, '23514', null, '@critical a flat number in the new name is refused');
select throws_ok($$update public.business set name = 'Asha Tiffin Service' where id = pg_temp.pg(1)$$, '23514', null, 'a class page can''t be renamed into a kitchen');
select throws_ok($$update public.business set name = '   ' where id = pg_temp.pg(1)$$, '23514', null, 'an empty name is refused');
select throws_ok($$update public.business set name = repeat('a', 61) where id = pg_temp.pg(1)$$, '23514', null, '61 characters are refused');
select lives_ok($$update public.business set name = repeat('a', 60) where id = pg_temp.pg(1)$$, '60 characters fit');
select is(pg_temp.logged(1), 'user 1 1 -,user 1 1 -', 'only the two renames that were saved are in the log');
select ok(pg_temp.log_text() !~* 'asha|studio|aaaa', '@critical the log holds neither the old nor the new name');

-- ---------- 3. A draft that was never published ----------
select lives_ok($$update public.business set name = 'Asha Candle Corner' where id = pg_temp.pg(3)$$, 'a draft takes a new name');
select is(pg_temp.logged(3), '', 'and writes no line: nobody has seen the old one');

-- ---------- 4. Somebody else ----------
select pg_temp.as_user(2);
update public.business set name = 'Taken over' where id = pg_temp.pg(1);
select is(pg_temp.nm(1), repeat('a', 60), '@critical another host can''t rename my page');
select throws_ok($$insert into public.audit_log (actor_id, actor_kind, action, target, n) values (auth.uid(), 'user', 'page.renamed', 'business:' || pg_temp.pg(2)::text, 1)$$, '42501', null, '@critical nobody writes the log by hand');
select throws_ok($$select private.page_renamed_log()$$, '42501', null, '@critical nobody can call the log function');
set local role anon;
select throws_ok($$update public.business set name = 'Taken over' where id = pg_temp.pg(2)$$, '42501', null, '@critical a signed-out visitor can''t rename a page');
select is(pg_temp.nm(2), 'Bina Tailoring', 'and the name is as it was');

select * from finish();
rollback;
