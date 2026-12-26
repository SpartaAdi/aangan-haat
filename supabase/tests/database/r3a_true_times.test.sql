-- Redesign R3a (part 1) · a new weekly time is true on every card: this week's old time travels with the card until its
-- Monday. Run: supabase test db (fresh database). The day is fixed inside this test: Friday, 25 Dec 2026.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create or replace function private.india_today() returns date language sql stable set search_path = '' as $$ select coalesce(nullif(current_setting('t.today', true), ''), '2026-12-25')::date $$;

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000d01', '919990000d01', now(), 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-000000000d02', '919990000d02', now(), 'authenticated', 'authenticated');
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, page_code, published_at) values
  ('d3a11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000d01', 'class', 'dance', 'Meera''s Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now(), 'live', 'r3aaaa', now());
insert into public.batch (id, business_id, name, days, start_time, end_time, day_times, age_band, capacity, fee_amount, fee_cycle) values
  ('d3a0b000-0000-0000-0000-000000000001', 'd3a11111-0000-0000-0000-000000000001', 'Evening', '{2,5}', '17:00', '18:00', null, '5-7', 10, 1500, 'monthly'),
  ('d3a0b000-0000-0000-0000-000000000002', 'd3a11111-0000-0000-0000-000000000001', 'Two times', '{1,3,5}', '09:00', '10:00', '{"5":["11:00","12:00"]}', '5-7', 10, 1500, 'monthly');
create function pg_temp.b(card jsonb, n int) returns jsonb language sql immutable as $$ select card -> 'batches' -> n $$;
create function pg_temp.home() returns jsonb language sql as $$ select v from jsonb_array_elements(public.feed_live()) v where v ->> 'code' = 'r3aaaa' $$;

select is(pg_temp.b(pg_temp.home(), 1) ? 'new_from', false, 'nothing waits: the card has no extra word');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000d01');
select public.batch_time_weekly('d3a0b000-0000-0000-0000-000000000001', null, '18:00', '19:00');
select public.batch_time_weekly('d3a0b000-0000-0000-0000-000000000002', 5, '15:00', '16:00');

-- A stranger, signed out.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.b(pg_temp.home(), 1) - '{age_band,age_band_to,fee,cycle,seats_left,full,days}'::text[],
  '{"start": "18:00", "end": "19:00", "day_times": null, "new_from": "2026-12-28", "before": {"2": ["17:00", "18:00"], "5": ["17:00", "18:00"]}}'::jsonb, 'Home: the new weekly time, from when, and this week''s old times');
select is(pg_temp.b(pg_temp.home(), 0) -> 'before', '{"5": ["11:00", "12:00"]}'::jsonb, 'different times on different days: only Friday waits');
select is((select pg_temp.b(v, 1) ->> 'new_from' from jsonb_array_elements(public.search_live(array['kathak'], null)) v where v ->> 'code' = 'r3aaaa'), '2026-12-28', 'Search says it too');
reset role;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000d02');
select public.save_add('r3aaaa');
select is(pg_temp.b(public.my_saved() -> 0, 1) ->> 'new_from', '2026-12-28', 'Saved says it too');

select set_config('t.today', '2026-12-27', true);
select is(pg_temp.b(pg_temp.home(), 1) ->> 'new_from', '2026-12-28', 'the Sunday before: still waiting');
select set_config('t.today', '2026-12-28', true);
select is(pg_temp.b(pg_temp.home(), 1) ?| array['new_from', 'before'], false, 'on that Monday both words go away');
select is(pg_temp.b(pg_temp.home(), 1) ->> 'start', '18:00', '… and the new time stands');

-- Who may ask is unchanged.
select ok(not has_function_privilege('anon', 'private.live_card(uuid)', 'execute') and not has_function_privilege('authenticated', 'private.live_card(uuid)', 'execute'), 'nobody calls the card itself');

select * from finish();
rollback;
