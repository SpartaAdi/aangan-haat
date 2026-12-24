-- S-AUDIT 2a · Admin › Flat checks and FSSAI: the lists carry only the last 4 digits; the full number and a flat document
-- need a stated reason, and each opening writes one line to the admin log. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002b001', '919990002101', now(), 'authenticated', 'authenticated'),  -- resident, waiting
  ('a0000000-0000-0000-0000-00000002b002', '919990002102', now(), 'authenticated', 'authenticated'),  -- resident, decided
  ('a0000000-0000-0000-0000-00000002b003', '919990002103', now(), 'authenticated', 'authenticated'),  -- food host
  ('a0000000-0000-0000-0000-00000002b009', '919990002109', now(), 'authenticated', 'authenticated');  -- admin
update public.profile set full_name = 'Wanda Waiting' where id = 'a0000000-0000-0000-0000-00000002b001';
update public.profile set full_name = 'Dev Decided' where id = 'a0000000-0000-0000-0000-00000002b002';
update public.profile set full_name = 'Fatima Food', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-00000002b003';
select private.grant_admin_by_phone('919990002109');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.as_admin(age int default 60) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000002b009', 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - age)))::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2ab00000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.log() returns text language sql security definer as $$
  select action || ' ' || target || ' ' || coalesce(reason, 'no reason') from public.audit_log order by id desc limit 1 $$;
create function pg_temp.lines() returns int language sql security definer as $$ select count(*)::int from public.audit_log $$;
grant execute on function pg_temp.as_user(text), pg_temp.as_admin(int), pg_temp.pg(int), pg_temp.log(), pg_temp.lines() to authenticated, anon;

insert into public.verification_request (id, profile_id, flat_no, method, file_kind, file_path, status, submitted_at, decided_at) values
  (pg_temp.pg(1), 'a0000000-0000-0000-0000-00000002b001', 'B2-102', 'mygate', 'image', 'a0000000-0000-0000-0000-00000002b001/x.jpg', 'pending', now(), null),
  (pg_temp.pg(2), 'a0000000-0000-0000-0000-00000002b002', 'B2-103', 'mygate', 'image', null, 'approved', now() - interval '1 hour', now() - interval '5 minutes');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, status, fssai_no, fssai_status) values
  (pg_temp.pg(11), 'a0000000-0000-0000-0000-00000002b003', 'food', 'tiffin', 'Fatima Kitchen', 'tower', (select id from public.tower where code = 'B2'), 'draft', '20826005001234', 'pending');

-- ---------- Not for anyone else ----------
set local role anon;
select throws_ok($$ select public.admin_file_opened(pg_temp.pg(1), 'check_flat') $$, '42501', null, '@critical signed out: no document');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002b002');
select throws_ok($$ select public.admin_file_opened(pg_temp.pg(1), 'check_flat') $$, '42501', null, '@critical a resident: no document');
select throws_ok($$ select * from public.admin_contact_phone('flat_check', pg_temp.pg(1), 'they_asked') $$, '42501', null, '@critical a resident: no number');
select pg_temp.as_admin(13 * 3600);
select throws_ok($$ select * from public.admin_contact_phone('fssai', pg_temp.pg(11), 'they_asked') $$, '42501', null, '@critical an admin code older than 12 hours: no number');

-- ---------- The lists: last 4 digits ----------
select pg_temp.as_admin();
select is((select phone from public.admin_verification_list(true) where request_id = pg_temp.pg(1)), '…2101', '@critical Flat checks: last 4 digits');
select is((select phone from public.admin_verification_list(false) where request_id = pg_temp.pg(2)), '…2102', '@critical decided ones too');
select is((select owner_phone from public.admin_fssai_list(true) where business_id = pg_temp.pg(11)), '…2103', '@critical FSSAI: last 4 digits');

-- ---------- The full number: a reason, one log line ----------
select throws_ok(format('select * from public.admin_contact_phone(%L, pg_temp.pg(%s), %L)', k, n, r), '22023', null, '@critical no number: ' || k || ' / ' || coalesce(r, 'no reason'))
  from (values ('flat_check', 1, null), ('flat_check', 1, 'other'), ('flat_check', 1, 'host_help'), ('fssai', 11, null), ('fssai', 11, 'document_unclear'), ('flat_decision', 2, 'they_asked'), ('nonsense', 1, 'they_asked')) x(k, n, r);
select is(pg_temp.lines(), (select count(*)::int from public.audit_log), '… (the log is readable to the admin)');
select is((select phone from public.admin_contact_phone('flat_check', pg_temp.pg(1), 'document_unclear')), '919990002101', 'Flat checks: the number, with a reason');
select is(pg_temp.log(), 'contact.phone_opened flat_check:' || pg_temp.pg(1) || ' document_unclear', '@critical … and one log line with it');
select is((select phone from public.admin_contact_phone('fssai', pg_temp.pg(11), 'number_not_found')), '919990002103', 'FSSAI: the number, with a reason');
select is(pg_temp.log(), 'contact.phone_opened fssai:' || pg_temp.pg(11) || ' number_not_found', '@critical … and one log line with it');
select is((select count(*)::int from public.admin_contact_phone('flat_check', pg_temp.pg(2), 'they_asked')), 0, 'decided: Flat checks has nothing more to ask');
select is((select phone from public.admin_contact_phone('flat_decision', pg_temp.pg(2), 'flat_decision')), '919990002102', 'to tell them the decision');
select is(pg_temp.log(), 'contact.phone_opened flat_decision:' || pg_temp.pg(2) || ' flat_decision', '@critical … logged too');
select is((select count(*)::int from public.admin_contact_phone('flat_decision', pg_temp.pg(1), 'flat_decision')), 0, 'not before there is one');

-- ---------- A flat document: a reason, one log line ----------
select throws_ok($$ select public.admin_file_opened(pg_temp.pg(1), null) $$, '22023', null, '@critical a document needs a reason');
select throws_ok($$ select public.admin_file_opened(pg_temp.pg(1), 'other') $$, '22023', null, '@critical … a real one');
select public.admin_file_opened(pg_temp.pg(1), 'check_flat');
select is(pg_temp.log(), 'verification.file_opened verification_request:' || pg_temp.pg(1) || ' check_flat', '@critical one log line with the reason');
select throws_ok($$ select public.admin_note_file_opened(pg_temp.pg(1)) $$, '42501', null, '@critical the old way without a reason is closed');

select * from finish();
rollback;
