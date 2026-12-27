-- R4a · Becoming a host. What the phone kept is saved once, however often it is sent; "Send for checking" needs a grown-up
-- who agreed to the terms in force, the Host Agreement tick in its present wording, and everything a host can do; only an
-- admin says "Page is fine", and no page goes live for the first time without it (pages that were live before do); one host
-- never sees or changes another's draft; Download my data has the missing rows and only the caller's own; the nightly job
-- deletes a sign-up nobody finished after 7 days and never touches a finished account, a host, a parent or an admin.
-- Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(102);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a4000000-0000-0000-0000-0000000000a1', '919990004401', now(), 'authenticated', 'authenticated'),  -- A: becomes a host
  ('b4000000-0000-0000-0000-0000000000b1', '919990004402', now(), 'authenticated', 'authenticated'),  -- B: another host
  ('c4000000-0000-0000-0000-0000000000c1', '919990004403', now(), 'authenticated', 'authenticated'),  -- C: food
  ('d4000000-0000-0000-0000-0000000000d1', '919990004404', now(), 'authenticated', 'authenticated');  -- D: admin
update public.profile set full_name = 'Asha Rao' where id = 'a4000000-0000-0000-0000-0000000000a1';
update public.profile set full_name = 'Bela Sen' where id = 'b4000000-0000-0000-0000-0000000000b1';
update public.profile set full_name = 'Charu Jain' where id = 'c4000000-0000-0000-0000-0000000000c1';
select private.grant_admin_by_phone('919990004404');
insert into public.consent (profile_id, purpose, granted, text_version, locale)
  select p, q, true, private.legal_version(), 'en' from unnest(array['a4000000-0000-0000-0000-0000000000a1', 'b4000000-0000-0000-0000-0000000000b1', 'c4000000-0000-0000-0000-0000000000c1', 'd4000000-0000-0000-0000-0000000000d1']::uuid[]) p,
    unnest(array['adult_declaration', 'terms_privacy']) q;

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.as_admin(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
grant execute on function pg_temp.as_user(text), pg_temp.as_admin(text) to authenticated, anon;
create function pg_temp.answers(kind text) returns jsonb language sql as $$ select jsonb_object_agg(k, true) from unnest(private.host_state_keys(kind)) k $$;
create temp table t (k text primary key, v jsonb) on commit drop;
grant all on t to authenticated, anon, service_role;
insert into t values
  ('class', jsonb_build_object('id', '44000000-0000-0000-0000-000000000001', 'type', 'class', 'category', 'dance', 'name', 'Asha''s Kathak', 'location_kind', 'tower',
     'tower_id', (select id from public.tower where code = 'B2'), 'audience', '["5-7"]'::jsonb,
     'first', '{"name": "Mon, Wed 5 PM", "days": [1, 3], "start": "17:00", "end": "18:00", "age_band": "5-7", "capacity": 12, "fee": 1500, "cycle": "monthly"}'::jsonb,
     'answers', pg_temp.answers('class'))),
  ('food', jsonb_build_object('id', '44000000-0000-0000-0000-000000000003', 'type', 'food', 'category', 'tiffin', 'name', 'Charu''s Kitchen', 'location_kind', 'tower',
     'tower_id', (select id from public.tower where code = 'B2'),
     'first', '{"name": "Veg thali", "price_paise": 12000, "veg": "veg", "allergens": ["milk"]}'::jsonb, 'answers', pg_temp.answers('food')));

-- ---------- signed out: nothing ----------
set local role anon;
select throws_ok($$select public.host_setup_save('{}')$$, '42501', null, '@critical signed out: no page is saved');
select throws_ok($$select public.my_setup()$$, '42501', null, '@critical signed out: no drafts');
select throws_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', 'x', 'en')$$, '42501', null, '@critical signed out: nothing is sent');
select throws_ok($$select public.admin_page_checks()$$, '42501', null, '@critical signed out: no list of sent pages');
select throws_ok($$select public.admin_page_ok('44000000-0000-0000-0000-000000000001')$$, '42501', null, '@critical signed out: nobody says yes');
select throws_ok($$select public.system_delete_stale_signups()$$, '42501', null, '@critical signed out: no clean-up');
reset role;

-- ---------- what the phone kept is saved once ----------
select pg_temp.as_user('a4000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is(public.host_setup_save((select v from t where k = 'class')) ->> 'page', 'new', 'the page is saved');
select is(public.host_setup_save((select v from t where k = 'class')) ->> 'page', 'kept', 'sent again (double tap, lost connection): the same page');
select is((select count(*)::int from public.business), 1, '@critical one page, not two');
select is((select count(*)::int from public.batch where business_id = '44000000-0000-0000-0000-000000000001'), 1, '@critical one batch, not two');
select is((select fee_amount from public.batch where business_id = '44000000-0000-0000-0000-000000000001'), 1500, 'with the fee that was typed');
select is((select audience from public.business), array['5-7'], 'ages');
select ok((select host_states_at is not null from public.business), 'and the seven lines');
select is(public.my_setup() -> 0 -> 'left', '["photos", "flat", "bio", "agreement", "send"]'::jsonb, 'what is left for the host');
select throws_ok($$select public.system_delete_stale_signups()$$, '42501', null, '@critical signed in: no clean-up');
select throws_ok($$update public.business set sent_at = now()$$, '42501', null, '@critical nobody writes "sent" directly');
select throws_ok($$update public.business set page_ok_at = now()$$, '42501', null, '@critical nobody gives the page its own yes');
select throws_ok($$select public.host_setup_save((select v || '{"id": "44000000-0000-0000-0000-000000000009", "first": {"name": "X", "days": [1], "start": "17:00", "end": "16:00", "age_band": "5-7", "capacity": 1, "fee": 1, "cycle": "monthly"}}'::jsonb from t where k = 'class'))$$,
  null, null, 'a batch the database refuses');
select is((select count(*)::int from public.business), 1, 'leaves no half page behind');
reset role;

-- ---------- one host never sees or changes another's draft ----------
select pg_temp.as_user('b4000000-0000-0000-0000-0000000000b1');
set local role authenticated;
select is(public.my_setup(), '[]'::jsonb, '@critical another host sees nothing of it');
select is((select count(*)::int from public.business), 0, '@critical no row of the draft');
select throws_ok($$select public.host_setup_save((select v || '{"name": "Mine now"}'::jsonb from t where k = 'class'))$$, null, null, '@critical another host can''t save over it');
select throws_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', private.host_agreement_version(), 'en')$$, '42501', null, '@critical nor send it');
select throws_ok($$select public.admin_page_ok('44000000-0000-0000-0000-000000000001')$$, '42501', 'admin only', '@critical only an admin accepts a page');
select throws_ok($$select public.admin_page_checks()$$, '42501', 'admin only', '@critical only an admin reads the list');
reset role;
select is((select name from public.business where id = '44000000-0000-0000-0000-000000000001'), 'Asha''s Kathak', '@critical the page keeps its name and owner');

-- ---------- the limit of 3 pages holds ----------
insert into public.business (owner_id, type, category, name, location_kind) select 'b4000000-0000-0000-0000-0000000000b1', 'class', 'dance', 'Page ' || g, 'clubhouse' from generate_series(1, 3) g;
select pg_temp.as_user('b4000000-0000-0000-0000-0000000000b1');
set local role authenticated;
select throws_ok($$select public.host_setup_save((select v || '{"id": "44000000-0000-0000-0000-00000000000b"}'::jsonb from t where k = 'class'))$$, 'P0005', null, 'a 4th page is refused');
reset role;

-- ---------- Send for checking ----------
select pg_temp.as_user('a4000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', 'old-1', 'en')$$, 'P0H01', null, '@critical another wording of the Host Agreement: a new tick is asked');
select throws_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', null, 'en')$$, 'P0H01', null, '@critical "ticked before" without a tick: not sent');
reset role;
insert into public.host_agreement_acceptance (profile_id, version, locale) values ('a4000000-0000-0000-0000-0000000000a1', 'pilot-1', 'en');
set local role authenticated;
select throws_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', null, 'en')$$, 'P0H01', null, '@critical "ticked before" for an older wording: not sent');
reset role;
set local session_replication_role = replica;
delete from public.host_agreement_acceptance where profile_id = 'a4000000-0000-0000-0000-0000000000a1';
set local session_replication_role = origin;
set local role authenticated;
select throws_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', private.host_agreement_version(), 'en')$$, '42501', null, 'the version is not readable by a person');
reset role;
insert into t values ('v', to_jsonb(private.host_agreement_version()));
create function pg_temp.send(id text) returns timestamptz language sql as $$ select public.business_send(id::uuid, (select v #>> '{}' from t where k = 'v'), 'hi') $$;
grant execute on function pg_temp.send(text) to authenticated;
set local role authenticated;
select throws_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000001')$$, '23514', 'something is missing', 'not before everything is there');
reset role;
select is((select count(*)::int from public.host_agreement_acceptance where profile_id = 'a4000000-0000-0000-0000-0000000000a1'), 0, '@critical nothing sent = no tick stored');
insert into public.business_photo (business_id, status, sort, width, height, submitted_at)
  select '44000000-0000-0000-0000-000000000001', 'pending', g, 800, 600, now() from generate_series(0, 1) g;
insert into public.verification_request (profile_id, flat_no, method, file_kind, status, submitted_at) values ('a4000000-0000-0000-0000-0000000000a1', 'B2-1507', 'mygate', 'image', 'pending', now());
set local role authenticated;
select is(public.my_setup() -> 0 -> 'left', '["bio", "agreement", "send"]'::jsonb, 'photos and a paper that are sent are not "left"');
select is(public.my_setup() -> 0 -> 'checking', '["photos", "flat"]'::jsonb, 'they are being checked');
update public.business set bio = 'I teach Kathak at home, twice a week.';
reset role;
-- 18+ and terms
insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('a4000000-0000-0000-0000-0000000000a1', 'adult_declaration', false, private.legal_version(), 'en');
set local role authenticated;
select throws_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000001')$$, 'P0H03', null, '@critical no 18+ yes: nothing is sent');
reset role;
insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('a4000000-0000-0000-0000-0000000000a1', 'adult_declaration', true, private.legal_version(), 'en'),
  ('a4000000-0000-0000-0000-0000000000a1', 'terms_privacy', true, 'pilot-1', 'en');
set local role authenticated;
select throws_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000001')$$, 'P0H03', null, '@critical only an old wording of the terms: nothing is sent');
reset role;
insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('a4000000-0000-0000-0000-0000000000a1', 'terms_privacy', true, private.legal_version(), 'en');
set local role authenticated;
select lives_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000001')$$, 'everything there: sent');
select lives_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000001')$$, 'a second tap');
select is(public.my_setup() -> 0 -> 'left', '[]'::jsonb, 'nothing is left');
select is(public.my_setup() -> 0 -> 'checking', '["page", "photos", "flat"]'::jsonb, 'three things are being checked');
select is(public.host_setup_save((select v || '{"name": "Other name"}'::jsonb from t where k = 'class')) ->> 'page', 'left', 'an old copy on the phone doesn''t change a sent page');
select is((select name from public.business), 'Asha''s Kathak', 'its name stays');
reset role;
select is((select count(*)::int from public.audit_log where action = 'page.sent' and target = 'business:44000000-0000-0000-0000-000000000001'), 1, '@critical sent once, written down once');
select results_eq($$select version, locale from public.host_agreement_acceptance where profile_id = 'a4000000-0000-0000-0000-0000000000a1'$$, $$select private.host_agreement_version(), 'hi'$$, '@critical the tick is stored with its wording and language');
select ok((select accepted_at is not null from public.host_agreement_acceptance where profile_id = 'a4000000-0000-0000-0000-0000000000a1'), '@critical and its time');
-- a second page of the same host: the tick for this wording is there already, so none is asked and none is written again
update public.business set sent_at = null where id = '44000000-0000-0000-0000-000000000001';
set local role authenticated;
select lives_ok($$select public.business_send('44000000-0000-0000-0000-000000000001', null, 'en')$$, 'ticked with an earlier page: sent without a new tick');
reset role;
select is((select count(*)::int || ' ' || min(locale) from public.host_agreement_acceptance where profile_id = 'a4000000-0000-0000-0000-0000000000a1'), '1 hi', '@critical the first tick stays as it was');

-- ---------- Go live only after every yes ----------
-- (rolled back with this test: pages that others sent on a used database don't stand in the admin's list here)
update public.business set sent_at = null where sent_at is not null and id::text not like '44000000-%';
set local role authenticated;
select throws_ok($$select public.business_publish('44000000-0000-0000-0000-000000000001')$$, '23514', null, '@critical photos and flat not accepted: not live');
reset role;
select pg_temp.as_admin('d4000000-0000-0000-0000-0000000000d1');
set local role authenticated;
select is((public.admin_dashboard() ->> 'pages_sent')::int, 1, 'the admin start page counts it');
select is(jsonb_array_length(public.admin_page_checks()), 1, 'the admin sees one sent page');
select is(public.admin_page_checks() -> 0 ->> 'bio', 'I teach Kathak at home, twice a week.', 'with its words');
select unalike(public.admin_page_checks()::text, '%1507%', '@critical never the flat');
select unalike(public.admin_page_checks()::text, '%9990004401%', '@critical never the number');
select unalike((select coalesce(string_agg(x ->> 'flags', ','), '') from jsonb_array_elements(public.admin_host_board()) x where x ->> 'id' = '44000000-0000-0000-0000-000000000001'), '%draft%', 'a page that waits for us is not on the call list');
reset role;
update public.business_photo set status = 'live', moved_at = now(), decided_at = now() where business_id = '44000000-0000-0000-0000-000000000001';
update public.verification_request set status = 'approved', decided_at = now() where profile_id = 'a4000000-0000-0000-0000-0000000000a1';
update public.profile set flat_status = 'verified', flat_no = 'B2-1507', tower_id = (select id from public.tower where code = 'B2') where id = 'a4000000-0000-0000-0000-0000000000a1';
select pg_temp.as_user('a4000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$select public.business_publish('44000000-0000-0000-0000-000000000001')$$, 'P0H02', null, '@critical photos and flat accepted, the page itself not: not live');
select is(public.my_setup() -> 0 -> 'ready', 'false'::jsonb, 'and the button doesn''t show');
select throws_ok($$select public.admin_page_ok('44000000-0000-0000-0000-000000000001')$$, '42501', 'admin only', '@critical a host can''t say yes to the own page');
reset role;
select pg_temp.as_admin('d4000000-0000-0000-0000-0000000000d1');
set local role authenticated;
select lives_ok($$select public.admin_page_ok('44000000-0000-0000-0000-000000000001')$$, 'Page is fine');
select lives_ok($$select public.admin_page_ok('44000000-0000-0000-0000-000000000001')$$, 'a second tap');
select throws_ok($$select public.admin_page_ok((select id from public.business where name = 'Page 1'))$$, 'P0002', null, 'a page nobody sent can''t be accepted');
select is((select count(*)::int from public.admin_contact_phone('host', '44000000-0000-0000-0000-000000000001', 'page_ready')), 1, 'the number for the "ready" message');
select ok(public.admin_page_checks() -> 0 ->> 'told_at' is not null, 'and when it was opened');
select throws_ok($$select * from public.admin_contact_phone('flat_check', '44000000-0000-0000-0000-000000000001', 'page_ready')$$, '22023', null, 'that reason is for a host''s page only');
reset role;
select is((select count(*)::int from public.audit_log where action = 'page.accepted' and target = 'business:44000000-0000-0000-0000-000000000001' and actor_id = 'd4000000-0000-0000-0000-0000000000d1'), 1, '@critical the yes is written down once, with who gave it');
select pg_temp.as_user('a4000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is(public.my_setup() -> 0 -> 'ready', 'true'::jsonb, 'now the button shows');
select lives_ok($$select public.business_publish('44000000-0000-0000-0000-000000000001')$$, 'Go live');
select lives_ok($$select public.business_publish('44000000-0000-0000-0000-000000000001')$$, 'a second tap');
select is((select status from public.business), 'live', 'live');
select lives_ok($$select public.business_hide('44000000-0000-0000-0000-000000000001')$$, 'hidden');
select is(public.my_setup() -> 0 -> 'ready', 'true'::jsonb, 'a page that was live needs no new yes');
select lives_ok($$select public.business_publish('44000000-0000-0000-0000-000000000001')$$, 'and is back with one tap');
reset role;
-- a page that was live before R4a: no "sent", no yes
update public.business set status = 'draft', sent_at = null, page_ok_at = null where id = '44000000-0000-0000-0000-000000000001';
set local role authenticated;
select is(public.my_setup() -> 0 -> 'left', '[]'::jsonb, 'a page from before asks for nothing new');
select lives_ok($$select public.business_publish('44000000-0000-0000-0000-000000000001')$$, 'pages from before are not affected');
reset role;

-- ---------- food ----------
select pg_temp.as_user('c4000000-0000-0000-0000-0000000000c1');
set local role authenticated;
select public.host_setup_save((select v from t where k = 'food'));
select public.host_setup_save((select v from t where k = 'food'));
select is((select count(*)::int from public.menu_item where business_id = '44000000-0000-0000-0000-000000000003'), 1, 'one dish, not two');
select is((select veg_mark || ':' || array_to_string(allergens, ',') || ':' || price_paise from public.menu_item where business_id = '44000000-0000-0000-0000-000000000003'), 'veg:milk:12000', 'with mark, allergens and price');
update public.business set bio = 'Home food, cooked every morning.' where id = '44000000-0000-0000-0000-000000000003';
select public.timings_save('44000000-0000-0000-0000-000000000003', '{"mode": "times", "days": [1, 2, 3], "start": "12:00", "end": "14:00"}'::jsonb, 'Mon to Wed, 12:00–2:00 PM');
reset role;
insert into public.business_photo (business_id, status, sort, width, height, submitted_at)
  select '44000000-0000-0000-0000-000000000003', 'pending', g, 800, 600, now() from generate_series(0, 1) g;
insert into public.verification_request (profile_id, flat_no, method, file_kind, status, submitted_at) values ('c4000000-0000-0000-0000-0000000000c1', 'B2-1204', 'mygate', 'image', 'pending', now());
set local role authenticated;
select throws_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000003')$$, '23514', 'something is missing', '@critical food without a number and the declaration isn''t sent');
select public.fssai_submit('44000000-0000-0000-0000-000000000003', '12345678901234');
select throws_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000003')$$, '23514', 'something is missing', '@critical food without the declaration isn''t sent');
reset role;
insert into t values ('fd', to_jsonb(private.food_declaration_version()));
set local role authenticated;
select public.food_declaration_accept('44000000-0000-0000-0000-000000000003', (select v #>> '{}' from t where k = 'fd'));
select lives_ok($$select pg_temp.send('44000000-0000-0000-0000-000000000003')$$, 'number and all lines: sent');
reset role;
update public.business_photo set status = 'live', moved_at = now(), decided_at = now() where business_id = '44000000-0000-0000-0000-000000000003';
update public.verification_request set status = 'approved', decided_at = now() where profile_id = 'c4000000-0000-0000-0000-0000000000c1';
update public.profile set flat_status = 'verified', flat_no = 'B2-1204', tower_id = (select id from public.tower where code = 'B2') where id = 'c4000000-0000-0000-0000-0000000000c1';
update public.business set page_ok_at = now() where id = '44000000-0000-0000-0000-000000000003';
set local role authenticated;
select throws_ok($$select public.business_publish('44000000-0000-0000-0000-000000000003')$$, '23514', null, '@critical every other yes there, FSSAI number not accepted: not live');
reset role;
update public.business set fssai_status = 'checked' where id = '44000000-0000-0000-0000-000000000003';
-- (the declaration can't be deleted; only this test looks at a page without one)
set local session_replication_role = replica;
delete from public.food_declaration where business_id = '44000000-0000-0000-0000-000000000003';
set local session_replication_role = origin;
set local role authenticated;
select throws_ok($$select public.business_publish('44000000-0000-0000-0000-000000000003')$$, '23514', null, '@critical number accepted, declaration missing: not live');
select public.food_declaration_accept('44000000-0000-0000-0000-000000000003', (select v #>> '{}' from t where k = 'fd'));
select lives_ok($$select public.business_publish('44000000-0000-0000-0000-000000000003')$$, 'number accepted and every line ticked: live');
reset role;

-- ---------- Download my data ----------
insert into public.food_order (id, business_id, customer_name, tower_id, customer_flat, pickup_on, status, pickup_note)
  values ('44f00000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000003', 'Neha', (select id from public.tower where code = 'A3'), '0905', private.india_today(), 'open', 'ring twice please');
insert into public.food_order_line (order_id, menu_item_id, item_name, price_paise, qty) select '44f00000-0000-0000-0000-000000000001', m.id, m.name, m.price_paise, 1 from public.menu_item m where m.business_id = '44000000-0000-0000-0000-000000000003';
insert into public.tiffin_plan (id, business_id, name, price_paise, days) values ('44d00000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000003', 'Lunch', 300000, '{1,2,3,4,5}');
insert into public.tiffin_subscriber (id, business_id, plan_id, first_name, tower_id, flat, start_on, linked_profile_id) values
  ('44e00000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000003', '44d00000-0000-0000-0000-000000000001', 'Asha', (select id from public.tower where code = 'B2'), '1507', private.india_today() - 30, 'a4000000-0000-0000-0000-0000000000a1');
insert into public.tiffin_notice (subscriber_id, business_id, kind, from_on, to_on, created_by) values ('44e00000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000003', 'skip', private.india_today(), private.india_today(), 'a4000000-0000-0000-0000-0000000000a1');
insert into public.tiffin_due (subscriber_id, business_id, month, amount_paise, paid_method, paid_at) values ('44e00000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000003', date_trunc('month', private.india_today())::date, 300000, 'upi', now());
set local role authenticated;
insert into t values ('c', public.my_data_export());
reset role;
select is((select v -> 'host_agreement' -> 0 ->> 'version' from t where k = 'c'), private.host_agreement_version(), 'the Host Agreement tick');
select is((select jsonb_array_length(v -> 'food_declarations') from t where k = 'c'), 1, 'the Food Seller Declaration');
select is((select v -> 'fssai_checks' -> 0 ->> 'fssai' from t where k = 'c'), '12345678901234', 'the FSSAI number and what became of it');
select is((select v -> 'tiffin_notices' -> 0 ->> 'customer' from t where k = 'c'), 'Asha', 'tiffin notices, first name');
select is((select (v -> 'tiffin_money' -> 0 ->> 'amount')::numeric from t where k = 'c'), 3000::numeric, 'tiffin money');
select is((select v -> 'food_orders' -> 0 ->> 'tower' from t where k = 'c'), 'A3', 'an order''s tower');
select unalike((select v::text from t where k = 'c'), '%0905%', '@critical a customer''s flat is not in the file');
select unalike((select v::text from t where k = 'c'), '%ring twice%', '@critical nor the note a customer wrote');
select unalike((select v::text from t where k = 'c'), '%Asha''s Kathak%', '@critical nothing of another host');
select pg_temp.as_user('a4000000-0000-0000-0000-0000000000a1');
set local role authenticated;
insert into t values ('a', public.my_data_export());
reset role;
select is((select v -> 'tiffin_breaks' -> 0 ->> 'kind' from t where k = 'a'), 'skip', 'a customer''s own tiffin breaks');
select is((select (v -> 'tiffin_paid' -> 0 ->> 'amount')::numeric from t where k = 'a'), 3000::numeric, 'and what they paid');
select ok((select v -> 'fssai_checks' = 'null'::jsonb and v -> 'tiffin_notices' = 'null'::jsonb and v -> 'food_orders' = 'null'::jsonb from t where k = 'a'), '@critical a second person gets none of the kitchen''s rows');
select unalike((select v::text from t where k = 'a'), '%12345678901234%', '@critical nor its number');

-- ---------- half-finished sign-ups ----------
insert into auth.users (id, phone, aud, role, created_at, updated_at, last_sign_in_at, confirmation_sent_at)
  select ('e4000000-0000-0000-0000-0000000000' || lpad(g::text, 2, '0'))::uuid, '9199900045' || lpad(g::text, 2, '0'), 'authenticated', 'authenticated', now() - interval '8 days', now() - interval '8 days', null, now() - interval '8 days'
    from generate_series(1, 12) g;
create function pg_temp.e(n int) returns uuid language sql as $$ select ('e4000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
-- 1: never entered the code. 2: entered it, never agreed. 3: said no to alerts only.
update auth.users set phone_confirmed_at = now() - interval '8 days', last_sign_in_at = now() - interval '8 days', updated_at = now() - interval '8 days' where id = pg_temp.e(2);
insert into public.consent (profile_id, purpose, granted, text_version, locale) values (pg_temp.e(3), 'alerts', false, 'launch-1', 'en');
-- 4: tried again 6 days ago. 5: a new code 6 days ago. 6: agreed. 7: agreed to an old wording. 8: is a host. 9: has a child on a list. 10: sent a complaint. 11: is an admin. 12: sent a flat paper.
update auth.users set last_sign_in_at = now() - interval '6 days' where id = pg_temp.e(4);
update auth.users set confirmation_sent_at = now() - interval '6 days' where id = pg_temp.e(5);
insert into public.consent (profile_id, purpose, granted, text_version, locale) values (pg_temp.e(6), 'terms_privacy', true, private.legal_version(), 'en'), (pg_temp.e(6), 'adult_declaration', true, private.legal_version(), 'en'), (pg_temp.e(7), 'terms_privacy', true, 'pilot-1', 'en');
insert into public.business (id, owner_id, type, category, name, location_kind) values ('44000000-0000-0000-0000-0000000000e8', pg_temp.e(8), 'class', 'dance', 'Eight', 'clubhouse');
insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values ('44000000-0000-0000-0000-000000000001', '9990004509', 'Nine', 'Kid', '5-7', pg_temp.e(9), 'host_only');
insert into public.grievance (profile_id, category, body) values (pg_temp.e(10), 'other', 'A complaint');
update public.profile set roles = '{resident,admin}' where id = pg_temp.e(11);
insert into public.verification_request (profile_id, flat_no, method, file_kind, status) values (pg_temp.e(12), 'A1-101', 'mygate', 'image', 'uploading');
select is((select array_agg(g order by g) from generate_series(1, 12) g where private.stale_signup(pg_temp.e(g))), array[1, 2, 3], '@critical only the three nobody finished');
set local role service_role;
select is(public.system_delete_stale_signups(), 3, 'the nightly job deletes them');
select is(public.system_delete_stale_signups(), 0, 'and nothing on the next night');
reset role;
select is((select array_agg(g order by g) from generate_series(1, 12) g where exists (select 1 from auth.users u where u.id = pg_temp.e(g))), array[4, 5, 6, 7, 8, 9, 10, 11, 12], '@critical a finished account, a host, a parent, a complaint, a flat paper and an admin stay');
select is((select count(*)::int from public.profile p where p.id in (pg_temp.e(1), pg_temp.e(2), pg_temp.e(3))), 0, 'number and profile are gone');
select is((select count(*)::int from auth.users where id in ('a4000000-0000-0000-0000-0000000000a1', 'b4000000-0000-0000-0000-0000000000b1', 'c4000000-0000-0000-0000-0000000000c1', 'd4000000-0000-0000-0000-0000000000d1')), 4, '@critical today''s people stay');
select is((select n from public.audit_log where action = 'signup.expired' order by id desc limit 1), 3, 'one line with the number of them, no name');

select * from finish();
rollback;
