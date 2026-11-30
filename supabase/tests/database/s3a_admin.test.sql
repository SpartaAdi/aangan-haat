-- S3a · admin access + flat verification. Run: supabase test db
-- Proves: admin needs role AND aal2 AND a TOTP step < 12 h; audit_log is append-only; the
-- verification bucket is private (owner insert-only into a reserved path, admin read/delete);
-- a decision is refused while the file still exists; flat numbers never reach other residents.
begin;
create extension if not exists pgtap with schema extensions;
select plan(61);

-- People: R = resident, O = other resident, A = admin.
insert into auth.users (id, phone, aud, role) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '919990000001', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '919990000002', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-00000000000c', '919990000003', 'authenticated', 'authenticated');
update public.profile set full_name = 'Rhea', locale = 'hi' where id = 'aaaaaaaa-0000-0000-0000-00000000000a';

-- ---------- Grant admin (the workflow's function) ----------
select throws_ok($$select private.grant_admin_by_phone('12345')$$, 'P0001', null, 'grant refuses a malformed number');
select throws_ok($$select private.grant_admin_by_phone('919990000099')$$, 'P0001', null, 'grant refuses a number with no account');
select is(private.grant_admin_by_phone('+91 99900 00003'), 'cccccccc-0000-0000-0000-00000000000c'::uuid, 'grant finds the one account by number');
select ok((select 'admin' = any (roles) from public.profile where id = 'cccccccc-0000-0000-0000-00000000000c'), 'that account is now admin');
select is(private.grant_admin_by_phone('919990000003'), 'cccccccc-0000-0000-0000-00000000000c'::uuid, 'running it again is harmless');
select is((select count(*)::int from public.audit_log where action = 'admin.granted'), 1, 'one audit row for the grant (none for the re-run)');
select is((select actor_kind || ' ' || target from public.audit_log where action = 'admin.granted'),
  'system profile:cccccccc-0000-0000-0000-00000000000c', 'the grant row names the account id, never the number');

-- ---------- Nobody but postgres can grant ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal1"}';
select throws_ok($$select private.grant_admin_by_phone('919990000001')$$, '42501', null, 'a resident cannot call the grant');
select throws_ok($$update public.profile set roles = '{resident,admin}' where id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$, '42501', null, 'a resident cannot make themself admin');
reset role;

-- ---------- is_admin needs role + aal2 + TOTP < 12 h ----------
create function pg_temp.as_user(uid text, aal text, totp_age_s int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', uid, 'role', 'authenticated', 'aal', aal,
    'amr', case when totp_age_s is null then '[{"method":"otp","timestamp":1}]'::json
                else json_build_array(json_build_object('method', 'otp', 'timestamp', 1),
                                      json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - totp_age_s)) end)::text, true);
end $$;
grant execute on function pg_temp.as_user(text, text, int) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal1', null);
select ok(not public.is_admin(), 'admin at aal1 (no code yet) is not admin');
select ok(public.has_admin_role(), '…but has_admin_role says yes (so /admin asks for the code)');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 13 * 3600);
select ok(not public.is_admin(), 'admin whose code is 13 h old is not admin (re-ask after 12 h)');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select ok(public.is_admin(), 'admin at aal2 with a fresh code is admin');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal2', 60);
select ok(not public.is_admin(), 'a resident with their own TOTP is still not admin');
select ok(not public.has_admin_role(), 'a resident has no admin role');
select throws_ok($$select * from public.admin_verification_list(true)$$, '42501', null, 'a resident cannot read the queue');
select is((select count(*)::int from public.audit_log), 0, 'a resident sees no audit rows');
reset role;

-- ---------- audit_log is append-only for everyone ----------
select ok(not has_table_privilege('authenticated', 'public.audit_log', 'INSERT'), 'authenticated has no INSERT on audit_log');
select ok(not has_table_privilege('authenticated', 'public.audit_log', 'UPDATE'), 'authenticated has no UPDATE on audit_log');
select ok(not has_table_privilege('authenticated', 'public.audit_log', 'DELETE'), 'authenticated has no DELETE on audit_log');
select ok(not has_table_privilege('service_role', 'public.audit_log', 'UPDATE') and not has_table_privilege('service_role', 'public.audit_log', 'DELETE'), 'service_role has no UPDATE/DELETE either');
select ok(not has_table_privilege('anon', 'public.audit_log', 'SELECT'), 'anon cannot read audit_log');
select throws_ok($$update public.audit_log set action = 'x.y'$$, '42501', 'audit_log is append-only', 'even the owner cannot UPDATE');
select throws_ok($$delete from public.audit_log$$, '42501', 'audit_log is append-only', 'even the owner cannot DELETE');
select throws_ok($$truncate public.audit_log$$, '42501', 'audit_log is append-only', 'even the owner cannot TRUNCATE');

-- ---------- Resident uploads ----------
set local role anon;
select throws_ok($$select * from public.verify_flat_start('B2-102', 'maintenance_bill', 'image')$$, '42501', null, 'logged out cannot start an upload');
select throws_ok('select * from public.verification_request', '42501', null, 'logged out cannot read requests at all');
reset role;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select throws_ok($$select * from public.verify_flat_start('Z9-1', 'maintenance_bill', 'image')$$, '22023', null, 'a bad flat number is refused');
create temp table req on commit drop as select * from public.verify_flat_start('B2-102', 'maintenance_bill', 'image');
grant select on req to authenticated, anon;
select ok((select file_path like 'aaaaaaaa-0000-0000-0000-00000000000a/%.jpg' from req), 'the reserved path sits in the owner''s folder');
select throws_ok($$select public.verify_flat_submit((select request_id from req))$$, 'P0002', null, 'submit refuses while the file has not arrived');
-- Someone else's folder: refused.
select throws_ok($$insert into storage.objects (bucket_id, name, owner) values ('verification', 'bbbbbbbb-0000-0000-0000-00000000000b/x.jpg', auth.uid())$$,
  '42501', null, 'a resident cannot upload into another person''s folder');
