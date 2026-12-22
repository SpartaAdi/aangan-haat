-- S13e · Ratings, recommendations, facts, milestones. Run: supabase test db (fresh database).
-- Proves: RLS and no direct writes on the 4 new tables; both switches start Off and Off blocks saving and reading (but
-- never removing your own); 4 "Present" marks (second classes count) from a linked adult, never the host, her flat, a
-- stranger or logged-out; one rating per adult; nothing below 5 leaves the database; host, card and page agree and round
-- down; private scores move only in fives; hide / show with an audit row; recommendations need a confirmed flat, count a
-- flat once and never name anyone; classes held survives a purge and a take-back but not an undone day; take-back,
-- account deletion and Download my data.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- H host · H2 other host · M admin · p1 … p12 parents (ids end 01 … 12) · X stranger
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('a0000000-0000-0000-0000-0000013e00' || lpad(i::text, 2, '0'))::uuid, '9198765013' || lpad(i::text, 2, '0'), now(), 'authenticated', 'authenticated' from generate_series(1, 12) i
union all select ('b0000000-0000-0000-0000-0000013e000' || i)::uuid, '91999000134' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 4) i;
create function pg_temp.pid(i int) returns uuid language sql as $$ select ('a0000000-0000-0000-0000-0000013e00' || lpad(i::text, 2, '0'))::uuid $$;
create function pg_temp.hid(i int) returns uuid language sql as $$ select ('b0000000-0000-0000-0000-0000013e000' || i)::uuid $$; -- 1 H · 2 H2 · 3 M · 4 X
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true); end $$;
create function pg_temp.p(i int) returns void language sql as $$ select pg_temp.as_user(pg_temp.pid(i)) $$;
create function pg_temp.h(i int default 1) returns void language sql as $$ select pg_temp.as_user(pg_temp.hid(i)) $$;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
create function pg_temp.d(n int) returns date language sql security definer as $$ select private.india_today() + n $$;
create function pg_temp.biz() returns uuid language sql as $$ select '13e11111-0000-0000-0000-000000000001'::uuid $$;
create function pg_temp.rate(o int, te int default null, be int default null, se int default null) returns text language sql as $$
  select coalesce(r ->> 'problem', 'ok') from public.rating_save(pg_temp.v('code'), o, te, be, se) r $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

update public.profile set full_name = 'Priya Sharma', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = pg_temp.hid(1);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.hid(3);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, timings_note, status, published_at)
values (pg_temp.biz(), pg_temp.hid(1), 'class', 'dance', 'Priya''s Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now(), null, 'live', now()),
       ('13e22222-0000-0000-0000-000000000002', pg_temp.hid(2), 'class', 'art_craft', 'Anil''s Art', 'tower', (select id from public.tower where code = 'A1'), 'Drawing and painting for children.', now(), null, 'live', now() - interval '1 minute'),
       ('13e33333-0000-0000-0000-000000000003', pg_temp.hid(2), 'service', 'tailoring', 'Anil''s Tailoring', 'tower', (select id from public.tower where code = 'A1'), 'Alterations and blouse stitching.', now(), 'Any day, on request', 'live', now() - interval '2 minutes');
insert into t select 'code', page_code from public.business where id = pg_temp.biz();
insert into t select 'month', to_char(private.india_today(), 'YYYY-MM');
insert into t select 'svc', page_code from public.business where name = 'Anil''s Tailoring';
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('13eb0000-0000-0000-0000-000000000001', pg_temp.biz(), 'Juniors', '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 30, 1500, 'monthly');
create function pg_temp.b() returns uuid language sql as $$ select '13eb0000-0000-0000-0000-000000000001'::uuid $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;
-- Parent i → student e…i (one child each), joined 60 days ago, linked.
create function pg_temp.sid(i int) returns uuid language sql as $$ select ('13e50000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid $$;
create function pg_temp.eid(i int) returns uuid language sql as $$ select ('13ee0000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
select pg_temp.sid(i), pg_temp.biz(), '98765013' || lpad(i::text, 2, '0'), 'Parent', 'Child', '5-7', pg_temp.pid(i), 'parent_confirmed' from generate_series(1, 12) i;
insert into public.enrollment (id, batch_id, student_id, joined_on) select pg_temp.eid(i), pg_temp.b(), pg_temp.sid(i), pg_temp.d(-60) from generate_series(1, 12) i;
create function pg_temp.mark(i int, day int, st text default 'present') returns void language sql as $$
  insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values (pg_temp.b(), pg_temp.eid(i), pg_temp.sid(i), pg_temp.d(day), st) $$;

-- ---------- Shape and RLS ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.page_rating'::regclass, 'public.page_recommendation'::regclass,
  'public.page_stars_hidden'::regclass, 'public.class_day'::regclass)), '@critical RLS on all four new tables');
select is((select array_agg(distinct table_name || ':' || grantee || ':' || privilege_type) from information_schema.role_table_grants
  where table_name in ('page_rating', 'page_recommendation', 'page_stars_hidden', 'class_day') and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')),
  array['page_rating:authenticated:SELECT', 'page_recommendation:authenticated:SELECT'], '@critical no direct writes; only signed-in reads (own rows) on two of them');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname ~ 'rating|recommend|trust|stars' and has_function_privilege('anon', p.oid, 'execute')), 0, '@critical logged-out can call none of the new functions');
