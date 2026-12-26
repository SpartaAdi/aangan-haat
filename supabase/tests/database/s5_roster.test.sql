-- S5 · Batches + roster. Run: supabase test db
-- Proves: default deny (anon, other hosts, other parents); writes only through functions; the public page shows
-- batches + seats left only (no phone / name keys), never a negative number; capacity confirm; caps; discount maths
-- (same cases as src/lib/roster/discount.test.ts); invite links (hash only, peek reveals business + host first
-- name only, mismatch links nothing, 5 misses lock, single use, revoked, expired); parent sees + leaves only her
-- own rows; archive marks students left; 90-day purge keeps counts, writes audit_log; export writes audit_log.
begin;
create extension if not exists pgtap with schema extensions;
select plan(103);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000000000a', '919990000001', now(), 'authenticated', 'authenticated'),  -- H: class host
  ('b0000000-0000-0000-0000-00000000000b', '919990000002', now(), 'authenticated', 'authenticated'),  -- H2: another host
  ('c0000000-0000-0000-0000-00000000000c', '919999900011', now(), 'authenticated', 'authenticated'),  -- P: parent on the roster
  ('d0000000-0000-0000-0000-00000000000d', '919999900022', now(), 'authenticated', 'authenticated'),  -- Q: a non-matching number
  ('e0000000-0000-0000-0000-00000000000e', null, null, 'authenticated', 'authenticated');             -- G: no mobile (Google)
update public.profile set full_name = 'Priya Sharma' where id = 'a0000000-0000-0000-0000-00000000000a';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at)
values ('11111111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'class', 'dance', 'Priya''s Dance Class', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', 'Mon, Wed · 4:30 PM', now()),
       ('22222222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000000b', 'class', 'art_craft', 'Other Art Class', 'tower',
        (select id from public.tower where code = 'A1'), null, null, null),
       ('33333333-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-00000000000a', 'food', 'tiffin', 'Priya''s Tiffin', 'tower',
        (select id from public.tower where code = 'B2'), null, null, null);
update public.business set status = 'live', published_at = now() where id = '11111111-0000-0000-0000-000000000001';
insert into t select 'code', page_code from public.business where id = '11111111-0000-0000-0000-000000000001';

-- ---------- Shape ----------
select has_table('public', 'batch', 'batch exists');
select has_table('public', 'student', 'student exists');
select has_table('public', 'enrollment', 'enrollment exists');
select hasnt_column('public', 'enrollment', 'fee_override', 'no stored final fee (computed when read)');
select hasnt_column('public', 'student', 'photo', 'no child photo column');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.batch'::regclass, 'public.student'::regclass, 'public.enrollment'::regclass, 'public.roster_invite'::regclass)), 'RLS on for all four tables');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name in ('batch', 'student', 'enrollment', 'roster_invite')
                       and grantee in ('anon', 'authenticated') and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 'no direct write grants');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'roster_invite' and grantee in ('anon', 'authenticated')), 'roster_invite: no grants at all');

-- ---------- Host creates a batch ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into t select 'batch', public.batch_save('11111111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak · Mon Wed · 4:30","days":[3,1],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}')::text;
select is((select days from public.batch where id = (select v from t where k = 'batch')::uuid), array[1, 3], 'days stored sorted');
select throws_ok($$select public.batch_save('33333333-0000-0000-0000-000000000003', null, '{"name":"Lunch","days":[1],"start":"12:00","end":"13:00","age_band":"adults","capacity":5,"fee":100,"cycle":"monthly"}')$$,
  '22023', null, 'batches only for class pages');
select throws_ok($$select public.batch_save('11111111-0000-0000-0000-000000000001', null, '{"name":"B2-102 batch","days":[1],"start":"16:00","end":"17:00","age_band":"5-7","capacity":5,"fee":100,"cycle":"monthly"}')$$,
  '22023', null, 'a flat number in the name is refused');
select throws_ok($$select public.batch_save('11111111-0000-0000-0000-000000000001', null, '{"name":"Evening","days":[1],"start":"17:00","end":"16:00","age_band":"5-7","capacity":5,"fee":100,"cycle":"monthly"}')$$,
  '23514', null, 'end before start is refused');
