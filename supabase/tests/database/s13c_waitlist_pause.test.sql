-- S13c run 2 · Waitlist, pause a fee, two offers. Run: supabase test db (fresh database).
-- Proves: RLS and no direct access on the 3 new tables; child-2 works only for the waitlist; the host never gets a flat
-- and gets the number only after Offer seat; no count or position reaches a parent or the public; Enrol (incl. over the
-- seats) moves the consent; leaving, taking back, archiving and 180 days wipe the name; the pause sum (discount, fewer
-- days, joined mid-month, left, cancelled class; extra / second classes never count); a paid or "I've paid" month is
-- frozen; per-class fees count both marks and can't be paused; every reader shows the same amount; offers' rules.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000013d1', '919990001311', now(), 'authenticated', 'authenticated'),  -- H: host
  ('b0000000-0000-0000-0000-0000000013d2', '919990001312', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-0000000013d3', '919876501313', now(), 'authenticated', 'authenticated'),  -- P: parent
  ('d0000000-0000-0000-0000-0000000013d4', '919876501314', now(), 'authenticated', 'authenticated'),  -- P2: another parent
  ('e0000000-0000-0000-0000-0000000013d5', null, null, 'authenticated', 'authenticated');             -- N: no mobile
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-0000000013d1';
update public.profile set full_name = 'Neha Verma', tower_id = (select id from public.tower where code = 'B7'), flat_no = 'B7-904' where id = 'c0000000-0000-0000-0000-0000000013d3';
update public.profile set full_name = 'Meera Rao' where id = 'd0000000-0000-0000-0000-0000000013d4';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.h() returns void language sql as $$ select pg_temp.as_user('a0000000-0000-0000-0000-0000000013d1') $$;
create function pg_temp.h2() returns void language sql as $$ select pg_temp.as_user('b0000000-0000-0000-0000-0000000013d2') $$;
create function pg_temp.p() returns void language sql as $$ select pg_temp.as_user('c0000000-0000-0000-0000-0000000013d3') $$;
create function pg_temp.p2() returns void language sql as $$ select pg_temp.as_user('d0000000-0000-0000-0000-0000000013d4') $$;
create function pg_temp.n() returns void language sql as $$ select pg_temp.as_user('e0000000-0000-0000-0000-0000000013d5') $$;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
-- m0 = this month, m1 = last month (always over, so its sums don't depend on today's date).
insert into t select 'm0', date_trunc('month', private.india_today())::date::text;
insert into t select 'm1', (date_trunc('month', private.india_today()) - interval '1 month')::date::text;
create function pg_temp.m1(plus int default 0) returns date language sql as $$ select v::date + plus from t where k = 'm1' $$;
create function pg_temp.m0(plus int default 0) returns date language sql as $$ select v::date + plus from t where k = 'm0' $$;
create function pg_temp.join(b text, child text, ver text default 'child-2', self boolean default false) returns jsonb language sql as $$
  select public.waitlist_join(pg_temp.v(b)::uuid, self, child, '5-7', ver, 'en') $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('13d11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000013d1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('13d22222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000013d2', 'class', 'art_craft', 'Anil''s Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now());
update public.business set status = 'live', published_at = now();
insert into t select 'code', page_code from public.business where id = '13d11111-0000-0000-0000-000000000001';

-- ---------- Shape and RLS ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.waitlist_entry'::regclass, 'public.fee_pause'::regclass,
  'public.host_offer'::regclass)), '@critical RLS on all three new tables');
select is((select count(*)::int from information_schema.role_table_grants
  where table_name in ('waitlist_entry', 'fee_pause', 'host_offer') and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')), 0,
  '@critical nobody reads or writes them directly');
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (p.proname ~ 'waitlist|fee_pause|pause_offer|host_offer|purge_scheduling') and has_function_privilege('anon', p.oid, 'execute')),
  array['waitlist_info', 'waitlist_open'], 'logged-out can run only the two public reads');
select ok(not has_function_privilege('authenticated', 'public.system_purge_scheduling()', 'execute'), 'the nightly job is server-only');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname in ('scheduling_on', 'batch_full', 'waitlist_consent_log', 'waitlist_close', 'my_waitlist_entry', 'pause_days',
    'paused_fee', 'fee_usual', 'fee_for', 'pause_json', 'pause_problem') and has_function_privilege('authenticated', p.oid, 'execute')), 'the helpers are private');

