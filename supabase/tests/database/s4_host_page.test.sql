-- S4 · host page, photos, publish, admin listing controls. Run: supabase test db
-- Proves: logged-out visitors see only live pages through public_page (no flat, phone or surname) and
-- nothing else; photos stay hidden until approved (pre) or are live at once (post); publish is refused
-- until every checklist item is done (food never in S4); only signed-in callers get the WhatsApp number;
-- admin pause / resume / unpublish carry reasons and write audit_log; page codes never change.
begin;
create extension if not exists pgtap with schema extensions;
select plan(85);

-- H = host (confirmed mobile, flat confirmed later), O = other resident, F = food host, A = admin.
insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '919999900011', now(), 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '919990000002', now(), 'authenticated', 'authenticated'),
  ('eeeeeeee-0000-0000-0000-00000000000e', '919990000005', now(), 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-00000000000c', '919990000003', now(), 'authenticated', 'authenticated');
update public.profile set full_name = 'Priya Sharma' where id = 'aaaaaaaa-0000-0000-0000-00000000000a';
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
grant all on t to authenticated, anon, service_role;

-- Pages: H's class (tower B2), F's tiffin.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
values ('11111111-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'class', 'dance', 'Priya''s Dance Class', 'tower',
        (select id from public.tower where code = 'B2')),
       ('22222222-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-00000000000e', 'food', 'tiffin', 'Ghar ka Khana', 'tower',
        (select id from public.tower where code = 'A3'));
insert into t select 'code', page_code from public.business where id = '11111111-0000-0000-0000-000000000001';

-- ---------- Page codes ----------
select matches((select v from t where k = 'code'), '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$', 'every page gets a 6-character code without look-alikes');
select throws_ok($$update public.business set page_code = 'zzzzzz' where id = '11111111-0000-0000-0000-000000000001'$$, '42501', null, 'the code never changes');
select is((select count(*)::int from public.business where page_code is null), 0, 'no page without a code');

-- ---------- Logged out ----------
set local role anon;
select throws_ok('select * from public.business_photo', '42501', null, 'anon cannot read photos');
select throws_ok('select * from public.business', '42501', null, 'anon cannot read businesses');
select is(public.public_page((select v from t where k = 'code')) ->> 'state', 'gone', 'a draft page is not public');
select is(public.public_page('not-a-code') ->> 'state', 'gone', 'a malformed code finds nothing');
select throws_ok($$select public.page_contact('abcdef')$$, '42501', null, 'anon cannot get a host number');
select throws_ok($$select public.timings_save('11111111-0000-0000-0000-000000000001', '{"mode":"message","days":[]}', 'x')$$, '42501', null, 'anon cannot set When');
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', encode(sha256('s4-photo-1'::bytea), 'hex'))$$, '42501', null, 'anon cannot upload');
select throws_ok($$select public.business_publish('11111111-0000-0000-0000-000000000001')$$, '42501', null, 'anon cannot publish');
select throws_ok($$select * from public.admin_photo_queue()$$, '42501', null, 'anon cannot see the photo queue');
reset role;

-- ---------- Someone else cannot touch H's page ----------
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', encode(sha256('s4-photo-2'::bytea), 'hex'))$$, '42501', null, 'another account cannot upload to her page');
select throws_ok($$select public.business_checklist('11111111-0000-0000-0000-000000000001')$$, '42501', null, '…or read her checklist');
select throws_ok($$select public.host_answers_save('11111111-0000-0000-0000-000000000001', '{"pets":true}')$$, '42501', null, '…or answer her host states');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$select public.business_publish('11111111-0000-0000-0000-000000000001')$$, '42501', null, '…or publish it');
select throws_ok($$select * from public.admin_page_list()$$, '42501', null, 'a resident cannot list pages');
select throws_ok($$select public.admin_page_status('11111111-0000-0000-0000-000000000001', 'pause', 'other')$$, '42501', null, 'a resident cannot pause a page');
select throws_ok($$select public.admin_set_photo_review('post')$$, '42501', null, 'a resident cannot flip the photo switch');
reset role;

