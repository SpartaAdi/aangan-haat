-- S12b · Launch hardening: the Host Agreement tick (own table, owner-only, logged-out sees nothing, publish refused
-- without it), the re-accept action (exactly two rows at the current wording), the CSP violation counter (service role
-- writes, admins read, nobody else) and the two old aliases revoked while the real functions still work.
-- Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000012b1', '919990001211', now(), 'authenticated', 'authenticated'),  -- host
  ('b0000000-0000-0000-0000-0000000012b2', '919990001212', now(), 'authenticated', 'authenticated'),  -- resident
  ('d0000000-0000-0000-0000-0000000012b4', '919990001214', now(), 'authenticated', 'authenticated');  -- admin
update public.profile set full_name = 'Host Heena', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-0000000012b1';
update public.profile set full_name = 'Resident Ravi' where id = 'b0000000-0000-0000-0000-0000000012b2';
select private.grant_admin_by_phone('919990001214');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.as_admin(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
grant execute on function pg_temp.as_user(text), pg_temp.as_admin(text) to authenticated, anon;

-- A draft page (checklist still open) and a live page from before S12b (no tick yet).
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, host_states_at) values
  ('12b00000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000012b1', 'class', 'dance', 'Heena Dance', 'tower', (select id from public.tower where code = 'B2'), null, 'draft', null, null),
  ('12b00000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-0000000012b1', 'class', 'art_craft', 'Heena Art', 'tower', (select id from public.tower where code = 'B2'), 'Art for children, every week.', 'live', now() - interval '30 days', now());

-- ---------- logged out: nothing ----------
set local role anon;
select throws_ok($$select * from public.host_agreement_acceptance$$, '42501', null, 'anon: host_agreement_acceptance not readable');
select throws_ok($$select public.host_agreement_accept('launch-1', 'en')$$, '42501', null, 'anon: cannot tick the Host Agreement');
select throws_ok($$select public.host_agreement_done()$$, '42501', null, 'anon: cannot ask host_agreement_done');
select throws_ok($$select public.host_agreement_needed()$$, '42501', null, 'anon: cannot ask host_agreement_needed');
select throws_ok($$select public.legal_accept('launch-1', 'en')$$, '42501', null, 'anon: cannot log consent');
select throws_ok($$select public.csp_report_bump('script-src', 'evil.example')$$, '42501', null, 'anon: cannot bump CSP counts');
select throws_ok($$select * from public.admin_csp_reports()$$, '42501', null, 'anon: cannot read CSP counts');
select throws_ok($$select * from private.csp_report_count$$, '42501', null, 'anon: private CSP table not reachable');
reset role;

-- ---------- host: the tick gates publish ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000012b1');
select is(public.host_agreement_done(), false, 'host: not ticked yet');
select is(public.host_agreement_needed(), true, 'host with a live page owes the tick');
select throws_ok($$select public.business_publish('12b00000-0000-0000-0000-000000000001')$$, 'P0H01', null, 'publish refused before the Host Agreement tick');
select throws_ok($$select public.host_agreement_accept('pilot-1', 'en')$$, '22023', null, 'only the current version can be ticked');
select lives_ok($$select public.host_agreement_accept('launch-1', 'hi')$$, 'host ticks launch-1');
select lives_ok($$select public.host_agreement_accept('launch-1', 'hi')$$, 'ticking again is harmless');
select is(public.host_agreement_done(), true, 'host: ticked');
select is(public.host_agreement_needed(), false, 'host no longer owes the tick');
select is((select count(*)::int from public.host_agreement_acceptance), 1, 'host sees exactly her one row');
select throws_ok($$select public.business_publish('12b00000-0000-0000-0000-000000000001')$$, '23514', null, 'after the tick, publish falls through to the usual checklist');
select throws_ok($$insert into public.host_agreement_acceptance (profile_id, version, locale) values ('a0000000-0000-0000-0000-0000000012b1', 'launch-1', 'en')$$, '42501', null, 'no direct insert: only through the function');
reset role;
select is((select count(*)::int from public.audit_log where action = 'host_agreement.accepted' and target = 'profile:a0000000-0000-0000-0000-0000000012b1'), 1, 'the tick is in audit_log once');

