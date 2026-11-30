-- S3b · concierge tools. Run: supabase test db
-- Proves: admin drafts are invisible to everyone but the admin until claimed; admin_note is never
-- readable by the host; claim links are single use, expiring and phone-bound; no flat / fee / child /
-- photo column in the import tables; every admin action writes audit_log; logged-out sees nothing.
begin;
create extension if not exists pgtap with schema extensions;
select plan(86);

-- People: H = host-to-be (confirmed mobile 919999900011), O = other resident (confirmed, different
-- mobile), G = Google-only (no mobile), A = admin.
insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '919999900011', now(), 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '919990000002', now(), 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-00000000000d', null, null, 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-00000000000c', '919990000003', now(), 'authenticated', 'authenticated');
update public.profile set full_name = 'Priya Sharma' where id = 'aaaaaaaa-0000-0000-0000-00000000000a';
update public.profile set full_name = 'Om Rao' where id = 'bbbbbbbb-0000-0000-0000-00000000000b';
select private.grant_admin_by_phone('919990000003');

create function pg_temp.as_user(uid text, aal text, totp_age_s int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', uid, 'role', 'authenticated', 'aal', aal,
    'amr', case when totp_age_s is null then '[{"method":"otp","timestamp":1}]'::json
                else json_build_array(json_build_object('method', 'otp', 'timestamp', 1),
                                      json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - totp_age_s)) end)::text, true);
end $$;
grant execute on function pg_temp.as_user(text, text, int) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon;

-- ---------- No flat / fee / child / photo columns in the import tables ----------
select is((select count(*)::int from information_schema.columns
            where table_schema = 'public' and table_name in ('import_batch', 'draft_contact', 'claim_token')
              and column_name ~* '(^|_)(flat|flat_no|fee|fees|price|child|children|kid|kids|photo|photos|image|age|age_band)(_|$)'), 0,
  'no flat, fee, child or photo column in import_batch / draft_contact / claim_token');

-- ---------- Logged out: nothing ----------
set local role anon;
select throws_ok('select * from public.draft_contact', '42501', null, 'anon cannot read draft_contact');
select throws_ok('select * from public.import_batch', '42501', null, 'anon cannot read import_batch');
select throws_ok('select * from public.claim_token', '42501', null, 'anon cannot read claim_token');
select throws_ok('select * from public.help_request', '42501', null, 'anon cannot read help_request');
select throws_ok('select * from public.grievance', '42501', null, 'anon cannot read grievance');
select throws_ok($$select * from public.claim_preview('x')$$, '42501', null, 'anon cannot preview a claim');
select throws_ok($$select public.grievance_open(null, 'hello there')$$, '42501', null, 'anon cannot raise a complaint');
select throws_ok($$select public.admin_dashboard()$$, '42501', null, 'anon cannot read the dashboard');
reset role;

-- ---------- Non-admin cannot use admin functions ----------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select throws_ok($$select public.admin_draft_save(null, '{}'::jsonb)$$, '42501', null, 'a resident cannot create a draft');
select throws_ok($$select * from public.admin_import_drafts('x.csv', '[{}]'::jsonb, 0, 0)$$, '42501', null, 'a resident cannot import');
select throws_ok($$select * from public.admin_draft_list()$$, '42501', null, 'a resident cannot list drafts');
select throws_ok($$select public.admin_dashboard()$$, '42501', null, 'a resident cannot read the dashboard');
select throws_ok($$select * from public.admin_contact_phone('business', gen_random_uuid(), 'other')$$, '42501', null, 'a resident cannot open a contact phone');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal1', null);
select throws_ok($$select public.admin_dashboard()$$, '42501', null, 'the admin without a fresh code cannot either');
reset role;