-- ---------- Host: photos (pre review) ----------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
insert into t select 'p1', photo_id::text from public.photo_start('11111111-0000-0000-0000-000000000001', encode(sha256('s4-photo-3'::bytea), 'hex'));
select ok(public.photo_upload_allowed('11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p1') || '.jpg'), 'the reserved large path is open for her upload');
select ok(public.photo_upload_allowed('11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p1') || '_s.jpg'), '…and the small one');
select ok(not public.photo_upload_allowed('11111111-0000-0000-0000-000000000001/other.jpg'), 'any other path is not');
select throws_ok(format('select public.photo_submit(%L, 1200, 900)', (select v from t where k = 'p1')), 'P0002', null, 'submit refused until both files are there');
reset role;
insert into storage.objects (bucket_id, name) select 'photo-review', unnest(array[
  '11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p1') || '.jpg',
  '11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p1') || '_s.jpg']);
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is(public.photo_submit((select v from t where k = 'p1')::uuid, 1200, 900), 'pending', 'pre mode: a new photo waits for review');
select is((select status from public.business_photo where id = (select v from t where k = 'p1')::uuid), 'pending', 'she sees it as under review');
select ok(public.photo_owner_can_read('11111111-0000-0000-0000-000000000001/x.jpg'), 'she may read files of her own page');
-- A second photo
insert into t select 'p2', photo_id::text from public.photo_start('11111111-0000-0000-0000-000000000001', encode(sha256('s4-photo-4'::bytea), 'hex'));
reset role;
insert into storage.objects (bucket_id, name) select 'photo-review', unnest(array[
  '11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p2') || '.jpg',
  '11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p2') || '_s.jpg']);
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is(public.photo_submit((select v from t where k = 'p2')::uuid, 900, 1200), 'pending', 'second photo waits too');

-- Checklist: nothing else done yet
select is((public.business_checklist('11111111-0000-0000-0000-000000000001') ->> 'can_publish')::boolean, false, 'cannot publish yet');
select is((public.business_checklist('11111111-0000-0000-0000-000000000001') ->> 'photos_pending')::int, 2, 'checklist counts 2 photos under review');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$select public.business_publish('11111111-0000-0000-0000-000000000001')$$, '23514', null, 'publish refused while the checklist is open');
update public.business set bio = 'I teach Kathak to children aged 5 and up.' where id = '11111111-0000-0000-0000-000000000001';
select throws_ok($$select public.timings_save('11111111-0000-0000-0000-000000000001', '{"mode":"times","days":[]}', 'x')$$, '22023', null, 'When: fixed times need a day and a start time');
select throws_ok($$select public.timings_save('11111111-0000-0000-0000-000000000001', '{"mode":"times","days":[1],"start":"17:00","end":"16:00"}', 'x')$$, '22023', null, 'When: cannot end before it starts');
select lives_ok($$select public.timings_save('11111111-0000-0000-0000-000000000001', '{"mode":"times","days":[1,3],"start":"16:30","end":"17:30"}', 'Mon, Wed · 4:30–5:30 PM')$$, 'When saved (days + time)');
select throws_ok($$select public.host_answers_save('11111111-0000-0000-0000-000000000001', '{"smoke_free":true,"pets":false}')$$, '22023', null, 'every item must be answered');
select throws_ok($$select public.host_answers_save('11111111-0000-0000-0000-000000000001', '{"smoke_free":true,"pets":false,"air_purifier":true,"camera":false,"first_aid":true,"separate_area":true,"parents_watch":"maybe"}')$$, '22023', null, 'answers are Yes / No only');
select throws_ok($$select public.host_answers_save('11111111-0000-0000-0000-000000000001', '{"smoke_free":true,"pets":false,"air_purifier":true,"camera":false,"first_aid":true,"separate_area":true,"cctv":true}')$$, '22023', null, 'an unknown item is refused');
select lives_ok($$select public.host_answers_save('11111111-0000-0000-0000-000000000001', '{"smoke_free":true,"pets":false,"air_purifier":true,"camera":false,"first_aid":true,"separate_area":true,"parents_watch":true}')$$, 'host states saved (Yes / No each)');
reset role;

-- Other person cannot see her pending photos
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is((select count(*)::int from public.business_photo), 0, 'another account sees none of her photos');
select ok(not public.photo_owner_can_read('11111111-0000-0000-0000-000000000001/x.jpg'), '…and cannot read her review files');
reset role;

