-- S6b round 1 · for class pages the batch is the only place class times live. Run: supabase test db (fresh database).
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000008d1', '919990000091', now(), 'authenticated', 'authenticated');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated;
create function pg_temp.when_done(b text) returns boolean language plpgsql as $$
begin
  perform pg_temp.as_user('a0000000-0000-0000-0000-0000000008d1');
  set local role authenticated;
  return (public.business_checklist(b::uuid) ->> 'when')::boolean;
end $$;
grant execute on function pg_temp.when_done(text) to authenticated;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('8d111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000008d1', 'class', 'dance', 'Class, no When', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now()),
       ('8d222222-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-0000000008d1', 'service', 'tailoring', 'Service, no When', 'tower',
        (select id from public.tower where code = 'B2'), 'Blouse stitching and alterations.', now());

select is(pg_temp.when_done('8d111111-0000-0000-0000-000000000001'), false, 'class page, no When, no batch: When not done');
reset role;
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle, active, archived_at)
values ('8d333333-0000-0000-0000-000000000003', '8d111111-0000-0000-0000-000000000001', 'Old', '{1}', '16:00', '17:00', '5-7', 5, 1000, 'monthly', false, now());
select is(pg_temp.when_done('8d111111-0000-0000-0000-000000000001'), false, '… an archived batch doesn''t count');
reset role;
insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('8d111111-0000-0000-0000-000000000001', 'Kathak', '{1,2,3,4,5}', '18:30', '19:30', '5-7', 10, 1500, 'monthly');
select is(pg_temp.when_done('8d111111-0000-0000-0000-000000000001'), true, 'class page with an active batch: When done (the batch holds the times)');
select is(pg_temp.when_done('8d222222-0000-0000-0000-000000000002'), false, 'a service page still needs When');
reset role;

select lives_ok($$update public.business set status = 'live', published_at = now() where id = '8d111111-0000-0000-0000-000000000001'$$,
  'a live class page may have no When text');
select throws_ok($$update public.business set status = 'live', published_at = now() where id = '8d222222-0000-0000-0000-000000000002'$$,
  '23514', null, 'a live service page still needs When (backstop)');
select ok((select timings_note is null from public.business where id = '8d111111-0000-0000-0000-000000000001'), 'nothing is written into When');

select * from finish();
rollback;