-- ---------- Admin: import (one transaction) ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select throws_ok($$select * from public.admin_import_drafts('n.csv', '[
  {"business_name":"Kathak with Asha","type":"class","category":"dance","tower":"B2","contact_phone":"919811111111","seen_on":"2026-11-20"},
  {"business_name":"Bad tower","type":"class","category":"dance","tower":"Z9","contact_phone":"919811111112","seen_on":"2026-11-20"}
]'::jsonb, 0, 0)$$, '22023', null, 'one bad row → the whole import fails');
select is((select count(*)::int from public.admin_draft_list()), 0, '…and nothing was half-imported');

insert into t select 'batch', batch_id::text from public.admin_import_drafts('noticeboard.csv', '[
  {"business_name":"Kathak with Asha","type":"class","category":"dance","tower":"B2","contact_phone":"919811111111","contact_name":"Asha","claim_language":"hi","seen_on":"2026-11-20","admin_note":"flyer near lift"},
  {"business_name":"गीता की रसोई","type":"food","category":"tiffin","tower":"A3","contact_phone":"919811111113","seen_on":"2026-11-21"}
]'::jsonb, 2, 1);
select is((select count(*)::int from public.admin_draft_list()), 2, 'import created 2 drafts');
select is((select count(*)::int from public.admin_draft_list() where source = 'noticeboard' and claimed_at is null), 2, 'both are unclaimed noticeboard drafts');
select is((select phone_last4 from public.admin_draft_list() where name = 'Kathak with Asha'), '1111', 'the list shows only the last 4 digits');
select ok((select expires_at between now() + interval '59 days' and now() + interval '61 days' from public.admin_draft_list() where name = 'Kathak with Asha'), 'drafts expire in 60 days');
select is((select count(*)::int from public.admin_import_duplicates('[{"phone":"919811111111","name":"  kathak WITH asha "},{"phone":"919811111111","name":"Other"}]'::jsonb)), 1,
  'duplicate check: same phone + same name (any case / spaces) is a duplicate; same phone + other name is not');
select throws_ok($$select * from public.admin_import_drafts('again.csv', '[{"business_name":"Kathak with Asha","type":"class","category":"dance","tower":"B2","contact_phone":"919811111111","seen_on":"2026-11-20"}]'::jsonb, 0, 0)$$,
  '23505', null, 'a duplicate that slipped past the preview stops the import');
select throws_ok($$select public.admin_draft_save(null, '{"business_name":"Tiffin","type":"food","category":"tiffin","tower":"B2","contact_phone":"919811111114","seen_on":"2099-01-01"}'::jsonb)$$,
  '22023', null, 'a date seen in the future is refused');
reset role;
select is((select rows_ok || '/' || rows_failed || '/' || rows_skipped from public.import_batch where id = (select v::uuid from t where k = 'batch')), '2/2/1', 'import_batch keeps the row counts');
select is((select count(*)::int from public.audit_log where action = 'draft.created' and reason = 'import'), 2, 'one audit row per imported draft');
select is((select count(*)::int from public.audit_log where action = 'import.batch_created'), 1, 'one audit row for the batch');
select is((select sum(n)::int from private.auth_event_count where event = 'import_rows_ok'), 2, 'count import_rows_ok');
select is((select sum(n)::int from private.auth_event_count where event = 'import_rows_failed'), 2, 'count import_rows_failed');

-- ---------- Admin: create by hand, edit, delete ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
insert into t values ('mine', public.admin_draft_save(null, '{"business_name":"Priya''s Art Class","type":"class","category":"art_craft","tower":"B2","contact_phone":"919999900011","contact_name":"Priya","claim_language":"en","seen_on":"2026-11-30","timings_note":"Sat 11 am","admin_note":"asked on WhatsApp"}'::jsonb)::text);
insert into t values ('other', public.admin_draft_save(null, '{"business_name":"Om Tailoring","type":"service","category":"tailoring","tower":"A1","contact_phone":"919811111115","seen_on":"2026-11-30"}'::jsonb)::text);
insert into t values ('del', public.admin_draft_save(null, '{"business_name":"Delete me","type":"made","category":"other","category_other":"Soaps","tower":"A2","contact_phone":"919811111116","seen_on":"2026-11-30"}'::jsonb)::text);
select lives_ok($$select public.admin_draft_save((select v::uuid from t where k = 'other'), '{"business_name":"Om Tailoring & Alterations","type":"service","category":"tailoring","tower":"A1","contact_phone":"919811111115","seen_on":"2026-11-30"}'::jsonb)$$, 'admin edits a draft');
select lives_ok($$select public.admin_draft_delete((select v::uuid from t where k = 'del'))$$, 'admin deletes a draft');
reset role;
select is((select count(*)::int from public.business where id = (select v::uuid from t where k = 'del')), 0, 'the deleted draft is gone');
select is((select count(*)::int from public.audit_log where action in ('draft.created', 'draft.edited', 'draft.deleted') and reason is distinct from 'import'), 5, 'audit rows: 3 created + 1 edited + 1 deleted');

-- ---------- Drafts are invisible to everyone but the admin until claimed ----------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((select count(*)::int from public.business), 0, 'the host-to-be sees no draft before claiming');
select throws_ok('select admin_note from public.draft_contact', '42501', null, 'a resident cannot read draft_contact at all');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select count(*)::int from public.business), 0, 'another resident sees no draft');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal1', null);
select is((select count(*)::int from public.business), 0, 'even the admin sees no draft through the table (only via admin functions)');
reset role;

