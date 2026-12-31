-- R4b part 2 · The neighbour test (docs/plans/redesign/TRY-IT.md): a fresh start before each person.
-- For the PREVIEW database only (aangan-preview), started by hand: GitHub → Actions → "Try it · fresh start".
-- 1. It stops unless this is that database: only there supabase/preview-seed.sql has made "sample-host-1". And it stops
--    where anybody ever signed in by mobile or Google: the preview has neither, the live app always has (every host
--    needs a mobile). Two signs that have nothing to do with each other (R5a).
-- 2. It empties every page, class, order, message and request, and removes the invented people.
-- 3. It makes them again: invented names, addresses at @example.invalid (nobody can sign in as them) and mobiles
--    that start with 61000; we never call or message them. No UPI ID, so nobody can pay anyone.
-- 4. The account that signed in last becomes "Meera Iyer": she teaches Kathak and is Tara's parent, so one phone can do
--    all six tasks without signing out. Nobody signed in yet: the pages are there, Meera isn't; it says so.
-- No consent record is made up: the database takes a parent's yes for a child only from the app itself, and that stays so.
-- Safe to run as often as you like. Class times are set around the moment it runs. All or nothing (R5a): if anything
-- goes wrong halfway, the database is as it was before, so the next press works.
\set ON_ERROR_STOP on
begin;

do $$
begin
  if not exists (select 1 from auth.users where email = 'sample-host-1@example.invalid') then
    raise exception 'This is not the preview database (sample-host-1 is missing). Nothing was changed.';
  end if;
  if (select count(*) from auth.users where email is null or email not like '%@example.invalid') > 20 then
    raise exception 'More than 20 real accounts: this does not look like the preview database. Nothing was changed.';
  end if;
  if exists (select 1 from auth.identities where provider <> 'email') then
    raise exception 'Somebody signed in here by mobile or Google: this is not the preview database. Nothing was changed.';
  end if;
end $$;

set local client_min_messages = warning; -- it would name fifty tables
truncate public.business, public.demand_request, public.help_request, public.grievance, public.idea, public.host_extra, private.rate_hit, private.updates_seen cascade;
set local client_min_messages = notice; -- from here on it speaks again: "Ready …" or "NOBODY HAS SIGNED IN YET …" (R5b: it stayed silent)
delete from auth.users where email like '%@example.invalid';

-- The four SAMPLE hosts of every preview.
\ir preview-seed.sql

do $$
declare
  me uuid;
  who uuid;
  biz uuid;
  bat uuid;
  stu uuid;
  enr uuid;
  p record;
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
  today date := now_ist::date;
  month1 date := date_trunc('month', now_ist)::date;
  first_day date := (date_trunc('month', now_ist) - interval '1 month')::date;
  -- The class a host marks began about 20 minutes ago; Tara's art class starts in an hour. Never past midnight.
  t0 timestamp := greatest(date_trunc('day', now_ist), least(date_trunc('hour', now_ist) + interval '5 min' * floor(extract(minute from now_ist) / 5) - interval '20 min', date_trunc('day', now_ist) + interval '22 hours'));
  hm text := 'HH24:MI';
  -- Beginners meets today, on Monday and on Thursday, so "no class on Monday" is one of the three days offered.
  days int[] := (select array_agg(distinct x order by x) from unnest(array[extract(isodow from now_ist)::int, 1, 4]) x);
