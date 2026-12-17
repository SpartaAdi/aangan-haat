-- S13a · Host helpers. Run: supabase test db (fresh database).
-- Proves: host_insights returns the right number for every card from fixed fixtures (last month, so dates are fixed);
-- a new page says "empty" and shows no card; another host, a resident and a logged-out caller get nothing;
-- growth_tip: RLS on, 8 drafts seeded, nobody sees a draft, only an admin (aal2 + fresh code) publishes or edits, each
-- change writes audit_log; no direct writes; the same-UPI read (business RLS) never returns another host's UPI ID.
begin;
create extension if not exists pgtap with schema extensions;
select plan(63);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000013a01', '919990013001', now(), 'authenticated', 'authenticated'),  -- C: class host (+ empty page)
  ('b0000000-0000-0000-0000-000000013a02', '919990013002', now(), 'authenticated', 'authenticated'),  -- F: food host
  ('c0000000-0000-0000-0000-000000013a03', '919990013003', now(), 'authenticated', 'authenticated'),  -- S: service host
  ('d0000000-0000-0000-0000-000000013a04', '919990013004', now(), 'authenticated', 'authenticated'),  -- R: resident
  ('e0000000-0000-0000-0000-000000013a05', '919990013005', now(), 'authenticated', 'authenticated');  -- A: admin
select private.grant_admin_by_phone('919990013005');

create function pg_temp.as_user(uid text, aal text default 'aal1', totp_age_s int default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', uid, 'role', 'authenticated', 'aal', aal,
    'amr', case when totp_age_s is null then '[{"method":"otp","timestamp":1}]'::json
                else json_build_array(json_build_object('method', 'otp', 'timestamp', 1),
                                      json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - totp_age_s)) end)::text, true);
end $$;
grant execute on function pg_temp.as_user(text, text, int) to authenticated, anon;
-- L = the 1st of last month (India time): every fixture date sits inside it, so the numbers never depend on today.
create function pg_temp.l() returns date language sql stable as $$
  select (date_trunc('month', (now() at time zone 'Asia/Kolkata')::date) - interval '1 month')::date $$;
grant execute on function pg_temp.l() to authenticated, anon;
create function pg_temp.card(j jsonb, k text) returns jsonb language sql immutable as $$
  select c from jsonb_array_elements(j -> 'cards') c where c ->> 'key' = k $$;
grant execute on function pg_temp.card(jsonb, text) to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, upi_id) values
  ('13a00000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000013a01', 'class', 'chess', 'Asha Chess', 'tower', (select id from public.tower where code = 'B2'), 'asha@okicici'),
  ('13a00000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000013a01', 'food', 'home_food', 'Asha Kitchen', 'tower', (select id from public.tower where code = 'B2'), null),
  ('13a00000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000013a02', 'food', 'home_food', 'Farida Tiffins', 'tower', (select id from public.tower where code = 'A3'), 'farida@ybl'),
  ('13a00000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000013a03', 'service', 'tailoring', 'Sunita Tailoring', 'tower', (select id from public.tower where code = 'A1'), 'sunita@okaxis');

-- ---------- Class fixtures (last month) ----------
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('13a0b000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000001', 'Juniors', '{1,2,3,4,5,6,7}', '17:00', '18:00', '8-10', 10, 1000, 'monthly');
insert into public.student (id, business_id, parent_phone, child_first_name, age_band) values
  ('13a05000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000001', '9990013101', 'Anu', '8-10'),
  ('13a05000-0000-0000-0000-000000000002', '13a00000-0000-0000-0000-000000000001', '9990013102', 'Bela', '8-10'),
  ('13a05000-0000-0000-0000-000000000003', '13a00000-0000-0000-0000-000000000001', '9990013103', 'Chhavi', '8-10'),
  ('13a05000-0000-0000-0000-000000000004', '13a00000-0000-0000-0000-000000000001', '9990013104', 'Dia', '8-10');
-- e1 joined before L (counts on L and at the end) · e2 joined L+5 (end only) · e3 left L+10 (L only) · e4 trial (never).
insert into public.enrollment (id, batch_id, student_id, status, joined_on, left_on) values
  ('13a0e000-0000-0000-0000-000000000001', '13a0b000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000001', 'active', pg_temp.l() - 40, null),
  ('13a0e000-0000-0000-0000-000000000002', '13a0b000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000002', 'active', pg_temp.l() + 5, null),
  ('13a0e000-0000-0000-0000-000000000003', '13a0b000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000003', 'left', pg_temp.l() - 40, pg_temp.l() + 10),
  ('13a0e000-0000-0000-0000-000000000004', '13a0b000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000004', 'trial', pg_temp.l() + 2, null);
