-- S7c · fees_export_all: one Excel download for every class page of the login, counted once against the daily limit.
-- Run: supabase test db (fresh database).
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000c71', '919990000871', now(), 'authenticated', 'authenticated'),  -- host with two class pages + a food page
  ('b0000000-0000-0000-0000-000000000c72', '919990000872', now(), 'authenticated', 'authenticated'),  -- another host
  ('c0000000-0000-0000-0000-000000000c73', '919990000873', now(), 'authenticated', 'authenticated');  -- no pages at all

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
insert into t select 'm', date_trunc('month', private.india_today())::date::text;
create function pg_temp.m() returns date language sql as $$ select v::date from t where k = 'm' $$;
grant execute on function pg_temp.m() to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, created_at)
values ('7c111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000c71', 'class', 'dance', 'Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now() - interval '2 days'),
       ('7c111111-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000c71', 'class', 'art_craft', 'Art', 'tower',
        (select id from public.tower where code = 'B2'), 'Art for children, every week.', now() - interval '1 day'),
       ('7c111111-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000c71', 'food', 'tiffin', 'Tiffin', 'tower',
        (select id from public.tower where code = 'B2'), 'Home tiffin, every weekday.', now()),
       ('7c222222-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000c72', 'class', 'dance', 'Other', 'tower',
        (select id from public.tower where code = 'B2'), 'Dance for children, every week.', now());
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('7cb00000-0000-0000-0000-000000000001', '7c111111-0000-0000-0000-000000000001', 'Kathak', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly'),
       ('7cb00000-0000-0000-0000-000000000002', '7c111111-0000-0000-0000-000000000002', 'Art', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 800, 'monthly'),
       ('7cb00000-0000-0000-0000-000000000004', '7c222222-0000-0000-0000-000000000004', 'Other', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 999, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
values ('7c500000-0000-0000-0000-000000000001', '7c111111-0000-0000-0000-000000000001', '9990000810', 'Neha', 'Aarav', '5-7', 'host_only'),
       ('7c500000-0000-0000-0000-000000000002', '7c111111-0000-0000-0000-000000000002', '9990000820', 'Ritu', 'Bina', '5-7', 'host_only'),
       ('7c500000-0000-0000-0000-000000000003', '7c111111-0000-0000-0000-000000000002', '9990000830', 'Asha', 'Dev', '5-7', 'host_only'),
       ('7c500000-0000-0000-0000-000000000004', '7c222222-0000-0000-0000-000000000004', '9990000840', 'Mala', 'Esha', '5-7', 'host_only');
insert into public.enrollment (batch_id, student_id, joined_on, status) values
  ('7cb00000-0000-0000-0000-000000000001', '7c500000-0000-0000-0000-000000000001', private.india_today() - 40, 'active'),
  ('7cb00000-0000-0000-0000-000000000002', '7c500000-0000-0000-0000-000000000002', private.india_today() - 40, 'active'),
  ('7cb00000-0000-0000-0000-000000000002', '7c500000-0000-0000-0000-000000000003', private.india_today() - 40, 'active'),
  ('7cb00000-0000-0000-0000-000000000004', '7c500000-0000-0000-0000-000000000004', private.india_today() - 40, 'active');

-- ---------- the host: both class pages, oldest first, food page left out ----------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000c71');
set local role authenticated;
insert into t select 'x', public.fees_export_all(pg_temp.m())::text;
select is(jsonb_array_length((select v from t where k = 'x')::jsonb), 2, 'both class pages, not the food page');
select is((select v from t where k = 'x')::jsonb -> 0 ->> 'business', '7c111111-0000-0000-0000-000000000001', 'oldest page first');
select is(jsonb_array_length((select v from t where k = 'x')::jsonb -> 0 -> 'rows'), 1, 'Kathak: one row');
select is(jsonb_array_length((select v from t where k = 'x')::jsonb -> 1 -> 'rows'), 2, 'Art: two rows');
select is(((select v from t where k = 'x')::jsonb -> 1 ->> 'pending')::int, 1600, 'each page keeps its own totals');
select ok(position('Esha' in (select v from t where k = 'x')) = 0, 'another host''s student never appears');
reset role;
select is((select hits from private.rate_hit where bucket = 'fees_export' and key_hash = md5('a0000000-0000-0000-0000-000000000c71')),
  1, 'one download counts once against the daily limit');
select is((select count(*)::int from public.audit_log where action = 'fees.exported' and actor_id = 'a0000000-0000-0000-0000-000000000c71'),
  2, 'audit: one line per page');
select is((select n from public.audit_log where action = 'fees.exported' and target = 'business:7c111111-0000-0000-0000-000000000002'),
  2, '… with the count only');

-- ---------- limit, nobody, signed out ----------
update private.rate_hit set hits = 30 where bucket = 'fees_export' and key_hash = md5('a0000000-0000-0000-0000-000000000c71');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000c71');
set local role authenticated;
select throws_ok($$select public.fees_export_all(pg_temp.m())$$, '54000', null, 'over 30 a day: refused');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000c73');
select throws_ok($$select public.fees_export_all(pg_temp.m())$$, '22023', null, 'no class page: refused');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$select public.fees_export_all(pg_temp.m())$$, '42501', null, 'signed out: no access');

select * from finish();
rollback;