select is((select array_agg(p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname in ('trust_on', 'class_day_add', 'class_day_undo', 'same_flat', 'linked_students', 'rate_state', 'counted_ratings', 'avg_down',
    'page_stars', 'score_shown', 'recommend_count', 'page_since', 'classes_held', 'page_trust', 'host_trust_json') and has_function_privilege('authenticated', p.oid, 'execute')), null, 'the helpers are private');
select is(array(select a.attname::text from pg_attribute a where a.attrelid = 'public.class_day'::regclass and a.attnum > 0 order by 1),
  array['batch_id', 'business_id', 'session_date', 'slot_id'], 'classes held keeps no person');

-- ---------- Switches start Off ----------
select is((select array_agg(value order by key) from private.app_setting where key in ('ratings', 'recommendations')), array['off', 'off'], '@critical both switches start Off');
select pg_temp.mark(i, -n) from generate_series(1, 12) i, generate_series(1, 4) n where not (i = 3 and n = 4) and i <> 4;
set local role authenticated;
select pg_temp.p(1);
select is(pg_temp.rate(5), 'off', '@critical ratings Off: a direct call can''t save');
select is(public.my_rating_row(pg_temp.eid(1)), null, '… and no row on the class page');
select pg_temp.h(3);
select throws_ok($$ select public.admin_trust_set('photo_review', true) $$, '22023', null, 'only the two switches');
select lives_ok($$ select public.admin_trust_set('ratings', true) $$, 'admin turns ratings On');
select pg_temp.h(1);
select throws_ok($$ select public.admin_trust_set('ratings', false) $$, '42501', 'admin only', '@critical a host can''t touch the switch');
select throws_ok($$ select public.admin_ratings() $$, '42501', 'admin only', '@critical … or read the admin list');
select throws_ok($$ select public.admin_stars_set(pg_temp.biz(), true, 'complaint') $$, '42501', 'admin only', '@critical … or hide stars');
reset role;
select is((select action || ':' || reason from public.audit_log order by id desc limit 1), 'settings.ratings:on', 'in the audit log');

-- ---------- Who may rate ----------
set local role authenticated;
select pg_temp.p(3);
select is(pg_temp.rate(5), 'marks', '@critical 3 Present marks: refused');
select is(public.my_rating_row(pg_temp.eid(3)), null, 'no row, no hint, no countdown');
select ok(not (public.my_rating(pg_temp.v('code'))::text ~ '[0-9]+ of|left|count'), '… and the screen''s facts carry no count');
select pg_temp.p(4);
select is(pg_temp.rate(5), 'marks', '@critical no marks: refused');
select pg_temp.h(1);
select is(pg_temp.rate(5), 'own', '@critical not on your own page');
select pg_temp.h(4);
select is(pg_temp.rate(1), 'link', '@critical a stranger is refused');
select is(public.my_rating_row(pg_temp.eid(1)), null, '… and learns nothing from someone else''s class');
reset role; set local role anon;
select throws_ok($$ select public.rating_save(pg_temp.v('code'), 5) $$, '42501', null, '@critical logged-out is refused');
select throws_ok($$ select count(*) from public.page_rating $$, '42501', null, '@critical logged-out can''t read ratings');
reset role;
update public.profile set tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = pg_temp.pid(5);
set local role authenticated;
select pg_temp.p(5);
select is(pg_temp.rate(5), 'flat', '@critical someone from the host''s confirmed flat is refused');
reset role;
update public.profile set flat_no = 'B2-103' where id = pg_temp.pid(5);
-- A second class counts: parent 3's 4th Present is in one.
insert into public.batch_extra_slot (id, batch_id, session_date, start_time, end_time) values ('13e60000-0000-0000-0000-000000000001', pg_temp.b(), pg_temp.d(-1), '18:00', '19:00');
insert into public.attendance_extra (slot_id, batch_id, enrollment_id, student_id, session_date, status)
values ('13e60000-0000-0000-0000-000000000001', pg_temp.b(), pg_temp.eid(3), pg_temp.sid(3), pg_temp.d(-1), 'present');
set local role authenticated;
select pg_temp.p(3);
select is(pg_temp.rate(4), 'ok', '@critical a second class''s mark counts');
select is(public.rating_remove(pg_temp.biz()), true, 'removed again');
-- Two children on one page: 2 + 2 marks together, one rating.
reset role;
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
values (pg_temp.sid(40), pg_temp.biz(), '9876501304', 'Parent', 'Second', '8-10', pg_temp.pid(4), 'parent_confirmed');
insert into public.enrollment (id, batch_id, student_id, joined_on) values (pg_temp.eid(40), pg_temp.b(), pg_temp.sid(40), pg_temp.d(-60));
select pg_temp.mark(4, -1), pg_temp.mark(4, -2), pg_temp.mark(4, -3, 'absent'), pg_temp.mark(40, -1);
set local role authenticated;
select pg_temp.p(4);
select is(pg_temp.rate(5), 'marks', 'absent never counts: 3 Present between two children');
reset role; select pg_temp.mark(40, -2); set local role authenticated;
select is(pg_temp.rate(1), 'ok', '@critical two children''s marks add up');
select is(pg_temp.rate(4, 5, 4, 3), 'ok', 'changing it');
select is((select array_agg(overall::int) from public.page_rating), array[4], '@critical one rating, the latest only');
select is(public.my_rating_row(pg_temp.eid(4)) ->> 'rated', 'true', 'the row now says Change your rating');
select is(pg_temp.rate(null), 'overall', 'the overall stars are required');
select is(pg_temp.rate(6), 'overall', '… 1 to 5');
select is(pg_temp.rate(4, 9), 'score', '… and so are the others');
select throws_ok($$ insert into public.page_rating (business_id, profile_id, overall) values (pg_temp.biz(), pg_temp.pid(1), 5) $$, '42501', null, '@critical no direct insert');
select throws_ok($$ update public.page_rating set overall = 5 $$, '42501', null, '@critical no direct update');
select is((select public.rating_save(pg_temp.v('svc'), 5) ->> 'problem'), 'gone', 'only class pages have ratings');
reset role;
select is((select batch_id from public.page_rating), pg_temp.b(), 'the class is kept as a tag');

-- Someone who left can still rate while linked.
update public.enrollment set status = 'left', left_on = pg_temp.d(-1) where id = pg_temp.eid(1);
set local role authenticated;
select pg_temp.p(1);
select is(jsonb_array_length(public.my_trust() -> 'can_rate'), 1, 'a class she left is listed');
select is(pg_temp.rate(5, 5), 'ok', '@critical someone who left can still rate');
select pg_temp.p(2);
select is(pg_temp.rate(5, 5), 'ok', 'third'); -- counted: p1 5, p2 5, p4 4
select pg_temp.p(3);
select is(pg_temp.rate(5, 5), 'ok', 'fourth');

-- ---------- Nothing public below 5 ----------
reset role; set local role anon;
select ok(not (public.public_page(pg_temp.v('code'))::text ~ 'stars|"avg"'), '@critical 4 ratings: the page has no stars and no count');
select ok(not (public.feed_live()::text ~ 'stars|"avg"'), '@critical … and neither has any card');
insert into t select 'order0', (select string_agg(x ->> 'code', ',' order by o) from jsonb_array_elements(public.feed_live()) with ordinality q(x, o));
reset role; set local role authenticated;
select pg_temp.h(1);
select is(public.host_trust(pg_temp.biz()) -> 'ratings', '{"n": 4, "hidden": false}'::jsonb, '@critical the host gets "4 ratings so far" and nothing else');
select is((select count(*)::int from public.page_rating), 0, '@critical the host can''t read a single row');
select is(public.my_data_export() -> 'page_ratings' -> 0 ->> 'average', null, '@critical her Excel has no average');
select is(public.my_data_export() -> 'page_ratings' -> 0 ->> 'ratings', '4', '… only the count');
select pg_temp.h(3);
select is((select count(*)::int from public.page_rating), 0, 'the admin can''t read rows either');

-- ---------- From 5: one number everywhere, rounded down ----------
select pg_temp.p(5);
select is(pg_temp.rate(5, 4), 'ok', 'fifth'); -- 5,5,4,5,5 = 24 / 5 = 4.8
reset role; set local role anon;
select is(public.public_page(pg_temp.v('code')) -> 'trust' -> 'stars', '{"avg": 4.8, "n": 5, "learners": false}'::jsonb, '@critical 5 ratings: the page shows 4.8 from 5');
select is((select x -> 'stars' from jsonb_array_elements(public.feed_live()) x where x ->> 'code' = pg_temp.v('code')), public.public_page(pg_temp.v('code')) -> 'trust' -> 'stars', '@critical the card says the same');
reset role; set local role authenticated;
select pg_temp.h(1);
select is(public.host_trust(pg_temp.biz()) -> 'ratings' ->> 'avg', '4.8', '@critical and so does the host''s screen');
select is(public.host_trust(pg_temp.biz()) -> 'ratings' -> 'teaching', '{"n": 5, "avg": 4.8}'::jsonb, 'Teaching: 5 answers');
select is(public.host_trust(pg_temp.biz()) -> 'ratings' ->> 'service', null, '@critical Service: 1 answer, not shown');
select is(array(select k from jsonb_object_keys(public.host_trust(pg_temp.biz()) -> 'ratings') k order by 1), array['avg', 'behaviour', 'hidden', 'learners', 'n', 'service', 'teaching'], '@critical no name, date, batch or single rating');
select ok(not (public.host_trust(pg_temp.biz())::text ~ '13e00|98765|13e5|2026-|2027-'), '@critical no id, number or date in her totals');
select throws_ok($$ select public.host_trust('13e22222-0000-0000-0000-000000000002') $$, '42501', 'not yours', '@critical not another host''s totals');
select pg_temp.p(6); select is(pg_temp.rate(1, 1), 'ok', 'a sixth, unhappy');
select pg_temp.p(7); select is(pg_temp.rate(5), 'ok', 'a seventh');
select pg_temp.h(1);
select is(public.host_trust(pg_temp.biz()) -> 'ratings' -> 'teaching', '{"n": 5, "avg": 4.8}'::jsonb, '@critical a sixth answer doesn''t move the private score (Q6)');
select is(public.host_trust(pg_temp.biz()) -> 'ratings' ->> 'avg', '4.2', 'the overall stars are live: 30 / 7 = 4.28 → 4.2');
reset role; set local role anon;
select is((select string_agg(x ->> 'code', ',' order by o) from jsonb_array_elements(public.feed_live()) with ordinality q(x, o)), pg_temp.v('order0'), '@critical stars don''t change the feed''s order');
reset role;
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private')
  and p.proname in ('trending', 'trending_live', 'feed_live', 'search_live', 'my_saved') and p.prosrc ~ 'page_rating|page_recommendation|page_stars|recommend_count'), '@critical feed, search, Saved and Trending never read them');
