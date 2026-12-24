-- S-AUDIT 2a · A report or complaint: who gets the "something new" alert. Only admins, only phones with alerts on, and
-- only the server may ask. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002c001', '919990002201', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-00000002c008', '919990002208', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-00000002c009', '919990002209', now(), 'authenticated', 'authenticated');
select private.grant_admin_by_phone('919990002208');
select private.grant_admin_by_phone('919990002209');

set local role anon;
select throws_ok($$ select * from public.system_push_admins() $$, '42501', null, '@critical signed out: no list of admins');
set local role authenticated;
select throws_ok($$ select * from public.system_push_admins() $$, '42501', null, '@critical signed in: no list of admins');
reset role;

set local role service_role;
select is((select array_agg(x order by x) from public.system_push_admins() x where x::text like 'a0000000-0000-0000-0000-00000002c%'),
  array['a0000000-0000-0000-0000-00000002c008', 'a0000000-0000-0000-0000-00000002c009']::uuid[], 'every admin, nobody else');
reset role;

-- Two phones of one admin, one phone of an admin who never switched alerts on, one resident's phone.
insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin) values
  ('a0000000-0000-0000-0000-00000002c008', 'https://push.example.invalid/a', repeat('k', 60), repeat('a', 22), 'https://aanganhaat.com'),
  ('a0000000-0000-0000-0000-00000002c008', 'https://push.example.invalid/b', repeat('k', 60), repeat('a', 22), 'https://aanganhaat.com'),
  ('a0000000-0000-0000-0000-00000002c008', 'https://push.example.invalid/preview', repeat('k', 60), repeat('a', 22), 'https://preview.example.com'),
  ('a0000000-0000-0000-0000-00000002c009', 'https://push.example.invalid/c', repeat('k', 60), repeat('a', 22), 'https://aanganhaat.com'),
  ('a0000000-0000-0000-0000-00000002c001', 'https://push.example.invalid/d', repeat('k', 60), repeat('a', 22), 'https://aanganhaat.com');
insert into public.consent (profile_id, purpose, granted, text_version, locale) values
  ('a0000000-0000-0000-0000-00000002c008', 'alerts', true, 'launch-1', 'en'),
  ('a0000000-0000-0000-0000-00000002c001', 'alerts', true, 'launch-1', 'en');
create function pg_temp.phones() returns text language sql as $$
  select string_agg(split_part(t.endpoint, '/', 4), ',' order by t.endpoint)
    from public.system_push_targets(array(select x from public.system_push_admins() x where x::text like 'a0000000-0000-0000-0000-00000002c%'), 'https://aanganhaat.com') t $$;
select is(pg_temp.phones(), 'a,b', 'each phone of the admin with alerts on; not the preview, not the other admin, not a resident');
insert into public.consent (profile_id, purpose, granted, text_version, locale, decided_at) values
  ('a0000000-0000-0000-0000-00000002c009', 'alerts', true, 'launch-1', 'en', now() + interval '1 second');
select is(pg_temp.phones(), 'a,b,c', 'the second admin switches alerts on: that phone too');
update public.profile set roles = '{resident}' where id = 'a0000000-0000-0000-0000-00000002c008';
select is(pg_temp.phones(), 'c', 'no longer an admin: no alert');
select ok(not has_function_privilege('authenticated', 'public.system_push_admins()', 'execute'), 'not callable from the app''s own login');
select ok(has_function_privilege('service_role', 'public.system_push_admins()', 'execute'), 'the server can call it');

select * from finish();
rollback;