-- ---------- Setup ----------
set local role authenticated;
select pg_temp.h();
insert into t select 'full', public.batch_save_v2('13d11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak juniors","days":[1,3,5],"start":"16:30","end":"17:30","age_band":"5-7","capacity":1,"fee":2000,"cycle":"monthly"}') ->> 'id';
insert into t select 'open', public.batch_save_v2('13d11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak seniors","days":[2],"start":"16:30","end":"17:30","age_band":"8-10","capacity":10,"fee":1800,"cycle":"monthly"}') ->> 'id';
insert into t select 'pc', public.batch_save_v2('13d11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak drop-in","days":[1,2,3,4,5,6,7],"start":"08:00","end":"09:00","age_band":"5-7","capacity":10,"fee":200,"cycle":"per_session"}') ->> 'id';
select is(public.roster_add(pg_temp.v('full')::uuid, '[{"phone":"9876501399","parent_name":"Asha","child_first_name":"Dev"}]'::jsonb) ->> 'ok', 'true', 'the class is full');

-- ---------- Waitlist: when it can be joined ----------
reset role; set local role anon;
select is(public.waitlist_open(pg_temp.v('code')), '[]'::jsonb, 'Scheduling Off: no Join the waitlist');
reset role; set local role authenticated;
select pg_temp.p();
select is(pg_temp.join('full', 'Aarav') ->> 'problem', 'off', '… and the database refuses');
select pg_temp.h();
select public.host_tool_set('scheduling', true);
reset role; set local role anon;
select is((select array_agg(k order by k) from jsonb_object_keys(public.waitlist_open(pg_temp.v('code')) -> 0) k), array['id', 'name', 'start'], '@critical the public read has no count');
select is(jsonb_array_length(public.waitlist_open(pg_temp.v('code'))), 1, 'only the full class is listed');
select ok(not (public.waitlist_info(pg_temp.v('full')::uuid)::text ~ 'waiting|position|count|phone|flat'), '@critical the join page''s facts have no count, number or flat');
select is(public.waitlist_info(pg_temp.v('open')::uuid) ->> 'state', 'seat', 'a class with a seat sends parents to the page');
select throws_ok($$ select pg_temp.join('full', 'Aarav') $$, '42501', null, '@critical logged-out can''t join');
reset role; set local role authenticated;
select pg_temp.n();
select is(pg_temp.join('full', 'Aarav') ->> 'problem', 'no_phone', 'a confirmed mobile is needed');
select pg_temp.h();
select is(pg_temp.join('full', 'Aarav') ->> 'problem', 'own', 'not on your own page');
select pg_temp.p();
select is(pg_temp.join('open', 'Aarav') ->> 'problem', 'seat', 'a class with a seat has no waitlist');
select is(pg_temp.join('full', 'Aarav 2') ->> 'problem', 'child', 'no digits in a name');
select is(pg_temp.join('full', 'Aarav', null) ->> 'problem', 'consent', '@critical no consent, no entry');
select is(pg_temp.join('full', 'Aarav', 'child-1') ->> 'problem', 'consent', '@critical the trial wording isn''t enough here');
select is(pg_temp.join('full', 'Aarav') ->> 'ok', 'true', 'joined');
select is(pg_temp.join('full', ' aarav ') ->> 'problem', 'already', 'one open entry per child per class');
select is(pg_temp.join('full', 'Zoya') ->> 'ok', 'true', 'a second child can join');
select pg_temp.p2();
select is(pg_temp.join('full', null, null, true) ->> 'ok', 'true', '"for me" needs no child consent');
reset role;
insert into t select 'w_aarav', id::text from public.waitlist_entry where child_first_name = 'Aarav';
insert into t select 'w_zoya', id::text from public.waitlist_entry where child_first_name = 'Zoya';
insert into t select 'w_self', id::text from public.waitlist_entry where for_self;
update public.waitlist_entry set created_at = now() - interval '3 hours' where id = pg_temp.v('w_aarav')::uuid;
update public.waitlist_entry set created_at = now() - interval '2 hours' where id = pg_temp.v('w_zoya')::uuid;
select is((select array_agg(text_version || ':' || granted) from public.consent where subject_ref = pg_temp.v('w_aarav')::uuid), array['child-2:true'], '@critical child-2 is logged against the entry');
select is((select count(*)::int from public.consent where subject_ref = pg_temp.v('w_self')::uuid), 0, 'no child consent for an adult');
select ok(not private.child_consent_version_ok('child-2') and private.child_consent_version_ok('child-1'), '@critical trials and invites still take child-1 only');

