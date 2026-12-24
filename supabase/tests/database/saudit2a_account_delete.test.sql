-- S-AUDIT 2a · Deleting an account: a parent, a tiffin customer and a host leave, and every table is searched for them.
-- What is left must be exactly what the delete screen names (messages › myData.deleteStays*): ids in the admin log, what
-- a host typed that the person never confirmed, and a report without its sender. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002d001', '919990002301', now(), 'authenticated', 'authenticated'),  -- class + food host
  ('a0000000-0000-0000-0000-00000002d002', '919990002302', now(), 'authenticated', 'authenticated'),  -- parent
  ('a0000000-0000-0000-0000-00000002d003', '919990002303', now(), 'authenticated', 'authenticated'),  -- tiffin customer
  ('a0000000-0000-0000-0000-00000002d004', '919990002304', now(), 'authenticated', 'authenticated');  -- another resident
update public.profile set full_name = 'Zhema Zhost', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-00000002d001';
update public.profile set full_name = 'Zpooja Zparent' where id = 'a0000000-0000-0000-0000-00000002d002';
update public.profile set full_name = 'Ztanmay Zcustomer' where id = 'a0000000-0000-0000-0000-00000002d003';
update public.profile set full_name = 'Other Om' where id = 'a0000000-0000-0000-0000-00000002d004';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2ad00000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.as_user(text), pg_temp.pg(int) to authenticated, anon;

-- Every table that holds this text anywhere in a row, as 'schema.table' (rows).
create function pg_temp.found(p text) returns text language plpgsql as $$
declare
  r record;
  n int;
  out_ text := '';
begin
  for r in select t.table_schema s, t.table_name t from information_schema.tables t
            where t.table_type = 'BASE TABLE' and t.table_schema in ('public', 'private', 'auth', 'storage') order by 1, 2 loop
    begin
      execute format('select count(*) from %I.%I x where x::text ilike %L', r.s, r.t, '%' || p || '%') into n;
    exception when insufficient_privilege then n := 0;
    end;
    if n > 0 then out_ := out_ || r.s || '.' || r.t || ' ' || n || ', '; end if;
  end loop;
  return rtrim(out_, ', ');
end $$;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, status, published_at, host_states_at, timings_note, fssai_no, fssai_status) values
  (pg_temp.pg(1), 'a0000000-0000-0000-0000-00000002d001', 'class', 'dance', 'Zhema Kathak', 'tower', (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'live', now(), now(), 'Weekdays', null, 'none'),
  (pg_temp.pg(2), 'a0000000-0000-0000-0000-00000002d001', 'food', 'tiffin', 'Zhema Kitchen', 'tower', (select id from public.tower where code = 'B2'), 'Home food, every weekday.', 'live', now(), now(), 'Weekdays', '20826005001234', 'checked'),
  (pg_temp.pg(3), 'a0000000-0000-0000-0000-00000002d001', 'service', 'tailoring', 'Zhema Stitch', 'tower', (select id from public.tower where code = 'B2'), 'Blouses and falls, every week.', 'live', now(), now(), 'Weekdays', null, 'none'),
  (pg_temp.pg(4), 'a0000000-0000-0000-0000-00000002d004', 'class', 'art_craft', 'Om Art', 'tower', (select id from public.tower where code = 'A1'), 'Art for children, every week.', 'live', now(), now(), 'Weekdays', null, 'none');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  (pg_temp.pg(11), pg_temp.pg(1), 'Juniors', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly');

-- The parent: one child they confirmed (attendance, a fee, a level, a tag, an alert, a rating …), one the host typed and
-- they never confirmed, and one row of every other kind the app keeps.
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state) values
  (pg_temp.pg(21), pg_temp.pg(1), '9990002302', 'Zpooja', 'Zaarav', '5-7', 'a0000000-0000-0000-0000-00000002d002', 'parent_confirmed'),
  (pg_temp.pg(22), pg_temp.pg(1), '9990002302', 'Zpooja', 'Ztyped', '5-7', null, 'host_only');
insert into public.enrollment (id, batch_id, student_id, joined_on, status) values
  (pg_temp.pg(31), pg_temp.pg(11), pg_temp.pg(21), private.india_today() - 40, 'active'),
  (pg_temp.pg(32), pg_temp.pg(11), pg_temp.pg(22), private.india_today() - 40, 'active');
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values
  (pg_temp.pg(11), pg_temp.pg(31), pg_temp.pg(21), private.india_today() - 3, 'present');
insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method, marked_at) values
  (pg_temp.pg(1), pg_temp.pg(31), date_trunc('month', private.india_today() - 35)::date, 1500, 1500, 'paid', 'upi', now() - interval '20 days');
insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('a0000000-0000-0000-0000-00000002d002', 'terms_privacy', true, 'launch-1', 'en');
insert into public.family_tag (student_id, tag) select pg_temp.pg(21), (regexp_match(pg_get_constraintdef(c.oid), '''([a-z_]+)'''))[1]
  from pg_constraint c where c.conrelid = 'public.family_tag'::regclass and pg_get_constraintdef(c.oid) like '%tag%ARRAY%' limit 1;
