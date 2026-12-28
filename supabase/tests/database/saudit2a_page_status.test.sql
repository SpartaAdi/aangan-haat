-- S-AUDIT 2a · Page status rules. Run: supabase test db.
-- Proves: a pause by Aangan stays with the page until an admin lifts it; closing, reopening and account deletion keep
-- it; a child-safety pause stops every page of that host from being published; nothing is published or opened again
-- while an account is waiting to be deleted; other people's records on a stopped page still go after 90 days.
begin;
create extension if not exists pgtap with schema extensions;
select plan(73);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002a001', '919990082001', now(), 'authenticated', 'authenticated'),  -- H: host
  ('a0000000-0000-0000-0000-00000002a002', '919990082002', now(), 'authenticated', 'authenticated'),  -- R: resident
  ('a0000000-0000-0000-0000-00000002a003', '919990082003', now(), 'authenticated', 'authenticated'),  -- A: admin
  ('a0000000-0000-0000-0000-00000002a004', '919990082004', now(), 'authenticated', 'authenticated'),  -- G: another host
  ('a0000000-0000-0000-0000-00000002a005', '919990082005', now(), 'authenticated', 'authenticated');  -- N: a third host
update public.profile set full_name = 'Host Hema', flat_status = 'verified', flat_no = 'B2-102' where id = 'a0000000-0000-0000-0000-00000002a001';
update public.profile set full_name = 'Host Gita', flat_status = 'verified', flat_no = 'A3-201' where id = 'a0000000-0000-0000-0000-00000002a004';
update public.profile set full_name = 'Host Nita', flat_status = 'verified', flat_no = 'A4-201' where id = 'a0000000-0000-0000-0000-00000002a005';
select private.grant_admin_by_phone('919990082003');

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000002a003', 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
grant execute on function pg_temp.as_user(text), pg_temp.as_admin() to authenticated, anon;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2a000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.pg(int) to authenticated, anon;
-- A page with everything the checklist asks for.
create function pg_temp.page(n int, o uuid, nm text, ty text default 'class') returns void language plpgsql as $$
begin
  insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at, host_answers)
  values (pg_temp.pg(n), o, ty, case ty when 'class' then 'art_craft' else 'tailoring' end, nm, 'tower', (select id from public.tower where code = 'B2'),
          'Small groups, once a week, at home.', 'By appointment', now(),
          (select jsonb_object_agg(k, false) from unnest(private.host_state_keys(ty)) k));
  insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at)
  select pg_temp.pg(n), 'live', 800, 600, 'pre', now(), now() from generate_series(1, 2);
end $$;
create function pg_temp.st(n int) returns text language sql security definer as $$
  select b.status || case when b.closed_at is not null then ' closed' else '' end || coalesce(' ' || b.status_reason, '') from public.business b where b.id = pg_temp.pg(n) $$;
grant execute on function pg_temp.st(int) to authenticated, anon;
select pg_temp.page(1, 'a0000000-0000-0000-0000-00000002a001', 'Hema Art');
select pg_temp.page(2, 'a0000000-0000-0000-0000-00000002a001', 'Hema Craft');
select pg_temp.page(3, 'a0000000-0000-0000-0000-00000002a004', 'Gita Art');
select pg_temp.page(4, 'a0000000-0000-0000-0000-00000002a004', 'Gita Craft');
select pg_temp.page(5, 'a0000000-0000-0000-0000-00000002a005', 'Nita Art');
select pg_temp.page(6, 'a0000000-0000-0000-0000-00000002a005', 'Nita Craft');
insert into public.host_agreement_acceptance (profile_id, version, locale)
select x, private.host_agreement_version(), 'en' from unnest(array['a0000000-0000-0000-0000-00000002a001', 'a0000000-0000-0000-0000-00000002a004', 'a0000000-0000-0000-0000-00000002a005']::uuid[]) x;
select page_code as code1 from public.business where id = pg_temp.pg(1) \gset