-- ---------- Who sees what ----------
set local role authenticated;
select pg_temp.p();
select is(jsonb_array_length(public.my_waitlist()), 2, 'the parent sees her two entries');
select ok(not (public.my_waitlist()::text ~* 'position|waiting|count|ahead'), '@critical … with no position or count');
select throws_ok($$ select public.host_waitlist(pg_temp.v('full')::uuid) $$, '42501', 'not yours', '@critical a parent can''t open the host''s list');
select is(public.waitlist_leave(pg_temp.v('w_self')::uuid), 'gone', '@critical … or close someone else''s entry');
select pg_temp.h2();
select throws_ok($$ select public.host_waitlist(pg_temp.v('full')::uuid) $$, '42501', 'not yours', '@critical another host sees nothing');
select throws_ok($$ select public.host_waitlist_offer(pg_temp.v('w_aarav')::uuid) $$, '42501', 'not yours', '… and can''t offer');
select throws_ok($$ select public.host_waitlist_remove(pg_temp.v('w_aarav')::uuid) $$, '42501', 'not yours', '… or remove');
select pg_temp.h();
select is((select array_agg(coalesce(x ->> 'child', 'self') order by o) from jsonb_array_elements(public.host_waitlist(pg_temp.v('full')::uuid)) with ordinality q(x, o)),
  array['Aarav', 'Zoya', 'self'], 'in the order they joined');
select is((select array_agg(k order by k) from jsonb_object_keys(public.host_waitlist(pg_temp.v('full')::uuid) -> 0) k),
  array['age_band', 'asked', 'child', 'for_self', 'id', 'offered', 'parent', 'phone'], 'only these fields');
select is(public.host_waitlist(pg_temp.v('full')::uuid) -> 0 ->> 'parent', 'Neha', 'the parent''s first name only');
-- Everything she gets except the random ids and the two times: "904" turns up in a random id about 1 time in 60.
select ok(not ((select jsonb_agg(l - 'id' - 'asked' - 'offered') from jsonb_array_elements(public.host_waitlist(pg_temp.v('full')::uuid)) l)::text ~ 'B7|904|9876501313'), '@critical no flat, tower or number before Offer seat');
select is(public.host_waitlist_enrol(pg_temp.v('w_aarav')::uuid) ->> 'problem', 'not_offered', '@critical Enrol can''t be used to get the number early');
select is(public.host_waitlist_offer(pg_temp.v('w_aarav')::uuid) ->> 'ok', 'true', 'Offer seat');
select is(public.host_waitlist(pg_temp.v('full')::uuid) -> 0 ->> 'phone', '9876501313', 'now the number shows');
select ok(public.host_waitlist(pg_temp.v('full')::uuid) -> 1 ->> 'phone' is null, '@critical … for that family only');
select ok(not ((select jsonb_agg(l - 'id' - 'asked' - 'offered') from jsonb_array_elements(public.host_waitlist(pg_temp.v('full')::uuid)) l)::text ~ 'B7|904'), '@critical still no flat');
select pg_temp.p();
select ok(public.my_waitlist() -> 0 ->> 'offered' is not null, 'the parent sees a seat was offered');

-- ---------- Enrol, over the seats ----------
select pg_temp.h();
select is(public.host_waitlist_enrol(pg_temp.v('w_aarav')::uuid) ->> 'problem', 'over', 'full: the same "over the seats" question');
select is(public.host_waitlist_enrol(pg_temp.v('w_aarav')::uuid, true) ->> 'ok', 'true', 'Enrol anyway');
reset role;
insert into t select 'e_aarav', e.id::text from public.enrollment e join public.student s on s.id = e.student_id where s.child_first_name = 'Aarav';
insert into t select 's_aarav', s.id::text from public.student s where s.child_first_name = 'Aarav';
select is((select status || ':' || coalesce(child_first_name, '-') || ':' || coalesce(child_key, '-') from public.waitlist_entry where id = pg_temp.v('w_aarav')::uuid), 'joined:-:-', '@critical the entry closes and its name is wiped');
select is((select parent_profile_id::text || ':' || consent_state from public.student where id = pg_temp.v('s_aarav')::uuid), 'c0000000-0000-0000-0000-0000000013d3:parent_confirmed', 'the parent is linked');
select is((select text_version from public.consent where subject_ref = pg_temp.v('s_aarav')::uuid and granted), 'child-2', 'the consent moves with the child');
set local role authenticated;
select pg_temp.p();
select is(public.my_consent_cards(), '[]'::jsonb, 'nobody is asked twice');
select ok(exists (select 1 from jsonb_array_elements(public.my_consents() -> 'children') c where c ->> 'kind' = 'student' and c ->> 'version' = 'child-2'), 'What you agreed to shows it for the class');
select ok(exists (select 1 from jsonb_array_elements(public.my_consents() -> 'children') c where c ->> 'kind' = 'waitlist' and c ->> 'child' = 'Zoya'), '… and Zoya''s waitlist');
select is(pg_temp.join('full', 'Aarav') ->> 'problem', 'enrolled', 'a child in the class can''t join its waitlist');

