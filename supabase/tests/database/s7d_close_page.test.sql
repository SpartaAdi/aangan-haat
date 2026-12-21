-- S7d · Close this page: owner only, live or draft, not while paused by Aangan, not twice; batches archived, students
-- marked left, invite links stopped, counts-only audit; a closed page frees its slot and can't be published or get
-- batches; reopen; the nightly job deletes a closed page only after 90 days and once no student details are kept.
-- Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000007d1', '919990000971', now(), 'authenticated', 'authenticated'),  -- host
  ('b0000000-0000-0000-0000-0000000007d2', '919990000972', now(), 'authenticated', 'authenticated');  -- someone else
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

-- 1 live class page with a batch, two students (one trial) and an unused invite; 2 a hidden (draft, published once)
-- page; 3 a page paused by Aangan; 4 a never-published draft.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, status_reason, host_states_at) values
  ('7d000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000007d1', 'class', 'dance', 'Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'live', now(), null, now()),
  ('7d000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-0000000007d1', 'class', 'art_craft', 'Art', 'tower', (select id from public.tower where code = 'B2'), 'Art for children, every week.', 'draft', now() - interval '3 days', null, now()),
  ('7d000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-0000000007d1', 'service', 'tailoring', 'Stitching', 'tower', (select id from public.tower where code = 'B2'), 'Alterations and stitching.', 'paused', now(), 'other', now());
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('7db00000-0000-0000-0000-000000000001', '7d000000-0000-0000-0000-000000000001', 'Kathak juniors', '{1,3,5}', '17:00', '18:00', '5-7', 10, 1500, 'monthly'),
  ('7db00000-0000-0000-0000-000000000002', '7d000000-0000-0000-0000-000000000001', 'Kathak seniors', '{2,4}', '18:00', '19:00', '8-10', 10, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band) values
  ('7d500000-0000-0000-0000-000000000001', '7d000000-0000-0000-0000-000000000001', '9990000971', 'Neha', 'Aarav', '5-7'),
  ('7d500000-0000-0000-0000-000000000002', '7d000000-0000-0000-0000-000000000001', '9990000972', 'Ritu', 'Bina', '5-7');
insert into public.enrollment (batch_id, student_id, joined_on, status) values
  ('7db00000-0000-0000-0000-000000000001', '7d500000-0000-0000-0000-000000000001', private.india_today() - 20, 'active'),
  ('7db00000-0000-0000-0000-000000000002', '7d500000-0000-0000-0000-000000000001', private.india_today() - 20, 'active'),
  ('7db00000-0000-0000-0000-000000000001', '7d500000-0000-0000-0000-000000000002', private.india_today() - 2, 'trial');
insert into public.roster_invite (student_id, token_hash, created_by, expires_at) values
  ('7d500000-0000-0000-0000-000000000002', '\x7d01'::bytea, 'a0000000-0000-0000-0000-0000000007d1', now() + interval '7 days');

-- ---------- host_pages counts for the Close screen ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is((select open_batches from public.host_pages() where id = '7d000000-0000-0000-0000-000000000001'), 2, 'host_pages: active batches');
select is((select open_students from public.host_pages() where id = '7d000000-0000-0000-0000-000000000001'), 2, 'host_pages: students still in a batch (each child once)');
reset role;
select lives_ok($$insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
  values ('7d000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-0000000007d1', 'service', 'tailoring', 'Draft', 'tower', (select id from public.tower where code = 'B2'))$$,
  'a 4th page written by the system (setup)');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select throws_ok($$insert into public.business (type, category, name, location_kind, tower_id)
  values ('service', 'tailoring', 'Fifth', 'tower', (select id from public.tower where code = 'B2'))$$,
  'P0005', null, 'with 4 open pages a new one is refused');

-- ---------- refused ----------
select throws_ok($$select public.business_close('7d000000-0000-0000-0000-000000000003')$$, '55000', null, 'paused by Aangan: refused');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000007d2');
select throws_ok($$select public.business_close('7d000000-0000-0000-0000-000000000001')$$, '42501', null, 'someone else''s page: refused');
select throws_ok($$select public.business_reopen('7d000000-0000-0000-0000-000000000001')$$, '42501', null, 'someone else cannot reopen');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$select public.business_close('7d000000-0000-0000-0000-000000000001')$$, '42501', null, 'signed out: no access');
reset role;

-- ---------- close the live page ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.business_close('7d000000-0000-0000-0000-000000000001'), '{"batches": 2, "students": 2, "invites": 1}'::jsonb, 'closed: counts returned');
select throws_ok($$select public.business_close('7d000000-0000-0000-0000-000000000001')$$, '55000', null, 'already closed: refused');
select is((select closed_at is not null from public.host_pages() where id = '7d000000-0000-0000-0000-000000000001'), true, 'host_pages shows it closed');
select is((select id from public.host_pages() limit 1 offset 3), '7d000000-0000-0000-0000-000000000001'::uuid, 'closed pages come last');
select is((select can_delete from public.host_pages() where id = '7d000000-0000-0000-0000-000000000001'), false, 'a closed page is not "delete this draft"');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$select public.business_publish('7d000000-0000-0000-0000-000000000001')$$, '55000', null, 'a closed page cannot be published');
select throws_ok($$select public.batch_save('7d000000-0000-0000-0000-000000000001', null,
  '{"name":"New","days":[1],"start":"10:00","end":"11:00","age_band":"5-7","capacity":5,"fee":100,"cycle":"monthly"}'::jsonb)$$,
  '55000', null, 'a closed page gets no new batch');
