-- S4b · poster QR + share-link open counts. Run: supabase test db
-- Proves: logged-out visitors can add an open but never read one; only live pages count; the host's own
-- visits don't count; bad sources / codes are ignored silently; 500 a day per source is the cap; only the
-- owner reads the 7-day totals; the table holds no visitor data (no column for it).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '919999900011', now(), 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '919990000002', now(), 'authenticated', 'authenticated');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;

-- H's page, made live directly (the publish path is proven in s4_host_page.test.sql). D = a draft.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at)
values ('11111111-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'class', 'dance', 'Priya''s Dance Class', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'Mon, Wed · 4:30 PM', now()),
       ('22222222-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'class', 'art', 'Draft Art', 'tower',
        (select id from public.tower where code = 'B2'), null, null, null);
update public.business set status = 'live', published_at = now() where id = '11111111-0000-0000-0000-000000000001';
insert into t select 'code', page_code from public.business where id = '11111111-0000-0000-0000-000000000001';
insert into t select 'draft', page_code from public.business where id = '22222222-0000-0000-0000-000000000002';

-- ---------- No visitor data, by design ----------
select columns_are('public', 'page_open_count', array['business_id', 'day', 'source', 'n'], 'only page, day, source and a number: no visitor data');
select policies_are('public', 'page_open_count', array['owner reads own page opens'], 'one policy: the owner reads');

-- ---------- Logged out ----------
set local role anon;
select throws_ok('select * from public.page_open_count', '42501', null, 'anon cannot read open counts');
select throws_ok($$insert into public.page_open_count (business_id, source) values ('11111111-0000-0000-0000-000000000001', 'qr')$$, '42501', null, 'anon cannot write the table directly');
select lives_ok(format($$select public.page_open(%L, 'qr')$$, (select v from t where k = 'code')), 'a poster scan counts (logged out)');
select lives_ok(format($$select public.page_open(%L, 'qr')$$, (select v from t where k = 'code')), 'a second scan counts');
select lives_ok(format($$select public.page_open(%L, 'wa')$$, (select v from t where k = 'code')), 'a WhatsApp link open counts');
select lives_ok(format($$select public.page_open(%L, 'email')$$, (select v from t where k = 'code')), 'an unknown source is ignored, silently');
select lives_ok($$select public.page_open('not-a-code', 'qr')$$, 'a malformed code is ignored, silently');
select lives_ok(format($$select public.page_open(%L, 'qr')$$, (select v from t where k = 'draft')), 'a draft page is ignored, silently');
select throws_ok($$select public.page_opens_week('11111111-0000-0000-0000-000000000001')$$, '42501', null, 'anon cannot read the totals');
reset role;

select is((select n from public.page_open_count where business_id = '11111111-0000-0000-0000-000000000001' and source = 'qr'), 2, 'two poster scans today');
select is((select n from public.page_open_count where business_id = '11111111-0000-0000-0000-000000000001' and source = 'wa'), 1, 'one WhatsApp open today');
select is((select count(*)::int from public.page_open_count where business_id = '22222222-0000-0000-0000-000000000002'), 0, 'nothing for the draft');
select is((select count(*)::int from public.page_open_count where business_id in ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002')), 2, 'no row for bad sources or codes');
select is((select day from public.page_open_count where business_id = '11111111-0000-0000-0000-000000000001' and source = 'qr'), (now() at time zone 'Asia/Kolkata')::date, 'counted on today''s India date');

-- ---------- Someone else ----------
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
select lives_ok(format($$select public.page_open(%L, 'qr')$$, (select v from t where k = 'code')), 'a signed-in neighbour''s scan counts');
select is((select count(*)::int from public.page_open_count), 0, 'another account sees no rows');
select throws_ok($$select public.page_opens_week('11111111-0000-0000-0000-000000000001')$$, '42501', null, 'another account cannot read her totals');

-- ---------- The host ----------
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok(format($$select public.page_open(%L, 'qr')$$, (select v from t where k = 'code')), 'the host scanning her own poster is accepted…');
select is(public.page_opens_week('11111111-0000-0000-0000-000000000001'), '{"qr": 3, "wa": 1}'::jsonb, '…but not counted; totals = 3 scans, 1 WhatsApp');
reset role;

-- ---------- Last 7 days only, and the daily cap ----------
insert into public.page_open_count (business_id, day, source, n) values
  ('11111111-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date - 6, 'wa', 4),
  ('11111111-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date - 7, 'wa', 50);
update public.page_open_count set n = 500 where business_id = '11111111-0000-0000-0000-000000000001' and source = 'qr' and day = (now() at time zone 'Asia/Kolkata')::date;
set local role anon;
select lives_ok(format($$select public.page_open(%L, 'qr')$$, (select v from t where k = 'code')), 'past the cap: accepted silently');
reset role;
select is((select n from public.page_open_count where business_id = '11111111-0000-0000-0000-000000000001' and source = 'qr' and day = (now() at time zone 'Asia/Kolkata')::date), 500, 'never more than 500 a day');
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select is(public.page_opens_week('11111111-0000-0000-0000-000000000001') ->> 'wa', '5', 'today + 6 days back count; 7 days back does not');
reset role;

select * from finish();
rollback;
