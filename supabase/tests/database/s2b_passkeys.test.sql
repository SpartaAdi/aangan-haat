-- S2b passkeys: the generic count table and its functions. Run: supabase test db
-- Proves: logged-out and signed-in people can't read the counts, the passkeys table, or bump counts;
-- the server can; the old function name still counts (production during the dark launch).
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

select has_table('private', 'auth_event_count', 'counts live in private.auth_event_count');
select hasnt_table('private', 'phone_event_count', 'the old table name is gone');

set local role anon;
select throws_ok('select * from private.auth_event_count', '42501', null, 'anon cannot read the counts');
select throws_ok($$select public.auth_event_bump('pk_signin_ok')$$, '42501', null, 'anon cannot call auth_event_bump');
select throws_ok('select * from auth.webauthn_credentials', '42501', null, 'anon cannot read passkeys');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok('select * from private.auth_event_count', '42501', null, 'a signed-in person cannot read the counts');
select throws_ok($$select public.auth_event_bump('pk_registered')$$, '42501', null, 'a signed-in person cannot inflate the counts');
select throws_ok('select * from auth.webauthn_credentials', '42501', null, 'a signed-in person cannot read passkey rows directly');

reset role;
delete from private.auth_event_count;
set local role service_role;
select public.auth_event_bump('pk_signin_ok');
select public.auth_event_bump('pk_signin_ok');
select throws_ok($$select public.phone_event_bump('sms_sent')$$, '42501', null, 'S12b: the old phone_event_bump alias is revoked, even for the server');
reset role;
select is((select n from private.auth_event_count where event = 'pk_signin_ok'), 2, 'passkey sign-ins are counted per day');
select is((select count(*)::int from private.auth_event_count where event = 'sms_sent'), 0, 'nothing is counted through the revoked alias');
select throws_ok($$insert into private.auth_event_count (event, n) values ('919876543210', 1)$$, '23514', null, 'an event name can never hold a phone number');
select is((select count(*)::int from information_schema.columns where table_schema = 'private' and table_name = 'auth_event_count'), 3, 'still only day, event, n');
select is((select count(*)::int from cron.job where jobname = 'aangan-auth-sweep'), 1, 'the sweep runs under its new name');
select is((select count(*)::int from cron.job where jobname = 'aangan-phone-auth-sweep'), 0, 'the old sweep is gone');

select * from finish();
rollback;
