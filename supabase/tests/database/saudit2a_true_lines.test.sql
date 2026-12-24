-- S-AUDIT 2a · What the legal pages promise about keeping and deleting: the host's typed discount reason, a tiffin
-- customer's row, a phone's alert address, page-open totals. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002d001', '919990002301', now(), 'authenticated', 'authenticated'),  -- host
  ('a0000000-0000-0000-0000-00000002d002', '919990002302', now(), 'authenticated', 'authenticated'),  -- parent
  ('a0000000-0000-0000-0000-00000002d003', '919990002303', now(), 'authenticated', 'authenticated');  -- someone else
update public.profile set full_name = 'Hema Host', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-00000002d001';
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2ad00000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.as_user(text), pg_temp.pg(int) to authenticated, anon;

-- ---------- A host's typed discount reason ----------
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, status) values
  (pg_temp.pg(1), 'a0000000-0000-0000-0000-00000002d001', 'class', 'dance', 'Hema Dance', 'tower', (select id from public.tower where code = 'B2'), 'draft');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  (pg_temp.pg(2), pg_temp.pg(1), 'Evening', '{1,3}', '17:00', '18:00', '5-7', 10, 1500, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  (pg_temp.pg(3), pg_temp.pg(1), '9990002302', 'Pia', 'Tara', '5-7', 'a0000000-0000-0000-0000-00000002d002', 'parent_confirmed'),
  (pg_temp.pg(4), pg_temp.pg(1), '9990002304', 'Lena', 'Omi', '5-7', null, 'host_only'),
  (pg_temp.pg(5), pg_temp.pg(1), '9990002305', 'Stay', 'Isha', '5-7', null, 'host_only');
insert into public.enrollment (id, batch_id, student_id, status, joined_on, left_on, discount_pct, discount_reason) values
  (pg_temp.pg(13), pg_temp.pg(2), pg_temp.pg(3), 'active', current_date - 200, null, 10, 'Tara''s sister Mira'),
  (pg_temp.pg(14), pg_temp.pg(2), pg_temp.pg(4), 'left', current_date - 300, current_date - 95, 10, 'Omi is Lena''s nephew'),
  (pg_temp.pg(15), pg_temp.pg(2), pg_temp.pg(5), 'active', current_date - 100, null, 10, 'Sibling');
insert into public.due (business_id, enrollment_id, period, base, amount, discount_pct, discount_reason, status, marked_at, paid_method)
select pg_temp.pg(1), pg_temp.pg(10 + n), date_trunc('month', current_date - 120)::date, 1500, 1350, 10, 'reason ' || n, 'paid', now() - interval '100 days', 'upi' from generate_series(3, 5) n;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d002');
select is(public.child_data_withdraw(pg_temp.pg(3), 'en'), 'ok', 'a parent takes a child''s details back');
reset role;
select is((select discount_reason from public.enrollment where id = pg_temp.pg(13)), null, '@critical the host''s typed reason goes with them');
select is((select count(*)::int from public.due where enrollment_id = pg_temp.pg(13) and discount_reason is not null), 0, '@critical … on the fee rows too');
select is((select amount || ' ' || paid_method from public.due where enrollment_id = pg_temp.pg(13)), '1350 upi', 'the amount and how it was paid stay');
select is((select age_band || ' ' || coalesce(child_first_name, 'no name') || ' ' || coalesce(parent_phone, 'no phone') from public.student where id = pg_temp.pg(3)), '5-7 no name no phone', 'the age group stays, no name or number');
select public.system_purge_left_students();
select is((select discount_reason from public.enrollment where id = pg_temp.pg(14)), null, '@critical 90 days after leaving: the typed reason goes');
select is((select count(*)::int from public.due where enrollment_id = pg_temp.pg(14) and discount_reason is not null), 0, '@critical … on the fee rows too');
select is((select discount_reason from public.enrollment where id = pg_temp.pg(15)), 'Sibling', 'a child still in class: nothing changes');
select is((select discount_reason from public.due where enrollment_id = pg_temp.pg(15)), 'reason 5', '… on the fee rows either');
-- A row from before this rule, cleaned already but with a reason still on it.
update public.enrollment set discount_reason = 'old words' where id = pg_temp.pg(14);
update public.due set discount_reason = 'old words' where enrollment_id = pg_temp.pg(14);
select public.system_purge_left_students();
select is((select coalesce(e.discount_reason, d.discount_reason) from public.enrollment e join public.due d on d.enrollment_id = e.id where e.id = pg_temp.pg(14)), null, 'an older row is cleaned the next night');

-- ---------- A tiffin customer: 13 months after the last tiffin ----------
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, status) values
  (pg_temp.pg(21), 'a0000000-0000-0000-0000-00000002d001', 'food', 'tiffin', 'Hema Kitchen', 'tower', (select id from public.tower where code = 'B2'), 'draft');
insert into public.tiffin_plan (id, business_id, name, days, price_paise, active) values
  (pg_temp.pg(22), pg_temp.pg(21), 'Lunch', '{1,2,3}', 300000, true),
  (pg_temp.pg(23), pg_temp.pg(21), 'Dinner', '{1,2,3}', 300000, false);