select throws_ok($$select public.batch_save('11111111-0000-0000-0000-000000000001', null, '{"name":"Evening","days":[1],"start":"16:00","end":"17:00","age_band":"5-7","capacity":0,"fee":100,"cycle":"monthly"}')$$,
  '23514', null, 'capacity 0 is refused');
select throws_ok($$insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values ('11111111-0000-0000-0000-000000000001','x','{1}','16:00','17:00','5-7',5,100,'monthly')$$,
  '42501', null, 'no direct insert');

-- ---------- Adding students ----------
select is(public.roster_add((select v from t where k = 'batch')::uuid, '[
  {"phone":"9999900011","parent_name":"Neha"},
  {"phone":"9876500002"},
  {"phone":"9876500003","parent_name":"Sunita"},
  {"phone":"9876500004"},
  {"phone":"9876500005"},
  {"phone":"9876500006","parent_name":"Kavita"}]'::jsonb) ->> 'added', '6', 'paste: 6 added');
select is((select count(*)::int from public.student where business_id = '11111111-0000-0000-0000-000000000001'), 6, '6 students');
select is((select count(*)::int from public.student where business_id = '11111111-0000-0000-0000-000000000001' and consent_state = 'host_only'), 6, 'all host_only');
select is((select count(*)::int from public.student where parent_name is null and business_id = '11111111-0000-0000-0000-000000000001'), 3, 'pasted rows without a name are kept (name added later)');
select throws_ok(format($$select public.roster_add(%L, '[{"phone":"5876500007"}]')$$, (select v from t where k = 'batch')), '22023', null, 'a number starting 5 is refused');
select throws_ok(format($$select public.roster_add(%L, '[{"phone":"987650000"}]')$$, (select v from t where k = 'batch')), '22023', null, '9 digits is refused');
select throws_ok(format($$select public.roster_add(%L, '[{"phone":"9876500007","child_first_name":"Riya7"}]')$$, (select v from t where k = 'batch')), '22023', null, 'digits in a child name are refused');
select is(public.roster_add((select v from t where k = 'batch')::uuid, '[{"phone":"9876500002"}]'::jsonb, false) ->> 'ok', 'true',
  'one-by-one: a second child row for a known phone is allowed (sibling)');
select is((select count(*)::int from public.enrollment where batch_id = (select v from t where k = 'batch')::uuid), 7, '7 enrolled');
select is(public.roster_add((select v from t where k = 'batch')::uuid, '[{"phone":"9876500008","parent_name":"Meera","child_first_name":"Aarav","age_band":"5-7"}]'::jsonb) ->> 'added', '1', 'one by one with a child name');
select is(public.roster_add((select v from t where k = 'batch')::uuid, '[{"phone":"9876500008","child_first_name":"aarav"}]'::jsonb) ->> 'added', '0',
  'same phone + same child name → the same student, not added twice');

-- Capacity 10, 8 live now. Adding 3 needs a confirm.
select is(public.roster_add((select v from t where k = 'batch')::uuid, '[{"phone":"9876500011"},{"phone":"9876500012"},{"phone":"9876500013"}]'::jsonb) ->> 'problem', 'over',
  'over capacity without the confirm → refused');
select is((select count(*)::int from public.enrollment where batch_id = (select v from t where k = 'batch')::uuid), 8, '…and nothing was saved');
select is((select count(*)::int from public.student where business_id = '11111111-0000-0000-0000-000000000001'), 8, '…not even the student rows');
reset role;

-- ---------- Public page: seats left only ----------
set local role anon;
select is((select (public.public_page(v) -> 'batches' -> 0 ->> 'seats_left') from t where k = 'code'), '2', 'public: 2 seats left (10 − 8)');
select is((select (public.public_page(v) -> 'batches' -> 0 ->> 'full') from t where k = 'code'), 'false', 'public: not full');
select ok((select public.public_page(v)::text !~ '98765|99999|Neha|Sunita|Kavita|Meera|Aarav|parent_|child_|student' from t where k = 'code'), 'public page JSON has no phone, name or student keys');
select is((select array(select jsonb_object_keys(public.public_page(v) -> 'batches' -> 0) order by 1) from t where k = 'code'),
  array['age_band', 'age_band_to', 'cycle', 'day_times', 'days', 'end', 'fee', 'full', 'name', 'new_from', 'seats_left', 'start'], 'public batch keys: exactly these (S6d adds day_times: weekday class times; S10d adds age_band_to: the age range; R2b adds new_from: the Monday a new weekly time starts, Aditya 25 Dec 2026)');
select throws_ok('select * from public.batch', '42501', null, 'anon cannot read batch');
select throws_ok('select * from public.student', '42501', null, 'anon cannot read student');
select throws_ok('select * from public.enrollment', '42501', null, 'anon cannot read enrollment');
select throws_ok(format($$select public.roster_add(%L, '[{"phone":"9876500020"}]')$$, (select v from t where k = 'batch')), '42501', null, 'anon cannot add');
reset role;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select is(public.roster_add((select v from t where k = 'batch')::uuid, '[{"phone":"9876500011"},{"phone":"9876500012"},{"phone":"9876500013"}]'::jsonb, true) ->> 'live', '11',
  'with the confirm → 11 for 10 seats');
reset role;
set local role anon;
select is((select (public.public_page(v) -> 'batches' -> 0 ->> 'seats_left') from t where k = 'code'), '0', 'over capacity: 0 seats left, never negative');
select is((select (public.public_page(v) -> 'batches' -> 0 ->> 'full') from t where k = 'code'), 'true', 'over capacity: Full');
reset role;

-- ---------- Another host ----------
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.batch), 0, 'another host sees no batches');
select is((select count(*)::int from public.student), 0, 'another host sees no students');
select is((select count(*)::int from public.enrollment), 0, 'another host sees no enrollments');
select throws_ok(format($$select public.roster_add(%L, '[{"phone":"9876500020"}]')$$, (select v from t where k = 'batch')), '42501', null, 'another host cannot add to it');
select throws_ok(format($$select public.batch_save('11111111-0000-0000-0000-000000000001', %L, '{"name":"x","days":[1],"start":"16:00","end":"17:00","age_band":"5-7","capacity":5,"fee":1,"cycle":"monthly"}')$$, (select v from t where k = 'batch')),
  '42501', null, 'another host cannot edit it');
