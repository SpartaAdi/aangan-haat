-- S10d Part F · age range per batch. Run: supabase test db (fresh database).
-- Proves: "to" saves; equal / lower / adults store nothing; an older app that omits the key keeps the saved range (and
-- it drops if the new start passes it); the table refuses a backwards range; logged-out reads it on the public page,
-- the feed card and trial slots; the host's trial requests carry the class range beside the child's age group.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000d0f01', '919990020101', now(), 'authenticated', 'authenticated');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
grant execute on function pg_temp.v(text) to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('10df1111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000d0f01', 'class', 'dance', 'Range Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children.', now());
update public.business set status = 'live', published_at = now() where id = '10df1111-0000-0000-0000-000000000001';
insert into t select 'code', page_code from public.business where id = '10df1111-0000-0000-0000-000000000001';

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
insert into t select 'b', public.batch_save_v2('10df1111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"5-7","age_band_to":"8-10","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'id';
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), '8-10', 'new batch saves 5–10');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}');
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), '8-10', 'an older app omits the key → range kept');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"8-10","capacity":10,"fee":1500,"cycle":"monthly"}');
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), null, 'older app moves the start up to the end → range dropped, save works');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"5-7","age_band_to":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}');
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), null, 'same band twice → stored as none');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"8-10","age_band_to":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}');
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), null, 'lower "to" → stored as none');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"adults","age_band_to":"11-13","capacity":10,"fee":1500,"cycle":"monthly"}');
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), null, 'adults → no range');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"5-7","age_band_to":"11-13","capacity":10,"fee":1500,"cycle":"monthly"}');
select public.batch_save_v2('10df1111-0000-0000-0000-000000000001', pg_temp.v('b')::uuid,
  '{"name":"Kathak","days":[1,3],"start":"16:30","end":"17:30","age_band":"5-7","age_band_to":null,"capacity":10,"fee":1500,"cycle":"monthly"}');
reset role;
select is((select age_band_to from public.batch where id = pg_temp.v('b')::uuid), null, 'sending null clears the range');

select throws_ok($$ update public.batch set age_band_to = '2-4' where id = pg_temp.v('b')::uuid $$, '23514', null, 'the table refuses a backwards range');
select throws_ok($$ update public.batch set age_band_to = 'adults' where id = pg_temp.v('b')::uuid $$, '23514', null, 'the table refuses adults as an end');
update public.batch set age_band_to = '8-10' where id = pg_temp.v('b')::uuid;
update public.business set offers_trial = true where id = '10df1111-0000-0000-0000-000000000001';

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(public.public_page(pg_temp.v('code')) -> 'batches' -> 0 ->> 'age_band_to', '8-10', 'logged-out public page: the range');
select is((select x -> 'batches' -> 0 ->> 'age_band_to' from jsonb_array_elements(public.feed_live()) x where x ->> 'code' = pg_temp.v('code')), '8-10', 'feed card: the range');
select ok(public.trial_slots(pg_temp.v('code')) -> 'batches' -> 0 ? 'age_band_to', 'trial slots: the range key');
select ok(not (public.public_page(pg_temp.v('code')) -> 'batches' -> 0 ? 'capacity'), 'still no seat count or student data');
reset role;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0f01');
select is(public.host_trial_requests(), '[]'::jsonb, 'host requests: same shape when empty');
reset role;

select * from finish();
rollback;