-- ---------- another resident: sees nobody else's tick; re-accept logs exactly two rows ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012b2');
select is((select count(*)::int from public.host_agreement_acceptance), 0, 'another resident sees no one else''s tick');
select is(public.host_agreement_needed(), false, 'a resident without pages owes nothing');
reset role;
insert into public.business (owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, host_states_at)
values ('b0000000-0000-0000-0000-0000000012b2', 'class', 'music', 'Ravi Music', 'tower', (select id from public.tower where code = 'A1'), 'Music for children, every week.', 'live', now(), now());
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012b2');
select is(public.host_agreement_needed(), false, 'a page that went live after S12b (through the tick check) doesn''t trigger the one-time screen');
select throws_ok($$select public.legal_accept('pilot-1', 'en')$$, '22023', null, 're-accept refuses an old wording');
select throws_ok($$select public.legal_accept('launch-1', 'fr')$$, '22023', null, 're-accept refuses an unknown language');
select lives_ok($$select public.legal_accept('launch-1', 'en')$$, 'resident re-accepts launch-1');
reset role;
select is((select string_agg(purpose || '|' || granted || '|' || text_version, ',' order by purpose) from public.consent where profile_id = 'b0000000-0000-0000-0000-0000000012b2'),
  'adult_declaration|true|launch-1,terms_privacy|true|launch-1', 'exactly the two required rows, at launch-1');

-- ---------- CSP counter: service role writes, admin reads, a resident can't ----------
set local role service_role;
select public.csp_report_bump('script-src-elem', 'Evil.Example');
select public.csp_report_bump('script-src-elem', 'evil.example');
select public.csp_report_bump('Bad Directive!', 'x.example');
reset role;
select is((select n from private.csp_report_count where directive = 'script-src-elem' and blocked_host = 'evil.example'), 2, 'two reports counted under one lower-case host');
select is((select count(*)::int from private.csp_report_count), 1, 'a malformed directive is dropped');
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012b2');
select throws_ok($$select * from public.admin_csp_reports()$$, '42501', null, 'a resident cannot read CSP counts');
select pg_temp.as_admin('d0000000-0000-0000-0000-0000000012b4');
select is((select n from public.admin_csp_reports() where blocked_host = 'evil.example'), 2::bigint, 'admin (aal2) reads the 7-day count');
reset role;

-- ---------- F2/F3: the SMS hook's 30-second mark ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-0000000012b2');
select throws_ok($$select public.sms_expect_put('919990001212', 'sms')$$, '42501', null, 'a signed-in person cannot mark a code request');
select throws_ok($$select public.sms_expect_take('919990001212', 'sms')$$, '42501', null, 'a signed-in person cannot take a mark');
reset role;
set local role service_role;
select is(public.sms_expect_take('919990001212', 'sms'), false, 'no mark → the hook keeps nothing');
select public.sms_expect_put('919990001212', 'sms');
select is(public.sms_expect_take('919990001212', 'sms'), true, 'a fresh mark is taken once');
select is(public.sms_expect_take('919990001212', 'sms'), false, '…and only once');
reset role;

-- ---------- old aliases: revoked; the real functions still work ----------
select ok(not has_function_privilege('authenticated', 'public.phone_event_bump(text)', 'execute')
  and not has_function_privilege('anon', 'public.phone_event_bump(text)', 'execute'), 'phone_event_bump: anon and authenticated can''t call it');
select ok(not has_function_privilege('authenticated', 'public.photo_start(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.photo_start(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.photo_start(uuid, text)', 'execute'), 'photo_start(uuid) revoked; photo_start(uuid, text) still callable');

select * from finish();
rollback;