-- ---------- 1. A pause stays with the page: account deletion asked for, then taken back ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a001');
-- R4a: a page that was never live also needs the admin's yes to the page itself (r4a_become_host.test.sql proves that rule).
reset role;
update public.business set sent_at = now(), page_ok_at = now() where owner_id is not null;
set local role authenticated;
select lives_ok($$select public.business_publish(pg_temp.pg(1))$$, 'a ready page is published');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a002');
select is((public.page_report_open(:'code1', 'child_safety', null) ->> 'paused')::boolean, true, 'a child-safety report pauses the page');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a001');
select throws_ok($$select public.business_publish(pg_temp.pg(1))$$, '55000', null, 'a paused page is not published');
select throws_ok($$select public.business_close(pg_temp.pg(1))$$, '55000', null, 'a paused page is not closed by its host');
select throws_ok($$select public.business_publish(pg_temp.pg(2))$$, '55000', null, 'paused for child safety: a second page is not published either');
select lives_ok($$select public.account_delete_request()$$, 'the host can still ask for account deletion');
select matches(pg_temp.st(1), '^draft closed', 'the page is closed at once');
select throws_ok($$select public.business_reopen(pg_temp.pg(1))$$, '55000', null, 'waiting for deletion: the page is not opened again');
select throws_ok($$select public.business_publish(pg_temp.pg(1))$$, '55000', null, 'waiting for deletion: the page is not published');
select throws_ok($$select public.business_reopen(pg_temp.pg(2))$$, '55000', null, 'waiting for deletion: a second page is not opened again');
select throws_ok($$select public.business_publish(pg_temp.pg(2))$$, '55000', null, 'waiting for deletion: a second page is not published');
select lives_ok($$select public.account_delete_request()$$, 'asked a second time');
select is(public.account_delete_cancel(), true, 'the deletion is cancelled');
select throws_ok($$select public.business_publish(pg_temp.pg(1))$$, '55000', null, 'a closed page is not published');
select throws_ok($$select public.business_publish(pg_temp.pg(2))$$, '55000', null, 'the closed page remembers: the second page still waits');
select lives_ok($$select public.business_reopen(pg_temp.pg(1))$$, 'cancelled: the page can be opened again');
select is(pg_temp.st(1), 'paused child_safety', 'opened again, it is paused, with the reason');
select throws_ok($$select public.business_publish(pg_temp.pg(1))$$, '55000', null, 'and is not published by the host');
select throws_ok($$select public.business_close(pg_temp.pg(1))$$, '55000', null, 'nor closed');
select lives_ok($$select public.business_hide(pg_temp.pg(1))$$, 'hide does nothing to it');
select throws_ok($$select public.business_delete_draft(pg_temp.pg(1))$$, '55000', null, 'nor deleted as a draft');
select is(pg_temp.st(1), 'paused child_safety', 'still paused');
select throws_ok($$update public.business set status = 'live' where id = pg_temp.pg(1)$$, '42501', null, 'status is not writable directly');
select throws_ok($$update public.business set stop_reason = null where id = pg_temp.pg(1)$$, '42501', null, 'nor is the kept pause');
select throws_ok($$select public.admin_page_status(pg_temp.pg(1), 'resume')$$, '42501', null, 'a host cannot lift it');
select lives_ok($$select public.business_reopen(pg_temp.pg(2))$$, 'the second page opens again');
select is(pg_temp.st(2), 'draft', 'as a draft');
select throws_ok($$select public.business_publish(pg_temp.pg(2))$$, '55000', null, 'and still waits');
-- Round two: the same steps once more keep it.
select lives_ok($$select public.account_delete_request()$$, 'deletion asked for again');
select is(public.account_delete_cancel(), true, 'and cancelled again');
select lives_ok($$select public.business_reopen(pg_temp.pg(1))$$, 'opened again');
select is(pg_temp.st(1), 'paused child_safety', 'still paused, with the reason');
select is((select stop_reason from public.business where id = pg_temp.pg(1)), 'child_safety', 'the host can read why');

-- ---------- 2. Only an admin lifts it ----------
select pg_temp.as_admin();
select ok(exists (select 1 from public.admin_page_flags() f where f.business_id = pg_temp.pg(1) and f.stop_reason = 'child_safety'), 'Admin sees which pages are stopped');
select lives_ok($$select public.admin_page_status(pg_temp.pg(1), 'resume')$$, 'an admin lifts it');
select is(pg_temp.st(1), 'draft', 'a page that was closed in between comes back as a draft');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a001');
select throws_ok($$select * from public.admin_page_flags()$$, '42501', null, 'not an admin: no list');
select lives_ok($$select public.business_publish(pg_temp.pg(1))$$, 'lifted: the host publishes it');
select lives_ok($$select public.business_reopen(pg_temp.pg(2))$$, 'lifted: the second page opens');
select lives_ok($$select public.business_publish(pg_temp.pg(2))$$, 'and is published');

-- ---------- 3. A pause for any reason is kept; it stops only its own page ----------
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a004');
select lives_ok($$select public.business_publish(pg_temp.pg(3))$$, 'G publishes');
select pg_temp.as_admin();
select lives_ok($$select public.admin_page_status(pg_temp.pg(3), 'pause', 'photos', 'Blurry photo')$$, 'paused for a photo');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a004');
select lives_ok($$select public.business_publish(pg_temp.pg(4))$$, 'her other page is not held back by it');
select lives_ok($$select public.account_delete_request()$$, 'G asks for deletion');
select public.account_delete_cancel();
select lives_ok($$select public.business_reopen(pg_temp.pg(3))$$, 'cancelled, opened again');
select is((select status || ' ' || status_reason || ' ' || status_note from public.business where id = pg_temp.pg(3)), 'paused photos Blurry photo', 'paused, reason and note kept');
select lives_ok($$select public.business_reopen(pg_temp.pg(4))$$, 'the other page opens');
select is(pg_temp.st(4), 'draft', 'as a draft');
select lives_ok($$select public.business_publish(pg_temp.pg(4))$$, 'and is published again');
-- Pages already live stay as they are when another one is paused for child safety.
select pg_temp.as_admin();
select lives_ok($$select public.admin_page_status(pg_temp.pg(3), 'unpublish', 'photos', null)$$, 'unpublished for a photo');
select is(pg_temp.st(3), 'draft photos', 'a draft again');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a004');
select lives_ok($$select public.business_publish(pg_temp.pg(3))$$, 'fixed, published by the host');
select pg_temp.as_admin();
select lives_ok($$select public.admin_page_status(pg_temp.pg(3), 'pause', 'child_safety', null)$$, 'paused for child safety');
select is(pg_temp.st(4), 'live', 'a page already live stays live');

