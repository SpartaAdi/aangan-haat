-- S10b Part B · the v1 roster functions (no consent box) are retired. Run: supabase test db (fresh database).
-- Proves: nobody signed in or logged out can call roster_invite_accept / roster_match_answer (v1) any more (revoked,
-- not dropped); the v2 doors still link a child through an invite link and "Yes, that's us", and still need consent.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-000000000c01', '919990000301', now(), 'authenticated', 'authenticated'),  -- H: host
  ('c0000000-0000-0000-0000-000000000c03', '919876500303', now(), 'authenticated', 'authenticated'),  -- P: parent (invite link)
  ('d0000000-0000-0000-0000-000000000c04', '919876500304', now(), 'authenticated', 'authenticated');  -- P2: parent (phone match)

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;
create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated, anon, service_role;
create function pg_temp.v(key text) returns text language sql as $$ select v from t where k = key $$;
grant execute on function pg_temp.v(text) to authenticated, anon, service_role;

-- ---------- The functions still exist, nobody can call them ----------
select has_function('public', 'roster_invite_accept', array['text'], 'v1 invite accept still exists (revoked, not dropped)');
select has_function('public', 'roster_match_answer', array['uuid', 'boolean'], 'v1 phone match still exists');
select ok(not has_function_privilege('authenticated', 'public.roster_invite_accept(text)', 'execute'), 'signed-in: v1 invite accept refused');
select ok(not has_function_privilege('anon', 'public.roster_invite_accept(text)', 'execute'), 'logged-out: v1 invite accept refused');
select ok(not has_function_privilege('authenticated', 'public.roster_match_answer(uuid, boolean)', 'execute'), 'signed-in: v1 phone match refused');
select ok(not has_function_privilege('anon', 'public.roster_match_answer(uuid, boolean)', 'execute'), 'logged-out: v1 phone match refused');
select ok(has_function_privilege('authenticated', 'public.roster_invite_accept_v2(text, text, text)', 'execute'), 'signed-in: v2 invite accept allowed');
select ok(has_function_privilege('authenticated', 'public.roster_match_answer_v2(uuid, boolean, text, text)', 'execute'), 'signed-in: v2 phone match allowed');

-- ---------- Setup: a class with two children ----------
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at)
values ('10c11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000c01', 'class', 'dance', 'Priya''s Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children, every week.', now());
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000c01');
insert into t select 'batch', public.batch_save_v2('10c11111-0000-0000-0000-000000000001', null,
  '{"name":"Kathak","days":[6],"start":"16:30","end":"17:30","age_band":"5-7","capacity":10,"fee":1500,"cycle":"monthly"}') ->> 'id';
select is(public.roster_add(pg_temp.v('batch')::uuid, '[{"phone":"9876500303","parent_name":"Neha","child_first_name":"Aarav"},
                                                       {"phone":"9876500304","parent_name":"Sunita","child_first_name":"Kiaan"}]'::jsonb, true) ->> 'ok', 'true', 'two students');
reset role;
insert into t select lower(child_first_name), id::text from public.student where child_first_name in ('Aarav', 'Kiaan');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000c01');
insert into t select 'token', token from public.roster_invite_create(pg_temp.v('aarav')::uuid);

-- ---------- v1 refused at the door, v2 still works with consent ----------
select pg_temp.as_user('c0000000-0000-0000-0000-000000000c03');
select throws_ok($$ select public.roster_invite_accept(pg_temp.v('token')) $$, '42501', null, 'a signed-in parent calling v1 directly: refused');
select is(public.roster_invite_accept_v2(pg_temp.v('token'), null, 'en'), 'consent', 'v2 invite link without the consent box: refused');
select is(public.roster_invite_accept_v2(pg_temp.v('token'), 'child-1', 'en'), 'linked', 'v2 invite link with the consent box: linked');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000c04');
select throws_ok($$ select public.roster_match_answer(pg_temp.v('kiaan')::uuid, true) $$, '42501', null, '"Yes, that''s us" through v1: refused');
select is(public.roster_match_answer_v2(pg_temp.v('kiaan')::uuid, true, null, 'en'), 'consent', '"Yes, that''s us" (v2) without consent: refused');
select is(public.roster_match_answer_v2(pg_temp.v('kiaan')::uuid, true, 'child-1', 'en'), 'linked', '"Yes, that''s us" (v2) with consent: linked');
reset role;
select is((select count(*)::int from public.consent where purpose = 'child_data'
            and subject_ref in (pg_temp.v('aarav')::uuid, pg_temp.v('kiaan')::uuid)), 2, 'both links logged their consent');

select * from finish();
rollback;