update public.student set age_band = 'adults' where id = pg_temp.sid(7);
set local role authenticated; select pg_temp.p(7); select is(pg_temp.rate(5), 'ok', 'saved');
reset role; set local role anon;
select is(public.public_page(pg_temp.v('code')) -> 'trust' -> 'stars' ->> 'learners', 'true', 'an adult learner: "students and parents"');
reset role;
-- Later the host's flat is confirmed to be the same as a rater's: that one stops counting.
update public.profile set tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = pg_temp.pid(6);
select is(private.page_stars(pg_temp.biz()) ->> 'n', '6', 'a rating from the host''s own flat never counts');
update public.profile set flat_status = 'unverified' where id = pg_temp.pid(6);

-- A host removing a Present mark can't lock or erase a rating.
delete from public.attendance where enrollment_id = pg_temp.eid(2) and session_date = pg_temp.d(-1);
set local role authenticated; select pg_temp.p(2);
select is(pg_temp.rate(5, 5), 'ok', 'already rated, 3 marks left: she can still change it');

-- ---------- Hide / Show stars ----------
select pg_temp.h(3);
select throws_ok($$ select public.admin_stars_set(pg_temp.biz(), true, 'low_score') $$, '22023', 'bad reason', 'a low score is not a reason');
select lives_ok($$ select public.admin_stars_set(pg_temp.biz(), true, 'complaint') $$, 'Hide stars');
select is(public.admin_ratings() -> 'pages' -> (pg_temp.biz()::text) ->> 'n', '7', 'admin still sees the count');
select ok(not (public.admin_ratings()::text ~ 'a0000000|Parent'), '@critical … and no person');
select pg_temp.h(1);
select is(public.host_trust(pg_temp.biz()) -> 'ratings', '{"hidden": true}'::jsonb, 'the host sees only that they are hidden');
reset role; set local role anon;
select ok(not (public.public_page(pg_temp.v('code'))::text ~ 'stars') and not (public.feed_live()::text ~ 'stars'), '@critical hidden: no stars on the page or a card');
reset role; set local role authenticated; select pg_temp.h(3);
select public.admin_stars_set(pg_temp.biz(), false);
reset role;
select is((select array_agg(action || coalesce(':' || reason, '') order by id) from public.audit_log where action like 'rating.%'), array['rating.stars_hidden:complaint', 'rating.stars_shown'], 'both in the audit log');