-- ---------- Leaving, taking back, removing, closing ----------
select is(public.child_data_withdraw(pg_temp.v('w_zoya')::uuid, 'en'), 'ok', 'take back the waitlist consent');
reset role;
select is((select status || ':' || coalesce(child_first_name, '-') from public.waitlist_entry where id = pg_temp.v('w_zoya')::uuid), 'left:-', '@critical taking back closes the entry and wipes the name at once');
select is((select granted from public.consent where subject_ref = pg_temp.v('w_zoya')::uuid order by decided_at desc, id desc limit 1), false, '… and is logged');
set local role authenticated;
select pg_temp.p2();
select is(public.waitlist_leave(pg_temp.v('w_self')::uuid), 'left', 'Leave');
select is(public.waitlist_leave(pg_temp.v('w_self')::uuid), 'gone', 'twice is harmless');
insert into t select 'w_kabir', pg_temp.join('full', 'Kabir') ->> 'id';
select pg_temp.h();
select is(public.host_waitlist_remove(pg_temp.v('w_kabir')::uuid) ->> 'ok', 'true', 'the host removes one');
select pg_temp.p2();
insert into t select 'w_mira', pg_temp.join('full', 'Mira') ->> 'id';
insert into t select 'w_old', pg_temp.join('full', 'Old') ->> 'id';
reset role;
select is((select count(*)::int from public.waitlist_entry where status not in ('waiting', 'offered') and (child_first_name is not null or child_key is not null)), 0, '@critical no closed entry keeps a name');
update public.waitlist_entry set created_at = now() - interval '181 days' where id = pg_temp.v('w_old')::uuid;
update public.waitlist_entry set closed_at = now() - interval '91 days' where id = pg_temp.v('w_kabir')::uuid;
set local role service_role;
select is(public.system_purge_scheduling() - 'offers', '{"expired":1,"deleted":1}'::jsonb, 'the nightly job: 180 days closes, 90 days after closing deletes');
reset role;
select is((select status || ':' || coalesce(child_first_name, '-') from public.waitlist_entry where id = pg_temp.v('w_old')::uuid), 'expired:-', '… with the name wiped');
-- Scheduling Off: no new joins, the existing entry stays usable.
set local role authenticated;
select pg_temp.h();
select public.host_tool_set('scheduling', false);
select is((public.host_waitlist_state(pg_temp.v('full')::uuid) ->> 'waiting')::int, 1, 'Off keeps the existing entry');
select is(public.host_waitlist_offer(pg_temp.v('w_mira')::uuid) ->> 'ok', 'true', '… and it still works');
select public.host_tool_set('scheduling', true);
-- The daily limit: 10 a day per person (P2 has used 4).
select pg_temp.p2();
select is((select count(*)::int from unnest(array['Aa','Ab','Ac','Ad','Ae','Af']) c where pg_temp.join('full', c) ->> 'ok' = 'true'), 6, 'ten a day are fine');
select is(pg_temp.join('full', 'Ag') ->> 'problem', 'daily', 'the eleventh isn''t');

-- ---------- Pause: the sum ----------
reset role;
select is(private.paused_fee(2000, 12, 4), 1333, '@critical 8 of 12 classes: ₹2,000 → ₹1,333');
-- Aarav was in the whole of last month, on Mon / Wed / Fri.
update public.enrollment set joined_on = pg_temp.m1(-40) where id = pg_temp.v('e_aarav')::uuid;
update public.enrollment_days set effective_from = pg_temp.m1(-40) where enrollment_id = pg_temp.v('e_aarav')::uuid;
create function pg_temp.cnt(dow int[], a date, b date) returns int language sql as $$
  select count(*)::int from generate_series(a, b, interval '1 day') g where extract(isodow from g)::int = any(dow) $$;
create function pg_temp.set_pause(e text, a int, b int) returns jsonb language sql as $$
  select public.fee_pause_set(pg_temp.v(e)::uuid, pg_temp.m1(), pg_temp.m1(a), pg_temp.m1(b)) $$;
