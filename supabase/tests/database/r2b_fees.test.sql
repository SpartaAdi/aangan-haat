-- Redesign R2b · paid once (fee, order, tiffin month, job), Undo as it was, earlier months, move to another batch, who may.
-- Run: supabase test db (fresh database).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000b01', '919990000b01', now(), 'authenticated', 'authenticated'),  -- host Priya
  ('b0000000-0000-0000-0000-000000000b02', '919990000b02', now(), 'authenticated', 'authenticated'),  -- another host
  ('c0000000-0000-0000-0000-000000000b03', '919990000b03', now(), 'authenticated', 'authenticated');  -- Aarav's parent
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-000000000b01';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.host() returns void language sql as $$ select pg_temp.as_user('a0000000-0000-0000-0000-000000000b01') $$;
create function pg_temp.m() returns date language sql as $$ select date_trunc('month', private.india_today())::date $$;
create function pg_temp.due(e text) returns public.due language sql security definer as $$ select d from public.due d where d.enrollment_id = e::uuid and d.period = date_trunc('month', private.india_today())::date $$;
create function pg_temp.en(b text, s text) returns public.enrollment language sql security definer as $$
  select e from public.enrollment e where e.batch_id = b::uuid and e.student_id = s::uuid order by e.created_at desc limit 1 $$;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio) values
  ('b2b11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000b01', 'class', 'dance', 'Priya''s Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.'),
  ('b2b11111-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000b01', 'class', 'art_craft', 'Priya''s Art', 'tower', (select id from public.tower where code = 'B2'), 'Art for children, every week.'),
  ('b2b11111-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000b01', 'food', 'tiffin', 'Priya''s Kitchen', 'tower', (select id from public.tower where code = 'B2'), 'Fresh home food, every day.'),
  ('b2b11111-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000b01', 'service', 'tailoring', 'Priya''s Tailoring', 'tower', (select id from public.tower where code = 'B2'), 'Falls, hems and small repairs.');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('b2b0b000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000001', 'Morning', '{1,3,5}', '09:00', '10:00', '5-7', 10, 1500, 'monthly'),
  ('b2b0b000-0000-0000-0000-000000000002', 'b2b11111-0000-0000-0000-000000000001', 'Evening', '{1,2,3}', '17:00', '18:00', '5-7', 10, 2000, 'monthly'),
  ('b2b0b000-0000-0000-0000-000000000003', 'b2b11111-0000-0000-0000-000000000001', 'Drop-in', '{6}', '10:00', '11:00', '5-7', 10, 200, 'per_session'),
  ('b2b0b000-0000-0000-0000-000000000004', 'b2b11111-0000-0000-0000-000000000001', 'Full one', '{1,3,5}', '12:00', '13:00', '5-7', 1, 1000, 'monthly'),
  ('b2b0b000-0000-0000-0000-000000000005', 'b2b11111-0000-0000-0000-000000000001', 'Workshop', '{7}', '12:00', '13:00', '5-7', 10, 900, 'one_time'),
  ('b2b0b000-0000-0000-0000-000000000006', 'b2b11111-0000-0000-0000-000000000002', 'Drawing', '{1,3,5}', '09:00', '10:00', '5-7', 10, 700, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  ('b2b05000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000001', '9990001001', 'Neha', 'Aarav', '5-7', 'c0000000-0000-0000-0000-000000000b03', 'parent_confirmed'),
  ('b2b05000-0000-0000-0000-000000000002', 'b2b11111-0000-0000-0000-000000000001', '9990001002', 'Ritu', 'Bina', '5-7', null, 'host_only'),
  ('b2b05000-0000-0000-0000-000000000003', 'b2b11111-0000-0000-0000-000000000001', '9990001003', 'Sunita', 'Chirag', '5-7', null, 'host_only'),
  ('b2b05000-0000-0000-0000-000000000004', 'b2b11111-0000-0000-0000-000000000001', '9990001004', 'Asha', 'Dev', '5-7', null, 'host_only'),
  ('b2b05000-0000-0000-0000-000000000005', 'b2b11111-0000-0000-0000-000000000001', '9990001005', 'Mala', 'Esha', '5-7', null, 'host_only'),
  ('b2b05000-0000-0000-0000-000000000006', 'b2b11111-0000-0000-0000-000000000001', '9990001006', 'Gita', 'Farah', '5-7', null, 'host_only');
insert into public.enrollment (id, batch_id, student_id, joined_on, status, left_on, discount_pct, discount_reason) values
  ('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000001', private.india_today() - 80, 'active', null, 10, 'sibling'),
  ('b2b0e000-0000-0000-0000-000000000002', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000002', private.india_today() - 80, 'active', null, null, null),
  ('b2b0e000-0000-0000-0000-000000000003', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000003', private.india_today(), 'active', null, null, null),
  ('b2b0e000-0000-0000-0000-000000000004', 'b2b0b000-0000-0000-0000-000000000004', 'b2b05000-0000-0000-0000-000000000004', private.india_today() - 80, 'active', null, null, null),
  ('b2b0e000-0000-0000-0000-000000000005', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000005', private.india_today() - 5, 'trial', null, null, null),
  ('b2b0e000-0000-0000-0000-000000000006', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000006', private.india_today() - 80, 'left', pg_temp.m() - 2, null, null);
-- Two earlier months: Bina's (kept while it ran), Farah's who left, and one that only came up by looking back.
insert into public.due (id, business_id, enrollment_id, period, base, amount, created_at) values
  ('b2b0d000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000001', 'b2b0e000-0000-0000-0000-000000000002', (pg_temp.m() - interval '1 month')::date, 1400, 1400, (pg_temp.m() - 3)::timestamptz),
  ('b2b0d000-0000-0000-0000-000000000002', 'b2b11111-0000-0000-0000-000000000001', 'b2b0e000-0000-0000-0000-000000000006', (pg_temp.m() - interval '1 month')::date, 1500, 1500, (pg_temp.m() - 3)::timestamptz),
  ('b2b0d000-0000-0000-0000-000000000003', 'b2b11111-0000-0000-0000-000000000001', 'b2b0e000-0000-0000-0000-000000000002', (pg_temp.m() - interval '2 months')::date, 1500, 1500, now());

-- ---------- paid, once ----------
select pg_temp.host();
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
update public.due set parent_said_at = '2026-12-01 10:00+05:30' where enrollment_id = 'b2b0e000-0000-0000-0000-000000000001';
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'upi', 1500) ->> 'problem', 'amount', 'an amount that isn''t the fee any more marks nothing');
select is((pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).status, 'due', '… and the fee is still open');
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'upi', 1350), '{"ok": true}'::jsonb, 'the right amount: paid by UPI');
select results_eq($$ select status, paid_method, amount, marked_by from public.due where enrollment_id = 'b2b0e000-0000-0000-0000-000000000001' $$,
                  $$ values ('paid', 'upi', 1350, 'a0000000-0000-0000-0000-000000000b01'::uuid) $$, 'the right child, month, amount and way');
select is((select count(*)::int from public.due where status = 'paid' and business_id = 'b2b11111-0000-0000-0000-000000000001'), 1, '… and nobody else');
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'upi', 1350) ->> 'again', 'true', 'a second tap: done already, nothing twice');
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'cash', 1350), '{"ok": false, "how": "upi", "problem": "settled"}'::jsonb, 'UPI never turns into cash by a second tap');
select is(public.pay_undo('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'cash') ->> 'problem', 'settled', 'Undo of something else does nothing');
select is(public.pay_undo('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'upi'), '{"ok": true}'::jsonb, 'Undo');
select results_eq($$ select status, paid_method, amount, marked_by, marked_at, parent_said_at from public.due where enrollment_id = 'b2b0e000-0000-0000-0000-000000000001' $$,
                  $$ values ('due', null::text, 1350, null::uuid, null::timestamptz, '2026-12-01 10:00+05:30'::timestamptz) $$, 'Undo brings back what was there, the parent''s "I''ve paid" too');
select is(public.pay_undo('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'upi') ->> 'again', 'true', 'Undo twice: nothing more happens');
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000002')).id, 'waived', 1500), '{"ok": true}'::jsonb, 'No fee this month');
select is((pg_temp.due('b2b0e000-0000-0000-0000-000000000002')).status, 'waived', '… is kept');
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000002')).id, 'cash', 1500) ->> 'how', 'waived', '… and isn''t paid by a late tap');
select is(public.pay_undo('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000002')).id, 'waived'), '{"ok": true}'::jsonb, '… and taken back');
select throws_ok($$ select public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000002')).id, 'card', 1500) $$, '22023', null, 'only UPI, cash, other or no fee');
select throws_ok($$ select public.pay_mark('food', gen_random_uuid(), 'waived', 0) $$, '22023', null, '"No fee" is for class fees only');

-- ---------- two months, one by one ----------
select is((select array_agg(r ->> 'child' || ' ' || (r ->> 'amount') order by r ->> 'child') from jsonb_array_elements(public.fees_earlier('b2b11111-0000-0000-0000-000000000001')) r),
          array['Bina 1400', 'Farah 1500'], 'earlier months: what was kept while it ran, also of a child who left; nothing from looking back');
select is(public.pay_mark('fee', 'b2b0d000-0000-0000-0000-000000000001', 'cash', 1400), '{"ok": true}'::jsonb, 'last month is paid on its own');
select is((pg_temp.due('b2b0e000-0000-0000-0000-000000000002')).status, 'due', '… and this month stays open');
select is(jsonb_array_length(public.fees_earlier('b2b11111-0000-0000-0000-000000000001')), 1, '… and it leaves the list');
select is(public.pay_undo('fee', 'b2b0d000-0000-0000-0000-000000000001', 'cash'), '{"ok": true}'::jsonb, 'and taken back on its own');
select is((select amount from public.due where id = 'b2b0d000-0000-0000-0000-000000000001'), 1400, 'an earlier month keeps its amount, whatever the fee is today');

-- ---------- orders, tiffin months, jobs ----------
insert into public.food_order (id, business_id, customer_name, tower_id, pickup_on, status) values
  ('b2b0f000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000003', 'Kapil', (select id from public.tower where code = 'B4'), private.india_today(), 'open');
insert into public.food_order_line (order_id, item_name, qty, price_paise, sort) values ('b2b0f000-0000-0000-0000-000000000001', 'Dal', 2, 12000, 0);
insert into public.catalog_job (id, business_id, customer_name, tower_id, job_on, status) values
  ('b2b0c000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000004', 'Meena', (select id from public.tower where code = 'B5'), private.india_today(), 'open');
insert into public.catalog_job_line (job_id, item_name, qty, price_paise, sort) values ('b2b0c000-0000-0000-0000-000000000001', 'Hem', 1, 15000, 0);
insert into public.tiffin_plan (id, business_id, name, meals_per_day, days, price_paise) values ('b2b0a000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000003', 'Lunch', 1, '{1,2,3,4,5}', 260000);
insert into public.tiffin_subscriber (id, plan_id, business_id, first_name, tower_id, flat, start_on) values
  ('b2b09000-0000-0000-0000-000000000001', 'b2b0a000-0000-0000-0000-000000000001', 'b2b11111-0000-0000-0000-000000000003', 'Ravi', (select id from public.tower where code = 'B7'), '304', private.india_today());
select public.tiffin_dues('b2b11111-0000-0000-0000-000000000003');
select is(public.pay_mark('food', 'b2b0f000-0000-0000-0000-000000000001', 'cash', 12000) ->> 'amount', '24000', 'an order: the wrong sum marks nothing and gives the right one');
select is(public.pay_mark('food', 'b2b0f000-0000-0000-0000-000000000001', 'cash', 24000), '{"ok": true}'::jsonb, 'an order paid in cash');
select is(public.pay_mark('food', 'b2b0f000-0000-0000-0000-000000000001', 'upi', 24000) ->> 'how', 'cash', '… stays cash');
select is(public.pay_mark('catalog', 'b2b0c000-0000-0000-0000-000000000001', 'upi', 15000), '{"ok": true}'::jsonb, 'a job paid by UPI');
select is(public.pay_mark('tiffin', (select id from public.tiffin_due where subscriber_id = 'b2b09000-0000-0000-0000-000000000001'), 'other', 260000), '{"ok": true}'::jsonb, 'a tiffin month paid another way');
select is(jsonb_array_length(public.tiffin_dues('b2b11111-0000-0000-0000-000000000003')), 0, '… leaves the open list');
select is(public.payments_paid('b2b11111-0000-0000-0000-000000000003') -> 'dues' -> 0 ->> 'paid_method', 'other', '… and stays under Paid');
select is(public.payments_paid('b2b11111-0000-0000-0000-000000000003') -> 'orders' -> 0 ->> 'name', 'Kapil', 'the paid order is there too');
select is(public.payments_paid('b2b11111-0000-0000-0000-000000000004') -> 'orders' -> 0 ->> 'name', 'Meena', 'and the paid job on its own page');
select results_eq($$ select customer, tower, flat, plan, amount_paise, paid_method from public.tiffin_export('b2b11111-0000-0000-0000-000000000003') $$,
                  $$ values ('Ravi', 'B7', '304', 'Lunch', 260000, 'other') $$, 'the tiffin month is in the orders file');
select is(public.pay_undo('food', 'b2b0f000-0000-0000-0000-000000000001', 'cash'), '{"ok": true}'::jsonb, 'an order: Undo');
select is(public.pay_undo('catalog', 'b2b0c000-0000-0000-0000-000000000001', 'upi'), '{"ok": true}'::jsonb, 'a job: Undo');
select is(public.pay_undo('tiffin', (select id from public.tiffin_due where subscriber_id = 'b2b09000-0000-0000-0000-000000000001'), 'other'), '{"ok": true}'::jsonb, 'a tiffin month: Undo');
select is((select count(*)::int from public.food_order where id = 'b2b0f000-0000-0000-0000-000000000001' and paid_method is null and paid_at is null)
        + (select count(*)::int from public.catalog_job where id = 'b2b0c000-0000-0000-0000-000000000001' and paid_method is null and paid_at is null)
        + (select count(*)::int from public.tiffin_due where business_id = 'b2b11111-0000-0000-0000-000000000003' and paid_method is null and paid_at is null), 3, 'all three are open again');

-- ---------- the card: this month's marks ----------
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by) values
  ('b2b0b000-0000-0000-0000-000000000001', 'b2b0e000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000001', private.india_today(), 'present', 'a0000000-0000-0000-0000-000000000b01');
select is(public.student_month('b2b0e000-0000-0000-0000-000000000001') -> 0 ->> 'status', 'present', 'the marks of this month');

-- ---------- to another batch ----------
insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason) values
  ('b2b11111-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000001', 'b2b0e000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000001', 'leave', private.india_today() + 2, private.india_today() + 4, 'travel');
select is((select array_agg(x ->> 'name' || ' ' || (x ->> 'fee') order by x ->> 'name') from jsonb_array_elements(public.student_move_to('b2b0e000-0000-0000-0000-000000000001')) x),
          array['Drop-in class', 'Evening next', 'Full one next', 'Workshop now'], 'where to: the batches of this page only, and what happens to the fee');
select is(public.pay_mark('fee', (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id, 'upi', 1350) ->> 'ok', 'true', 'Aarav has paid this month');
select is(public.student_move('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000002') - 'enrollment', '{"ok": true, "fee": "next"}'::jsonb, 'Aarav moves to Evening');
select results_eq($$ select status, left_on from public.enrollment where id = 'b2b0e000-0000-0000-0000-000000000001' $$, $$ values ('left', private.india_today()) $$, 'the old place ends today');
select results_eq($$ select status, joined_on, discount_pct, discount_reason from public.enrollment where batch_id = 'b2b0b000-0000-0000-0000-000000000002' $$,
                  $$ values ('active', private.india_today(), 10, 'sibling') $$, 'the new one starts today, with the discount');
select is(private.days_on((pg_temp.en('b2b0b000-0000-0000-0000-000000000002', 'b2b05000-0000-0000-0000-000000000001')).id, private.india_today()), '{1,2,3}'::smallint[], 'every day of the old batch → every day of the new one');
select is((select count(*)::int from public.attendance where enrollment_id = 'b2b0e000-0000-0000-0000-000000000001'), 1, 'past attendance stays with the old batch');
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
select results_eq($$ select status, paid_method, amount from public.due where enrollment_id = 'b2b0e000-0000-0000-0000-000000000001' $$, $$ values ('paid', 'upi', 1350) $$, 'this month''s fee stays with the old batch, as paid');
select is((pg_temp.due((pg_temp.en('b2b0b000-0000-0000-0000-000000000002', 'b2b05000-0000-0000-0000-000000000001')).id::text)).status, 'waived', 'nobody pays twice: no fee in the new batch this month');
select is((select amount from private.fee_for((pg_temp.en('b2b0b000-0000-0000-0000-000000000002', 'b2b05000-0000-0000-0000-000000000001')).id, (pg_temp.m() + interval '1 month')::date)), 1800, 'the new fee starts on the 1st of next month');
select is((select count(*)::int from private.fee_for('b2b0e000-0000-0000-0000-000000000001', (pg_temp.m() + interval '1 month')::date)), 0, '… and the old one is over');
select results_eq($$ select date_from, date_to, reason from public.attendance_notice where batch_id = 'b2b0b000-0000-0000-0000-000000000002' $$,
                  $$ values (private.india_today() + 2, private.india_today() + 4, 'travel') $$, 'days away that the parent told her about still hold');
select results_eq($$ select parent_profile_id, consent_state from public.student where id = 'b2b05000-0000-0000-0000-000000000001' $$,
                  $$ values ('c0000000-0000-0000-0000-000000000b03'::uuid, 'parent_confirmed') $$, 'the parent''s link and yes stay as they are');
select is(public.student_move('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000002') ->> 'again', 'true', 'a second tap: done already');
select is((select count(*)::int from public.enrollment where student_id = 'b2b05000-0000-0000-0000-000000000001'), 2, '… and no third place');
-- Back again the same day: nothing left over.
select is(public.student_move((pg_temp.en('b2b0b000-0000-0000-0000-000000000002', 'b2b05000-0000-0000-0000-000000000001')).id, 'b2b0b000-0000-0000-0000-000000000001') ->> 'fee', 'back', 'moved back');
select results_eq($$ select status, left_on from public.enrollment where id = 'b2b0e000-0000-0000-0000-000000000001' $$, $$ values ('active', null::date) $$, 'the old place is as it was');
select results_eq($$ select status, paid_method, amount from public.due where enrollment_id = 'b2b0e000-0000-0000-0000-000000000001' $$, $$ values ('paid', 'upi', 1350) $$, '… and so is its fee');
-- Added today to the wrong batch: the move puts it right, and the fee is the right batch's.
select is(public.student_move('b2b0e000-0000-0000-0000-000000000003', 'b2b0b000-0000-0000-0000-000000000002') - 'enrollment', '{"ok": true, "fee": "now"}'::jsonb, 'Chirag was added today by mistake');
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
select results_eq($$ select e.batch_id, d.status, d.amount from public.enrollment e join public.due d on d.enrollment_id = e.id where e.student_id = 'b2b05000-0000-0000-0000-000000000003' $$,
                  $$ values ('b2b0b000-0000-0000-0000-000000000002'::uuid, 'due', 2000) $$, 'one place, one fee: the right batch''s');
-- Full: asked first.
select is(public.student_move('b2b0e000-0000-0000-0000-000000000002', 'b2b0b000-0000-0000-0000-000000000004') ->> 'problem', 'over', 'a full batch asks first');
select is((select status from public.enrollment where id = 'b2b0e000-0000-0000-0000-000000000002'), 'active', '… and nothing moved');
select is(public.student_move('b2b0e000-0000-0000-0000-000000000002', 'b2b0b000-0000-0000-0000-000000000004', true) ->> 'ok', 'true', '"Move anyway"');
-- Per class, one-time and trial.
select is(public.student_move('b2b0e000-0000-0000-0000-000000000005', 'b2b0b000-0000-0000-0000-000000000003') ->> 'fee', 'none', 'on trial: no fee, before and after');
select is((pg_temp.en('b2b0b000-0000-0000-0000-000000000003', 'b2b05000-0000-0000-0000-000000000005')).status, 'trial', '… and still on trial');
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
select results_eq($$ select status, marked_by, marked_at from public.due where enrollment_id = 'b2b0e000-0000-0000-0000-000000000005' and period = pg_temp.m() $$, $$ values ('waived', null::uuid, null::timestamptz) $$, '… and the batch the child tried asks for nothing');
select is(public.student_move('b2b0e000-0000-0000-0000-000000000004', 'b2b0b000-0000-0000-0000-000000000005') ->> 'fee', 'now', 'a one-time fee that nobody asked for yet');
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
select is((pg_temp.due((pg_temp.en('b2b0b000-0000-0000-0000-000000000005', 'b2b05000-0000-0000-0000-000000000004')).id::text)).amount, 900, '… is asked once, this month');
select throws_ok($$ select public.student_move('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000006') $$, '22023', null, 'never to another page: the parent''s yes is for this one');
select throws_ok($$ select public.student_move('b2b0e000-0000-0000-0000-000000000006', 'b2b0b000-0000-0000-0000-000000000003') $$, '55000', null, 'a child who left isn''t moved');

-- ---------- a trial that didn't become a place ----------
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band) values
  ('b2b05000-0000-0000-0000-000000000007', 'b2b11111-0000-0000-0000-000000000001', '9990001007', 'Hema', 'Gauri', '5-7'),
  ('b2b05000-0000-0000-0000-000000000008', 'b2b11111-0000-0000-0000-000000000001', '9990001008', 'Isha', 'Hari', '5-7');
insert into public.enrollment (id, batch_id, student_id, joined_on, status) values
  ('b2b0e000-0000-0000-0000-000000000007', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000007', private.india_today() - 3, 'trial'),
  ('b2b0e000-0000-0000-0000-000000000008', 'b2b0b000-0000-0000-0000-000000000001', 'b2b05000-0000-0000-0000-000000000008', private.india_today() - 40, 'active');
select public.enrollment_set_status('b2b0e000-0000-0000-0000-000000000007', 'left');
select public.enrollment_set_status('b2b0e000-0000-0000-0000-000000000008', 'left');
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
select is((pg_temp.due('b2b0e000-0000-0000-0000-000000000007')).status, 'waived', 'a child on trial who left owes nothing');
select is((pg_temp.due('b2b0e000-0000-0000-0000-000000000008')).status, 'due', '… a student who left still owes the month');
select public.enrollment_set_status('b2b0e000-0000-0000-0000-000000000007', 'active');
select public.fees_month('b2b11111-0000-0000-0000-000000000001', pg_temp.m());
select is((pg_temp.due('b2b0e000-0000-0000-0000-000000000007')).status, 'due', 'back as a student: the fee is asked like any other');

-- ---------- who may ----------
create temp table ids on commit drop as select (pg_temp.due('b2b0e000-0000-0000-0000-000000000001')).id as due, (select id from public.tiffin_due limit 1) as tif;
grant select on ids to authenticated, anon;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000b02');
set local role authenticated;
select throws_ok($$ select public.pay_mark('fee', (select due from ids), 'upi', 1350) $$, '42501', null, 'another host: can''t mark a fee');
select throws_ok($$ select public.pay_undo('fee', (select due from ids), 'upi') $$, '42501', null, 'another host: can''t undo');
select throws_ok($$ select public.pay_mark('food', 'b2b0f000-0000-0000-0000-000000000001', 'upi', 24000) $$, '42501', null, 'another host: no order');
select throws_ok($$ select public.pay_mark('tiffin', (select tif from ids), 'upi', 260000) $$, '42501', null, 'another host: no tiffin month');
select throws_ok($$ select public.pay_mark('catalog', 'b2b0c000-0000-0000-0000-000000000001', 'upi', 15000) $$, '42501', null, 'another host: no job');
select throws_ok($$ select public.fees_earlier('b2b11111-0000-0000-0000-000000000001') $$, '42501', null, 'another host: no earlier months');
select throws_ok($$ select public.payments_paid('b2b11111-0000-0000-0000-000000000003') $$, '42501', null, 'another host: no paid list');
select throws_ok($$ select * from public.tiffin_export('b2b11111-0000-0000-0000-000000000003') $$, '42501', null, 'another host: no tiffin file');
select throws_ok($$ select public.student_month('b2b0e000-0000-0000-0000-000000000001') $$, '42501', null, 'another host: no marks');
select throws_ok($$ select public.student_move_to('b2b0e000-0000-0000-0000-000000000001') $$, '42501', null, 'another host: no batches');
select throws_ok($$ select public.student_move('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000002') $$, '42501', null, 'another host: no move');
reset role;
select pg_temp.as_user('c0000000-0000-0000-0000-000000000b03');
set local role authenticated;
select throws_ok($$ select public.pay_mark('fee', (select due from ids), 'upi', 1350) $$, '42501', null, 'the parent can''t mark the fee');
select throws_ok($$ select public.pay_undo('fee', (select due from ids), 'upi') $$, '42501', null, 'the parent can''t undo');
select throws_ok($$ select public.fees_earlier('b2b11111-0000-0000-0000-000000000001') $$, '42501', null, 'the parent: no list of others');
select throws_ok($$ select public.student_month('b2b0e000-0000-0000-0000-000000000001') $$, '42501', null, 'the parent: not the host''s card');
select throws_ok($$ select public.student_move('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000002') $$, '42501', null, 'the parent can''t move');
reset role;
set local role anon;
select throws_ok($$ select public.pay_mark('fee', (select due from ids), 'upi', 1350) $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select public.pay_undo('fee', (select due from ids), 'upi') $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select public.fees_earlier('b2b11111-0000-0000-0000-000000000001') $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select public.payments_paid('b2b11111-0000-0000-0000-000000000003') $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select * from public.tiffin_export('b2b11111-0000-0000-0000-000000000003') $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select public.student_month('b2b0e000-0000-0000-0000-000000000001') $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select public.student_move_to('b2b0e000-0000-0000-0000-000000000001') $$, '42501', null, 'signed out: nothing');
select throws_ok($$ select public.student_move('b2b0e000-0000-0000-0000-000000000001', 'b2b0b000-0000-0000-0000-000000000002') $$, '42501', null, 'signed out: nothing');
reset role;
select is((select status from public.due where id = (select due from ids)), 'paid', 'after all that Aarav''s fee is still as she marked it');

select * from finish();
rollback;
