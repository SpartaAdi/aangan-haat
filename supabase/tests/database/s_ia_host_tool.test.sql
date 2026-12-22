-- S-IA build · host_tool (More tools, new groups). Run: supabase test db (fresh database).
-- Proves: RLS on, restrictive default; logged-out reads nothing and can't call; no direct writes; a host reads and
-- writes only her own rows; another host can't read or change them; someone with no page can't save; admin reads only;
-- features_all_mine keeps features_mine's answer and adds the groups (Off by default); Download my data lists the
-- switches; account deletion removes the rows.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000ea001', '919990020101', now(), 'authenticated', 'authenticated'),  -- A: host
  ('b0000000-0000-0000-0000-0000000ea002', '919990020102', now(), 'authenticated', 'authenticated'),  -- B: other host
  ('c0000000-0000-0000-0000-0000000ea003', '919990020103', now(), 'authenticated', 'authenticated'),  -- R: resident, no page
  ('d0000000-0000-0000-0000-0000000ea004', '919990020104', now(), 'authenticated', 'authenticated');  -- M: admin

update public.profile set roles = array['resident', 'admin'] where id = 'd0000000-0000-0000-0000-0000000ea004';

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio)
values ('1ea11111-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000ea001', 'class', 'dance', 'A Kathak', 'tower',
        (select id from public.tower where code = 'B2'), 'Kathak for children.'),
       ('1ea22222-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000ea002', 'class', 'art_craft', 'B Art', 'tower',
        (select id from public.tower where code = 'A1'), 'Drawing for children.');

-- ---------- Shape ----------
select ok((select relrowsecurity from pg_class where oid = 'public.host_tool'::regclass), 'RLS on host_tool');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'host_tool' and grantee = 'anon'),
          'no grants on host_tool for logged-out');
select ok(not exists (select 1 from information_schema.role_table_grants where table_name = 'host_tool'
                       and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')),
          'no direct writes for signed-in');
select ok(not has_function_privilege('anon', 'public.host_tool_set(text, boolean)', 'execute'), 'logged-out can''t set a tool');
select ok(not has_function_privilege('anon', 'public.features_all_mine()', 'execute'), 'logged-out can''t read tools');

-- ---------- Logged-out sees nothing ----------
reset role;
insert into public.host_tool (profile_id, tool, enabled) values ('b0000000-0000-0000-0000-0000000ea002', 'events', true);
set local role anon;
select throws_ok($$ select count(*) from public.host_tool $$, '42501', null, 'logged-out can''t read host_tool');
reset role;

-- ---------- Defaults: Off, old answer unchanged ----------
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ea001');
select is(public.features_all_mine() - 'tools' - 'available', public.features_mine(), 'today''s switches and nudge unchanged');
select is(public.features_all_mine() -> 'tools',
          '{"levels_badges":false,"families_campaigns":false,"scheduling":false,"events":false}'::jsonb, 'new groups Off by default');
select is((select count(*)::int from public.host_tool), 0, 'no rows until a host flips a switch');

-- ---------- Own rows only ----------
select lives_ok($$ select public.host_tool_set('scheduling', true) $$, 'A turns Scheduling On');
select is(public.features_all_mine() -> 'tools' ->> 'scheduling', 'true', 'A: Scheduling On');
select lives_ok($$ select public.host_tool_set('scheduling', false) $$, 'A turns it Off again');
select is(public.features_all_mine() -> 'tools' ->> 'scheduling', 'false', 'A: Scheduling Off');
select is((select count(*)::int from public.host_tool), 1, 'A sees only her own row (not B''s Events)');
select throws_ok($$ insert into public.host_tool (profile_id, tool, enabled) values ('a0000000-0000-0000-0000-0000000ea001', 'events', true) $$,
                 '42501', null, 'no direct insert');
select throws_ok($$ select public.host_tool_set('crm', true) $$, '22023', 'bad tool', 'only known groups');

select pg_temp.as_user('b0000000-0000-0000-0000-0000000ea002');
select is((select count(*)::int from public.host_tool where profile_id = 'a0000000-0000-0000-0000-0000000ea001'), 0,
          'host B can''t read host A''s rows');
select throws_ok($$ update public.host_tool set enabled = true where profile_id = 'a0000000-0000-0000-0000-0000000ea001' $$,
                 '42501', null, 'host B can''t write host A''s rows');
reset role;
select is((select enabled from public.host_tool where profile_id = 'a0000000-0000-0000-0000-0000000ea001' and tool = 'scheduling'), false,
          'host B can''t change host A''s switch');

-- ---------- No page → can't save ----------
set local role authenticated;
select pg_temp.as_user('c0000000-0000-0000-0000-0000000ea003');
select throws_ok($$ select public.host_tool_set('events', true) $$, '42501', 'hosts only', 'someone with no page can''t save a tool');

-- ---------- Admin reads, never writes ----------
select pg_temp.as_user('d0000000-0000-0000-0000-0000000ea004');
select is((select count(*)::int from public.host_tool), 2, 'admin reads every row');
select throws_ok($$ update public.host_tool set enabled = false $$, '42501', null, 'admin can''t write');

-- ---------- Download my data ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000ea001');
select is(jsonb_path_query_array(public.my_data_export(), '$.tools[*].tool'), '["Scheduling"]'::jsonb,
          'Download my data lists her switch');
select pg_temp.as_user('b0000000-0000-0000-0000-0000000ea002');
select is((public.my_data_export() -> 'tools' -> 0 ->> 'on'), 'true', 'B''s export has her own Events row, On');

-- ---------- Account deletion removes them ----------
reset role;
delete from auth.users where id = 'a0000000-0000-0000-0000-0000000ea001';
select is((select count(*)::int from public.host_tool where profile_id = 'a0000000-0000-0000-0000-0000000ea001'), 0,
          'deleting the account removes her host_tool rows');

select * from finish();
rollback;
