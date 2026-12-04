-- S5 round 2 · the same photo can't be added twice to one page (fingerprint of the picked file).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '919990000101', now(), 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '919990000102', now(), 'authenticated', 'authenticated');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id) values
  ('11111111-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'class', 'dance', 'Priya''s Dance Class', 'tower', (select id from public.tower where code = 'B2')),
  ('22222222-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-00000000000b', 'class', 'music', 'Ravi''s Music', 'tower', (select id from public.tower where code = 'A1'));
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon;

set local role anon;
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('a', 64))$$, '42501', null, 'anon cannot upload');
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', 'not-a-hash')$$, '22023', null, 'a malformed fingerprint is refused');
insert into t select 'p1', photo_id::text from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('a', 64));
reset role;
update public.business_photo set status = 'pending', submitted_at = now() where id = (select v from t where k = 'p1')::uuid;
select is((select content_hash from public.business_photo where id = (select v from t where k = 'p1')::uuid), repeat('a', 64), 'only the fingerprint is kept');

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('a', 64))$$, 'P0005', null, 'the same photo again → refused');
select lives_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('b', 64))$$, 'a different photo is fine');
reset role;
update public.business_photo set status = 'rejected', reason = 'unclear', decided_at = now() where id = (select v from t where k = 'p1')::uuid;
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('a', 64))$$, 'P0006', null, 'a photo the admin did not accept → refused with its own reason');
reset role;
update public.business_photo set status = 'removed', reason = null where id = (select v from t where k = 'p1')::uuid;
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('a', 64))$$, 'after she removed it, she can add it again');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
select lives_ok($$select * from public.photo_start('22222222-0000-0000-0000-000000000002', repeat('a', 64))$$, 'another page may use the same picture');
select throws_ok($$select * from public.photo_start('11111111-0000-0000-0000-000000000001', repeat('c', 64))$$, '42501', null, 'nobody else can upload to her page');
reset role;

select * from finish();
rollback;
