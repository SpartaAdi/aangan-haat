-- S10c Part C · clearing a mark ("Not marked"). Run: supabase test db (fresh database).
-- Proves: the save path takes status null and removes the mark; a cleared Present lowers a per-class due; a cleared
-- child gets no alert; Present → Absent → Not marked also ends with no mark.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000c1001', '919990002001', now(), 'authenticated', 'authenticated'),  -- host
  ('c0000000-0000-0000-0000-0000000c1003', '919990002003', now(), 'authenticated', 'authenticated');  -- parent

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
insert into t values ('today', private.india_today()::text), ('month', date_trunc('month', private.india_today())::date::text);
create function pg_temp.today() returns date language sql as $$ select v::date from t where k = 'today' $$;
grant execute on function pg_temp.today() to authenticated, anon;
create function pg_temp.due() returns int language sql as $$
  select coalesce((select (r ->> 'amount')::int from jsonb_array_elements(
    public.fees_month('10c22222-0000-0000-0000-000000000001', (select v::date from t where k = 'month')) -> 'rows') r
    where r ->> 'child' = 'Aarav'), 0)
$$;
grant execute on function pg_temp.due() to authenticated;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio)
values ('10c22222-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000c1001', 'class', 'chess', 'Chess', 'tower',
        (select id from public.tower where code = 'B2'), 'Chess for children, every day.');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('10cb0000-0000-0000-0000-000000000001', '10c22222-0000-0000-0000-000000000001', 'Drop-in', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 200, 'per_session');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
values ('10c50000-0000-0000-0000-000000000001', '10c22222-0000-0000-0000-000000000001', '9990002003', 'Neha', 'Aarav', '5-7',
        'c0000000-0000-0000-0000-0000000c1003', 'parent_confirmed');
insert into public.enrollment (id, batch_id, student_id, joined_on, status)
values ('10ce0000-0000-0000-0000-000000000001', '10cb0000-0000-0000-0000-000000000001', '10c50000-0000-0000-0000-000000000001', private.india_today() - 10, 'active');

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000c1001');
select is((public.attendance_set('10cb0000-0000-0000-0000-000000000001', pg_temp.today(),
  '[{"e":"10ce0000-0000-0000-0000-000000000001","s":"present","r":null}]') ->> 'present')::int, 1, 'marked present');
select is(pg_temp.due(), 200, 'per class: one present = one fee');
select is((public.attendance_set('10cb0000-0000-0000-0000-000000000001', pg_temp.today(),
  '[{"e":"10ce0000-0000-0000-0000-000000000001","s":null,"r":null}]') ->> 'present')::int, 0, '"Not marked" clears the mark');
select is(pg_temp.due(), 0, 'a cleared present lowers the per-class due');
reset role;
select is((select count(*)::int from public.attendance where enrollment_id = '10ce0000-0000-0000-0000-000000000001'), 0, 'no mark row is left');
select is((select count(*)::int from public.system_push_attendance('a0000000-0000-0000-0000-0000000c1001', '10cb0000-0000-0000-0000-000000000001',
  private.india_today(), array['10ce0000-0000-0000-0000-000000000001']::uuid[])), 0, 'a cleared child gets no alert');

-- Present → Absent → Not marked
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000c1001');
select is((public.attendance_set('10cb0000-0000-0000-0000-000000000001', pg_temp.today(),
  '[{"e":"10ce0000-0000-0000-0000-000000000001","s":"absent","r":"sick"}]') ->> 'absent')::int, 1, 'absent with a reason');
select is((public.attendance_set('10cb0000-0000-0000-0000-000000000001', pg_temp.today(),
  '[{"e":"10ce0000-0000-0000-0000-000000000001","s":null,"r":null}]') ->> 'absent')::int, 0, 'absent → not marked: cleared');

select * from finish();
rollback;