insert into public.batch_level (id, batch_id, sort, name) values (pg_temp.pg(41), pg_temp.pg(11), 1, 'Beginner');
insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) values (pg_temp.pg(31), 'a0000000-0000-0000-0000-00000002d002', 'child-3', 'en');
insert into public.student_level (enrollment_id, level_id, reached_on) values (pg_temp.pg(31), pg_temp.pg(41), private.india_today());
insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status)
  values (pg_temp.pg(1), pg_temp.pg(11), private.india_today() + 2, '17:00', '18:00', 'a0000000-0000-0000-0000-00000002d002', false, 'Zaarav', '5-7', md5('x'), 'requested');
insert into public.waitlist_entry (business_id, batch_id, profile_id, for_self, child_first_name, age_band, child_key)
  values (pg_temp.pg(1), pg_temp.pg(11), 'a0000000-0000-0000-0000-00000002d002', false, 'Zsecond', '5-7', md5('y'));
insert into public.saved_listing (profile_id, business_id) values ('a0000000-0000-0000-0000-00000002d002', pg_temp.pg(1));
insert into public.demand_request (profile_id, text, term) values ('a0000000-0000-0000-0000-00000002d002', 'Zpooja asks for chess', 'chess');
insert into public.grievance (profile_id, category, body) values ('a0000000-0000-0000-0000-00000002d002', 'other', 'Zpooja complaint text');
insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
  values ('a0000000-0000-0000-0000-00000002d002', 'https://push.example.com/zpooja', repeat('k', 87), repeat('a', 22), 'https://aanganhaat.com');
insert into public.page_report (business_id, page_name, reporter_id, reason, note, respond_by)
  values (pg_temp.pg(4), 'Om Art', 'a0000000-0000-0000-0000-00000002d002', 'other', 'The timings are wrong', now() + interval '1 day');

-- The tiffin customer: a row they confirmed (with an unpaid month and a skip) and one, on the same list, they never did.
insert into public.tiffin_plan (id, business_id, name, meals_per_day, days, price_paise) values (pg_temp.pg(51), pg_temp.pg(2), 'Lunch', 1, '{1,2,3,4,5,6,7}', 300000);
insert into public.tiffin_subscriber (id, plan_id, business_id, first_name, tower_id, flat, start_on, linked_profile_id) values
  (pg_temp.pg(61), pg_temp.pg(51), pg_temp.pg(2), 'Ztanmay', (select id from public.tower where code = 'B7'), '1902', private.india_today() - 40, 'a0000000-0000-0000-0000-00000002d003'),
  (pg_temp.pg(62), pg_temp.pg(51), pg_temp.pg(2), 'Zunconfirmed', (select id from public.tower where code = 'B7'), '1903', private.india_today() - 40, null),
  (pg_temp.pg(63), pg_temp.pg(51), pg_temp.pg(2), 'Ztanmay later', (select id from public.tower where code = 'B7'), '1902', private.india_today() + 5, 'a0000000-0000-0000-0000-00000002d003');
insert into public.tiffin_due (id, subscriber_id, business_id, month, amount_paise) values
  (pg_temp.pg(71), pg_temp.pg(61), pg_temp.pg(2), date_trunc('month', private.india_today())::date, 300000);
insert into public.tiffin_notice (subscriber_id, business_id, kind, from_on, to_on, created_by, by_seller) values
  (pg_temp.pg(61), pg_temp.pg(2), 'skip', private.india_today() + 1, private.india_today() + 1, 'a0000000-0000-0000-0000-00000002d003', false);
-- What the seller typed for an order and a job: nobody confirms these.
insert into public.food_order (business_id, customer_name, tower_id, customer_flat, pickup_on) values (pg_temp.pg(2), 'Ztanmay order', (select id from public.tower where code = 'B7'), '1902', private.india_today());
insert into public.catalog_job (business_id, customer_name, tower_id, customer_flat, job_on) values (pg_temp.pg(3), 'Zpooja job', (select id from public.tower where code = 'B7'), '1902', private.india_today());

-- ---------- they ask, 7 days pass, the nightly job runs ----------
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d002');
select isnt(public.account_delete_request(), null, 'the parent asks');
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d003');
select isnt(public.account_delete_request(), null, 'the tiffin customer asks');
select is((select first_name from public.tiffin_subscriber where id = pg_temp.pg(61)), 'Ztanmay', 'during the 7 days the seller still sees the customer');
update public.account_deletion set requested_at = now() - interval '8 days', due_at = now() - interval '1 minute' where profile_id::text like 'a0000000-0000-0000-0000-00000002d0%';
select is((select count(*)::int from public.system_account_delete_due() where profile_id::text like 'a0000000-0000-0000-0000-00000002d0%'), 2, 'both are due');
delete from auth.users where id in ('a0000000-0000-0000-0000-00000002d002', 'a0000000-0000-0000-0000-00000002d003');

