-- S9 Part B · ideas library, kits, Trending. Run: supabase test db (fresh database).
-- Proves: idea has RLS, no grants; the 10 seeded items are drafts; guests and residents can't read drafts (list or
-- one item); only an admin (aal2 + fresh TOTP) can list, publish, unpublish and edit, and each change writes audit_log;
-- once published, guests and residents see the item; edits are shape-checked; trending_week: hidden below 4 live
-- pages in a category, ≤ 3 ids, only growth over last week, never a paused page, no numbers in the answer.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000009c1', '919990000971', now(), 'authenticated', 'authenticated'),  -- R: resident
  ('a0000000-0000-0000-0000-0000000009c2', '919990000972', now(), 'authenticated', 'authenticated'),  -- A: admin
  ('a0000000-0000-0000-0000-0000000009c3', '919990000973', now(), 'authenticated', 'authenticated');  -- H: host
select private.grant_admin_by_phone('919990000972');

create function pg_temp.as_user(uid text, aal text, totp_age_s int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', uid, 'role', 'authenticated', 'aal', aal,
    'amr', case when totp_age_s is null then '[{"method":"otp","timestamp":1}]'::json
                else json_build_array(json_build_object('method', 'otp', 'timestamp', 1),
                                      json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - totp_age_s)) end)::text, true);
end $$;
grant execute on function pg_temp.as_user(text, text, int) to authenticated, anon;

-- ---------- Table ----------
select ok((select relrowsecurity from pg_class where oid = 'public.idea'::regclass), 'idea has RLS on');
select ok(not has_table_privilege('anon', 'public.idea', 'select'), 'guests have no direct access to idea');
select ok(not has_table_privilege('authenticated', 'public.idea', 'select'), 'residents have no direct access to idea');
select is((select count(*)::int from public.idea where status = 'draft'), 10, 'the 10 seeded items start as drafts');
select is((select count(*)::int from public.idea where kind = 'idea'), 6, '6 business ideas seeded');
select is((select count(*)::int from public.idea where kind = 'kit'), 4, '4 kits seeded');

-- ---------- Drafts stay hidden ----------
set local role anon;
select is(public.ideas_published(), '[]'::jsonb, 'a guest sees no draft in the list');
select is(public.idea_get('kit-art-jam'), null, 'a guest can''t open a draft');
select throws_ok($$ select public.admin_ideas() $$, '42501', null, 'a guest can''t list ideas as admin');
reset role;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c1', 'aal1', null);
select is(public.ideas_published(), '[]'::jsonb, 'a resident sees no draft in the list');
select is(public.idea_get('kit-art-jam'), null, 'a resident can''t open a draft');
select throws_ok($$ select public.admin_idea_status('kit-art-jam', true) $$, '42501', null, 'a resident can''t publish');
select throws_ok($$ select public.admin_idea_save('kit-art-jam', 'Hacked', 'Hacked summary', '{}'::jsonb) $$, '42501', null, 'a resident can''t edit');
-- An admin without a fresh TOTP code is not an admin here.
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c2', 'aal1', null);
select throws_ok($$ select public.admin_idea_status('kit-art-jam', true) $$, '42501', null, 'admin role without the TOTP step can''t publish');

-- ---------- Admin ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c2', 'aal2', 60);
select is(jsonb_array_length(public.admin_ideas()), 10, 'an admin lists all 10 items, drafts included');
select is(public.idea_get('kit-art-jam') ->> 'status', 'draft', 'an admin can preview a draft');
select lives_ok($$ select public.admin_idea_status('kit-art-jam', true) $$, 'an admin publishes a kit');
select lives_ok($$ select public.admin_idea_status('kit-art-jam', true) $$, 'publishing twice is harmless');
reset role;
select is((select count(*)::int from public.audit_log where action = 'idea.published' and target = 'idea:' || (select id from public.idea where slug = 'kit-art-jam')), 1,
          'publishing writes audit_log once');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c2', 'aal2', 60);
select throws_ok($$ select public.admin_idea_save('kit-art-jam', 'Art jam', 'Paint', '{"price": "₹500"}'::jsonb) $$, '22023', null,
                 'an edit can''t add an unknown field');
select throws_ok($$ select public.admin_idea_save('kit-art-jam', 'Art jam', 'Paint', jsonb_build_object('run', jsonb_build_array(repeat('x', 201)))) $$,
                 '22023', null, 'an edit can''t add an overlong line');
select lives_ok($$ select public.admin_idea_save('kit-art-jam', 'Art jam afternoon', 'A relaxed painting afternoon.',
                    public.idea_get('kit-art-jam') -> 'body') $$, 'an admin edits the words');