select throws_ok('select * from public.roster_export(''11111111-0000-0000-0000-000000000001'')', '42501', null, 'another host cannot export it');
select throws_ok(format($$select * from public.roster_invite_create(%L)$$, (select id from public.student limit 1)), '42501', null, 'another host cannot make an invite');

-- ---------- Discount (same cases as discount.test.ts) ----------
reset role;
select is(public.fee_after_discount(1500, 10, null), 1350, '₹1,500 − 10% = ₹1,350');
select is(public.fee_after_discount(1500, 15, null), 1275, '₹1,500 − 15% = ₹1,275');
select is(public.fee_after_discount(999, 5, null), 949, '₹999 − 5% = ₹949 (949.05 rounds down)');
select is(public.fee_after_discount(1250, 20, null), 1000, '₹1,250 − 20% = ₹1,000');
select is(public.fee_after_discount(1500, null, 200), 1300, '₹1,500 − ₹200 = ₹1,300');
select is(public.fee_after_discount(1500, null, null), 1500, 'no discount = fee');
select is(public.fee_after_discount(350, 5, null), 333, '₹350 − 5% = ₹332.5 → ₹333 (half up)');
insert into t select 'neha_e', e.id::text from public.enrollment e join public.student s on s.id = e.student_id where s.parent_phone = '9999900011';
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select lives_ok(format($$select public.enrollment_set_discount(%L, 10, null, 'sibling')$$, (select v from t where k = 'neha_e')), '10% sibling saved');
select is((select public.fee_after_discount(x.fee_amount, e.discount_pct, e.discount_off) from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = (select v from t where k = 'neha_e')::uuid), 1350, 'host reads ₹1,350');
select throws_ok(format($$select public.enrollment_set_discount(%L, 12, null, null)$$, (select v from t where k = 'neha_e')), '22023', null, '12% is not one of the chips');
select throws_ok(format($$select public.enrollment_set_discount(%L, null, 2000, null)$$, (select v from t where k = 'neha_e')), '22023', null, '₹ off above the fee is refused');
select throws_ok(format($$select public.enrollment_set_discount(%L, 10, 100, null)$$, (select v from t where k = 'neha_e')), '22023', null, 'not both kinds');

