-- S6b round 1 · cancelling a leave keeps the days whose class has passed. Run: supabase test db (fresh database).
-- Today counts as passed only after today's class has ended AND today is the child's own class day.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000007c1', '919990000081', now(), 'authenticated', 'authenticated'),  -- host
  ('c0000000-0000-0000-0000-0000000007c3', '919990000083', now(), 'authenticated', 'authenticated'),  -- Aarav's parent (every day)
  ('d0000000-0000-0000-0000-0000000007c4', '919990000084', now(), 'authenticated', 'authenticated');  -- Riya's parent (tomorrow's weekday only)

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
grant execute on function pg_temp.v(text) to authenticated, anon, service_role;
create function pg_temp.at(hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 ((private.india_today() + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
-- Sends a leave as the given parent and returns its id.
create function pg_temp.leave(uid text, e text, days int) returns uuid language plpgsql as $$
declare d date := (select v::date from t where k = 'today');
begin
  perform pg_temp.as_user(uid);
  set local role authenticated;
  return (public.notice_send(e::uuid, 'leave', d, d + days, null) ->> 'id')::uuid;
end $$;
grant execute on function pg_temp.leave(text, text, int) to authenticated;
create function pg_temp.cancel(uid text, id uuid) returns jsonb language plpgsql as $$
begin
  perform pg_temp.as_user(uid);
  set local role authenticated;
  return public.notice_cancel(id);
end $$;
grant execute on function pg_temp.cancel(text, uuid) to authenticated;

insert into t select 'today', private.india_today()::text;
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at)
values ('7c111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000007c1', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'Every day · 4:30 PM', now());
update public.business set status = 'live', published_at = now() where id = '7c111111-0000-0000-0000-000000000001';

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000007c1');
insert into t select 'batch', public.batch_save_v2('7c111111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · daily","days":[1,2,3,4,5,6,7],"start":"16:30","end":"17:30","age_band":"5-7","capacity":5,"fee":1500,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[
  {"phone":"9876500083","parent_name":"Neha","child_first_name":"Aarav"},
  {"phone":"9876500084","parent_name":"Sunita","child_first_name":"Riya"}]'::jsonb, true) ->> 'added', '2', '2 students added');
reset role;
insert into t select 'e_' || lower(s.child_first_name), e.id::text
  from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = pg_temp.v('batch')::uuid;
update public.student set parent_profile_id = 'c0000000-0000-0000-0000-0000000007c3', consent_state = 'parent_confirmed' where parent_phone = '9876500083';
update public.student set parent_profile_id = 'd0000000-0000-0000-0000-0000000007c4', consent_state = 'parent_confirmed' where parent_phone = '9876500084';
update public.enrollment set joined_on = private.india_today() - 10 where batch_id = pg_temp.v('batch')::uuid;
update public.enrollment_days set days = array[((extract(isodow from private.india_today())::int % 7) + 1)]::smallint[], effective_from = private.india_today() - 10
 where enrollment_id = pg_temp.v('e_riya')::uuid;

-- Before today's class ends: today hasn't passed.
select pg_temp.at('15:00');
insert into t select 'a1', pg_temp.leave('c0000000-0000-0000-0000-0000000007c3', pg_temp.v('e_aarav'), 0)::text;
select is(pg_temp.cancel('c0000000-0000-0000-0000-0000000007c3', pg_temp.v('a1')::uuid) ->> 'ok', 'true', 'leave for today only, before the class ends: cancelled');
reset role;
select ok((select cancelled_at is not null from public.attendance_notice where id = pg_temp.v('a1')::uuid), '… cancelled whole');

insert into t select 'a2', pg_temp.leave('c0000000-0000-0000-0000-0000000007c3', pg_temp.v('e_aarav'), 2)::text;
reset role;
-- After today's class has ended: today has passed.
select pg_temp.at('17:31');
select is(pg_temp.cancel('c0000000-0000-0000-0000-0000000007c3', pg_temp.v('a2')::uuid) ->> 'ok', 'true', 'leave today → +2 after the class: cancel works');
reset role;
select is((select (date_to = private.india_today())::text || ' ' || (cancelled_at is null)::text from public.attendance_notice where id = pg_temp.v('a2')::uuid),
  'true true', '… keeps today (its class has passed), drops the days after');
select throws_ok(format($$select pg_temp.cancel('c0000000-0000-0000-0000-0000000007c3', %L)$$, pg_temp.v('a2')),
  '22023', null, 'what''s left (today, class over) can''t be cancelled');

-- Riya doesn't come today: today never counts as passed for her, even after the class time.
insert into t select 'r1', pg_temp.leave('d0000000-0000-0000-0000-0000000007c4', pg_temp.v('e_riya'), 3)::text;
select is(pg_temp.cancel('d0000000-0000-0000-0000-0000000007c4', pg_temp.v('r1')::uuid) ->> 'ok', 'true', 'not their day today: cancel after the class time works');
reset role;
select ok((select cancelled_at is not null from public.attendance_notice where id = pg_temp.v('r1')::uuid), '… cancelled whole');

select * from finish();
rollback;