reset role;
select is((select count(*)::int from public.audit_log where action = 'idea.edited' and target = 'idea:' || (select id from public.idea where slug = 'kit-art-jam')), 1, 'editing writes audit_log');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c2', 'aal2', 60);

-- ---------- Published → visible ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c1', 'aal1', null);
select is((select jsonb_agg(x ->> 'slug') from jsonb_array_elements(public.ideas_published()) x), '["kit-art-jam"]'::jsonb,
          'a resident now sees only the published kit');
select is(public.idea_get('kit-art-jam') ->> 'title', 'Art jam afternoon', 'a resident opens it with the edited title');
reset role;
set local role anon;
select is(public.idea_get('kit-art-jam') ->> 'status', 'published', 'a guest opens it too');
reset role;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c2', 'aal2', 60);
select lives_ok($$ select public.admin_idea_status('kit-art-jam', false) $$, 'an admin unpublishes');
reset role;
select is((select count(*)::int from public.audit_log where action = 'idea.unpublished' and target = 'idea:' || (select id from public.idea where slug = 'kit-art-jam')), 1, 'unpublishing writes audit_log');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000009c2', 'aal2', 60);
reset role;

-- ---------- Trending ----------
-- 3 live chess pages + 1 paused: hidden. Then a 4th live page: shown, ≤ 3, only pages growing this week.
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at, status_reason, timings_note)
select ('9b000000-0000-0000-0000-00000000000' || n)::uuid, 'a0000000-0000-0000-0000-0000000009c3', 'class', 'chess', 'Chess ' || n, 'clubhouse',
       null, 'Chess for children, every week.', now(), case when n = 5 then 'paused' else 'live' end, now(), case when n = 5 then 'host_asked' end, 'Every week'
  from generate_series(1, 5) n where n <> 4;
-- This week: page 1 → 3 saves, page 2 → 2 saves, page 3 → 2 saves, page 5 (paused) → 2 saves.
-- Last week: page 2 → 3 new enrolments, so page 2 is shrinking.
insert into public.saved_listing (profile_id, business_id, created_at)
select u, b, ts from (values
  ('a0000000-0000-0000-0000-0000000009c1'::uuid, '9b000000-0000-0000-0000-000000000001'::uuid, now() - interval '1 day'),
  ('a0000000-0000-0000-0000-0000000009c2', '9b000000-0000-0000-0000-000000000001', now() - interval '2 days'),
  ('a0000000-0000-0000-0000-0000000009c3', '9b000000-0000-0000-0000-000000000001', now() - interval '3 days'),
  ('a0000000-0000-0000-0000-0000000009c1', '9b000000-0000-0000-0000-000000000002', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-0000000009c2', '9b000000-0000-0000-0000-000000000002', now() - interval '2 days'),
  ('a0000000-0000-0000-0000-0000000009c1', '9b000000-0000-0000-0000-000000000003', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-0000000009c2', '9b000000-0000-0000-0000-000000000003', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-0000000009c1', '9b000000-0000-0000-0000-000000000005', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-0000000009c2', '9b000000-0000-0000-0000-000000000005', now() - interval '1 day')
) v(u, b, ts);
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values ('9b100000-0000-0000-0000-000000000002', '9b000000-0000-0000-0000-000000000002', 'Chess', '{2}', '17:00', '18:00', '8-10', 10, 0, 'monthly');
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
select ('9b200000-0000-0000-0000-00000000000' || n)::uuid, '9b000000-0000-0000-0000-000000000002', '99900000' || (10 + n), 'P', null, '8-10', 'host_only'
  from generate_series(1, 3) n;
insert into public.enrollment (batch_id, student_id, status, created_at)
select '9b100000-0000-0000-0000-000000000002', ('9b200000-0000-0000-0000-00000000000' || n)::uuid, 'active', now() - interval '10 days'
  from generate_series(1, 3) n;

set local role anon;
select is(public.trending_week() -> 'chess', null, 'Trending is hidden with 3 live pages in a category');
reset role;
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at, timings_note)
values ('9b000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-0000000009c3', 'class', 'chess', 'Chess 4', 'clubhouse',
        null, 'Chess for children, every week.', now(), 'live', now(), 'Every week');
set local role anon;
select is(public.trending_week() -> 'chess',
          '["9b000000-0000-0000-0000-000000000001", "9b000000-0000-0000-0000-000000000003"]'::jsonb,
          'with 4 live pages: only pages that grew this week (≥ 2), most growth first; a shrinking or paused page never');
select ok(public.trending_week()::text !~ '"[0-9]+"|: [0-9]', 'the answer holds page ids only, never a count');
reset role;

select * from finish();
rollback;