-- ---------- Claim links ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
insert into t select 'tok1', token from public.admin_claim_link_new((select v::uuid from t where k = 'mine'));
insert into t select 'tok2', token from public.admin_claim_link_new((select v::uuid from t where k = 'mine'));
insert into t select 'tokO', token from public.admin_claim_link_new((select v::uuid from t where k = 'other'));
select is((select phone from public.admin_contact_phone('business', (select v::uuid from t where k = 'other'), 'claim_link')), '919811111115', 'admin can open a contact phone with a reason');
select throws_ok($$select * from public.admin_contact_phone('business', (select v::uuid from t where k = 'other'), 'nosy')$$, '22023', null, '…but not without a listed reason');
reset role;
select is((select length(v) from t where k = 'tok1'), 32, 'token is 32 url-safe characters (24 random bytes)');
select is((select count(*)::int from public.claim_token where token_hash = private.token_hash((select v from t where k = 'tok1'))), 1, 'only the hash is stored');
select is((select count(*)::int from public.claim_token where business_id = (select v::uuid from t where k = 'mine') and revoked_at is null and used_at is null), 1, 'one live link per draft');
select is((select count(*)::int from public.audit_log where action = 'contact.phone_opened'), 4, 'every phone opening is audited (3 links + 1 open)');

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((select state from public.claim_preview((select v from t where k = 'tok1'))), 'revoked', 'the old link died when a new one was made');
select is((select state from public.claim_preview('not-a-real-token')), 'invalid', 'a made-up link is invalid');
select is((select state || ' ' || name || ' ' || tower || ' ' || contact_name || ' ' || phone_matches::text from public.claim_preview((select v from t where k = 'tok2'))),
  'ok Priya''s Art Class B2 Priya true', 'preview shows the draft and that her mobile matches');
select is((select count(*)::int from public.claim_preview((select v from t where k = 'tok2')) p where to_jsonb(p) ? 'admin_note'), 0, 'preview has no admin_note field');

-- Another account (different mobile) cannot claim directly.
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select phone_matches from public.claim_preview((select v from t where k = 'tok2'))), false, 'another account: mobile does not match');
select is(public.claim_accept((select v from t where k = 'tok2')), 'mismatch', 'another account cannot claim');
select pg_temp.as_user('dddddddd-0000-0000-0000-00000000000d', 'aal1', null);
select is(public.claim_accept((select v from t where k = 'tok2')), 'no_phone', 'a Google-only account is asked to add a mobile first');

-- The owner claims.
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is(public.claim_accept((select v from t where k = 'tok2')), 'claimed', 'matching mobile claims the draft');
select is((select state from public.claim_preview((select v from t where k = 'tok2'))), 'used', 'opening the same link again → used');
select ok((select is_mine from public.claim_preview((select v from t where k = 'tok2'))), '…and it knows the page is hers');
select is((select count(*)::int from public.business where status = 'draft' and claimed_at is not null), 1, 'she now sees her page, still a draft');
select is((select timings_note from public.business), 'Sat 11 am', 'the timings note came with it');
select throws_ok('select admin_note from public.draft_contact', '42501', null, 'the host still cannot read admin_note');
select ok((select 'host' = any (roles) and last_mode = 'host' from public.profile where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'claiming made her a host, in host view');
reset role;
select is((select contact_phone is null and contact_name is null and admin_note is not null from public.draft_contact where business_id = (select v::uuid from t where k = 'mine')),
  true, 'on claim the contact phone + name are deleted; the admin note stays admin-only');
select is((select actor_kind from public.audit_log where action = 'claim.accepted'), 'user', 'claim.accepted is audited as the host');

-- Expiry.
update public.claim_token set expires_at = now() - interval '1 minute' where token_hash = private.token_hash((select v from t where k = 'tokO'));
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select state from public.claim_preview((select v from t where k = 'tokO'))), 'expired', 'a link older than 14 days is expired');
select is(public.claim_accept((select v from t where k = 'tokO')), 'expired', '…and cannot claim');
reset role;