-- 3 present of 4 marked in L, plus one row the month before (not counted).
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values
  ('13a0b000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000001', pg_temp.l() + 1, 'present'),
  ('13a0b000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000001', pg_temp.l() + 2, 'present'),
  ('13a0b000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000001', pg_temp.l() + 3, 'absent'),
  ('13a0b000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000002', '13a05000-0000-0000-0000-000000000002', pg_temp.l() + 6, 'present'),
  ('13a0b000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000001', '13a05000-0000-0000-0000-000000000001', pg_temp.l() - 3, 'present');
-- Trials asked in L: one joined, one declined, one cancelled by the asker (not counted).
insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, age_band, status, created_at) values
  ('13a00000-0000-0000-0000-000000000001', '13a0b000-0000-0000-0000-000000000001', pg_temp.l() + 3, '17:00', '18:00', 'd0000000-0000-0000-0000-000000013a04', true, 'adults', 'enrolled', (pg_temp.l() + 1)::timestamp at time zone 'Asia/Kolkata' + interval '10 hours'),
  ('13a00000-0000-0000-0000-000000000001', '13a0b000-0000-0000-0000-000000000001', pg_temp.l() + 4, '17:00', '18:00', 'd0000000-0000-0000-0000-000000013a04', true, 'adults', 'declined', (pg_temp.l() + 2)::timestamp at time zone 'Asia/Kolkata' + interval '10 hours'),
  ('13a00000-0000-0000-0000-000000000001', '13a0b000-0000-0000-0000-000000000001', pg_temp.l() + 5, '17:00', '18:00', 'd0000000-0000-0000-0000-000000013a04', true, 'adults', 'cancelled', (pg_temp.l() + 3)::timestamp at time zone 'Asia/Kolkata' + interval '10 hours');
-- Fees L: e1 ₹1000 marked paid · e3 waived (not due) · e2 has no row yet (₹1000 from fee_for) · e4 trial (nothing).
insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method) values
  ('13a00000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000001', pg_temp.l(), 1000, 1000, 'paid', 'upi'),
  ('13a00000-0000-0000-0000-000000000001', '13a0e000-0000-0000-0000-000000000003', pg_temp.l(), 1000, 1000, 'waived', null);

-- ---------- Food fixtures ----------
insert into public.food_order (id, business_id, customer_name, tower_id, pickup_on, paid_method, paid_at) values
  ('13a0f000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000003', 'Neha', (select id from public.tower where code = 'A1'), pg_temp.l() + 2, 'upi', now()),
  ('13a0f000-0000-0000-0000-000000000002', '13a00000-0000-0000-0000-000000000003', 'Ritu', (select id from public.tower where code = 'A2'), pg_temp.l() + 4, null, null),
  ('13a0f000-0000-0000-0000-000000000003', '13a00000-0000-0000-0000-000000000003', 'Meena', (select id from public.tower where code = 'A2'), pg_temp.l() + 9, null, null),
  -- The month before L: counts as "last month" for L.
  ('13a0f000-0000-0000-0000-000000000004', '13a00000-0000-0000-0000-000000000003', 'Old', (select id from public.tower where code = 'A2'), pg_temp.l() - 5, null, null);
insert into public.food_order_line (order_id, item_name, price_paise, qty) values
  ('13a0f000-0000-0000-0000-000000000001', 'Rajma chawal', 12000, 2),
  ('13a0f000-0000-0000-0000-000000000002', 'Rajma chawal', 12000, 1),
  ('13a0f000-0000-0000-0000-000000000002', 'Kadhi', 10000, 1),
  ('13a0f000-0000-0000-0000-000000000003', 'Kadhi', 10000, 1),
  ('13a0f000-0000-0000-0000-000000000004', 'Kadhi', 10000, 9);
insert into public.tiffin_plan (id, business_id, name, days, price_paise) values
  ('13a0d000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000003', 'Lunch', '{1,2,3,4,5}', 300000);
insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, start_on, ends_on) values
  ('13a0d000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000003', 'Kavya', (select id from public.tower where code = 'A1'), pg_temp.l() - 10, null),
  ('13a0d000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000003', 'Lata', (select id from public.tower where code = 'A1'), pg_temp.l(), pg_temp.l() + 3);

-- ---------- Service fixtures ----------
insert into public.catalog_job (id, business_id, customer_name, tower_id, job_on, paid_method, paid_at) values
  ('13a0c000-0000-0000-0000-000000000001', '13a00000-0000-0000-0000-000000000004', 'Neha', (select id from public.tower where code = 'A1'), pg_temp.l() + 1, null, null),
  ('13a0c000-0000-0000-0000-000000000002', '13a00000-0000-0000-0000-000000000004', 'Ritu', (select id from public.tower where code = 'A2'), pg_temp.l() + 2, 'cash', now());