-- An unreserved path in their own folder: refused.
select throws_ok($$insert into storage.objects (bucket_id, name, owner) values ('verification', 'aaaaaaaa-0000-0000-0000-00000000000a/other.jpg', auth.uid())$$,
  '42501', null, 'a resident cannot upload anywhere but the reserved path');
insert into storage.objects (bucket_id, name, owner) select 'verification', file_path, auth.uid() from req;
select lives_ok($$select public.verify_flat_submit((select request_id from req))$$, 'the reserved upload is submitted');
select is((select status from public.verification_request), 'pending', 'owner sees "pending"');
select is((select count(*)::int from storage.objects where bucket_id = 'verification'), 0, 'the owner cannot read or list their own file');
select throws_ok($$select file_path from public.verification_request$$, '42501', null, 'the owner cannot read the file path column');
select throws_ok($$select * from public.verify_flat_start('B2-103', 'mygate', 'image')$$, '23505', null, 'one open request at a time');

-- The other resident sees nothing.
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select count(*)::int from public.verification_request), 0, 'another resident sees no one else''s request');
select is((select count(*)::int from storage.objects where bucket_id = 'verification'), 0, 'another resident cannot read or list the file');
select is((select count(*)::int from public.profile where flat_no is not null or id <> auth.uid()), 0, 'another resident sees no other profile, so no flat number');

-- Admin without a fresh code: no file, no queue.
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal1', null);
select is((select count(*)::int from storage.objects where bucket_id = 'verification'), 0, 'admin at aal1 cannot read files');
select throws_ok($$select public.admin_decide_verification((select request_id from req), 'approved')$$, '42501', null, 'admin at aal1 cannot decide');

-- Admin with a fresh code.
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select is((select count(*)::int from storage.objects where bucket_id = 'verification'), 1, 'admin can read the file (for a signed link)');
select is((select full_name || ' ' || flat_no || ' ' || locale from public.admin_verification_list(true)), 'Rhea B2-102 hi', 'admin queue shows name, flat and language');
select throws_ok($$select public.admin_decide_verification((select request_id from req), 'approved')$$, '55000', null, 'a decision is refused while the file still exists');
reset role;

-- The server deletes the file through the Storage API; here we stand in for it.
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'verification';

set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select lives_ok($$select public.admin_decide_verification((select request_id from req), 'approved')$$, 'with the file gone, the approval is saved');
reset role;
select is((select status || ' ' || coalesce(file_path, 'no file') || ' ' || (decided_by is not null)::text from public.verification_request),
  'approved no file true', 'only status, method, date and who decided are kept');
select is((select flat_no || ' ' || flat_status from public.profile where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'B2-102 verified', 'the profile now holds the confirmed flat');
select is((select string_agg(action, ',' order by id) from public.audit_log where target like 'verification_request:%'),
  'verification.file_deleted,verification.approved', 'audit log: file deleted, then approved');
select is((select n from private.auth_event_count where event = 'verify_approved'), 1, 'approvals are counted');


-- ---------- Reject (other resident) and 30-day expiry (resident R would be done; use O twice) ----------
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
create temp table req2 on commit drop as select * from public.verify_flat_start('A3-1204', 'rent_agreement', 'pdf');
grant select on req2 to authenticated;
insert into storage.objects (bucket_id, name, owner) select 'verification', file_path, auth.uid() from req2;
select public.verify_flat_submit((select request_id from req2));
reset role;
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'verification';
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select throws_ok($$select public.admin_decide_verification((select request_id from req2), 'rejected')$$, '22023', null, 'a refusal needs a reason');
select lives_ok($$select public.admin_decide_verification((select request_id from req2), 'rejected', 'other', 'Please upload page 1')$$, 'refusal with reason + note is saved');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select status || ' ' || reason || ' ' || reason_note from public.verification_request), 'rejected other Please upload page 1', 'the resident sees the reason and note');
select is((select flat_no from public.profile where id = auth.uid()), null, 'a refused flat is never written to the profile');
-- Try again → pending → ages 31 days → the job expires it.
create temp table req3 on commit drop as select * from public.verify_flat_start('A3-1204', 'mygate', 'image');
grant select on req3 to authenticated, service_role;
insert into storage.objects (bucket_id, name, owner) select 'verification', file_path, auth.uid() from req3;
select public.verify_flat_submit((select request_id from req3));
reset role;
update public.verification_request set submitted_at = now() - interval '31 days' where id = (select request_id from req3);
set local role service_role;
select is((select count(*)::int from public.system_verification_due() where status = 'pending'), 1, 'the job finds the 31-day-old request');
select throws_ok($$select public.system_close_verification((select request_id from req3))$$, '55000', null, 'the job cannot close it while the file exists');
reset role;
delete from storage.objects where bucket_id = 'verification';
set local role service_role;
select lives_ok($$select public.system_close_verification((select request_id from req3))$$, 'after the file is deleted, the job closes it');
reset role;
select is((select status || ' ' || coalesce(file_path, '-') from public.verification_request where id = (select request_id from req3)), 'expired -', 'status is expired, no file');
select is((select reason from public.audit_log where action = 'verification.file_deleted' order by id desc limit 1), 'expired', 'audit log records the expiry deletion');
select is((select n from private.auth_event_count where event = 'verify_expired'), 1, 'expiries are counted');
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select throws_ok($$select public.system_close_verification((select request_id from req3))$$, '42501', null, 'a resident cannot run the job');
reset role;

select * from finish();
rollback;