create function pg_temp.amt(e text) returns int language sql security definer as $$ select f.amount from private.fee_for(pg_temp.v(e)::uuid, pg_temp.m1()) f $$;
create function pg_temp.due_amt() returns int language sql security definer as $$ select amount from public.due where id = pg_temp.v('due')::uuid $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;
insert into t select 'tot', pg_temp.cnt('{1,3,5}', pg_temp.m1(), pg_temp.m0(-1))::text;
insert into t select 'cut', pg_temp.cnt('{1,3,5}', pg_temp.m1(7), pg_temp.m1(13))::text; -- any 7 days hold exactly 3
select is(pg_temp.v('cut'), '3', 'one week = 3 of her classes');
set local role authenticated;
select pg_temp.h();
select public.fees_month('13d11111-0000-0000-0000-000000000001', pg_temp.m1());
select is(public.fee_pause_sheet(pg_temp.v('e_aarav')::uuid, pg_temp.m1(), pg_temp.m1(7), pg_temp.m1(13)) - 'child' - 'parent' - 'batch' - 'month' - 'month_end' - 'from' - 'to' - 'from_leave' - 'saved' - 'on',
  jsonb_build_object('problem', null, 'fee', 2000, 'total', pg_temp.v('tot')::int, 'paused', 3, 'amount', round(2000.0 * (pg_temp.v('tot')::int - 3) / pg_temp.v('tot')::int)::int), 'the sum before saving');
select is(pg_temp.amt('e_aarav'), 2000, 'looking changes nothing');
select is(pg_temp.set_pause('e_aarav', 7, 13) ->> 'amount', round(2000.0 * (pg_temp.v('tot')::int - 3) / pg_temp.v('tot')::int)::text, '@critical saved: the fee follows the class days');
insert into t select 'paused_amt', pg_temp.amt('e_aarav')::text;
select pg_temp.h2();
select throws_ok($$ select pg_temp.set_pause('e_aarav', 1, 5) $$, '42501', 'not yours', '@critical another host can''t pause it');
select throws_ok($$ select public.fee_pause_sheet(pg_temp.v('e_aarav')::uuid, pg_temp.m1()) $$, '42501', 'not yours', '@critical … or see it');
select pg_temp.p();
select throws_ok($$ select pg_temp.set_pause('e_aarav', 1, 5) $$, '42501', 'not yours', '@critical nor can the parent');
-- Every reader agrees.
select pg_temp.h();
select is((select (r ->> 'amount') || ':' || (r -> 'pause' ->> 'from') || ':' || (r -> 'pause' ->> 'before') from jsonb_array_elements(public.fees_month('13d11111-0000-0000-0000-000000000001', pg_temp.m1()) -> 'rows') r
  where r ->> 'enrollment' = pg_temp.v('e_aarav')), pg_temp.v('paused_amt') || ':' || pg_temp.m1(7) || ':2000', '@critical Fees shows it, with the dates');
select is((public.fees_month('13d11111-0000-0000-0000-000000000001', pg_temp.m1()) ->> 'pending'), pg_temp.v('paused_amt'), '… and the Unpaid total');
select is((select r ->> 'amount' from jsonb_array_elements(public.fees_export_all(pg_temp.m1()) -> 0 -> 'rows') r where r ->> 'enrollment' = pg_temp.v('e_aarav')), pg_temp.v('paused_amt'), '… and the Excel');
select pg_temp.p();
select is((select (r ->> 'amount') || ':' || (r -> 'pause' ->> 'to') from jsonb_array_elements(public.my_fees(pg_temp.v('e_aarav')::uuid) -> 'rows') r where r ->> 'period' = pg_temp.v('m1')),
  pg_temp.v('paused_amt') || ':' || pg_temp.m1(13), '@critical … and the parent');
select ok(public.my_data_export()::text ~ 'paused', '… and the parent''s download');

-- Extra, second and chosen-student classes never change the sum; a cancelled class does.
reset role;
insert into public.batch_extra_session (batch_id, session_date, start_time, end_time)
  select pg_temp.v('full')::uuid, g::date, '16:30', '17:30' from generate_series(pg_temp.m1(), pg_temp.m0(-1), interval '1 day') g where extract(isodow from g) = 2 limit 1;
insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only) values
  (pg_temp.v('full')::uuid, pg_temp.m1(8), '18:00', '19:00', false), (pg_temp.v('full')::uuid, pg_temp.m1(20), '18:00', '19:00', true);