-- ---------- Switched Off again ----------
set local role authenticated; select pg_temp.h(3); select public.admin_trust_set('ratings', false);
select pg_temp.h(1);
select is(public.host_trust(pg_temp.biz()) ->> 'ratings', null, '@critical Off: the host reads nothing');
select is(public.host_trust(pg_temp.biz()) -> 'milestones' ->> 'ratings', null, '… and has no ratings milestone');
select pg_temp.p(7);
select is(pg_temp.rate(1), 'off', '@critical Off: nothing can be saved');
select is(public.my_trust() -> 'ratings' -> 0 ->> 'overall', '5', '… but she still sees her own');
select is(jsonb_array_length(public.my_data_export() -> 'my_ratings'), 1, '… in her Excel too');
select is(public.rating_remove(pg_temp.biz()), true, '@critical … and can remove it');
reset role; set local role anon;
select ok(not (public.public_page(pg_temp.v('code'))::text ~ 'stars') and not (public.feed_live()::text ~ 'stars'), '@critical Off: no stars anywhere');
reset role; set local role authenticated; select pg_temp.h(3); select public.admin_trust_set('ratings', true); reset role;

-- ---------- Recommend ----------
set local role authenticated; select pg_temp.p(5);
select is(public.recommend_state(pg_temp.biz()), null, 'recommendations Off: no button');
select throws_ok($$ select public.recommend_set(pg_temp.biz(), true) $$, '42501', 'not allowed', '@critical … and the database refuses');
select pg_temp.h(3); select public.admin_trust_set('recommendations', true);
select pg_temp.p(8);
select throws_ok($$ select public.recommend_set(pg_temp.biz(), true) $$, '42501', 'not allowed', '@critical a flat that isn''t confirmed: refused');
select is(public.recommend_state(pg_temp.biz()), null, '… and no button');
select pg_temp.h(1);
select throws_ok($$ select public.recommend_set(pg_temp.biz(), true) $$, '42501', 'not allowed', '@critical not your own page');
reset role; set local role anon;
select throws_ok($$ select public.recommend_set(pg_temp.biz(), true) $$, '42501', null, '@critical not logged-out');
reset role;
-- p1 … p4 in four flats, p6 in p5's flat, p8 in the host's flat.
update public.profile set tower_id = (select id from public.tower where code = 'A3'), flat_no = 'A3-10' || right(id::text, 1), flat_status = 'verified' where id in (pg_temp.pid(1), pg_temp.pid(2), pg_temp.pid(3), pg_temp.pid(4), pg_temp.pid(9));
update public.profile set tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-103', flat_status = 'verified' where id = pg_temp.pid(6);
update public.profile set tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = pg_temp.pid(8);
set local role authenticated;
select pg_temp.p(8);
select is(public.recommend_state(pg_temp.biz()), null, '@critical not from the host''s flat');
select pg_temp.p(5);
select is(public.recommend_state(pg_temp.biz()), false, 'a confirmed flat: the button, not pressed');
select is(public.recommend_set(pg_temp.biz(), true), true, 'Recommend');
select is(public.recommend_set(pg_temp.biz(), true), true, 'a double tap changes nothing');
select is(public.recommend_state(pg_temp.biz()), true, 'pressed');
select pg_temp.p(1); select public.recommend_set(pg_temp.biz(), true);
select pg_temp.p(2); select public.recommend_set(pg_temp.biz(), true);
select pg_temp.p(3); select public.recommend_set(pg_temp.biz(), true);
select pg_temp.p(6); select public.recommend_set(pg_temp.biz(), true);
reset role; set local role anon;
select ok(not (public.public_page(pg_temp.v('code'))::text ~ 'recommends'), '@critical 5 people in 4 flats: nothing public (one flat counts once)');
reset role; set local role authenticated;
select pg_temp.h(1);
select is(public.host_trust(pg_temp.biz()) ->> 'recommends', '4', 'the host sees the count');
select is((select count(*)::int from public.page_recommendation), 0, '@critical … and never who');
select pg_temp.p(4); select public.recommend_set(pg_temp.biz(), true);
reset role; set local role anon;
select is(public.public_page(pg_temp.v('code')) -> 'trust' ->> 'recommends', '5', '@critical from 5 flats: "5 neighbours recommend"');
select ok(not (public.feed_live()::text ~ 'recommends'), 'not on the card');
reset role;
update public.profile set flat_status = 'unverified' where id = pg_temp.pid(4);
select is(private.recommend_count(pg_temp.biz()), 4, 'only flats still confirmed count');
set local role authenticated; select pg_temp.p(1);
select is(public.recommend_set(pg_temp.biz(), false), false, 'tap again: undone');
select is((select count(*)::int from public.page_recommendation), 0, 'gone');
select throws_ok($$ insert into public.page_recommendation (business_id, profile_id) values (pg_temp.biz(), pg_temp.pid(1)) $$, '42501', null, '@critical no direct insert');
select pg_temp.p(5);
select is(public.recommend_state('13e33333-0000-0000-0000-000000000003'), false, 'any live page, not only classes');
select pg_temp.h(3); select public.admin_trust_set('recommendations', false);
select pg_temp.p(5);
select is(jsonb_array_length(public.my_trust() -> 'recommendations'), 1, 'Off: my own is still listed');
select is(public.recommend_set(pg_temp.biz(), false), false, '@critical … and can be removed');
reset role;
select is((select count(*)::int from public.page_recommendation where profile_id = pg_temp.pid(5)), 0, '… and it is gone');

