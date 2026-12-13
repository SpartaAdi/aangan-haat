-- S10c Part H · /admin/demand Delete. Run: supabase test db (fresh database).
-- Proves: only an admin with a fresh authenticator code can delete; a reason code is required; the row is gone;
-- audit_log keeps the id + reason code only (never the text); admin_demand now carries the id.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, phone, aud, role) values
  ('aaaaaaaa-0000-0000-0000-0000000010ca', '919990004001', 'authenticated', 'authenticated'),  -- resident
  ('cccccccc-0000-0000-0000-0000000010cc', '919990004003', 'authenticated', 'authenticated');  -- admin
select private.grant_admin_by_phone('919990004003');
insert into public.demand_request (id, profile_id, text, term)
values ('10cd0000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-0000000010ca', 'swimming for Aarav', 'swimming'),
       ('10cd0000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-0000000010ca', 'chess', 'chess');

create function pg_temp.as_user(uid text, aal text, totp_age_s int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', uid, 'role', 'authenticated', 'aal', aal,
    'amr', case when totp_age_s is null then '[{"method":"otp","timestamp":1}]'::json
                else json_build_array(json_build_object('method', 'otp', 'timestamp', 1),
                                      json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - totp_age_s)) end)::text, true);
end $$;
grant execute on function pg_temp.as_user(text, text, int) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-0000000010ca', 'aal1', null);
select throws_ok($$ select public.admin_demand_delete('10cd0000-0000-0000-0000-000000000001', 'child_name') $$, '42501', 'admin only', 'a resident is refused');
select pg_temp.as_user('cccccccc-0000-0000-0000-0000000010cc', 'aal2', 13 * 3600);
select throws_ok($$ select public.admin_demand_delete('10cd0000-0000-0000-0000-000000000001', 'child_name') $$, '42501', 'admin only', 'an admin with a stale code is refused');
select pg_temp.as_user('cccccccc-0000-0000-0000-0000000010cc', 'aal2', 60);
select ok((select bool_and(x ? 'id') from jsonb_array_elements(public.admin_demand() -> 'texts') x), 'admin_demand texts carry the id');
select throws_ok($$ select public.admin_demand_delete('10cd0000-0000-0000-0000-000000000001', null) $$, '22023', 'bad reason', 'a reason is required');
select throws_ok($$ select public.admin_demand_delete('10cd0000-0000-0000-0000-000000000001', 'Aarav') $$, '22023', 'bad reason', 'only a reason code, never text');
select is(public.admin_demand_delete('10cd0000-0000-0000-0000-000000000001', 'child_name') ->> 'ok', 'true', 'admin deletes the row');
select throws_ok($$ select public.admin_demand_delete('10cd0000-0000-0000-0000-000000000001', 'child_name') $$, 'P0002', 'not found', 'deleting twice says not found');
reset role;
select is((select count(*)::int from public.demand_request where id = '10cd0000-0000-0000-0000-000000000001'), 0, 'the row is gone (not hidden)');
select is((select reason from public.audit_log where action = 'demand.deleted'), 'child_name', 'audit_log: the reason code');
select ok(not exists (select 1 from public.audit_log where action = 'demand.deleted' and (coalesce(reason, '') ilike '%Aarav%' or target ilike '%swim%')), 'audit_log never holds the text');

select * from finish();
rollback;
