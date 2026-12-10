-- S7 · Fees + UPI + ledger: dues per cycle, fee by days a week, discounts, parent "I've paid", host marks, RLS on due.
-- Run: supabase test db (fresh database).
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000701', '919990000701', now(), 'authenticated', 'authenticated'),  -- host Priya
  ('b0000000-0000-0000-0000-000000000702', '919990000702', now(), 'authenticated', 'authenticated'),  -- another host
  ('c0000000-0000-0000-0000-000000000703', '919990000703', now(), 'authenticated', 'authenticated');  -- Aarav's parent
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-000000000701';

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
create function pg_temp.row(child text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.fees_month('70111111-0000-0000-0000-000000000001', pg_temp.m()) -> 'rows') r where r ->> 'child' = child
$$;
grant execute on function pg_temp.row(text) to authenticated;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio)
values ('70111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000701', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.'),
       ('70222222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000702', 'class', 'art_craft', 'Other Art', 'tower',
        (select id from public.tower where code = 'B2'), 'Art for children, every week.');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('70b00000-0000-0000-0000-000000000001', '70111111-0000-0000-0000-000000000001', 'Kathak', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly'),
       ('70b00000-0000-0000-0000-000000000002', '70111111-0000-0000-0000-000000000001', 'Drop-in', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 200, 'per_session'),
       ('70b00000-0000-0000-0000-000000000003', '70111111-0000-0000-0000-000000000001', 'Workshop', '{6}', '12:00', '13:00', '5-7', 10, 900, 'one_time');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
values ('70500000-0000-0000-0000-000000000001', '70111111-0000-0000-0000-000000000001', '9990000703', 'Neha', 'Aarav', '5-7', 'c0000000-0000-0000-0000-000000000703', 'parent_confirmed'),
       ('70500000-0000-0000-0000-000000000002', '70111111-0000-0000-0000-000000000001', '9990000704', 'Ritu', 'Bina', '5-7', null, 'host_only'),
       ('70500000-0000-0000-0000-000000000003', '70111111-0000-0000-0000-000000000001', '9990000705', 'Sunita', 'Chirag', '5-7', null, 'host_only'),
       ('70500000-0000-0000-0000-000000000004', '70111111-0000-0000-0000-000000000001', '9990000706', 'Asha', 'Dev', '5-7', null, 'host_only'),
       ('70500000-0000-0000-0000-000000000005', '70111111-0000-0000-0000-000000000001', '9990000707', 'Mala', 'Esha', '5-7', null, 'host_only'),
       ('70500000-0000-0000-0000-000000000006', '70111111-0000-0000-0000-000000000001', '9990000708', 'Gita', 'Farah', '5-7', null, 'host_only');
insert into public.enrollment (id, batch_id, student_id, joined_on, status, left_on) values
  ('70e00000-0000-0000-0000-000000000001', '70b00000-0000-0000-0000-000000000001', '70500000-0000-0000-0000-000000000001', private.india_today() - 40, 'active', null),  -- Aarav monthly
  ('70e00000-0000-0000-0000-000000000002', '70b00000-0000-0000-0000-000000000001', '70500000-0000-0000-0000-000000000002', private.india_today(), 'trial', null),         -- Bina trial
  ('70e00000-0000-0000-0000-000000000003', '70b00000-0000-0000-0000-000000000002', '70500000-0000-0000-0000-000000000003', private.india_today() - 40, 'active', null),  -- Chirag per class
  ('70e00000-0000-0000-0000-000000000004', '70b00000-0000-0000-0000-000000000003', '70500000-0000-0000-0000-000000000004', private.india_today() - 40, 'active', null),  -- Dev one time, joined earlier
  ('70e00000-0000-0000-0000-000000000005', '70b00000-0000-0000-0000-000000000003', '70500000-0000-0000-0000-000000000005', pg_temp.m(), 'active', null),               -- Esha one time, this month
  ('70e00000-0000-0000-0000-000000000006', '70b00000-0000-0000-0000-000000000001', '70500000-0000-0000-0000-000000000006', private.india_today() - 80, 'left', pg_temp.m() - 5); -- Farah left last month
-- Chirag: two classes present this month, one absent.
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by)
select '70b00000-0000-0000-0000-000000000002', '70e00000-0000-0000-0000-000000000003', '70500000-0000-0000-0000-000000000003', d, s, 'a0000000-0000-0000-0000-000000000701'
  from (values (pg_temp.m(), 'present'), (pg_temp.m() + 1, 'present'), (pg_temp.m() + 2, 'absent')) v(d, s);

-- ---------- host: the month's dues ----------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000701');
set local role authenticated;
select is((pg_temp.row('Aarav') ->> 'amount')::int, 1500, 'monthly: the batch fee');
select is(pg_temp.row('Bina'), null, 'a trial student has no due');
select is((pg_temp.row('Chirag') ->> 'amount')::int, 400, 'per class: fee × classes marked present');
select is((pg_temp.row('Chirag') ->> 'sessions')::int, 2, '… and the count is kept');
select is(pg_temp.row('Dev'), null, 'one time: nothing in a later month');
select is((pg_temp.row('Esha') ->> 'amount')::int, 900, 'one time: due in the joining month');
select is(pg_temp.row('Farah'), null, 'left before this month: no due');
select is((public.fees_month('70111111-0000-0000-0000-000000000001', pg_temp.m()) ->> 'pending')::int, 2800, 'pending = the sum of unpaid dues');
reset role;
insert into t select 'aarav_due', id::text from public.due where enrollment_id = '70e00000-0000-0000-0000-000000000001';
update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = '70e00000-0000-0000-0000-000000000001';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000701');
set local role authenticated;
select is(pg_temp.row('Aarav') ->> 'amount', '1350', 'an unpaid due follows a new discount');
select is(pg_temp.row('Aarav') ->> 'reason', 'sibling', '… with its reason');
-- Fee by days a week.
select throws_ok($$select public.batch_set_fee_by_days('70b00000-0000-0000-0000-000000000001', '{"8": 1000}')$$, '22023', null, 'more days than the batch has is refused');
select throws_ok($$select public.batch_set_fee_by_days('70b00000-0000-0000-0000-000000000001', '{"3": 0}')$$, '22023', null, '₹0 is refused');
select is(public.batch_set_fee_by_days('70b00000-0000-0000-0000-000000000001', '{"7": 1400, "3": 1500}') -> 'fee_by_days', '{"7": 1400}'::jsonb,
  'a plan at the batch fee is dropped');