-- ---------- Classes held ----------
select is(private.classes_held(pg_temp.biz()), 5, '4 days + one second class');
set local role anon;
select is(public.public_page(pg_temp.v('code')) -> 'trust' ->> 'classes', null, 'below 10: not shown');
select is(public.public_page(pg_temp.v('code')) -> 'trust' ->> 'since', pg_temp.v('month'), 'On Aangan since this month');
reset role; set local role authenticated; select pg_temp.h(1);
select public.attendance_set(pg_temp.b(), pg_temp.d(-n), jsonb_build_array(jsonb_build_object('e', pg_temp.eid(9), 's', 'present'))) from generate_series(5, 10) n;
reset role;
select is(private.classes_held(pg_temp.biz()), 11, 'six more days marked by the host');
set local role anon;
select is(public.public_page(pg_temp.v('code')) -> 'trust' ->> 'classes', '11', 'from 10: "11 classes held"');
reset role; set local role authenticated; select pg_temp.h(1);
select public.attendance_set(pg_temp.b(), pg_temp.d(-10), jsonb_build_array(jsonb_build_object('e', pg_temp.eid(9), 's', null)));
reset role;
select is(private.classes_held(pg_temp.biz()), 10, 'the host undoes a whole day: that class stops counting');
set local role authenticated; select pg_temp.h(1);
select public.attendance_set(pg_temp.b(), pg_temp.d(-1), jsonb_build_array(jsonb_build_object('e', pg_temp.eid(9), 's', null)));
reset role;
select is(private.classes_held(pg_temp.biz()), 10, 'one child undone, others marked: it still counts');
update public.enrollment set status = 'left', left_on = pg_temp.d(-91) where id = pg_temp.eid(9);
select set_config('request.jwt.claims', '{"role":"service_role"}', true); -- the nightly job has no user
set local role service_role;
select is(public.system_purge_left_students(), 1, 'the 90-day clean-up');
reset role;
select is((select count(*)::int from public.attendance where student_id = pg_temp.sid(9)), 0, '… deletes the marks');
select is(private.classes_held(pg_temp.biz()), 10, '@critical … and the number stays');
set local role authenticated; select pg_temp.h(1);
select public.student_delete(pg_temp.sid(12));
reset role;
select is(private.classes_held(pg_temp.biz()), 10, 'deleting a student row isn''t undoing a class');
-- First publish wins over a later one.
insert into public.audit_log (at, actor_id, actor_kind, action, target) values ('2026-10-05T10:00:00+05:30', pg_temp.hid(1), 'user', 'page.published', 'business:' || pg_temp.biz()::text);
select is(private.page_since(pg_temp.biz()), '2026-10', 'hiding and publishing again doesn''t reset "since"');