create temp table m as select date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date as now_;
insert into public.tiffin_subscriber (id, plan_id, business_id, first_name, tower_id, start_on, ends_on)
select pg_temp.pg(x.n), pg_temp.pg(x.plan), pg_temp.pg(21), 'Cust' || x.n, (select id from public.tower where code = 'B2'), (m.now_ - interval '3 years')::date, x.ends from m, lateral (values
  (31, 22, (m.now_ - interval '13 months' - interval '1 day')::date),   -- last tiffin in the month 14 months back
  (32, 22, (m.now_ - interval '13 months')::date),                      -- one day later: 13 months aren't over
  (33, 22, null::date),                                                 -- still a customer
  (34, 23, null::date),                                                 -- her plan was switched off long ago
  (35, 23, null::date)) x(n, plan, ends);
insert into public.tiffin_due (subscriber_id, business_id, month, amount_paise) select pg_temp.pg(31), pg_temp.pg(21), (now_ - interval '14 months')::date, 300000 from m;
insert into public.tiffin_due (subscriber_id, business_id, month, amount_paise) select pg_temp.pg(32), pg_temp.pg(21), (now_ - interval '13 months')::date, 300000 from m;
select public.system_food_extras_nightly();
create function pg_temp.custs() returns text language sql as $$ select string_agg(first_name, ' ' order by first_name) from public.tiffin_subscriber where business_id = pg_temp.pg(21) $$;
select is(pg_temp.custs(), 'Cust32 Cust33 Cust34 Cust35', '@critical the row goes 13 months after the last tiffin, not a day before');
select is((select count(*)::int from public.tiffin_due where business_id = pg_temp.pg(21)), 1, 'with its payments');
select is((select off_on from public.tiffin_plan where id = pg_temp.pg(23)), (now() at time zone 'Asia/Kolkata')::date, 'a plan that is switched off is dated');
select is((select off_on from public.tiffin_plan where id = pg_temp.pg(22)), null, 'a plan that is on is not');
update public.tiffin_plan set off_on = (select (now_ - interval '14 months')::date from m) where id = pg_temp.pg(23);
select public.system_food_extras_nightly();
select is(pg_temp.custs(), 'Cust32 Cust33', '@critical customers of a plan switched off 13 months ago go too');
update public.tiffin_plan set active = false where id = pg_temp.pg(22);
select public.system_food_extras_nightly();
update public.tiffin_plan set active = true where id = pg_temp.pg(22);
select public.system_food_extras_nightly();
select is((select off_on from public.tiffin_plan where id = pg_temp.pg(22)), null, 'switched on again: the date is cleared');
select is(pg_temp.custs(), 'Cust32 Cust33', '… and nobody was lost');

-- ---------- "Take back" alerts: every phone's address goes ----------
insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
select ('a0000000-0000-0000-0000-00000002d00' || p)::uuid, 'https://push.example.invalid/tl' || p || n, repeat('k', 60), repeat('a', 22), 'https://aanganhaat.com' from (values (2, 1), (2, 2), (3, 1)) x(p, n);
create function pg_temp.phones(p int) returns int language sql security definer as $$ select count(*)::int from public.push_subscription where profile_id = ('a0000000-0000-0000-0000-00000002d00' || p)::uuid $$;
grant execute on function pg_temp.phones(int) to authenticated;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d002');
insert into public.consent (purpose, granted, text_version, locale) values ('alerts', true, 'launch-1', 'en');
select is(pg_temp.phones(2), 2, 'yes to alerts: the phones stay');
insert into public.consent (purpose, granted, text_version, locale) values ('class_photos', false, 'launch-1', 'en');
select is(pg_temp.phones(2), 2, 'no to something else: the phones stay');
insert into public.consent (purpose, granted, text_version, locale) values ('alerts', false, 'launch-1', 'en');
select is(pg_temp.phones(2), 0, '@critical alerts taken back: every phone''s address is deleted');
select is(pg_temp.phones(3), 1, 'someone else''s phone stays');
reset role;

-- ---------- Page-open totals: 180 days ----------
insert into public.page_open_count (business_id, day, source, n)
select pg_temp.pg(1), (now() at time zone 'Asia/Kolkata')::date - x, 'qr', 3 from unnest(array[0, 180, 181]) x;
select public.system_purge_closed_records();
select is((select string_agg(((now() at time zone 'Asia/Kolkata')::date - day)::text, ' ' order by day desc) from public.page_open_count where business_id = pg_temp.pg(1)), '0 180', 'daily page-open totals go after 180 days, not a day before');

-- ---------- What the host agreed to, where she can see it ----------
insert into public.host_agreement_acceptance (profile_id, version, locale) values ('a0000000-0000-0000-0000-00000002d001', 'launch-1', 'en');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d001');
select is((public.my_consents() -> 'host_agreement') ->> 'version', 'launch-1', '@critical the Host Agreement tick is listed, with its version');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d003');
select is(public.my_consents() -> 'host_agreement', 'null'::jsonb, 'not for someone who never ticked it');
reset role;

select * from finish();
rollback;
