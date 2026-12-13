-- S10c Part A · a page's tower follows the host's confirmed flat. Run: supabase test db (fresh database).
-- Proves: a verified host can't create or move a page "at home" to another tower; clubhouse always allowed; an
-- unverified host keeps today's choice; an old mismatched page still saves its bio; the one-tap fix is owner-only,
-- needs a confirmed flat for 'mine', and writes audit_log with no free text.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-0000000a1001', '919990001001', now(), 'authenticated', 'authenticated'),  -- V: verified, B2
  ('a0000000-0000-0000-0000-0000000a1002', '919990001002', now(), 'authenticated', 'authenticated'),  -- U: unverified
  ('a0000000-0000-0000-0000-0000000a1003', '919990001003', now(), 'authenticated', 'authenticated');  -- O: someone else

update public.profile set flat_no = 'B2-102', flat_status = 'verified', tower_id = (select id from public.tower where code = 'B2')
 where id = 'a0000000-0000-0000-0000-0000000a1001';

-- An old page made before S10c, in the wrong tower (as superuser: the rule only guards changes made after it).
alter table public.business disable trigger business_tower_guard;
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id)
values ('10c00000-0000-0000-0000-00000000a001', 'a0000000-0000-0000-0000-0000000a1001', 'class', 'chess', 'Chess', 'tower',
        (select id from public.tower where code = 'A3'));
alter table public.business enable trigger business_tower_guard;

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end $$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-0000000a1001');

-- ---------- Verified host ----------
select throws_ok($$ insert into public.business (type, category, name, location_kind, tower_id)
                    values ('class', 'art', 'Art', 'tower', (select id from public.tower where code = 'A3')) $$,
  '22023', 'tower must match your flat', 'verified host: a new page in another tower is refused');
select lives_ok($$ insert into public.business (id, type, category, name, location_kind, tower_id)
                   values ('10c00000-0000-0000-0000-00000000a002', 'class', 'art', 'Art', 'tower', (select id from public.tower where code = 'B2')) $$,
  'verified host: a new page in her own tower is fine');
select lives_ok($$ insert into public.business (id, type, category, name, location_kind, tower_id)
                   values ('10c00000-0000-0000-0000-00000000a003', 'class', 'yoga', 'Yoga', 'clubhouse', null) $$,
  'verified host: clubhouse is always allowed');
select throws_ok($$ update public.business set tower_id = (select id from public.tower where code = 'A1') where id = '10c00000-0000-0000-0000-00000000a002' $$,
  '22023', 'tower must match your flat', 'verified host: moving a page to another tower is refused');
select throws_ok($$ update public.business set location_kind = 'tower', tower_id = (select id from public.tower where code = 'A1') where id = '10c00000-0000-0000-0000-00000000a003' $$,
  '22023', 'tower must match your flat', 'verified host: clubhouse → another tower is refused');
select lives_ok($$ update public.business set bio = 'Chess for children, every Saturday.' where id = '10c00000-0000-0000-0000-00000000a001' $$,
  'old page in the wrong tower: the bio still saves (existing rows untouched)');

-- ---------- Unverified host: unchanged ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000a1002');
select lives_ok($$ insert into public.business (type, category, name, location_kind, tower_id)
                   values ('class', 'art', 'Art', 'tower', (select id from public.tower where code = 'A5')) $$,
  'unverified host: any tower still works');

-- ---------- The one-tap fix ----------
select pg_temp.as_user('a0000000-0000-0000-0000-0000000a1003');
select throws_ok($$ select public.host_page_location_fix('10c00000-0000-0000-0000-00000000a001', 'mine') $$,
  '42501', 'not yours', 'someone else cannot fix the page');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000a1002');
select throws_ok($$ select public.host_page_location_fix((select id from public.business where owner_id = 'a0000000-0000-0000-0000-0000000a1002' limit 1), 'mine') $$,
  '55000', 'flat not confirmed', 'unverified host: "mine" needs a confirmed flat');
select pg_temp.as_user('a0000000-0000-0000-0000-0000000a1001');
select throws_ok($$ select public.host_page_location_fix('10c00000-0000-0000-0000-00000000a001', 'A3') $$,
  '22023', 'bad choice', 'only mine or clubhouse');
select is(public.host_page_location_fix('10c00000-0000-0000-0000-00000000a001', 'mine') ->> 'ok', 'true', 'owner fixes the page in one call');
reset role;
select is((select t.code from public.business b join public.tower t on t.id = b.tower_id where b.id = '10c00000-0000-0000-0000-00000000a001'),
  'B2', 'the page is now in Tower B2');
select is((select count(*)::int from public.audit_log where action = 'page.location_fixed' and target = 'business:10c00000-0000-0000-0000-00000000a001'),
  1, 'audit_log: one page.location_fixed row');
select is((select reason from public.audit_log where action = 'page.location_fixed' limit 1), 'mine', 'audit_log keeps only the choice code');

set local role anon;
select throws_ok($$ select public.host_page_location_fix('10c00000-0000-0000-0000-00000000a001', 'clubhouse') $$,
  '42501', null, 'logged-out: refused');
reset role;
select ok(not has_function_privilege('authenticated', 'private.business_tower_guard()', 'execute'), 'the guard itself cannot be called');

select * from finish();
rollback;