begin
  -- Signed in and through the sign-up. Asking for a code already makes an account with a sign-in time, so the time alone
  -- says nothing (30 Dec 2026: an account whose code never worked would have become Meera).
  select u.id into me from auth.users u
   where u.email not like '%@example.invalid' and exists (select 1 from public.consent c where c.profile_id = u.id and c.purpose = 'terms_privacy' and c.granted)
   order by u.last_sign_in_at desc nulls last limit 1;

  create temp table person (n int, full_name text, tower text, id uuid) on commit drop;
  insert into person (n, full_name, tower) values
    (1, 'Priya Nair', 'A3'), (2, 'Asha Menon', 'B9'), (3, 'Sunita Rao', 'B14'),
    (11, 'Neha Gupta', 'B2'), (12, 'Ritu Shah', 'B4'), (13, 'Anita Das', 'B7'), (14, 'Kavita Jain', 'A2'), (15, 'Pooja Sethi', 'A5'),
    (16, 'Farah Khan', 'B11'), (17, 'Swati Bose', 'B16'), (18, 'Rekha Pillai', 'B20'), (19, 'Nidhi Arora', 'B22');
  for p in select * from person loop
    insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', format('try-%s@example.invalid', p.n), now(), now(), now())
    returning id into who;
    update person set id = who where n = p.n;
    update public.profile set full_name = p.full_name, tower_id = (select id from public.tower where code = p.tower), is_adult_declared = true,
           roles = case when p.n < 10 then '{resident,host}'::text[] else '{resident}'::text[] end
     where id = who;
    insert into public.consent (profile_id, purpose, granted, text_version, locale)
    select who, x, true, 'launch-1', 'en' from unnest('{adult_declaration,terms_privacy}'::text[]) x;
  end loop;

  -- Task 5: the page a neighbour sends. Address: /p/dance2
  insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states, host_states_at, status, published_at, page_code, offers_trial)
  values ((select id from person where n = 1), 'class', 'dance', 'Nritya Dance Class (sample)', 'tower', (select id from public.tower where code = 'A3'), '{5-7}',
          'Kathak for beginners in a small group. An invented page, for trying the app.', '{smoke_free,parents_watch}', now(), 'live', now(), 'dance2', true)
  returning id into biz;
  insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
  values (biz, 'Little dancers', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly');

  -- Task 6: tonight's food.
  insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states, host_states_at, status, published_at, fssai_no, fssai_status)
  values ((select id from person where n = 3), 'food', 'healthy_meals', 'Sunita''s Kitchen (sample)', 'tower', (select id from public.tower where code = 'B14'), '{everyone}',
          'Dal, sabzi and rotis, cooked at home. Dinner every evening, 7 to 9 PM. An invented page, for trying the app.', 'Dinner 7 to 9 PM', '{smoke_free}', now(), 'live', now(), '10000000000000', 'checked')
  returning id into biz;
  insert into public.food_declaration (business_id, accepted_by, text_version) values (biz, (select id from person where n = 3), 'food-1');
  insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens, sort) values
    (biz, 'Dal, sabzi and 4 rotis', 14000, 'plate', 'veg', '{milk,gluten}', 1), (biz, 'Rajma and rice', 13000, 'plate', 'veg', '{none}', 2), (biz, 'Paneer curry', 18000, 'bowl', 'veg', '{milk}', 3);

  -- Task 4: the art class Tara goes to.
  insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states, host_states_at, status, published_at)
  values ((select id from person where n = 2), 'class', 'art_craft', 'Rang Art Class (sample)', 'tower', (select id from public.tower where code = 'B9'), '{5-7}',
          'Drawing and colours in a small group. An invented page, for trying the app.', '{smoke_free}', now(), 'live', now())
  returning id into biz;
  insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
  values (biz, 'Art', '{1,2,3,4,5,6,7}', to_char(t0 + interval '80 min', hm), to_char(least(t0 + interval '140 min', date_trunc('day', t0) + interval '23 hours 55 min'), hm), '5-7', 10, 1200, 'monthly')
  returning id into bat;

  if me is null then
    raise notice 'NOBODY HAS SIGNED IN YET. Open the preview, sign in with your email up to Home, then run this again.';
    return;
  end if;

  update auth.users set phone = '916100000001', phone_confirmed_at = now() where id = me;
  update public.profile set full_name = 'Meera Iyer', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'unverified',
         is_adult_declared = true, roles = '{resident,host}', last_mode = 'host' where id = me;
  delete from public.consent where profile_id = me and purpose = 'child_data';
  insert into public.host_agreement_acceptance (profile_id, version, locale) values (me, private.host_agreement_version(), 'en') on conflict do nothing;

  insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
  values (biz, '6100000001', 'Meera Iyer', 'Tara', '5-7', me, 'parent_confirmed') returning id into stu;
  insert into public.enrollment (batch_id, student_id, joined_on, status) values (bat, stu, first_day, 'active') returning id into enr;
  insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method, marked_at)
  values (biz, enr, first_day, 1200, 1200, 'paid', 'upi', first_day + interval '4 days'), (biz, enr, month1, 1200, 1200, 'paid', 'upi', greatest(month1 + interval '2 days', now() - interval '1 hour'));

  -- Tasks 1 to 3: Meera's own class, 12 children; 9 parents use the app.
  insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states, host_states_at, status, published_at, offers_trial)
  values (me, 'class', 'dance', 'Meera''s Kathak (sample)', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
          'Kathak for beginners, small groups. An invented page, for trying the app.', '{smoke_free}', now(), 'live', now(), true)
  returning id into biz;
  insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
  values (biz, 'Beginners', days, to_char(t0, hm), to_char(t0 + interval '60 min', hm), '5-7', 14, 1500, 'monthly')
  returning id into bat;
  for p in
    select * from (values (1, 'Kiara', 11, true), (2, 'Diya', 12, true), (3, 'Riya', 13, false), (4, 'Aarav', 14, true), (5, 'Kabir', 15, false), (6, 'Myra', 16, true),
      (7, 'Ishaan', 17, true), (8, 'Saanvi', 18, true), (9, 'Vihaan', 19, true), (10, 'Zoya', null, false), (11, 'Advik', null, true), (12, 'Anaya', null, true)) v(n, child, parent, paid)
  loop
    insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
    values (biz, (6100000010 + p.n)::text, coalesce((select full_name from person where n = p.parent), (array['Nazia Ali', 'Divya Nair', 'Ritu Gupta'])[p.n - 9]), p.child, '5-7',
            (select id from person where n = p.parent), case when p.parent is null then 'host_only' else 'parent_confirmed' end)
    returning id into stu;
    insert into public.enrollment (batch_id, student_id, joined_on, status) values (bat, stu, first_day, 'active') returning id into enr;
    insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method, marked_by, marked_at)
    values (biz, enr, first_day, 1500, 1500, 'paid', 'upi', me, first_day + interval '4 days'),
           (biz, enr, month1, 1500, 1500, case when p.paid then 'paid' else 'due' end, case when p.paid then 'cash' end, case when p.paid then me end, case when p.paid then greatest(month1 + interval '2 days', now() - interval '1 hour') end);
    -- The classes of the last three weeks were marked.
    insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by, marked_at)
    select bat, enr, stu, today - d, case when (d + 3 * p.n) % 11 = 0 then 'absent' else 'present' end, me, (today - d) + time '19:00' from generate_series(1, 21) d
     where extract(isodow from today - d)::int = any(days) and today - d >= first_day;
    if p.child = 'Diya' then
      insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason, created_by)
      values (biz, bat, enr, stu, 'absent', today, today, 'sick', (select id from person where n = p.parent));
    end if;
  end loop;
  raise notice 'Ready. Beginners today %, Art today %.', to_char(t0, hm), to_char(t0 + interval '80 min', hm);
end $$;

commit;