-- ---------- Milestones ----------
insert into public.class_day (business_id, batch_id, session_date) select pg_temp.biz(), pg_temp.b(), x::date from unnest(array['2025-11-03', '2025-12-01', '2026-01-05', '2026-03-02']) x;
insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method, marked_at) values
  (pg_temp.biz(), pg_temp.eid(2), '2025-11-01', 1500, 1500, 'paid', 'upi', now()), (pg_temp.biz(), pg_temp.eid(3), '2025-11-01', 1500, 1500, 'paid', 'upi', now()), (pg_temp.biz(), pg_temp.eid(2), '2025-12-01', 1500, 1500, 'due', null, null);
set local role authenticated; select pg_temp.h(1);
select ok((public.host_trust(pg_temp.biz()) -> 'milestones' ->> 'months')::int >= 3, 'months in a row: Nov, Dec, Jan');
select is(public.host_trust(pg_temp.biz()) -> 'milestones' ->> 'fees', '1', 'one month with a fee recorded');
select is(public.host_trust(pg_temp.biz()) -> 'milestones' ->> 'families', '9', 'families now: siblings count once, the ones who left don''t');
select pg_temp.h(2);
select is(public.host_trust('13e22222-0000-0000-0000-000000000002') -> 'milestones' ->> 'fees', null, 'nothing to pay: no fees milestone');
select is(public.host_trust('13e33333-0000-0000-0000-000000000003') ->> 'milestones', null, 'class pages only');
reset role;

