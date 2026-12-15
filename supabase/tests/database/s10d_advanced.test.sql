-- S10d Part E · Advanced features switch. Run: supabase test db (fresh database).
-- Proves: profile_feature has RLS, owner-only read, no direct writes; logged-out can't read or call; a new host has
-- every tool Off; a host who already used a tool has it On (no one loses anything); her own choice wins; another
-- person never sees or changes her switches; Off deletes nothing; the Today nudge needs 28+ days AND 8+ marked days
-- and stops once dismissed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000d0e01', '919990010101', now(), 'authenticated', 'authenticated'),  -- H: new host
  ('b0000000-0000-0000-0000-0000000d0e02', '919990010102', now(), 'authenticated', 'authenticated');  -- U: host who used tools

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio)
values ('10d11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000d0e01', 'class', 'dance', 'New Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children.'),
       ('10d22222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000d0e02', 'class', 'art_craft', 'Old Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing for children.');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('10d33333-0000-0000-0000-000000000003', '10d11111-0000-0000-0000-000000000001', 'Kathak', '{1,3}', '16:00', '17:00', '5-7', 10, 1500, 'monthly'),
       ('10d44444-0000-0000-0000-000000000004', '10d22222-0000-0000-0000-000000000002', 'Art', '{2}', '16:00', '17:00', '5-7', 10, 300, 'per_session');
insert into public.page_open_count (business_id, source, n) values ('10d22222-0000-0000-0000-000000000002', 'qr', 3);

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = 'public.profile_feature'::regclass), 'RLS on profile_feature');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'profile_feature'
                       and grantee = 'anon'), 'no grants on profile_feature for logged-out');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'profile_feature'
                       and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE')), 'no direct writes for signed-in');
select ok(not has_function_privilege('anon', 'public.features_mine()', 'execute'), 'logged-out can''t read switches');
select ok(not has_function_privilege('anon', 'public.feature_set(text, boolean)', 'execute'), 'logged-out can''t set switches');

-- ---------- Defaults ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0e01');
select is(public.features_mine(), '{"discounts":false,"fee_types":false,"poster":false,"nudge":false}'::jsonb, 'new host: every tool Off, no nudge');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000d0e02');
select is(public.features_mine() ->> 'fee_types', 'true', 'used per-class fees → fee types On');
select is(public.features_mine() ->> 'poster', 'true', 'poster scans → poster On');
select is(public.features_mine() ->> 'discounts', 'false', 'never gave a discount → discounts Off');

-- ---------- Own choice wins; another person can't see or change it ----------
select lives_ok($$ select public.feature_set('fee_types', false) $$, 'U turns fee types Off');
select is(public.features_mine() ->> 'fee_types', 'false', 'her Off wins over "used"');
reset role;
select is((select fee_cycle from public.batch where id = '10d44444-0000-0000-0000-000000000004'), 'per_session', 'Off deletes nothing: the batch keeps its fee type');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0e01');
select is((select count(*)::int from public.profile_feature), 0, 'H sees none of U''s switches');
select throws_ok($$ insert into public.profile_feature (profile_id, feature, enabled) values ('a0000000-0000-0000-0000-0000000d0e01', 'poster', true) $$,
                 '42501', null, 'no direct insert');
select throws_ok($$ select public.feature_set('crm', true) $$, '22023', 'bad feature', 'only known tools');
select lives_ok($$ select public.feature_set('discounts', true) $$, 'H turns discounts On');
select is(public.features_mine() ->> 'discounts', 'true', 'H: discounts On');
select is((select count(*)::int from public.profile_feature), 1, 'H reads her own row only');
reset role;
select is((select enabled from public.profile_feature where profile_id = 'b0000000-0000-0000-0000-0000000d0e02' and feature = 'discounts'), null,
          'H''s choice never touched U');

-- ---------- Nudge: 28+ days AND 8+ marked days ----------
update public.business set created_at = now() - interval '30 days' where id = '10d11111-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0e01');
select is(public.features_mine() ->> 'nudge', 'false', '30 days but no marked days → no nudge');
reset role;
insert into public.student (id, business_id, parent_phone, child_first_name, age_band)
values ('10d55555-0000-0000-0000-000000000005', '10d11111-0000-0000-0000-000000000001', '9876500111', 'Aarav', '5-7');
insert into public.enrollment (id, batch_id, student_id, status, joined_on)
values ('10d66666-0000-0000-0000-000000000006', '10d33333-0000-0000-0000-000000000003', '10d55555-0000-0000-0000-000000000005', 'active', current_date - 40);
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
select '10d33333-0000-0000-0000-000000000003', '10d66666-0000-0000-0000-000000000006', '10d55555-0000-0000-0000-000000000005', current_date - g, 'present'
  from generate_series(1, 8) g;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000d0e01');
select is(public.features_mine() ->> 'nudge', 'true', '30 days + 8 marked days → nudge');
select lives_ok($$ select public.feature_set('nudge', true) $$, 'H dismisses the nudge');
select is(public.features_mine() ->> 'nudge', 'false', 'dismissed → never again');
reset role;

select * from finish();
rollback;
