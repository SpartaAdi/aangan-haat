-- S-RLS Part 2 · rls_merge_equivalence. Run: supabase test db (fresh database).
-- Proves, row by row, who can read what in the 11 tables whose two SELECT rules were merged into one
-- (attendance, batch, enrollment, enrollment_days, student, tiffin_notice, tiffin_plan, tiffin_subscriber,
--  catalog_item, menu_drop, menu_item). Seven people: the owner host, another host, a linked parent, another
-- parent, a tiffin subscriber, a plain resident, a logged-out visitor.
-- This file was committed BEFORE the merge migration and passed on main's two-rule policies; it must pass
-- unchanged after it. If a merged rule shows any person one row more or less, a line here fails.
begin;
create extension if not exists pgtap with schema extensions;
select plan(74);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000000e001', '919990033001', now(), 'authenticated', 'authenticated'),  -- H: owner host
  ('b0000000-0000-0000-0000-00000000e002', '919990033002', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-00000000e003', '919990033003', now(), 'authenticated', 'authenticated'),  -- P: linked parent (H's class)
  ('d0000000-0000-0000-0000-00000000e004', '919990033004', now(), 'authenticated', 'authenticated'),  -- P2: another parent (H2's class)
  ('e0000000-0000-0000-0000-00000000e005', '919990033005', now(), 'authenticated', 'authenticated'),  -- T: tiffin subscriber (H's kitchen)
  ('f0000000-0000-0000-0000-00000000e006', '919990033006', now(), 'authenticated', 'authenticated');  -- R: plain resident

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

-- Labels for every seeded row: the checks compare visible labels, so a failure names the row.
create temp table lbl (id uuid primary key, label text not null) on commit drop;
grant select on lbl to authenticated, anon;
create function pg_temp.seen(tbl text) returns text[] language plpgsql as $$
declare r text[];
begin
  execute format('select coalesce(array_agg(l.label order by l.label collate "C"), ''{}'') from public.%I x join lbl l on l.id = x.id', tbl) into r;
  return r;
end $$;
grant execute on function pg_temp.seen(text) to authenticated, anon;
-- Byte order on both sides, so a check compares sets, not the database's text sort.
create function pg_temp.srt(a text[]) returns text[] language sql immutable as $$
  select coalesce(array_agg(x order by x collate "C"), '{}') from unnest(a) x $$;
grant execute on function pg_temp.srt(text[]) to authenticated, anon;

-- ---------- Pages ----------
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id) values
  ('e1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000e001', 'class',   'dance',     'H Kathak',   'tower', (select id from public.tower where code = 'B2')),
  ('e1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000e001', 'food',    'snacks',    'H Kitchen',  'tower', (select id from public.tower where code = 'B2')),
  ('e1000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-00000000e001', 'service', 'tailoring', 'H Tailor',   'tower', (select id from public.tower where code = 'B2')),
  ('e1000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-00000000e002', 'class',   'art_craft', 'H2 Art',     'tower', (select id from public.tower where code = 'A1')),
  ('e1000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-00000000e002', 'food',    'snacks',    'H2 Kitchen', 'tower', (select id from public.tower where code = 'A1')),
  ('e1000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-00000000e002', 'service', 'tailoring', 'H2 Tailor',  'tower', (select id from public.tower where code = 'A1'));
-- H's three pages and H2's class are live; H2's kitchen and tailor stay draft (their items must stay hidden).
update public.business set bio = 'A page used only by this equivalence test.', timings_note = 'Mon–Fri', host_states_at = now(),
       fssai_no = case when type = 'food' then '12345678901234' end, fssai_status = case when type = 'food' then 'checked' else fssai_status end
 where id::text like 'e1000000-%';
update public.business set status = 'live', published_at = now()
 where id in ('e1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002',
              'e1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000004');

-- ---------- Classes ----------
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  ('e2000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'H batch',  '{1,3,5}', '16:00', '17:00', '5-7', 10, 1500, 'monthly'),
  ('e2000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000001', 'H empty',  '{2,4}',   '18:00', '19:00', '8-10', 10, 1500, 'monthly'),
  ('e2000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000004', 'H2 batch', '{1,3,5}', '16:00', '17:00', '5-7', 10, 1200, 'monthly');
insert into lbl values
  ('e2000000-0000-0000-0000-000000000001', 'batch_H'), ('e2000000-0000-0000-0000-000000000002', 'batch_H_empty'),
  ('e2000000-0000-0000-0000-000000000003', 'batch_H2');

insert into public.student (id, business_id, parent_profile_id, parent_name, parent_phone, child_first_name, age_band, consent_state) values
  ('e3000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-00000000e003', 'Neha',  '9990033003', 'Aarav', '5-7', 'parent_confirmed'),
  ('e3000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000001', null,                                   'Kiran', '9990033099', 'Kabir', '5-7', 'host_only'),
  ('e3000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-00000000e004', 'Meera', '9990033004', 'Riya',  '5-7', 'parent_confirmed');
insert into lbl values
  ('e3000000-0000-0000-0000-000000000001', 'student_P'), ('e3000000-0000-0000-0000-000000000002', 'student_H_unlinked'),
  ('e3000000-0000-0000-0000-000000000003', 'student_P2');

insert into public.enrollment (id, batch_id, student_id, status, joined_on) values
  ('e4000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000001', 'active', current_date - 30),
  ('e4000000-0000-0000-0000-000000000002', 'e2000000-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000002', 'active', current_date - 30),
  ('e4000000-0000-0000-0000-000000000003', 'e2000000-0000-0000-0000-000000000003', 'e3000000-0000-0000-0000-000000000003', 'active', current_date - 30);
insert into lbl values
  ('e4000000-0000-0000-0000-000000000001', 'enrol_P'), ('e4000000-0000-0000-0000-000000000002', 'enrol_H_unlinked'),
  ('e4000000-0000-0000-0000-000000000003', 'enrol_P2');

-- enrollment_days rows (whatever the enrolment trigger made, plus one explicit change each), labelled by enrolment.
insert into public.enrollment_days (enrollment_id, days, effective_from)
select e.id, '{1,3}', current_date - 10 from public.enrollment e where e.id::text like 'e4000000-%';
insert into lbl select d.id, 'days_' || l.label || '_' || row_number() over (partition by d.enrollment_id order by d.effective_from, d.id)
  from public.enrollment_days d join lbl l on l.id = d.enrollment_id;

insert into public.attendance (id, batch_id, enrollment_id, student_id, session_date, status) values
  ('e5000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 'e4000000-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000001', current_date - 7, 'present'),
  ('e5000000-0000-0000-0000-000000000002', 'e2000000-0000-0000-0000-000000000001', 'e4000000-0000-0000-0000-000000000002', 'e3000000-0000-0000-0000-000000000002', current_date - 7, 'absent'),
  ('e5000000-0000-0000-0000-000000000003', 'e2000000-0000-0000-0000-000000000003', 'e4000000-0000-0000-0000-000000000003', 'e3000000-0000-0000-0000-000000000003', current_date - 7, 'present');
insert into lbl values
  ('e5000000-0000-0000-0000-000000000001', 'att_P'), ('e5000000-0000-0000-0000-000000000002', 'att_H_unlinked'),
  ('e5000000-0000-0000-0000-000000000003', 'att_P2');

-- ---------- Food ----------
insert into public.menu_drop (id, business_id, name, order_by, ends_on, published_at, ended_at) values
  ('e6000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'Diwali live',  now() + interval '2 days', current_date + 5, now(), null),
  ('e6000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000002', 'Ended drop',   now() - interval '9 days', current_date - 5, now() - interval '10 days', now() - interval '4 days'),
  ('e6000000-0000-0000-0000-000000000004', 'e1000000-0000-0000-0000-000000000005', 'H2 draft page', now() + interval '2 days', current_date + 5, now(), null);
insert into lbl values
  ('e6000000-0000-0000-0000-000000000001', 'drop_H_live'),
  ('e6000000-0000-0000-0000-000000000003', 'drop_H_ended'), ('e6000000-0000-0000-0000-000000000004', 'drop_H2_draftpage');

insert into public.menu_item (id, business_id, name, price_paise, veg_mark, allergens, is_on) values
  ('e7000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'Thali',  12000, 'veg', '{milk}', true),
  ('e7000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', 'Ladoo',   9000, 'veg', '{milk}', false),
  ('e7000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000005', 'Samosa',  2000, 'veg', '{gluten}', true);
insert into lbl values
  ('e7000000-0000-0000-0000-000000000001', 'menu_H_on'), ('e7000000-0000-0000-0000-000000000002', 'menu_H_off'),
  ('e7000000-0000-0000-0000-000000000003', 'menu_H2_draftpage');

insert into public.tiffin_plan (id, business_id, name, days, price_paise) values
  ('e8000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'H lunch',  '{1,2,3,4,5}', 300000),
  ('e8000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', 'H dinner', '{1,2,3,4,5}', 300000),
  ('e8000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000005', 'H2 lunch', '{1,2,3,4,5}', 250000);
insert into lbl values
  ('e8000000-0000-0000-0000-000000000001', 'plan_H_T'), ('e8000000-0000-0000-0000-000000000002', 'plan_H_other'),
  ('e8000000-0000-0000-0000-000000000003', 'plan_H2');

insert into public.tiffin_subscriber (id, plan_id, business_id, first_name, tower_id, flat, start_on, linked_profile_id) values
  ('e9000000-0000-0000-0000-000000000001', 'e8000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'Tara',  (select id from public.tower where code = 'A3'), '101', current_date - 5, 'e0000000-0000-0000-0000-00000000e005'),
  ('e9000000-0000-0000-0000-000000000002', 'e8000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', 'Lata',  (select id from public.tower where code = 'A3'), '102', current_date - 5, null),
  ('e9000000-0000-0000-0000-000000000003', 'e8000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000005', 'Kavya', (select id from public.tower where code = 'A1'), '201', current_date - 5, null);
insert into lbl values
  ('e9000000-0000-0000-0000-000000000001', 'sub_T'), ('e9000000-0000-0000-0000-000000000002', 'sub_H_other'),
  ('e9000000-0000-0000-0000-000000000003', 'sub_H2');

insert into public.tiffin_notice (id, subscriber_id, business_id, kind, from_on, to_on) values
  ('ea000000-0000-0000-0000-000000000001', 'e9000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'skip', current_date + 1, current_date + 1),
  ('ea000000-0000-0000-0000-000000000002', 'e9000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', 'skip', current_date + 1, current_date + 1),
  ('ea000000-0000-0000-0000-000000000003', 'e9000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000005', 'skip', current_date + 1, current_date + 1);
insert into lbl values
  ('ea000000-0000-0000-0000-000000000001', 'notice_T'), ('ea000000-0000-0000-0000-000000000002', 'notice_H_other'),
  ('ea000000-0000-0000-0000-000000000003', 'notice_H2');

-- ---------- Services ----------
insert into public.catalog_item (id, business_id, kind, name, price_paise, is_on) values
  ('eb000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000003', 'service', 'Blouse',     50000, true),
  ('eb000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000003', 'service', 'Alteration', 20000, false),
  ('eb000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000006', 'service', 'Hem',        10000, true);
insert into lbl values
  ('eb000000-0000-0000-0000-000000000001', 'cat_H_on'), ('eb000000-0000-0000-0000-000000000002', 'cat_H_off'),
  ('eb000000-0000-0000-0000-000000000003', 'cat_H2_draftpage');

-- The seed itself: every table holds the rows above (so an empty result below means "hidden", not "missing").
select is(pg_temp.seen('batch'), pg_temp.srt('{batch_H,batch_H2,batch_H_empty}'), 'seed: batch');
select is(array_length(pg_temp.seen('enrollment_days'), 1) >= 6, true, 'seed: enrollment_days has rows for every enrolment');
select is(pg_temp.seen('menu_drop'), pg_temp.srt('{drop_H2_draftpage,drop_H_ended,drop_H_live}'), 'seed: menu_drop');

-- Expected visible labels per person and table. Built once as postgres, compared as each person.
create temp table want (who text, tbl text, labels text[]) on commit drop;
grant select on want to authenticated, anon;
create function pg_temp.days_of(enrols text[]) returns text[] language sql as $$
  select coalesce(array_agg(label order by label collate "C"), '{}') from lbl, unnest(enrols) e where label ~ ('^days_' || e || '_[0-9]+$')
$$;
insert into want values
  -- H: owner host sees all own class rows, own food rows, own items (on or off), all own drops (ended ones too).
  -- (Only one open drop per kitchen is allowed, so the owner-only drop case is the ended one.)
  ('H', 'batch', '{batch_H,batch_H_empty}'), ('H', 'student', '{student_H_unlinked,student_P}'),
  ('H', 'enrollment', '{enrol_H_unlinked,enrol_P}'), ('H', 'attendance', '{att_H_unlinked,att_P}'),
  ('H', 'tiffin_plan', '{plan_H_T,plan_H_other}'), ('H', 'tiffin_subscriber', '{sub_H_other,sub_T}'),
  ('H', 'tiffin_notice', '{notice_H_other,notice_T}'),
  ('H', 'menu_item', '{menu_H_off,menu_H_on}'), ('H', 'menu_drop', '{drop_H_ended,drop_H_live}'),
  ('H', 'catalog_item', '{cat_H_off,cat_H_on}'),
  -- H2: another host sees only own rows, plus the public items/drops of H's live pages.
  ('H2', 'batch', '{batch_H2}'), ('H2', 'student', '{student_P2}'), ('H2', 'enrollment', '{enrol_P2}'),
  ('H2', 'attendance', '{att_P2}'), ('H2', 'tiffin_plan', '{plan_H2}'), ('H2', 'tiffin_subscriber', '{sub_H2}'),
  ('H2', 'tiffin_notice', '{notice_H2}'),
  ('H2', 'menu_item', '{menu_H2_draftpage,menu_H_on}'), ('H2', 'menu_drop', '{drop_H2_draftpage,drop_H_live}'),
  ('H2', 'catalog_item', '{cat_H2_draftpage,cat_H_on}'),
  -- P: linked parent sees her child's rows and her child's batch; nothing about Kabir or Riya.
  ('P', 'batch', '{batch_H}'), ('P', 'student', '{student_P}'), ('P', 'enrollment', '{enrol_P}'),
  ('P', 'attendance', '{att_P}'), ('P', 'tiffin_plan', '{}'), ('P', 'tiffin_subscriber', '{}'), ('P', 'tiffin_notice', '{}'),
  ('P', 'menu_item', '{menu_H_on}'), ('P', 'menu_drop', '{drop_H_live}'), ('P', 'catalog_item', '{cat_H_on}'),
  -- P2: another parent (child in H2's class).
  ('P2', 'batch', '{batch_H2}'), ('P2', 'student', '{student_P2}'), ('P2', 'enrollment', '{enrol_P2}'),
  ('P2', 'attendance', '{att_P2}'), ('P2', 'tiffin_plan', '{}'), ('P2', 'tiffin_subscriber', '{}'), ('P2', 'tiffin_notice', '{}'),
  ('P2', 'menu_item', '{menu_H_on}'), ('P2', 'menu_drop', '{drop_H_live}'), ('P2', 'catalog_item', '{cat_H_on}'),
  -- T: tiffin subscriber sees own row, own plan, own notices; no class data.
  ('T', 'batch', '{}'), ('T', 'student', '{}'), ('T', 'enrollment', '{}'), ('T', 'attendance', '{}'),
  ('T', 'tiffin_plan', '{plan_H_T}'), ('T', 'tiffin_subscriber', '{sub_T}'), ('T', 'tiffin_notice', '{notice_T}'),
  ('T', 'menu_item', '{menu_H_on}'), ('T', 'menu_drop', '{drop_H_live}'), ('T', 'catalog_item', '{cat_H_on}'),
  -- R: plain resident sees only public items/drops of live pages.
  ('R', 'batch', '{}'), ('R', 'student', '{}'), ('R', 'enrollment', '{}'), ('R', 'attendance', '{}'),
  ('R', 'tiffin_plan', '{}'), ('R', 'tiffin_subscriber', '{}'), ('R', 'tiffin_notice', '{}'),
  ('R', 'menu_item', '{menu_H_on}'), ('R', 'menu_drop', '{drop_H_live}'), ('R', 'catalog_item', '{cat_H_on}'),
  -- anon: logged out, same public items/drops; the class and tiffin tables have no grant at all (checked below).
  ('anon', 'menu_item', '{menu_H_on}'), ('anon', 'menu_drop', '{drop_H_live}'), ('anon', 'catalog_item', '{cat_H_on}');
insert into want values
  ('H', 'enrollment_days', pg_temp.days_of('{enrol_P,enrol_H_unlinked}')),
  ('H2', 'enrollment_days', pg_temp.days_of('{enrol_P2}')),
  ('P', 'enrollment_days', pg_temp.days_of('{enrol_P}')),
  ('P2', 'enrollment_days', pg_temp.days_of('{enrol_P2}')),
  ('T', 'enrollment_days', '{}'), ('R', 'enrollment_days', '{}');

-- ---------- Signed-in people: 6 × 11 = 66 checks ----------
create temp table got (who text, tbl text, labels text[]) on commit drop;
grant insert, select on got to authenticated, anon;
create function pg_temp.look(who text, uid text) returns void language plpgsql as $$
declare t text;
begin
  perform pg_temp.as_user(uid);
  foreach t in array array['attendance', 'batch', 'enrollment', 'enrollment_days', 'student', 'tiffin_notice',
                           'tiffin_plan', 'tiffin_subscriber', 'catalog_item', 'menu_drop', 'menu_item'] loop
    insert into got values (who, t, pg_temp.seen(t));
  end loop;
end $$;
grant execute on function pg_temp.look(text, text) to authenticated, anon;

set local role authenticated;
select pg_temp.look('H',  'a0000000-0000-0000-0000-00000000e001');
select pg_temp.look('H2', 'b0000000-0000-0000-0000-00000000e002');
select pg_temp.look('P',  'c0000000-0000-0000-0000-00000000e003');
select pg_temp.look('P2', 'd0000000-0000-0000-0000-00000000e004');
select pg_temp.look('T',  'e0000000-0000-0000-0000-00000000e005');
select pg_temp.look('R',  'f0000000-0000-0000-0000-00000000e006');
reset role;

select is(g.labels, pg_temp.srt(w.labels), g.who || ' sees exactly these ' || g.tbl || ' rows')
  from got g join want w using (who, tbl) order by g.who, g.tbl;

-- ---------- Logged out: 3 readable tables + no grant on the other 8 ----------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(pg_temp.seen(w.tbl), pg_temp.srt(w.labels), 'logged-out sees exactly these ' || w.tbl || ' rows')
  from want w where w.who = 'anon' order by w.tbl;
reset role;
select ok(not exists (select 1 from information_schema.role_table_grants where grantee = 'anon'
                       and table_name in ('attendance', 'batch', 'enrollment', 'enrollment_days', 'student',
                                          'tiffin_notice', 'tiffin_plan', 'tiffin_subscriber')),
          'logged-out: no grant on the class or tiffin tables');

-- Every person × table pair was checked (guards against a missing expectation silently skipping a check).
select is((select count(*)::int from got g join want w using (who, tbl)), 66, '66 signed-in checks ran');

select * from finish();
rollback;