insert into public.catalog_job_line (job_id, item_name, price_paise, qty) values
  ('13a0c000-0000-0000-0000-000000000001', 'Blouse stitching', 45000, 2),
  ('13a0c000-0000-0000-0000-000000000002', 'Hemming', 8000, 1);

-- ---------- Table + grants ----------
select ok((select relrowsecurity from pg_class where oid = 'public.growth_tip'::regclass), 'growth_tip has RLS on');
select is((select count(*)::int from public.growth_tip where status = 'draft'), 8, '8 tips seeded, all drafts');
select ok(not has_table_privilege('anon', 'public.growth_tip', 'insert'), 'guests can''t write tips');
select ok(not has_table_privilege('authenticated', 'public.growth_tip', 'update'), 'signed-in people can''t write tips directly');
select ok(not has_function_privilege('anon', 'public.host_insights(uuid, date)', 'execute'), 'logged-out can''t run host_insights');

-- ---------- Class card numbers (last month) ----------
select pg_temp.as_user('a0000000-0000-0000-0000-000000013a01');
set local role authenticated;
select is(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()) ->> 'empty', 'false', 'class page with records is not empty');
select is(jsonb_array_length(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()) -> 'cards'), 4, 'class page: 4 cards');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'students') ->> 'value', '2', 'students at the month''s end: e1 + e2 (trial not counted)');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'students') ->> 'prev', '2', 'students on the 1st: e1 + e3');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'attendance') ->> 'value', '3', 'attendance: 3 present');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'attendance') ->> 'base', '4', 'attendance: of 4 marked (the month before not counted)');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'trials') ->> 'value', '2', 'trials: 2 asked (cancelled one not counted)');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'trials') ->> 'joined', '1', 'trials: 1 joined');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'fees') ->> 'value', '1000', 'fees collected = what she marked paid');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()), 'fees') ->> 'base', '2000', 'fees due: paid row + e2''s month fee (waived and trial not due)');
select is(public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()) ->> 'upto', (pg_temp.l() + interval '1 month' - interval '1 day')::date::text, 'a past month counts up to its last day');
select is(public.host_insights('13a00000-0000-0000-0000-000000000001') ->> 'month', date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date::text, 'no month = this month');
select throws_ok($$ select public.host_insights('13a00000-0000-0000-0000-000000000001', (now() + interval '2 months')::date) $$, '22023', null, 'a future month is refused');
-- A page with nothing yet: empty, no cards (the "after your first week" line).
select is(public.host_insights('13a00000-0000-0000-0000-000000000002') ->> 'empty', 'true', 'a new food page is empty');
select is(public.host_insights('13a00000-0000-0000-0000-000000000002') -> 'cards', '[]'::jsonb, 'an empty page shows no card and no number');
-- Same UPI ID (Part 1): her own pages only, through the business table's own RLS.
select is((select count(*)::int from public.business where upi_id is not null), 1, 'the class host reads one UPI ID: her own');
select is((select upi_id from public.business where upi_id is not null), 'asha@okicici', 'and it is hers');
select is((select count(*)::int from public.business where upi_id in ('farida@ybl', 'sunita@okaxis')), 0, 'another host''s UPI ID never comes back');
reset role;

-- ---------- Another host, a resident, logged-out ----------
select pg_temp.as_user('b0000000-0000-0000-0000-000000013a02');
set local role authenticated;
select throws_ok($$ select public.host_insights('13a00000-0000-0000-0000-000000000001', pg_temp.l()) $$, '42501', null, 'another host can''t read class insights');
select throws_ok($$ select public.host_insights('13a00000-0000-0000-0000-000000000004') $$, '42501', null, 'another host can''t read service insights');
reset role;
select pg_temp.as_user('d0000000-0000-0000-0000-000000013a04');
set local role authenticated;
select throws_ok($$ select public.host_insights('13a00000-0000-0000-0000-000000000001') $$, '42501', null, 'a resident can''t read insights');
select throws_ok($$ select public.host_insights('13a00000-0000-0000-0000-000000000003') $$, '42501', null, 'a resident can''t read a kitchen''s insights');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$ select public.host_insights('13a00000-0000-0000-0000-000000000001') $$, '42501', null, 'logged-out: no insights');
select is((select count(*)::int from public.growth_tip), 0, 'logged-out sees no draft tip');
reset role;