select throws_ok($$delete from public.business where id = '7d000000-0000-0000-0000-000000000001'$$, '42501', null, 'still no direct delete');
reset role;
select is((select status from public.business where id = '7d000000-0000-0000-0000-000000000001'), 'draft', 'off Aangan (draft)');
select isnt((select published_at from public.business where id = '7d000000-0000-0000-0000-000000000001'), null, 'published_at kept');
select is(public.public_page((select page_code from public.business where id = '7d000000-0000-0000-0000-000000000001')) ->> 'state', 'gone', 'public link: gone');
select is((select count(*)::int from public.batch where business_id = '7d000000-0000-0000-0000-000000000001' and active), 0, 'every batch archived');
select is((select count(*)::int from public.enrollment e join public.batch b on b.id = e.batch_id
            where b.business_id = '7d000000-0000-0000-0000-000000000001' and (e.status <> 'left' or e.left_on <> private.india_today())), 0,
  'every enrolment left today (trial too)');
select is((select count(*)::int from public.roster_invite where student_id = '7d500000-0000-0000-0000-000000000002' and revoked_at is null), 0, 'invite link stopped');
select is((select n from public.audit_log where action = 'page.closed' and target = 'business:7d000000-0000-0000-0000-000000000001'), 2, 'audit: page.closed with the student count');
select is((select n from public.audit_log where action = 'page.closed_batches' and target = 'business:7d000000-0000-0000-0000-000000000001'), 2, 'audit: batch count');
select is((select reason from public.audit_log where action = 'page.closed'), null, 'audit: counts only, no text');

-- ---------- the slot is free; reopen ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select throws_ok($$select public.business_reopen('7d000000-0000-0000-0000-000000000001')$$, 'P0005', null, 'reopen refused while 3 pages are open');
reset role;
-- Close the hidden draft (published once) as well, then reopen the first.
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select is(public.business_close('7d000000-0000-0000-0000-000000000002'), '{"batches": 0, "students": 0, "invites": 0}'::jsonb, 'a hidden draft page can be closed');
select lives_ok($$insert into public.business (id, type, category, name, location_kind, tower_id)
  values ('7d000000-0000-0000-0000-000000000005', 'service', 'tailoring', 'New one', 'tower', (select id from public.tower where code = 'B2'))$$,
  'closed pages do not count toward the limit: a new page can be made');
reset role;
delete from public.business where id in ('7d000000-0000-0000-0000-000000000004', '7d000000-0000-0000-0000-000000000005');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007d1');
set local role authenticated;
select lives_ok($$select public.business_reopen('7d000000-0000-0000-0000-000000000002')$$, 'reopen works');
select throws_ok($$select public.business_reopen('7d000000-0000-0000-0000-000000000002')$$, '55000', null, 'reopen of an open page: refused');
reset role;
select is((select closed_at from public.business where id = '7d000000-0000-0000-0000-000000000002'), null, 'reopen clears closed_at');
select is((select status from public.business where id = '7d000000-0000-0000-0000-000000000002'), 'draft', '… and the page stays a draft');

-- ---------- nightly ----------
-- Closed page 2 again, 91 days ago, no students → deleted. Page 1 closed 91 days ago but its students are not purged
-- yet → kept. A third page closed today with no students → kept (reopen window).
update public.business set closed_at = now() - interval '91 days', status = 'draft' where id in ('7d000000-0000-0000-0000-000000000001', '7d000000-0000-0000-0000-000000000002');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, closed_at) values
  ('7d000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-0000000007d1', 'service', 'tailoring', 'Closed today', 'tower', (select id from public.tower where code = 'B2'), now());
select is(public.system_delete_closed_pages(), 1, 'nightly: one closed page deleted');
select is((select count(*)::int from public.business where id = '7d000000-0000-0000-0000-000000000002'), 0, 'closed 90+ days, no students: deleted for good');
select is((select count(*)::int from public.business where id in ('7d000000-0000-0000-0000-000000000001', '7d000000-0000-0000-0000-000000000006')), 2,
  'kept: one whose students are still kept, one closed today');
-- The leaver purge runs (left 91 days ago) → next night the page goes too, dues and stubs with it.
update public.enrollment set left_on = private.india_today() - 91 where student_id in ('7d500000-0000-0000-0000-000000000001', '7d500000-0000-0000-0000-000000000002');
select ok(public.system_purge_left_students() >= 2, 'leaver purge clears the students');
select is(public.system_delete_closed_pages(), 1, 'then the closed page is deleted');
select is((select count(*)::int from public.audit_log where action = 'page.closed_deleted'), 2, 'audit: page.closed_deleted each time');

select * from finish();
rollback;
