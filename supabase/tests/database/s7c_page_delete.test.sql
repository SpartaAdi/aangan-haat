-- S7c · deleting a draft page: no direct deletes through the API; photos no longer block deleting a never-published
-- draft, and their files are queued for the photo job (never orphaned). Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000007c1', '919990000071', now(), 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000007c2', '919990000072', now(), 'authenticated', 'authenticated');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated;

-- Person 1: P1 draft + pending photo · P2 draft + rejected photo (files not yet deleted) + live photo ·
-- P3 hidden page (draft again, was published). Person 2: P4 draft with a student.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, status, published_at) values
  ('7c000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000007c1', 'class', 'music', 'Music draft', 'tower', (select id from public.tower where code = 'B2'), 'draft', null),
  ('7c000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-0000000007c1', 'service', 'tailoring', 'Stitching', 'tower', (select id from public.tower where code = 'B2'), 'draft', null),
  ('7c000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-0000000007c1', 'class', 'art', 'Art (hidden)', 'tower', (select id from public.tower where code = 'B2'), 'draft', now() - interval '3 days');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id) values
  ('7c000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-0000000007c2', 'class', 'dance', 'Dance', 'tower', (select id from public.tower where code = 'B2'));
insert into public.student (id, business_id, parent_phone, child_first_name, age_band)
values ('7c500000-0000-0000-0000-000000000001', '7c000000-0000-0000-0000-000000000004', '9990000079', 'Meera', '5-7');

insert into public.business_photo (id, business_id, status, width, height, review_mode, submitted_at) values
  ('7cf00000-0000-0000-0000-000000000001', '7c000000-0000-0000-0000-000000000001', 'pending', 800, 600, 'pre', now());
insert into public.business_photo (id, business_id, status, width, height, review_mode, submitted_at, reason, decided_at) values
  ('7cf00000-0000-0000-0000-000000000002', '7c000000-0000-0000-0000-000000000002', 'rejected', 800, 600, 'pre', now(), 'unclear', now());
insert into public.business_photo (id, business_id, status, width, height, review_mode, submitted_at, moved_at) values
  ('7cf00000-0000-0000-0000-000000000003', '7c000000-0000-0000-0000-000000000002', 'live', 800, 600, 'post', now(), now());
insert into storage.objects (bucket_id, name) values
  ('photo-review', '7c000000-0000-0000-0000-000000000001/7cf00000-0000-0000-0000-000000000001.jpg'),
  ('photo-review', '7c000000-0000-0000-0000-000000000001/7cf00000-0000-0000-0000-000000000001_s.jpg'),
  ('space-photos', '7c000000-0000-0000-0000-000000000002/7cf00000-0000-0000-0000-000000000003.jpg'),
  ('space-photos', '7c000000-0000-0000-0000-000000000002/7cf00000-0000-0000-0000-000000000003_s.jpg');

-- ---------- 1. no direct deletes ----------
select ok(not has_table_privilege('authenticated', 'public.business', 'DELETE'), 'signed-in users have no DELETE on business');
select ok(not has_table_privilege('anon', 'public.business', 'DELETE'), 'logged-out visitors have no DELETE on business');
select is((select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'business' and cmd = 'DELETE'), 0, 'no delete policy on business');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007c1');
set local role authenticated;
select throws_ok($$delete from public.business where id = '7c000000-0000-0000-0000-000000000003'$$, '42501', null,
  'the owner cannot delete a hidden page straight through the API');
reset role;
select ok(exists (select 1 from public.business where id = '7c000000-0000-0000-0000-000000000003'), '… it is still there');
select ok(not has_table_privilege('authenticated', 'private.photo_file_purge', 'SELECT'), 'the purge queue is not readable by users');

-- ---------- 2. what may be deleted ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007c1');
set local role authenticated;
select is((select can_delete from public.host_pages() where id = '7c000000-0000-0000-0000-000000000001'), true, 'a draft with a pending photo can be deleted');
select is((select can_delete from public.host_pages() where id = '7c000000-0000-0000-0000-000000000002'), true, 'a draft with a rejected and a live photo can be deleted');
select is((select can_delete from public.host_pages() where id = '7c000000-0000-0000-0000-000000000003'), false, 'a hidden (once published) page cannot');
select throws_ok($$select public.business_delete_draft('7c000000-0000-0000-0000-000000000003')$$, '55000', null, 'hidden page: refused');
select throws_ok($$select public.business_delete_draft('7c000000-0000-0000-0000-000000000004')$$, '42501', null, 'someone else''s page: refused');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007c2');
select is((select can_delete from public.host_pages() where id = '7c000000-0000-0000-0000-000000000004'), false, 'a draft with a student cannot');
select throws_ok($$select public.business_delete_draft('7c000000-0000-0000-0000-000000000004')$$, '55000', null, 'draft with a student: refused');

-- ---------- 3. deleting drafts with photos ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007c1');
select lives_ok($$select public.business_delete_draft('7c000000-0000-0000-0000-000000000001')$$, 'draft with a pending photo: deleted');
select lives_ok($$select public.business_delete_draft('7c000000-0000-0000-0000-000000000002')$$, 'draft with rejected + live photos: deleted');
reset role;
select ok(not exists (select 1 from public.business where id in ('7c000000-0000-0000-0000-000000000001', '7c000000-0000-0000-0000-000000000002')), 'both drafts are gone');
select is((select count(*)::int from public.business_photo where business_id in ('7c000000-0000-0000-0000-000000000001', '7c000000-0000-0000-0000-000000000002')), 0, '… with their photo rows');
select is((select count(*)::int from public.audit_log where action = 'page.draft_deleted' and target in ('business:7c000000-0000-0000-0000-000000000001', 'business:7c000000-0000-0000-0000-000000000002')), 2, '… and audit_log has both');
select is((select count(*)::int from private.photo_file_purge), 3, 'the files of all three photos are queued for deletion');
select is((select count(*)::int from public.system_photo_work() where action = 'purge'), 3, 'the photo job is told to delete them');
select is((select count(*)::int from public.system_photo_work() where action = 'orphan' and large_path like '7c000000-%'), 0, '… and does not also list them as orphans');

-- ---------- 4. the job records it only once storage shows the files gone ----------
select throws_ok($$select public.system_photo_purged('7cf00000-0000-0000-0000-000000000001')$$, '55000', null, 'review files still there: refused');
select throws_ok($$select public.system_photo_purged('7cf00000-0000-0000-0000-000000000003')$$, '55000', null, 'public files still there: refused');
set local storage.allow_delete_query = 'true';
delete from storage.objects where name like '7c000000-0000-0000-0000-00000000000%/7cf00000-%';
select lives_ok($$select public.system_photo_purged('7cf00000-0000-0000-0000-000000000001')$$, 'files gone: recorded');
select is((select count(*)::int from private.photo_file_purge), 2, '… and that photo leaves the queue');
select ok(exists (select 1 from public.audit_log where action = 'photo.file_deleted' and target = 'business_photo:7cf00000-0000-0000-0000-000000000001'), '… and audit_log has it');
select ok(not has_function_privilege('authenticated', 'public.system_photo_purged(uuid)', 'EXECUTE'), 'only the server may record purged files');

select * from finish();
rollback;