select is(pg_temp.amt('e_aarav')::text, pg_temp.v('paused_amt'), '@critical extra, second and chosen-student classes don''t change the sum');
insert into public.batch_cancel (batch_id, session_date)
  select pg_temp.v('full')::uuid, g::date from generate_series(pg_temp.m1(14), pg_temp.m1(20), interval '1 day') g where extract(isodow from g) = 1;
select is(pg_temp.amt('e_aarav'), round(2000.0 * (pg_temp.v('tot')::int - 4) / (pg_temp.v('tot')::int - 1))::int, 'a cancelled class leaves both counts');
delete from public.batch_cancel where batch_id = pg_temp.v('full')::uuid;
-- Discount first, then the pause.
update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = pg_temp.v('e_aarav')::uuid;
select is(pg_temp.amt('e_aarav'), round(1800.0 * (pg_temp.v('tot')::int - 3) / pg_temp.v('tot')::int)::int, 'after the discount');
update public.enrollment set discount_pct = null, discount_reason = null where id = pg_temp.v('e_aarav')::uuid;
-- Fewer days a week: only Mondays.
insert into t select 'days_before', days::text from public.enrollment_days where enrollment_id = pg_temp.v('e_aarav')::uuid limit 1;
insert into public.enrollment_days (enrollment_id, days, effective_from) values (pg_temp.v('e_aarav')::uuid, '{1}', pg_temp.m1(-39));
select is(pg_temp.amt('e_aarav'), (select round(2000.0 * (c - 1) / c)::int from (select pg_temp.cnt('{1}', pg_temp.m1(), pg_temp.m0(-1)) c) q), 'fewer days a week: that child''s own days');
delete from public.enrollment_days where enrollment_id = pg_temp.v('e_aarav')::uuid and effective_from = pg_temp.m1(-39);
-- Joined part-way, then left part-way.
update public.enrollment set joined_on = pg_temp.m1(7) where id = pg_temp.v('e_aarav')::uuid;
select is(pg_temp.amt('e_aarav'), (select round(2000.0 * (c - 3) / c)::int from (select pg_temp.cnt('{1,3,5}', pg_temp.m1(7), pg_temp.m0(-1)) c) q), 'joined mid-month: only the days in the class');
update public.enrollment set joined_on = pg_temp.m1(-40), status = 'left', left_on = pg_temp.m1(21) where id = pg_temp.v('e_aarav')::uuid;
select is(pg_temp.amt('e_aarav'), round(2000.0 * 6 / 9)::int, 'left mid-month: 21 days = 9 classes, 3 paused');
update public.enrollment set status = 'active', left_on = null where id = pg_temp.v('e_aarav')::uuid;

-- ---------- Pause: refusals and the frozen month ----------
set local role authenticated;
select pg_temp.h();
select is(pg_temp.set_pause('e_aarav', 0, 27) ->> 'ok', case when pg_temp.v('tot')::int > pg_temp.cnt('{1,3,5}', pg_temp.m1(), pg_temp.m1(27)) then 'true' else 'false' end, 'edit: long but not all is fine');
select is(public.fee_pause_set(pg_temp.v('e_aarav')::uuid, pg_temp.m1(), pg_temp.m1(), pg_temp.m0(-1)) ->> 'problem', 'all', 'every class day: use No fee this month');
select is(public.fee_pause_set(pg_temp.v('e_aarav')::uuid, pg_temp.m1(), pg_temp.m1(5), pg_temp.m0(1)) ->> 'problem', 'dates', 'outside the month');
select is(public.fee_pause_set(pg_temp.v('e_aarav')::uuid, pg_temp.m1(), pg_temp.m1(9), pg_temp.m1(5)) ->> 'problem', 'dates', 'the wrong way round');
select throws_ok($$ select public.fee_pause_set(pg_temp.v('e_aarav')::uuid, (pg_temp.m0() + interval '1 month')::date, null, null) $$, '22023', null, 'not a future month');
select is(pg_temp.set_pause('e_aarav', 7, 13) ->> 'ok', 'true', 'back to the week');
reset role;
select is((select count(*)::int from public.fee_pause where enrollment_id = pg_temp.v('e_aarav')::uuid), 1, 'one pause per child per month');
insert into t select 'due', id::text from public.due where enrollment_id = pg_temp.v('e_aarav')::uuid and period = pg_temp.m1();
set local role authenticated;
select pg_temp.p();
select public.due_parent_paid(pg_temp.v('due')::uuid, true);
select pg_temp.h();
select is(pg_temp.set_pause('e_aarav', 1, 3) ->> 'problem', 'said', '@critical "I''ve paid": the pause can''t change');
select is(public.fee_pause_remove(pg_temp.v('e_aarav')::uuid, pg_temp.m1()) ->> 'problem', 'said', '… or go');
reset role;
insert into public.batch_cancel (batch_id, session_date) select pg_temp.v('full')::uuid, g::date from generate_series(pg_temp.m1(14), pg_temp.m1(20), interval '1 day') g where extract(isodow from g) = 1;
set local role authenticated;
select public.fees_month('13d11111-0000-0000-0000-000000000001', pg_temp.m1());
select is(pg_temp.due_amt()::text, pg_temp.v('paused_amt'), '@critical … and a class cancelled later doesn''t change what they paid');
select public.due_mark(pg_temp.v('due')::uuid, 'paid', 'upi');
select is(pg_temp.set_pause('e_aarav', 1, 3) ->> 'problem', 'paid', '@critical paid: refused');
select public.fees_month('13d11111-0000-0000-0000-000000000001', pg_temp.m1());
select is(pg_temp.due_amt()::text, pg_temp.v('paused_amt'), '@critical a paid month never changes');
select public.due_mark(pg_temp.v('due')::uuid, 'waived');
select is(pg_temp.set_pause('e_aarav', 1, 3) ->> 'problem', 'waived', 'No fee this month: refused');
select public.due_mark(pg_temp.v('due')::uuid, 'due');
select is(public.fee_pause_remove(pg_temp.v('e_aarav')::uuid, pg_temp.m1()) ->> 'ok', 'true', 'unpaid again: removed');
select is(pg_temp.due_amt(), 2000, '… and the full fee is back');
select public.host_tool_set('scheduling', false);
select is(pg_temp.set_pause('e_aarav', 7, 13) ->> 'problem', 'off', 'Scheduling Off: no new pause');
select public.host_tool_set('scheduling', true);