-- ---------- Admin approves ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal1', null);
select throws_ok($$select * from public.admin_photo_queue()$$, '42501', null, 'admin without a fresh code cannot review');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select is((select count(*)::int from public.admin_photo_queue() where status = 'pending'), 2, 'queue shows both photos');
select throws_ok(format($$select public.admin_photo_decide(%L, 'reject')$$, (select v from t where k = 'p2')), '22023', null, 'reject needs a reason');
select lives_ok(format($$select public.admin_photo_decide(%L, 'approve')$$, (select v from t where k = 'p1')), 'approve photo 1');
select lives_ok(format($$select public.admin_photo_decide(%L, 'approve')$$, (select v from t where k = 'p2')), 'approve photo 2');
reset role;

-- Approved but not yet moved to the public bucket: still not counted as live
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((public.business_checklist('11111111-0000-0000-0000-000000000001') ->> 'photos_live')::int, 0, 'not live until the files are in the public bucket');
reset role;

set local role service_role;
select throws_ok(format('select public.system_photo_moved(%L)', (select v from t where k = 'p1')), '55000', null, 'cannot mark moved before the files are there');
select is((select count(*)::int from public.system_photo_work() where action = 'move'), 2, 'the server is told to move 2 photos');
reset role;
insert into storage.objects (bucket_id, name)
select 'space-photos', '11111111-0000-0000-0000-000000000001/' || v || s
  from t, unnest(array['.jpg', '_s.jpg']) s where k in ('p1', 'p2');
set local role service_role;
select lives_ok(format('select public.system_photo_moved(%L)', (select v from t where k = 'p1')), 'photo 1 moved');
select lives_ok(format('select public.system_photo_moved(%L)', (select v from t where k = 'p2')), 'photo 2 moved');
reset role;

-- ---------- Publish needs flat + mobile ----------
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((public.business_checklist('11111111-0000-0000-0000-000000000001') ->> 'flat')::boolean, false, 'flat not confirmed yet');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$select public.business_publish('11111111-0000-0000-0000-000000000001')$$, '23514', null, 'publish refused without a confirmed flat');
reset role;
update public.profile set flat_status = 'verified', flat_no = 'B2-102' where id = 'aaaaaaaa-0000-0000-0000-00000000000a';
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((public.business_checklist('11111111-0000-0000-0000-000000000001') ->> 'can_publish')::boolean, true, 'every item done → can publish');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
-- R4a: a page that was never live also needs the admin's yes to the page itself (r4a_become_host.test.sql proves that rule).
reset role;
update public.business set sent_at = now(), page_ok_at = now() where owner_id is not null;
set local role authenticated;
select lives_ok($$select public.business_publish('11111111-0000-0000-0000-000000000001')$$, 'published');
select throws_ok(format('select public.photo_remove(%L)', (select v from t where k = 'p1')), '23514', null, 'a live page keeps at least 2 photos');
reset role;
select is((select count(*)::int from public.audit_log where action = 'page.published' and actor_kind = 'user'), 1, 'publish is in the audit log');

-- ---------- Public view ----------
set local role anon;
select is(public.public_page((select v from t where k = 'code')) ->> 'state', 'live', 'live page is public');
select is(public.public_page((select v from t where k = 'code')) ->> 'tower', 'B2', 'shows the tower');
select is(public.public_page((select v from t where k = 'code')) ->> 'host_first_name', 'Priya', 'first name only');
select is(jsonb_array_length(public.public_page((select v from t where k = 'code')) -> 'host_answers'), 7, 'all seven answers are public, in order');
select is(public.public_page((select v from t where k = 'code')) -> 'host_answers' -> 1, '{"key":"pets","yes":false}'::jsonb, 'a No answer is shown too');
select is(jsonb_array_length(public.public_page((select v from t where k = 'code')) -> 'photos'), 2, 'shows the 2 live photos');
select ok(public.public_page((select v from t where k = 'code'))::text !~ '(B2-102|9999900011|Sharma|flat_no|phone)', 'no flat number, phone or surname anywhere in the public data');
reset role;

-- ---------- WhatsApp number: signed in only ----------
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select is(public.page_contact((select v from t where k = 'code')), '919999900011', 'a signed-in neighbour gets the host''s confirmed mobile');
reset role;