-- Mismatch → ask Aangan to confirm → admin approves.
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
insert into t select 'tokO2', token from public.admin_claim_link_new((select v::uuid from t where k = 'other'));
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is(public.claim_ask_confirm((select v from t where k = 'tokO2')), 'asked', 'mismatch → ask Aangan to confirm');
select is((select state from public.claim_preview((select v from t where k = 'tokO2'))), 'used', 'the link is spent once asked');
select is((select count(*)::int from public.help_request where kind = 'claim_confirm' and status = 'open'), 1, 'the asker sees her own open request');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select is((select phone_matches from public.admin_request_list(true) where kind = 'claim_confirm'), false, 'the inbox shows the mobile does not match (never the number)');
select lives_ok($$select public.admin_request_close((select id from public.admin_request_list(true) where kind = 'claim_confirm'), 'approved')$$, 'admin approves the claim');
reset role;
select is((select owner_id::text from public.business where id = (select v::uuid from t where k = 'other')), 'bbbbbbbb-0000-0000-0000-00000000000b', 'approved claim → owner set');

-- Not mine.
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
insert into t select 'tokK', token from public.admin_claim_link_new((select id from public.admin_draft_list() where name = 'Kathak with Asha'));
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is(public.claim_reject((select v from t where k = 'tokK')), 'rejected', '"Not mine" works');
select is((select state from public.claim_preview((select v from t where k = 'tokK'))), 'revoked', '…and kills the link');
reset role;
select ok((select flagged_not_mine_at is not null from public.business where name = 'Kathak with Asha'), '…and flags the draft for the admin');

-- ---------- Requests inbox ----------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
insert into t values ('req', public.help_request_open('fix_details', 'Please change my timings')::text);
select throws_ok($$select public.help_request_open('claim_confirm', null)$$, '22023', null, 'a host cannot fake a claim request');
select is((select note from public.help_request where id = (select v::uuid from t where k = 'req')), 'Please change my timings', 'host sees her own request');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select count(*)::int from public.help_request where id = (select v::uuid from t where k = 'req')), 0, 'another resident cannot see it');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select lives_ok($$select public.admin_request_close((select v::uuid from t where k = 'req'), 'done')$$, 'admin marks it done');
reset role;

-- ---------- Grievances ----------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
insert into t values ('gref', public.grievance_open('app', 'The page does not load')::text);
select ok((select ack_due_at between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute'
              and resolve_due_at between now() + interval '14 days 23 hours' and now() + interval '15 days 1 hour'
           from public.grievance where ref = (select v::int from t where k = 'gref')), 'timers: acknowledge in 24 h, resolve in 15 days');
select throws_ok('select profile_id from public.grievance', '42501', null, 'the complainant cannot read internal columns');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select lives_ok($$select public.admin_grievance_update((select id from public.admin_grievance_list() limit 1), 'acknowledged', 'Looking into it')$$, 'admin acknowledges with a reply');
select throws_ok($$select public.admin_grievance_update((select id from public.admin_grievance_list() limit 1), 'acknowledged', null)$$, 'P0002', null, 'cannot acknowledge twice');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((select status || ' · ' || reply_note from public.grievance), 'acknowledged · Looking into it', 'the person sees the status and the reply');
reset role;

-- ---------- Dashboard + audit coverage ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select is((select (d ->> 'drafts_claimed')::int || '/' || (d ->> 'drafts_imported')::int || '/' || (d ->> 'requests_open')::int || '/' || (d ->> 'grievances_open')::int
             from public.admin_dashboard() d), '2/2/0/1', 'dashboard counts match the database');
reset role;
select is((select count(*)::int from public.audit_log where action in ('claim.link_created', 'claim.approved', 'request.closed', 'grievance.acknowledged', 'grievance.replied')), 5 + 1 + 2 + 1 + 1,
  'audit rows for links (5), the approval, both closes, the acknowledgement and the reply');

-- ---------- 60-day expiry ----------
update public.draft_contact set expires_at = now() - interval '1 minute' where contact_phone = '919811111113';
set local role service_role;
select is(public.system_expire_drafts(), 1, 'the daily job deletes the unclaimed draft past 60 days');
reset role;
select is((select count(*)::int from public.draft_contact where contact_phone = '919811111113'), 0, '…phone included');
select is((select count(*)::int from public.audit_log where action = 'draft.expired' and actor_kind = 'system'), 1, '…with an audit row');
select is((select sum(n)::int from private.auth_event_count where event = 'draft_expired'), 1, '…and a count');
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select throws_ok($$select public.system_expire_drafts()$$, '42501', null, 'a resident cannot run the job');
reset role;

select * from finish();
rollback;