-- ---------- 4. Unpublished for child safety also waits for an admin ----------
select lives_ok($$select public.admin_page_status(pg_temp.pg(3), 'unpublish', 'wrong_details', null)$$, 'unpublished, whatever reason is picked');
select is((select f.stop_reason from public.admin_page_flags() f where f.business_id = pg_temp.pg(3)), 'child_safety', 'the child-safety stop stays');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a004');
select throws_ok($$select public.business_publish(pg_temp.pg(3))$$, '55000', null, 'the host does not publish it');
select lives_ok($$select public.business_close(pg_temp.pg(3))$$, 'the host may close it');
select lives_ok($$select public.business_reopen(pg_temp.pg(3))$$, 'and open it again');
select is(pg_temp.st(3), 'paused child_safety', 'then it is paused');

-- ---------- 5. "Keep paused" on a page that isn't live ----------
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a005');
select lives_ok($$select public.business_publish(pg_temp.pg(5))$$, 'N publishes');
reset role;
insert into public.page_report (id, business_id, page_name, reporter_id, reason, respond_by)
values ('2a0e0000-0000-0000-0000-000000000001', pg_temp.pg(5), 'Nita Art', 'a0000000-0000-0000-0000-00000002a002', 'child_safety', now() + interval '6 hours');
set local role authenticated;
select lives_ok($$select public.business_hide(pg_temp.pg(5))$$, 'N hides the page');
select pg_temp.as_admin();
select lives_ok($$select public.admin_page_report_decide('2a0e0000-0000-0000-0000-000000000001', 'keep')$$, 'an admin keeps it off');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002a005');
select throws_ok($$select public.business_publish(pg_temp.pg(5))$$, '55000', null, 'the host does not publish it');
select throws_ok($$select public.business_publish(pg_temp.pg(6))$$, '55000', null, 'nor another page');

-- ---------- 6. The nightly clean-up ----------
reset role;
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
values ('2a500000-0000-0000-0000-000000000001', pg_temp.pg(5), '9990082099', 'Pooja', 'Bina', '5-7', 'host_only');
insert into public.saved_listing (profile_id, business_id) values ('a0000000-0000-0000-0000-00000002a002', pg_temp.pg(5));
update public.business set closed_at = now() - interval '91 days', status = 'draft' where id in (pg_temp.pg(5), pg_temp.pg(6));
select public.system_delete_closed_pages();
select ok(not exists (select 1 from public.business where id = pg_temp.pg(6)), 'a closed page is deleted after 90 days');
select ok(exists (select 1 from public.business where id = pg_temp.pg(5)), 'a stopped one is kept until the stop is lifted');
select ok(exists (select 1 from public.student where business_id = pg_temp.pg(5)), 'a child still inside the 90 days after leaving is not touched');
update public.student set purged_at = now(), parent_phone = null, parent_name = null, child_first_name = null where business_id = pg_temp.pg(5);
select public.system_delete_closed_pages();
select is((select count(*)::int from public.student where business_id = pg_temp.pg(5)) + (select count(*)::int from public.saved_listing where business_id = pg_temp.pg(5)), 0,
          'other people''s records on it are gone');
-- Every table that hangs on a page is either about the page itself or cleared above.
select is((select string_agg(c.conrelid::regclass::text, ', ' order by 1) from pg_constraint c
            where c.contype = 'f' and c.confrelid = 'public.business'::regclass
              and not (c.conrelid::regclass::text = any (private.page_own_tables() || private.page_people_tables()))), null, 'no table is forgotten');
set local role authenticated;
select pg_temp.as_admin();
select lives_ok($$select public.admin_page_status(pg_temp.pg(5), 'resume')$$, 'the stop is lifted on a closed page');
reset role;
select public.system_delete_closed_pages();
select ok(not exists (select 1 from public.business where id = pg_temp.pg(5)), 'then it goes the next night');
select throws_ok($$update public.business set stop_reason = 'child_safety', stop_at = now() where status = 'live' and id = pg_temp.pg(1)$$, '23514', null,
                 'a live page never carries a stop');

select * from finish();
rollback;