-- ---------- Food stays draft ----------
set local role authenticated;
select pg_temp.as_user('eeeeeeee-0000-0000-0000-00000000000e', 'aal1', null);
select throws_ok($$select public.host_answers_save('22222222-0000-0000-0000-000000000002', '{"smoke_free":true,"pets":false,"air_purifier":true,"camera":false,"parents_watch":true}')$$, '22023', null, 'food pages do not get the class-only items');
select lives_ok($$select public.host_answers_save('22222222-0000-0000-0000-000000000002', '{"smoke_free":false,"pets":false,"air_purifier":false,"camera":false}')$$, 'food page: four answers, all No is fine');
select is((public.business_checklist('22222222-0000-0000-0000-000000000002') ->> 'food')::boolean, true, 'checklist knows it is food');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$select public.business_publish('22222222-0000-0000-0000-000000000002')$$, '23514', null, 'a food page cannot be published in S4');
reset role;

-- ---------- Admin: pause / resume / unpublish ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select throws_ok($$select public.admin_page_status('11111111-0000-0000-0000-000000000001', 'pause')$$, '22023', null, 'pause needs a reason');
select lives_ok($$select public.admin_page_status('11111111-0000-0000-0000-000000000001', 'pause', 'wrong_details', 'Timings look wrong')$$, 'paused with a reason');
reset role;
set local role anon;
select is(public.public_page((select v from t where k = 'code')) ->> 'state', 'paused', 'public page says paused (no reason shown)');
select ok(public.public_page((select v from t where k = 'code'))::text !~ 'wrong_details', 'the reason is not public');
reset role;
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is((select status_reason from public.business where id = '11111111-0000-0000-0000-000000000001'), 'wrong_details', 'the host sees the reason');
do $$ begin perform public.host_agreement_accept('launch-1', 'en'); end $$; -- S12b: hosts tick the Host Agreement before publishing
select throws_ok($$select public.business_publish('11111111-0000-0000-0000-000000000001')$$, '55000', null, 'the host cannot un-pause it herself');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b', 'aal1', null);
select throws_ok(format('select public.page_contact(%L)', (select v from t where k = 'code')), 'P0002', null, 'no WhatsApp number while paused');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select lives_ok($$select public.admin_page_status('11111111-0000-0000-0000-000000000001', 'resume')$$, 'resumed');
select lives_ok($$select public.admin_page_status('11111111-0000-0000-0000-000000000001', 'unpublish', 'photos')$$, 'unpublished with a reason');
reset role;
select is((select status from public.business where id = '11111111-0000-0000-0000-000000000001'), 'draft', 'unpublish puts it back to draft');
select is((select count(*)::int from public.audit_log where action in ('page.paused', 'page.resumed', 'page.unpublished')), 3, 'pause, resume, unpublish are in the audit log');

-- ---------- Post mode + reject ----------
set local role authenticated;
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select lives_ok($$select public.admin_set_photo_review('post')$$, 'switch to post');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
insert into t select 'p3', photo_id::text from public.photo_start('11111111-0000-0000-0000-000000000001', encode(sha256('s4-photo-5'::bytea), 'hex'));
reset role;
insert into storage.objects (bucket_id, name) select 'photo-review', unnest(array[
  '11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p3') || '.jpg',
  '11111111-0000-0000-0000-000000000001/' || (select v from t where k = 'p3') || '_s.jpg']);
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a', 'aal1', null);
select is(public.photo_submit((select v from t where k = 'p3')::uuid, 1200, 900), 'live', 'post mode: live straight away');
select pg_temp.as_user('cccccccc-0000-0000-0000-00000000000c', 'aal2', 60);
select is((select count(*)::int from public.admin_photo_queue() where status = 'live'), 1, 'it appears in the admin''s New photos list');
select lives_ok(format($$select public.admin_photo_decide(%L, 'reject', 'children')$$, (select v from t where k = 'p3')), 'rejected (children in photo)');
reset role;
select is((select count(*)::int from public.audit_log where action = 'settings.photo_review'), 1, 'the switch is in the audit log');
set local role service_role;
select is((select action from public.system_photo_work() where photo_id = (select v from t where k = 'p3')::uuid), 'delete', 'the server is told to delete its files');
select throws_ok(format('select public.system_photo_files_gone(%L)', (select v from t where k = 'p3')), '55000', null, 'cannot record deletion while files remain');
reset role;

select * from finish();
rollback;