-- ---------- Food card numbers ----------
select pg_temp.as_user('b0000000-0000-0000-0000-000000013a02');
set local role authenticated;
select is(jsonb_array_length(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()) -> 'cards'), 4, 'food page: 4 cards');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'orders') ->> 'value', '3', 'orders in the month: 3');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'orders') ->> 'prev', '1', 'orders the month before: 1');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'top') ->> 'item', 'Rajma chawal', 'most ordered: Rajma chawal (3) over Kadhi (2); old Kadhis not counted');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'top') ->> 'value', '3', 'most ordered: 3');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'unpaid') ->> 'value', '32000', 'not marked paid: ₹220 + ₹100 = 32000 paise');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'unpaid') ->> 'count', '2', 'not marked paid: 2 orders');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000003', pg_temp.l()), 'tiffin') ->> 'value', '1', 'tiffin subscribers at the month''s end: 1 (Lata ended)');
reset role;

-- ---------- Service card numbers ----------
select pg_temp.as_user('c0000000-0000-0000-0000-000000013a03');
set local role authenticated;
select is(jsonb_array_length(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()) -> 'cards'), 3, 'service page: 3 cards');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()), 'jobs') ->> 'value', '2', 'jobs in the month: 2');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()), 'jobs') ->> 'prev', '0', 'jobs the month before: 0');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()), 'top') ->> 'item', 'Blouse stitching', 'most asked for: Blouse stitching');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()), 'unpaid') ->> 'value', '90000', 'not marked paid: ₹900');
select is(pg_temp.card(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()), 'unpaid') ->> 'count', '1', 'not marked paid: 1 job');
select is(public.host_insights('13a00000-0000-0000-0000-000000000004', pg_temp.l()) -> 'cards' -> 0 ->> 'item', null, 'no ratings or other hosts in any card');
reset role;

-- ---------- Tips: only an admin publishes ----------
select pg_temp.as_user('d0000000-0000-0000-0000-000000013a04');
set local role authenticated;
select is((select count(*)::int from public.growth_tip), 0, 'a host or resident sees no draft tip');
select throws_ok($$ select public.admin_tips() $$, '42501', null, 'a resident can''t list tips as admin');
select throws_ok($$ select public.admin_tip_status('mark-same-day', true) $$, '42501', null, 'a resident can''t publish a tip');
select throws_ok($$ select public.admin_tip_save('mark-same-day', 'Hacked', 'Hacked body', 'हैक', 'हैक बॉडी') $$, '42501', null, 'a resident can''t edit a tip');
select throws_ok($$ insert into public.growth_tip (slug, title_en, body_en, title_hi, body_hi) values ('x-tip', 'abc', 'abc', 'abc', 'abc') $$, '42501', null, 'no direct insert');
reset role;
select pg_temp.as_user('e0000000-0000-0000-0000-000000013a05', 'aal1', null);
set local role authenticated;
select throws_ok($$ select public.admin_tip_status('mark-same-day', true) $$, '42501', null, 'admin role without the code step can''t publish');
reset role;
select pg_temp.as_user('e0000000-0000-0000-0000-000000013a05', 'aal2', 60);
set local role authenticated;
select is(jsonb_array_length(public.admin_tips()), 8, 'an admin lists all 8 tips, drafts included');
select lives_ok($$ select public.admin_tip_status('mark-same-day', true) $$, 'an admin publishes a tip');
select lives_ok($$ select public.admin_tip_status('mark-same-day', true) $$, 'publishing twice is harmless');
select lives_ok($$ select public.admin_tip_save('reply-within-a-day', 'Reply within a day', 'A quick yes or no keeps a neighbour waiting less.', 'एक दिन में जवाब दें', 'जल्दी हाँ या ना से पड़ोसी कम इंतज़ार करता है।') $$, 'an admin edits a tip');
select throws_ok($$ select public.admin_tip_save('no-such-tip', 'abc', 'abc', 'abc', 'abc') $$, 'P0002', null, 'editing a missing tip fails');
reset role;
select is((select count(*)::int from public.audit_log where action = 'tip.published'), 1, 'publish wrote audit_log once');
select is((select count(*)::int from public.audit_log where action = 'tip.edited'), 1, 'edit wrote audit_log');
select pg_temp.as_user('d0000000-0000-0000-0000-000000013a04');
set local role authenticated;
select is((select count(*)::int from public.growth_tip), 1, 'after publishing, a signed-in person sees exactly that tip');
select is((select slug from public.growth_tip), 'mark-same-day', 'the published one');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*)::int from public.growth_tip), 1, 'logged-out sees only the published tip');
reset role;
select pg_temp.as_user('e0000000-0000-0000-0000-000000013a05', 'aal2', 60);
set local role authenticated;
select lives_ok($$ select public.admin_tip_status('mark-same-day', false) $$, 'an admin unpublishes');
reset role;
select is((select count(*)::int from public.audit_log where action = 'tip.unpublished'), 1, 'unpublish wrote audit_log');
set local role anon;
select is((select count(*)::int from public.growth_tip), 0, 'unpublished: hidden again');
reset role;

select * from finish();
rollback;