select is(pg_temp.row('Aarav') ->> 'base', '1400', 'Aarav comes 7 days → the 7-day fee');
select is(pg_temp.row('Aarav') ->> 'amount', '1260', '… with the 10% discount on top');
-- UPI ID.
select throws_ok($$select public.business_set_upi('70111111-0000-0000-0000-000000000001', 'not a upi')$$, '22023', null, 'a bad UPI ID is refused');
select lives_ok($$select public.business_set_upi('70111111-0000-0000-0000-000000000001', ' priya@okicici ')$$, 'a UPI ID is saved');
select throws_ok($$select public.fees_month('70111111-0000-0000-0000-000000000001', (pg_temp.m() + interval '1 month')::date)$$, '22023', null,
  'a future month is refused');

-- ---------- parent ----------
select pg_temp.as_user('c0000000-0000-0000-0000-000000000703');
select is(public.my_fees('70e00000-0000-0000-0000-000000000001') ->> 'upi', 'priya@okicici', 'the parent gets the host''s UPI ID');
select is(public.my_fees('70e00000-0000-0000-0000-000000000001') ->> 'host_first_name', 'Priya', '… and first name');
select is(jsonb_array_length(public.my_fees('70e00000-0000-0000-0000-000000000001') -> 'rows'), 1, 'one due this month');
select is(public.due_parent_paid((select v::uuid from t where k = 'aarav_due'), true) ->> 'ok', 'true', 'I''ve paid');
select throws_ok($$select public.my_fees('70e00000-0000-0000-0000-000000000003')$$, '42501', null, 'not their child: refused');

-- ---------- host marks ----------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000701');
select isnt(pg_temp.row('Aarav') ->> 'parent_said_at', null, 'the host sees "parent says paid"');
select is((public.fees_month('70111111-0000-0000-0000-000000000001', pg_temp.m()) -> 'rows' -> 0 ->> 'child'), 'Aarav', '… at the top of the list');
select lives_ok($$select public.due_mark((select v::uuid from t where k = 'aarav_due'), 'paid', 'upi')$$, 'host confirms: paid by UPI');
select is((public.fees_month('70111111-0000-0000-0000-000000000001', pg_temp.m()) ->> 'collected')::int, 1260, 'collected = paid dues');
reset role;
update public.batch set fee_amount = 2000, fee_by_days = null where id = '70b00000-0000-0000-0000-000000000001';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000701');
set local role authenticated;
select is(pg_temp.row('Aarav') ->> 'amount', '1260', 'a paid due is frozen when the fee changes');
select lives_ok($$select public.due_mark((select v::uuid from t where k = 'aarav_due'), 'due')$$, 'undo → unpaid');
select is(pg_temp.row('Aarav') ->> 'amount', '1800', '… and it follows the fee again');

-- ---------- who can see what ----------
select pg_temp.as_user('b0000000-0000-0000-0000-000000000702');
select throws_ok($$select public.fees_month('70111111-0000-0000-0000-000000000001', pg_temp.m())$$, '42501', null, 'another host: refused');
reset role;
set local role anon;
select throws_ok($$select count(*) from public.due$$, '42501', null, 'logged out: no access to dues at all');

select * from finish();
rollback;