-- ---------- Per-class fees ----------
select is(public.roster_add(pg_temp.v('pc')::uuid, '[{"phone":"9876501306","parent_name":"Asha","child_first_name":"Chirag"}]'::jsonb) ->> 'ok', 'true', 'a drop-in student');
reset role;
insert into t select 'e_chirag', e.id::text from public.enrollment e join public.student s on s.id = e.student_id where s.child_first_name = 'Chirag';
update public.enrollment set joined_on = pg_temp.m1(-40) where id = pg_temp.v('e_chirag')::uuid;
insert into public.attendance (enrollment_id, student_id, batch_id, session_date, status)
  select e.id, e.student_id, e.batch_id, pg_temp.m1(9), 'present' from public.enrollment e where e.id = pg_temp.v('e_chirag')::uuid;
insert into public.batch_extra_slot (id, batch_id, session_date, start_time, end_time) values ('13d33333-0000-0000-0000-000000000003', pg_temp.v('pc')::uuid, pg_temp.m1(9), '10:00', '11:00');
insert into public.attendance_extra (slot_id, enrollment_id, student_id, batch_id, session_date, status)
  select '13d33333-0000-0000-0000-000000000003', e.id, e.student_id, e.batch_id, pg_temp.m1(9), 'present' from public.enrollment e where e.id = pg_temp.v('e_chirag')::uuid;
select is((select amount || ':' || sessions from private.fee_for(pg_temp.v('e_chirag')::uuid, pg_temp.m1())), '400:2', '@critical per class: both marks on one day still count');
set local role authenticated;
select pg_temp.h();
select is(pg_temp.set_pause('e_chirag', 7, 13) ->> 'problem', 'cycle', '@critical … and it can''t be paused');
reset role;
insert into public.fee_pause (enrollment_id, month, date_from, date_to) values (pg_temp.v('e_chirag')::uuid, pg_temp.m1(), pg_temp.m1(7), pg_temp.m1(13));
select is(pg_temp.amt('e_chirag'), 400, '… even a leftover row (fee type changed) changes nothing');
delete from public.fee_pause where enrollment_id = pg_temp.v('e_chirag')::uuid;