-- ---------- Invite: create, peek, mismatch, lock, match ----------
insert into t select 'neha_s', id::text from public.student where parent_phone = '9999900011';
insert into t select 'tok', token from public.roster_invite_create((select v from t where k = 'neha_s')::uuid);
reset role;
select ok((select count(*) = 1 from public.roster_invite where token_hash = private.token_hash((select v from t where k = 'tok'))), 'only the hash is stored…');
select ok(not exists (select 1 from public.roster_invite r where encode(r.token_hash, 'escape') like '%' || (select v from t where k = 'tok') || '%'), '…not the token');
set local role anon;
select is((select row(state, business_name, host_first_name)::text from public.roster_invite_peek((select v from t where k = 'tok'))), '(ok,"Priya''s Dance Class",Priya)',
  'peek before sign-in: business name + host first name only');
select is((select state from public.roster_invite_peek('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')), 'invalid', 'a made-up token: invalid');
select throws_ok(format($$select public.roster_invite_accept_v2(%L, 'child-5', 'en')$$, (select v from t where k = 'tok')), '42501', null, 'anon cannot accept');
reset role;

set local role authenticated;
select pg_temp.as_user('e0000000-0000-0000-0000-00000000000e');
select is(public.roster_invite_accept_v2((select v from t where k = 'tok'), 'child-5', 'en'), 'no_phone', 'no confirmed mobile → asked to add one');
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select is(public.roster_invite_accept_v2((select v from t where k = 'tok'), 'child-5', 'en'), 'mismatch', 'a different number → mismatch');
select is((select count(*)::int from public.student), 0, '…and links nothing (sees no rows)');
reset role;
select is((select parent_profile_id from public.student where id = (select v from t where k = 'neha_s')::uuid), null, 'row still unlinked');
select is((select consent_state from public.student where id = (select v from t where k = 'neha_s')::uuid), 'host_only', 'still host_only');

set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select is(public.roster_invite_accept_v2((select v from t where k = 'tok'), 'child-5', 'en'), 'linked', 'the matching number → linked');
select is((select consent_state from public.student where id = (select v from t where k = 'neha_s')::uuid), 'parent_confirmed', 'parent_confirmed');
select is((select count(*)::int from public.student), 1, 'parent sees only her own row');
select is((select count(*)::int from public.enrollment), 1, 'parent sees only her own enrollment');
select is((select count(*)::int from public.batch), 1, 'parent sees her child''s batch');
select is((select count(*)::int from public.my_classes()), 1, 'My activities: one class');
select is(public.roster_invite_accept_v2((select v from t where k = 'tok'), 'child-5', 'en'), 'used', 'the link is single use');
select is((select state from public.roster_invite_peek((select v from t where k = 'tok'))), 'mine', 'the parent who used it sees "confirmed" on reload');
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select is((select row(state, business_name)::text from public.roster_invite_peek((select v from t where k = 'tok'))), '(used,)', 'anyone else: used, no names');
set local role anon;
select is((select state from public.roster_invite_peek((select v from t where k = 'tok'))), 'used', 'logged out: used');
reset role;
select is((select n from public.audit_log where action = 'roster.parent_confirmed' order by id desc limit 1), 1, 'audit: parent confirmed, count only');

-- 5 misses lock a link
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into t select 'tok2', token from public.roster_invite_create((select id from public.student where parent_phone = '9876500003'));
select pg_temp.as_user('d0000000-0000-0000-0000-00000000000d');
select public.roster_invite_accept_v2((select v from t where k = 'tok2'), 'child-5', 'en') from generate_series(1, 5);
select is(public.roster_invite_accept_v2((select v from t where k = 'tok2'), 'child-5', 'en'), 'locked', '5 misses lock the link');
-- a new link kills the old one
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into t select 'tok3', token from public.roster_invite_create((select id from public.student where parent_phone = '9876500004'));
insert into t select 'tok4', token from public.roster_invite_create((select id from public.student where parent_phone = '9876500004'));
reset role;
set local role anon;
select is((select state from public.roster_invite_peek((select v from t where k = 'tok3'))), 'revoked', 'a new link revokes the old one');
reset role;
update public.roster_invite set expires_at = now() - interval '1 minute' where token_hash = private.token_hash((select v from t where k = 'tok4'));
set local role anon;
select is((select state from public.roster_invite_peek((select v from t where k = 'tok4'))), 'expired', 'expired link');
reset role;

