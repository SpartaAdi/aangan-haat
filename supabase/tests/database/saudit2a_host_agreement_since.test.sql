-- S-AUDIT 2a (audit row D.5) · private.host_agreement_since: the one closed table no test named. It holds one row, the
-- moment the Host Agreement tick began; only a page published before it can still owe the tick. Run: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, phone, phone_confirmed_at, aud, role) values
  ('a0000000-0000-0000-0000-00000002e001', '919990002401', now(), 'authenticated', 'authenticated');
update public.profile set full_name = 'Oma Host', roles = '{resident,host}' where id = 'a0000000-0000-0000-0000-00000002e001';

-- ---------- Nobody reads or writes it ----------
select ok((select relrowsecurity from pg_class where oid = 'private.host_agreement_since'::regclass), 'row security is on');
select is((select count(*)::int from pg_policy where polrelid = 'private.host_agreement_since'::regclass), 0, 'and no policy lets anyone in');
select ok(not has_table_privilege(r, 'private.host_agreement_since', p), r || ' has no ' || p)
  from unnest(array['anon', 'authenticated']) r, unnest(array['select', 'insert', 'update', 'delete']) p;
set local role authenticated;
select throws_ok('select * from private.host_agreement_since', '42501', null, 'a signed-in person can''t read it');
set local role anon;
select throws_ok('select * from private.host_agreement_since', '42501', null, 'nor can a visitor');
reset role;

-- ---------- One row, and what it decides ----------
select throws_ok('insert into private.host_agreement_since default values', '23505', null, 'there is only ever one row');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at, status, published_at) values
  ('2ae00000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000002e001', 'class', 'dance', 'Oma Dance', 'tower', (select id from public.tower where code = 'B2'), 'Kathak at home for twelve years.', 'Mon to Fri', now(), 'live',
   (select at - interval '1 day' from private.host_agreement_since));
create function pg_temp.owes() returns boolean language plpgsql as $$
declare r boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000002e001', 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select public.host_agreement_needed() into r;
  return r;
end $$;
select ok(pg_temp.owes(), 'a page published before the tick began still owes it');
update public.business set published_at = (select at + interval '1 minute' from private.host_agreement_since) where id = '2ae00000-0000-0000-0000-000000000001';
select ok(not pg_temp.owes(), 'one published after it doesn''t: publishing asked');
update public.business set published_at = (select at - interval '1 day' from private.host_agreement_since) where id = '2ae00000-0000-0000-0000-000000000001';
insert into public.host_agreement_acceptance (profile_id, version, locale) values ('a0000000-0000-0000-0000-00000002e001', private.host_agreement_version(), 'en');
select ok(not pg_temp.owes(), 'and once ticked, it is never asked again');
select is((select count(*)::int from private.host_agreement_since), 1, 'the row is still there');

select * from finish();
rollback;