-- ---------- Take-back and account deletion ----------
select is((select count(*)::int from public.page_rating where profile_id = pg_temp.pid(4)), 1, 'parent 4 (two children) has a rating');
insert into t select 'held', private.classes_held(pg_temp.biz())::text;
set local role authenticated; select pg_temp.p(4);
select is(public.child_data_withdraw(pg_temp.sid(4), 'en')::text, 'ok', 'taken back');
reset role;
select is((select count(*)::int from public.page_rating where profile_id = pg_temp.pid(4)), 1, 'one child taken back, the other still linked: the rating stays');
set local role authenticated; select pg_temp.p(4);
select is(public.child_data_withdraw(pg_temp.sid(40), 'en')::text, 'ok', 'taken back');
reset role;
select is((select count(*)::int from public.page_rating where profile_id = pg_temp.pid(4)), 0, '@critical the last child taken back: the rating goes');
select is(private.classes_held(pg_temp.biz())::text, pg_temp.v('held'), '@critical … and "classes held" doesn''t move');
select is((select count(*)::int from public.page_rating where profile_id = pg_temp.pid(1)), 1, 'parent 1 left the class: her rating stays');
delete from auth.users where id = pg_temp.pid(1);
select is((select count(*)::int from public.page_rating where profile_id = pg_temp.pid(1)), 0, '@critical account deleted: the rating goes');
delete from auth.users where id = pg_temp.pid(2);
select is((select count(*)::int from public.page_recommendation where profile_id = pg_temp.pid(2)), 0, '@critical … and the recommendation');
delete from public.business where id = pg_temp.biz();
select is((select count(*)::int from public.page_rating) + (select count(*)::int from public.class_day), 0, 'page deleted: everything goes');

select * from finish();
rollback;