-- ---------- Offers ----------
set local role authenticated;
select pg_temp.h();
select is((public.host_waitlist_state(pg_temp.v('full')::uuid) ->> 'offer')::boolean, false, 'Scheduling On: nothing to offer');
select public.host_tool_set('scheduling', false);
select is((public.host_waitlist_state(pg_temp.v('full')::uuid) ->> 'offer')::boolean, true, 'O1: a full class');
select is((public.host_waitlist_state(pg_temp.v('open')::uuid) ->> 'offer')::boolean, false, '… not one with seats');
reset role;
select is((select count(*)::int from public.host_offer), 0, 'looking writes nothing');
set local role authenticated;
select public.host_offer_dismiss('waitlist', pg_temp.v('full')::uuid);
select public.host_offer_dismiss('waitlist', pg_temp.v('full')::uuid);
select is((public.host_waitlist_state(pg_temp.v('full')::uuid) ->> 'offer')::boolean, false, 'Not now: quiet');
reset role;
select is((select dismissed from public.host_offer), 1, 'a double tap counts once');
update public.host_offer set quiet_until = now() - interval '1 minute';
set local role authenticated;
select is((public.host_waitlist_state(pg_temp.v('full')::uuid) ->> 'offer')::boolean, true, 'back after 30 days');
select public.host_offer_dismiss('waitlist', pg_temp.v('full')::uuid);
reset role;
update public.host_offer set updated_at = now() - interval '400 days';
set local role authenticated;
select is((public.host_waitlist_state(pg_temp.v('full')::uuid) ->> 'offer')::boolean, false, 'twice: never again');
select throws_ok($$ select public.host_offer_dismiss('waitlist', gen_random_uuid()) $$, '42501', 'not yours', 'only for your own class');
-- O3: a leave of 9 days this month.
reset role;
insert into public.attendance_notice (id, business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to)
  select '13d44444-0000-0000-0000-000000000004', x.business_id, e.batch_id, e.id, e.student_id, 'leave', pg_temp.m0(1), pg_temp.m0(6)
    from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = pg_temp.v('e_aarav')::uuid;
set local role authenticated;
select is(public.host_pause_offer(), null, 'O3: 6 days is too short');
reset role;
update public.attendance_notice set date_to = pg_temp.m0(9) where id = '13d44444-0000-0000-0000-000000000004';
set local role authenticated;
select is(public.host_pause_offer() - 'notice' - 'enrollment', '{"child":"Aarav","days":9,"on":false}'::jsonb, 'O3: 9 days');
select is(public.fee_pause_sheet(pg_temp.v('e_aarav')::uuid, pg_temp.m0()) ->> 'from_leave', 'true', 'the pause page is filled in from the leave');
select pg_temp.h2();
select is(public.host_pause_offer(), null, '@critical another host gets no card');
select throws_ok($$ select public.host_offer_dismiss('pause', '13d44444-0000-0000-0000-000000000004') $$, '42501', 'not yours', '… and can''t dismiss it');
select pg_temp.h();
select public.host_offer_dismiss('pause', '13d44444-0000-0000-0000-000000000004');
select is(public.host_pause_offer(), null, 'Not now: gone for that leave');

-- ---------- Take-back, clean-up, archive, deletion ----------
select public.host_tool_set('scheduling', true);
select is(pg_temp.set_pause('e_aarav', 7, 13) ->> 'ok', 'true', 'a pause to clear');
insert into t select 'last_amt', pg_temp.amt('e_aarav')::text;
select pg_temp.p();
select is(public.child_data_withdraw(pg_temp.v('s_aarav')::uuid, 'en'), 'ok', 'the parent takes Aarav''s details back');
reset role;
select is((select count(*)::int from public.fee_pause p where p.enrollment_id = pg_temp.v('e_aarav')::uuid) + (select count(*)::int from public.waitlist_entry where id = pg_temp.v('w_aarav')::uuid), 0,
  '@critical take-back clears the pause and the waitlist entry');
select is((select text_version || ':' || granted from public.consent where subject_ref = pg_temp.v('s_aarav')::uuid order by decided_at desc, id desc limit 1), 'child-2:false', '… logged against the wording they agreed to');
set local role authenticated;
select pg_temp.h();
select public.fees_month('13d11111-0000-0000-0000-000000000001', pg_temp.m1());
select is(pg_temp.due_amt()::text, pg_temp.v('last_amt'), 'the host''s money record keeps its amount');
select ok(public.my_data_export() -> 'waitlist_requests' is not null and public.my_data_export()::text !~ 'B7-904', 'the host''s download has the waitlist, never a flat');
select public.batch_archive(pg_temp.v('full')::uuid);
reset role;
select is((select count(*)::int from public.waitlist_entry where batch_id = pg_temp.v('full')::uuid and (status in ('waiting', 'offered') or child_first_name is not null)), 0, '@critical archiving the class closes its waitlist and wipes the names');
delete from public.profile where id = 'd0000000-0000-0000-0000-0000000013d4';
select is((select count(*)::int from public.waitlist_entry where profile_id = 'd0000000-0000-0000-0000-0000000013d4'), 0, 'deleting the account deletes the entries');

select * from finish();
rollback;
