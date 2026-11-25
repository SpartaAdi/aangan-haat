-- S2 RLS tests (pgTAP). Run: supabase test db
-- Proves: a logged-out visitor sees only the public tower list; a signed-in person sees and
-- changes only their own rows, and cannot give themselves admin, verify their flat, publish,
-- back-date consent or read the SMS bridge table.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- ---------- fixtures (as postgres) ----------
insert into auth.users (id, instance_id, aud, role, phone, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919999900001', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919999900002', now(), now());

select is((select count(*)::int from public.profile), 2, 'a profile row is created for every new auth user');
select is((select phone from public.profile where id = '11111111-1111-1111-1111-111111111111'), '919999900001', 'profile copies the phone');

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
values ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'class', 'dance', 'B Dance', 'tower', 1);
insert into public.consent (profile_id, purpose, granted, text_version, locale)
values ('22222222-2222-2222-2222-222222222222', 'account_data', true, 'draft-1', 'en');
insert into public.resident_prefs (profile_id, interests) values ('22222222-2222-2222-2222-222222222222', '{food}');
insert into public.sms_challenge (phone, kind, otp_cipher) values ('919999900002', 'sms', 'x');

-- ---------- every public table has RLS ----------
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'every table in public has row level security enabled');

-- ---------- logged-out visitor (anon) ----------
set local role anon;
select is((select count(*)::int from public.tower), 30, 'anon sees the 30 towers');
select is((select count(*)::int from public.tower where code in ('A1', 'A6', 'B1', 'B24')), 4, 'tower codes A1–A6, B1–B24');
select is((select count(*)::int from public.society), 1, 'anon sees the one society');
select throws_ok('select * from public.profile', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.consent', '42501', null, 'anon cannot read consent');
select throws_ok('select * from public.consent_current', '42501', null, 'anon cannot read consent_current');
select throws_ok('select * from public.resident_prefs', '42501', null, 'anon cannot read prefs');
select throws_ok('select * from public.business', '42501', null, 'anon cannot read businesses (drafts)');
select throws_ok('select * from public.sms_challenge', '42501', null, 'anon cannot read sms_challenge');
select throws_ok($$insert into public.tower (society_id, block, number, sort) values (1, 'A', 9, 9)$$, '42501', null, 'anon cannot add towers');
select throws_ok($$insert into public.consent (purpose, granted, text_version, locale) values ('account_data', true, 'x', 'en')$$, '42501', null, 'anon cannot write consent');

-- ---------- signed in as user A ----------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is((select count(*)::int from public.profile), 1, 'A sees exactly one profile');
select is((select id::text from public.profile), '11111111-1111-1111-1111-111111111111', '… and it is their own');
select is((select count(*)::int from public.business), 0, 'A cannot see B''s draft');
select is((select count(*)::int from public.consent), 0, 'A cannot see B''s consent');
select is((select count(*)::int from public.resident_prefs), 0, 'A cannot see B''s prefs');
select throws_ok('select * from public.sms_challenge', '42501', null, 'A cannot read sms_challenge');

select lives_ok($$update public.profile set full_name = 'Asha K', tower_id = 2, text_size = 'large', locale = 'hi'$$, 'A edits own name, tower, text size, language');
select throws_ok($$update public.profile set roles = '{resident,admin}'$$, '42501', null, 'A cannot make themself admin');
select throws_ok($$update public.profile set flat_status = 'verified'$$, '42501', null, 'A cannot mark their flat verified');
select throws_ok($$update public.profile set is_adult_declared = true$$, '42501', null, 'A cannot set the adult flag directly');
select throws_ok($$update public.profile set last_mode = 'host'$$, '23514', null, 'host view needs a host page first');
update public.profile set full_name = 'Hacked' where id = '22222222-2222-2222-2222-222222222222';
select is((select full_name from public.profile where id = '11111111-1111-1111-1111-111111111111'), 'Asha K', 'A''s own update stuck');

-- consent: own rows only, server time, append-only
select lives_ok($$insert into public.consent (purpose, granted, text_version, locale) values ('adult_declaration', true, 'draft-1', 'en')$$, 'A logs adult declaration');
select is((select is_adult_declared from public.profile), true, 'adult declaration flips profile.is_adult_declared');
select throws_ok($$insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('22222222-2222-2222-2222-222222222222', 'class_photos', true, 'draft-1', 'en')$$, '42501', null, 'A cannot write consent for B');
select throws_ok($$insert into public.consent (purpose, granted, text_version, locale, decided_at) values ('class_photos', true, 'draft-1', 'en', '2020-01-01')$$, '42501', null, 'A cannot back-date a consent');
select throws_ok($$update public.consent set granted = false$$, '42501', null, 'consent rows cannot be edited');
select throws_ok($$delete from public.consent$$, '42501', null, 'consent rows cannot be deleted');
insert into public.consent (purpose, granted, text_version, locale) values ('class_photos', false, 'draft-1', 'en');
insert into public.consent (purpose, granted, text_version, locale) values ('class_photos', true, 'draft-1', 'en');
select is((select granted from public.consent_current where purpose = 'class_photos'), true, 'consent_current shows the latest decision');

-- prefs
select lives_ok($$insert into public.resident_prefs (interests, kid_age_bands) values ('{food,learn}', '{5-7}')$$, 'A saves own prefs');
select throws_ok($$insert into public.resident_prefs (profile_id, interests) values ('22222222-2222-2222-2222-222222222222', '{food}')$$, '42501', null, 'A cannot write B''s prefs');

-- business drafts
select lives_ok($$insert into public.business (type, category, name, location_kind, tower_id) values ('class', 'dance', 'Asha''s Dance Class', 'tower', 2)$$, 'A saves a draft');
select is((select status from public.business), 'draft', 'new businesses are drafts');
select ok((select 'host' = any (roles) from public.profile), 'saving a draft makes A a host');
select throws_ok($$update public.business set status = 'live'$$, '42501', null, 'A cannot publish a draft directly');
select throws_ok($$update public.business set fssai_status = 'checked'$$, '42501', null, 'A cannot mark FSSAI checked');
select throws_ok($$insert into public.business (owner_id, type, category, name, location_kind) values ('22222222-2222-2222-2222-222222222222', 'food', 'tiffin', 'Fake', 'clubhouse')$$, '42501', null, 'A cannot create a business for B');
update public.business set name = 'Hijack' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
reset role;
select is((select name from public.business where id = 'bbbbbbbb-0000-0000-0000-000000000002'), 'B Dance', 'A cannot edit B''s draft');

select * from finish();
rollback;
