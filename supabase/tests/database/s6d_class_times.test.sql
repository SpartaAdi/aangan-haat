-- S6d · class time changes: one date only + a different time on some weekdays. RLS on batch_time_change.
-- Run: supabase test db (fresh database).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000006d1', '919990000071', now(), 'authenticated', 'authenticated'),  -- host
  ('b0000000-0000-0000-0000-0000000006d2', '919990000072', now(), 'authenticated', 'authenticated'),  -- another host
  ('c0000000-0000-0000-0000-0000000006d3', '919990000073', now(), 'authenticated', 'authenticated');  -- Aarav's parent

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.at(hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 ((private.india_today() + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
-- The next date (from today + 1) whose ISO weekday is dow.
create function pg_temp.next_dow(dow int) returns date language sql as $$
  select d::date from generate_series((select v::date from t where k = 'today') + 1, (select v::date from t where k = 'today') + 7, interval '1 day') d
   where extract(isodow from d)::int = dow limit 1
$$;
grant execute on function pg_temp.next_dow(int) to authenticated;

insert into t select 'today', private.india_today()::text;
insert into t select 'dow', extract(isodow from private.india_today())::text;
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at)
values ('6d111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000006d1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now(), 'live', now());
-- Every day 17:00–18:00.
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('6db00000-0000-0000-0000-000000000001', '6d111111-0000-0000-0000-000000000001', 'Kathak', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly'),
       ('6db00000-0000-0000-0000-000000000002', '6d111111-0000-0000-0000-000000000001', 'Weekdays', '{1,2,3,4,5}', '15:30', '16:00', '5-7', 10, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
values ('6d500000-0000-0000-0000-000000000001', '6d111111-0000-0000-0000-000000000001', '9990000073', 'Neha', 'Aarav', '5-7', 'c0000000-0000-0000-0000-0000000006d3', 'parent_confirmed');
insert into public.enrollment (id, batch_id, student_id, joined_on)
values ('6de00000-0000-0000-0000-000000000001', '6db00000-0000-0000-0000-000000000001', '6d500000-0000-0000-0000-000000000001', private.india_today() - 30);

-- ---------- (b) a different time on some weekdays ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006d1');
set local role authenticated;
select throws_ok($$select public.batch_set_day_times('6db00000-0000-0000-0000-000000000002', '{"6": ["18:30", "19:30"]}')$$, '22023', null,
  'a day that is not the batch''s own day is refused');
select throws_ok($$select public.batch_set_day_times('6db00000-0000-0000-0000-000000000002', '{"4": ["19:30", "18:30"]}')$$, '22023', null,
  'end before start is refused');
select is(public.batch_set_day_times('6db00000-0000-0000-0000-000000000002', '{"4": ["18:30", "19:30"], "5": ["18:30", "19:30"], "1": ["15:30", "16:00"]}') -> 'day_times',
  '{"4": ["18:30", "19:30"], "5": ["18:30", "19:30"]}'::jsonb, 'Thu–Fri at 6:30; a day at the usual time is dropped');
reset role;
select is(private.batch_start_on('6db00000-0000-0000-0000-000000000002', pg_temp.next_dow(4)), '18:30', 'a Thursday starts at 18:30');
select is(private.batch_end_on('6db00000-0000-0000-0000-000000000002', pg_temp.next_dow(4)), '19:30', '… and ends at 19:30');
select is(private.batch_start_on('6db00000-0000-0000-0000-000000000002', pg_temp.next_dow(1)), '15:30', 'a Monday keeps 15:30');
select ok((public.public_page((select page_code from public.business where id = '6d111111-0000-0000-0000-000000000001')) -> 'batches') @>
  '[{"name": "Weekdays", "day_times": {"4": ["18:30", "19:30"]}}]'::jsonb, 'the public page carries the weekday times');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006d1');
set local role authenticated;
select is(public.batch_set_day_times('6db00000-0000-0000-0000-000000000002', '{}') -> 'day_times', 'null'::jsonb, '{} clears them');
reset role;
select is((select day_times from public.batch where id = '6db00000-0000-0000-0000-000000000002'), null, '… stored as null');

-- ---------- (a) one date only ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000006d1');
set local role authenticated;
select throws_ok($$select public.batch_time_change_set('6db00000-0000-0000-0000-000000000002', pg_temp.next_dow(6), '17:00', '18:00')$$, '22023', null,
  'a date that is not a class day is refused');
select throws_ok($$select public.batch_time_change_set('6db00000-0000-0000-0000-000000000001', (select v::date from t where k = 'today') - 1, '19:00', '20:00')$$,
  '22023', null, 'a past date is refused');
select is(public.batch_time_change_set('6db00000-0000-0000-0000-000000000001', (select v::date from t where k = 'today'), '19:00', '20:00') ->> 'usual_start',
  '17:00', 'today moved to 7–8 PM (usual 5 PM)');
reset role;
select is(private.batch_start_on('6db00000-0000-0000-0000-000000000001', (select v::date from t where k = 'today')), '19:00', 'today starts at 19:00');
select is(private.batch_start_on('6db00000-0000-0000-0000-000000000001', (select v::date from t where k = 'today') + 1), '17:00', 'tomorrow keeps 17:00');

select pg_temp.as_user('a0000000-0000-0000-0000-0000000006d1');
set local role authenticated;
select is((select (b ->> 'start') || '|' || (b ->> 'changed') from jsonb_array_elements(public.attendance_batches('6d111111-0000-0000-0000-000000000001', (select v::date from t where k = 'today'))) b
            where b ->> 'name' = 'Kathak'), '19:00|true', 'Today''s list shows 7 PM, marked changed');
select is(public.attendance_sheet('6db00000-0000-0000-0000-000000000001', (select v::date from t where k = 'today')) -> 'batch' ->> 'end', '20:00',
  'Mark attendance shows the new end');
select is((select count(*)::int from public.batch_time_change), 1, 'RLS: the owner reads her change');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000006d2');
select is((select count(*)::int from public.batch_time_change), 0, 'RLS: another host reads nothing');
select throws_ok($$select public.batch_time_change_set('6db00000-0000-0000-0000-000000000001', (select v::date from t where k = 'today'), '19:00', '20:00')$$,
  '42501', null, 'another host can''t change it');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006d3');
select is((select count(*)::int from public.batch_time_change), 0, 'RLS: a parent reads nothing directly');
select is(public.my_attendance('6de00000-0000-0000-0000-000000000001') -> 'batch' ->> 'start', '19:00', 'the parent''s screen shows today''s new time');
select is(jsonb_array_length(public.my_attendance('6de00000-0000-0000-0000-000000000001') -> 'changes'), 1, '… and lists the change');
reset role;
set local role anon;
select throws_ok($$select count(*) from public.batch_time_change$$, '42501', null, 'logged out: no access at all');
reset role;

-- The notice window follows the change: at 18:30 the usual class (5–6) is over, the moved one (7–8) isn't.
select pg_temp.at('18:30');
select pg_temp.as_user('c0000000-0000-0000-0000-0000000006d3');
set local role authenticated;
select lives_ok($$select public.notice_send('6de00000-0000-0000-0000-000000000001', 'absent', (select v::date from t where k = 'today'), null, null)$$,
  'Absent today can still be sent at 6:30 PM: today''s class is 7–8');
reset role;

select * from finish();
rollback;
