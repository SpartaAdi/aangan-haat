-- S2 follow-up (Firebase phone sign-in) RLS tests. Run: supabase test db
-- Proves: nobody but the server (service_role) can read the throttle, used-token or count tables,
-- or call their functions; and the functions do what the sign-in route relies on.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'every table in private has row level security enabled');

-- ---------- logged-out visitor ----------
set local role anon;
select throws_ok('select * from private.rate_hit', '42501', null, 'anon cannot read private.rate_hit');
select throws_ok('select * from private.used_phone_token', '42501', null, 'anon cannot read private.used_phone_token');
select throws_ok('select * from private.phone_event_count', '42501', null, 'anon cannot read private.phone_event_count');
select throws_ok($$select public.rate_limit_hit('x', repeat('a', 32), 1, 60)$$, '42501', null, 'anon cannot call rate_limit_hit');
select throws_ok($$select public.phone_token_claim(repeat('a', 64))$$, '42501', null, 'anon cannot call phone_token_claim');
select throws_ok($$select public.phone_event_bump('sms_sent')$$, '42501', null, 'anon cannot call phone_event_bump');

-- ---------- signed-in person ----------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok('select * from private.rate_hit', '42501', null, 'a signed-in person cannot read private.rate_hit');
select throws_ok('select * from private.used_phone_token', '42501', null, 'a signed-in person cannot read private.used_phone_token');
select throws_ok('select * from private.phone_event_count', '42501', null, 'a signed-in person cannot read private.phone_event_count');
select throws_ok($$select public.rate_limit_hit('x', repeat('a', 32), 100, 60)$$, '42501', null, 'a signed-in person cannot reset their own throttle');
select throws_ok($$select public.phone_token_claim(repeat('b', 64))$$, '42501', null, 'a signed-in person cannot claim tokens');
select throws_ok($$select public.phone_event_bump('sms_sent')$$, '42501', null, 'a signed-in person cannot inflate the counts');

-- ---------- the server (service_role) ----------
reset role;
set local role service_role;
select is(public.rate_limit_hit('signin_number', repeat('c', 32), 2, 3600), true, '1st try inside the limit');
select is(public.rate_limit_hit('signin_number', repeat('c', 32), 2, 3600), true, '2nd try inside the limit');
select is(public.rate_limit_hit('signin_number', repeat('c', 32), 2, 3600), false, '3rd try over the limit is refused');
select is(public.rate_limit_hit('signin_ip', repeat('c', 32), 2, 3600), true, 'buckets are separate');
select is(public.phone_token_claim(repeat('d', 64)), true, 'a token is accepted once');
select is(public.phone_token_claim(repeat('d', 64)), false, '… and refused the second time');
select throws_ok($$select public.rate_limit_hit('x', '+919876543210', 1, 60)$$, '23514', null, 'a raw phone number can never be stored as a throttle key');
reset role;
delete from private.phone_event_count; -- start from zero inside this rolled-back test
set local role service_role;
select public.phone_event_bump('send_blocked');
select public.phone_event_bump('send_blocked');
reset role;
select is((select n from private.phone_event_count where event = 'send_blocked'), 2, 'blocked sends are counted per day');
select is((select count(*)::int from information_schema.columns where table_schema = 'private' and table_name = 'phone_event_count'), 3, 'the count table has only day, event, n (no numbers, no IPs)');

select * from finish();
rollback;