-- ---------- the parent ----------
select is(regexp_replace(pg_temp.found('a0000000-0000-0000-0000-00000002d002'), '\d+$', 'n'), 'public.audit_log n', 'the parent''s id: only in the admin log');
select is(pg_temp.found('9990002302'), 'public.student 1', 'the parent''s number: only on the row the host typed and they never confirmed');
select is(pg_temp.found('Zpooja'), 'public.catalog_job 1, public.student 1', 'the parent''s name: that row, and a job the host typed');
select is(pg_temp.found('Zaarav'), '', 'the confirmed child''s name: nowhere');
select is(pg_temp.found('Zsecond'), '', 'the child on the waitlist: nowhere');
select is(pg_temp.found('Ztyped'), 'public.student 1', 'the child the host typed: only that row');
select is((select reporter_id from public.page_report where page_name = 'Om Art'), null, 'a report stays, without who sent it');
select is((select count(*)::int from public.due where enrollment_id = pg_temp.pg(31)), 1, 'the host keeps the fee amount and paid date');

-- ---------- the tiffin customer ----------
select is(regexp_replace(pg_temp.found('a0000000-0000-0000-0000-00000002d003'), '\d+$', 'n'), 'public.audit_log n', 'the customer''s id: only in the admin log');
select is(pg_temp.found('9990002303'), '', 'the customer''s number: nowhere');
select is(pg_temp.found('Ztanmay'), 'public.food_order 1', 'the customer''s name: only on an order the seller typed');
select is((select count(*)::int from public.tiffin_subscriber where flat = '1902'), 0, 'the confirmed flat is gone from the tiffin list');
select is((select tower_id from public.tiffin_subscriber where id = pg_temp.pg(61)), null, 'and the tower');
select is((select count(*)::int from public.tiffin_notice where subscriber_id = pg_temp.pg(61)), 0, 'and the skips');
select is((select count(*)::int from public.tiffin_subscriber where id = pg_temp.pg(63)), 0, 'a row with no money on it goes completely');
select is((select amount_paise from public.tiffin_due where id = pg_temp.pg(71)), 300000, 'the seller keeps the amount');
select is((select first_name || ' ' || flat from public.tiffin_subscriber where id = pg_temp.pg(62)), 'Zunconfirmed 1903', 'a row nobody confirmed is the seller''s own note and stays');

-- ---------- what the seller sees ----------
select pg_temp.as_user('a0000000-0000-0000-0000-00000002d001');
set local role authenticated;
select is((select jsonb_path_query_array(public.tiffin_roster(pg_temp.pg(2)), '$.subs[*].name')::text), '["Zunconfirmed"]', 'the list shows only the other customer');
select is((select count(*)::int from jsonb_array_elements(public.tiffin_dues(pg_temp.pg(2))) d where d ->> 'id' = pg_temp.pg(71)::text and d -> 'name' = 'null'::jsonb and d -> 'tower' = 'null'::jsonb), 1, 'the unpaid month stays on Payments, without a name');
select is((select (public.food_day(pg_temp.pg(2), private_today.d) -> 'tiffin' -> 0 ->> 'count')::int from (select (now() at time zone 'Asia/Kolkata')::date d) private_today), 1, 'today''s cooking counts only the other customer');
select throws_ok(format('select public.tiffin_sub_save(%L, %L, %L, ''Someone'', ''B7'', null, current_date, null)', pg_temp.pg(2), pg_temp.pg(61), pg_temp.pg(51)), '42501', null, 'a cleared row can''t be written on again');
select throws_ok(format('select public.tiffin_invite_create(%L)', pg_temp.pg(61)), '42501', null, 'or shared again');
select throws_ok(format('select public.tiffin_notice_add(%L, ''skip'', current_date + 3, null)', pg_temp.pg(61)), '42501', null, 'or paused');
reset role;

-- ---------- the host ----------
select isnt(public.account_delete_request(), null, 'the host asks');
update public.account_deletion set requested_at = now() - interval '8 days', due_at = now() - interval '1 minute' where profile_id = 'a0000000-0000-0000-0000-00000002d001';
select is((select count(*)::int from public.system_account_delete_due() where profile_id = 'a0000000-0000-0000-0000-00000002d001'), 1, 'the host is due');
insert into public.page_report (business_id, page_name, reporter_id, reason, note, respond_by)
  values (pg_temp.pg(1), 'Zhema Kathak', 'a0000000-0000-0000-0000-00000002d004', 'other', 'The timings are wrong', now() + interval '1 day');
delete from auth.users where id = 'a0000000-0000-0000-0000-00000002d001';
select is(regexp_replace(pg_temp.found('a0000000-0000-0000-0000-00000002d001'), '\d+$', 'n'), 'public.audit_log n', 'the host''s id: only in the admin log');
select is(pg_temp.found('Zhema'), 'public.page_report 1', 'the host''s names: only on a report about the page');
select is(pg_temp.found('9990002301') || pg_temp.found('Ztyped') || pg_temp.found('Zunconfirmed') || pg_temp.found('Zpooja') || pg_temp.found('Ztanmay'), '', 'the host''s number and everything typed on the lists: nowhere');
select is((select count(*)::int from public.due where business_id = pg_temp.pg(1)) + (select count(*)::int from public.tiffin_due where business_id = pg_temp.pg(2)), 0, 'the money records go with the pages');

select * from finish();
rollback;