-- ---------- Parent leaves ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-00000000000c');
select throws_ok(format($$select public.parent_leave(%L)$$, (select e.id from public.enrollment e join public.student s on s.id = e.student_id where s.parent_phone = '9876500005' limit 1)),
  '42501', null, 'a parent cannot remove someone else');
select lives_ok(format($$select public.parent_leave(%L)$$, (select v from t where k = 'neha_e')), '"Remove us" works');
reset role;
select is((select status from public.enrollment where id = (select v from t where k = 'neha_e')::uuid), 'left', 'status left');
select is((select left_on from public.enrollment where id = (select v from t where k = 'neha_e')::uuid), private.india_today(), 'left_on today');
set local role anon;
select is((select (public.public_page(v) -> 'batches' -> 0 ->> 'seats_left') from t where k = 'code'), '0', '11 → 10 live: still 0 seats left');
reset role;

-- ---------- Export ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.roster_export('11111111-0000-0000-0000-000000000001')), 11, 'export: every roster row (11)');
reset role;
select is((select n from public.audit_log where action = 'roster.exported' order by id desc limit 1), 11, 'audit: export with the row count');

-- ---------- Archive → left today → 90 days → purged; counts survive ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select is(public.batch_archive((select v from t where k = 'batch')::uuid), 10, 'archive: "10 students will be marked as left"');
reset role;
select is((select count(*)::int from public.enrollment where batch_id = (select v from t where k = 'batch')::uuid and status = 'left' and left_on = private.india_today()), 11, 'all 11 left today');
set local role anon;
select is((select jsonb_array_length(public.public_page(v) -> 'batches') from t where k = 'code'), 0, 'archived batch leaves the public page');
reset role;
set local role service_role;
select is(public.system_purge_left_students(), 0, 'nothing purged before 90 days');
reset role;
update public.enrollment set left_on = left_on - 90 where batch_id = (select v from t where k = 'batch')::uuid;
set local role authenticated;
select throws_ok('select public.system_purge_left_students()', '42501', null, 'a signed-in user cannot run the purge');
reset role;
set local role service_role;
select is(public.system_purge_left_students(), 11, '90 days later: 11 students purged');
reset role;
select is((select count(*)::int from public.student where business_id = '11111111-0000-0000-0000-000000000001'), 11, 'stubs kept: counts unchanged');
select is((select count(*)::int from public.enrollment where batch_id = (select v from t where k = 'batch')::uuid), 11, 'enrollments kept: counts unchanged');
select is((select count(*)::int from public.student where business_id = '11111111-0000-0000-0000-000000000001'
            and (parent_phone is not null or parent_name is not null or child_first_name is not null or parent_profile_id is not null)), 0,
  'no phone, parent name, child name or parent link left');
select is((select count(*)::int from public.roster_invite k join public.student s on s.id = k.student_id where s.business_id = '11111111-0000-0000-0000-000000000001'), 0, 'invite links deleted');
select is((select n from public.audit_log where action = 'roster.purged' order by id desc limit 1), 11, 'audit: one purge row with the count');

-- 300 cap counts only live rows: 10 stubs don't count.
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
insert into t select 'batch2', public.batch_save('11111111-0000-0000-0000-000000000001', null,
  '{"name":"Bollywood · Sat Sun · 10:00","days":[6,7],"start":"10:00","end":"11:00","age_band":"8-10","capacity":200,"fee":1200,"cycle":"monthly"}')::text;
reset role;
insert into public.student (business_id, parent_phone, age_band) select '11111111-0000-0000-0000-000000000001', '98' || lpad(g::text, 8, '0'), '8-10' from generate_series(1, 299) g;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000000a');
select is(public.roster_add((select v from t where k = 'batch2')::uuid, '[{"phone":"9123456789"}]'::jsonb) ->> 'ok', 'true', '299 live + 11 purged stubs: the 300th is allowed');
select is(public.roster_add((select v from t where k = 'batch2')::uuid, '[{"phone":"9123456780"}]'::jsonb) ->> 'problem', 'cap', 'the 301st is refused');
reset role;

-- ---------- Preview test tool: secret key only ----------
set local role authenticated;
select throws_ok($$select public.system_test_backdate_left('a0000000-0000-0000-0000-00000000000a')$$, '42501', null, 'test back-date: not callable by a signed-in user');
reset role;

select * from finish();
rollback;
