-- S13g1 · /admin/hosts. Run: supabase test db (fresh database).
-- Proves, with a fixed clock: only a fresh admin session gets the board (signed out, a resident, a host and an admin
-- without a code get nothing, also when calling the database directly); each flag on both sides of its line (48 h, 24 h,
-- 3 days, 14 days); closed pages, leavers and unclaimed drafts are not on it; no child's or parent's name, number, flat or
-- fee in it; opening a host's number writes one audit_log line with the reason, and only for a page on the board.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 host · 2 parent · 3 another host · 4 leaving host · 5 host without a mobile · 9 admin
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('13920000-0000-0000-0000-00000000000' || i)::uuid, '91987651392' || i, now(), 'authenticated', 'authenticated' from unnest(array[1, 2, 3, 4, 9]) i;
insert into auth.users (id, email, aud, role) values ('13920000-0000-0000-0000-000000000005', 'nomobile@example.test', 'authenticated', 'authenticated');
create function pg_temp.u(i int) returns uuid language sql as $$ select ('13920000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select md5('s13g1b ' || p)::uuid $$;
create function pg_temp.as_user(i int, aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', aal, 'amr',
    case when aal = 'aal2' then json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)) else '[]'::json end)::text, true);
end $$;
create function pg_temp.at(ts text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$', (ts::timestamp at time zone 'Asia/Kolkata')::text);
end $$;
create function pg_temp.board() returns jsonb language plpgsql as $$ begin perform pg_temp.as_user(9, 'aal2'); return public.admin_host_board(); end $$;
create function pg_temp.pg(p text) returns jsonb language sql as $$ select x from jsonb_array_elements(pg_temp.board()) x where x ->> 'id' = pg_temp.id(p)::text $$;
create function pg_temp.flags(p text) returns text language sql as $$ select coalesce((select string_agg(f, ',') from jsonb_array_elements_text(pg_temp.pg(p) -> 'flags') f), '') $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-1187', locale = 'hi' where id = pg_temp.u(1);
update public.profile set full_name = 'Neha Gupta', flat_no = 'A3-7071' where id = pg_temp.u(2);
update public.profile set full_name = 'Anil Rao' where id = pg_temp.u(3);
update public.profile set full_name = 'Leela Nair' where id = pg_temp.u(4);
update public.profile set full_name = 'Omar Khan' where id = pg_temp.u(5);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.u(9);

-- Now = Mon 1 Mar 2027, 12:00.
select pg_temp.at('2027-03-01 12:00');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at, offers_trial, created_at)
select pg_temp.id(p), pg_temp.u(o), 'class', 'dance', p, 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', now(), 'live', '2027-01-01', true, '2027-01-01'
  from (values ('Kathak', 1), ('Chess', 3), ('Leaving', 4), ('Closed', 3), ('Quiet', 5)) v(p, o);
update public.business set status = 'draft', closed_at = '2027-02-01' where id = pg_temp.id('Closed');
insert into public.account_deletion (profile_id, requested_at, due_at) values (pg_temp.u(4), now(), now() + interval '7 days');
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, status, created_at)
values (pg_temp.id('Draft'), pg_temp.u(3), 'class', 'dance', 'Draft', 'tower', (select id from public.tower where code = 'A1'), 'draft', '2027-02-26 12:00+05:30'),
       (pg_temp.id('Tiffin'), pg_temp.u(5), 'food', 'tiffin', 'Tiffin', 'tower', (select id from public.tower where code = 'A1'), 'draft', '2027-02-01');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle, created_at)
select pg_temp.id('b ' || p), pg_temp.id(p), p || ' batch', '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 10, 98765, 'monthly', '2027-01-01' from unnest(array['Kathak', 'Chess', 'Quiet']) p;
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, consent_state) values
  (pg_temp.id('riya'), pg_temp.id('Kathak'), '9876513922', 'Neha', 'Riya', '5-7', 'host_only'),
  (pg_temp.id('left'), pg_temp.id('Kathak'), '9876513922', 'Neha', 'Zoya', '5-7', 'host_only');
insert into public.enrollment (id, batch_id, student_id, status, joined_on, left_on, created_at) values
  (pg_temp.id('e riya'), pg_temp.id('b Kathak'), pg_temp.id('riya'), 'active', '2027-02-01', null, '2027-02-01'),
  (pg_temp.id('e left'), pg_temp.id('b Kathak'), pg_temp.id('left'), 'left', '2027-01-01', '2027-02-20', '2027-01-01');

-- ---------- Who gets it ----------
select ok(not has_function_privilege('anon', 'public.admin_host_board()', 'execute'), '@critical signed out can''t call admin_host_board');
set local role anon;
select throws_ok('select public.admin_host_board()', '42501', null, '@critical signed out: refused');
select throws_ok($$ select * from public.admin_contact_phone('host', pg_temp.id('Kathak'), 'host_help') $$, '42501', null, '@critical signed out: no number');
set local role authenticated;
select pg_temp.as_user(2);
select throws_ok('select public.admin_host_board()', '42501', null, '@critical a resident: refused');
select throws_ok($$ select * from public.admin_contact_phone('host', pg_temp.id('Kathak'), 'host_help') $$, '42501', null, '@critical a resident: no number');
select pg_temp.as_user(1);
select throws_ok('select public.admin_host_board()', '42501', null, '@critical a host: refused, for her own page too');
select pg_temp.as_user(9);
select throws_ok('select public.admin_host_board()', '42501', null, '@critical the admin without a fresh code: refused');
select pg_temp.as_user(9, 'aal2');
select lives_ok('select public.admin_host_board()', 'the admin with a fresh code: allowed');
reset role;

-- ---------- Who is on it ----------
select is((select array_agg(x ->> 'name' order by x ->> 'name') from jsonb_array_elements(pg_temp.board()) x where (x ->> 'id')::uuid in (select pg_temp.id(p) from unnest(array['Kathak', 'Chess', 'Leaving', 'Closed', 'Quiet', 'Draft', 'Tiffin']) p)),
          array['Chess', 'Draft', 'Kathak', 'Leaving', 'Quiet', 'Tiffin'], 'not closed; a live page is always listed (S-AUDIT 2a)');
select is((select concat_ws(' ', x ->> 'type', x ->> 'tower', x ->> 'host', x ->> 'status', x ->> 'students', x ->> 'waiting', coalesce(x ->> 'last_class', 'never'), x ->> 'has_phone') from pg_temp.pg('Kathak') x),
          'class B2 Priya live 1 0 never true', 'the facts of one page: active students only');
select is(pg_temp.pg('Quiet') ->> 'has_phone', 'false', 'a host without a mobile');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(pg_temp.board()) x, jsonb_object_keys(x) k),
          array['flags', 'has_phone', 'host', 'id', 'last_class', 'name', 'oldest', 'status', 'students', 'tower', 'type', 'waiting'], '@critical these keys and no others');

-- ---------- No attendance ----------
select is(pg_temp.flags('Kathak'), 'attendance', 'students since 1 Feb and nothing ever marked: flagged');
select is(pg_temp.flags('Quiet'), '', 'no students: not flagged');
insert into public.class_day (business_id, batch_id, session_date) values (pg_temp.id('Kathak'), pg_temp.id('b Kathak'), '2027-02-15');
select is(pg_temp.flags('Kathak'), 'attendance', '14 days since the last one: flagged');
insert into public.class_day (business_id, batch_id, session_date) values (pg_temp.id('Kathak'), pg_temp.id('b Kathak'), '2027-02-16');
select is(pg_temp.flags('Kathak'), '', '13 days: not');
select is(pg_temp.pg('Kathak') ->> 'last_class', '2027-02-16', 'the last date shows');
delete from public.class_day where business_id = pg_temp.id('Kathak');
update public.enrollment set joined_on = '2027-02-16', created_at = '2027-02-16' where id = pg_temp.id('e riya');
select is(pg_temp.flags('Kathak'), '', 'a page with students for 13 days: not flagged');
update public.enrollment set joined_on = '2027-01-10', created_at = '2027-02-27' where id = pg_temp.id('e riya');
select is(pg_temp.flags('Kathak'), '', 'added this week with an old joining date: not flagged');
update public.business set status = 'paused', status_reason = 'other' where id = pg_temp.id('Kathak');
update public.enrollment set created_at = '2027-01-10' where id = pg_temp.id('e riya');
select is(pg_temp.flags('Kathak'), '', 'a paused page: not flagged');
update public.business set status = 'live', status_reason = null where id = pg_temp.id('Kathak');
update public.enrollment set status = 'left', left_on = '2027-02-28' where id = pg_temp.id('e riya');

-- ---------- Not published ----------
select is(pg_temp.flags('Draft'), 'draft', 'started exactly 3 days ago: flagged');
update public.business set created_at = '2027-02-26 12:01+05:30' where id = pg_temp.id('Draft');
select is(pg_temp.flags('Draft'), '', 'one minute less: not');
select is(pg_temp.flags('Tiffin'), 'draft', 'a food draft without a number: flagged');
update public.business set fssai_status = 'pending' where id = pg_temp.id('Tiffin');
select is(pg_temp.flags('Tiffin'), '', 'waiting for Aangan''s own FSSAI check: not');

-- ---------- Trial waiting ----------
insert into public.trial_request (id, business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key, created_at)
values (pg_temp.id('t'), pg_temp.id('Chess'), pg_temp.id('b Chess'), '2027-03-05', '16:30', '17:30', pg_temp.u(2), 'Riya', '5-7', 'x', '2027-02-27 12:00+05:30');
select is(pg_temp.flags('Chess'), '', 'waiting exactly 48 hours, class in 4 days: not yet');
select pg_temp.at('2027-03-01 12:01');
select is(pg_temp.flags('Chess'), 'trial', 'more than 48 hours: flagged');
select is((select concat_ws(' ', x ->> 'waiting', (x ->> 'oldest')::timestamptz = '2027-02-27 12:00+05:30') from pg_temp.pg('Chess') x), '1 t', 'one waiting, since then');
update public.trial_request set created_at = '2027-03-01 12:00+05:30', slot_date = '2027-03-02', slot_start = '12:02' where id = pg_temp.id('t');
select is(pg_temp.flags('Chess'), '', 'asked just now, class in 24 hours and a minute: not');
select pg_temp.at('2027-03-01 12:02');
select is(pg_temp.flags('Chess'), 'trial', 'class within 24 hours: flagged');
insert into public.batch_cancel (batch_id, session_date) values (pg_temp.id('b Chess'), '2027-03-02');
select is((select concat_ws(' ', x ->> 'waiting', x -> 'flags') from pg_temp.pg('Chess') x), '0 []', 'that class is cancelled: nothing to answer, not flagged');
delete from public.batch_cancel where batch_id = pg_temp.id('b Chess');
select is((select array_agg(jsonb_array_length(x -> 'flags') > 0 order by o) from jsonb_array_elements(pg_temp.board()) with ordinality y(x, o)),
          (select array_agg(jsonb_array_length(x -> 'flags') > 0 order by jsonb_array_length(x -> 'flags') = 0) from jsonb_array_elements(pg_temp.board()) x), 'flagged pages on top');
select ok(pg_temp.board()::text !~ '(Riya|Zoya|Neha|Sharma|Gupta|1187|7071|987651392|98765)', '@critical no child, parent, surname, flat, number or fee anywhere in it');

-- ---------- WhatsApp a host ----------
select pg_temp.as_user(9, 'aal2');
select results_eq($$ select phone, first_name, locale from public.admin_contact_phone('host', pg_temp.id('Kathak'), 'host_help') $$, $$ values ('919876513921'::text, 'Priya'::text, 'hi'::text) $$, 'the number, first name and language');
select results_eq($$ select action, target, reason, actor_id, count(*)::int from public.audit_log where target = 'host:' || pg_temp.id('Kathak') group by 1, 2, 3, 4 $$,
  $$ values ('contact.phone_opened'::text, 'host:' || pg_temp.id('Kathak'), 'host_help'::text, pg_temp.u(9), 1) $$, '@critical one line in the audit log');
select throws_ok($$ select * from public.admin_contact_phone('host', pg_temp.id('Kathak'), 'other') $$, '22023', null, 'a host''s number needs its own reason');
select throws_ok($$ select * from public.admin_contact_phone('business', pg_temp.id('Kathak'), 'host_help') $$, '22023', null, 'and that reason opens nothing else');
select is((select count(*)::int from public.admin_contact_phone('host', pg_temp.id('Closed'), 'host_help')), 0, 'a closed page: no number');
select is((select count(*)::int from public.admin_contact_phone('host', pg_temp.id('Leaving'), 'host_help')), 0, 'a host who is leaving: no number');
select is((select count(*)::int from public.admin_contact_phone('host', pg_temp.id('Quiet'), 'host_help')), 0, 'no mobile: nothing');
select is((select count(*)::int from public.audit_log where target in ('host:' || pg_temp.id('Closed'), 'host:' || pg_temp.id('Leaving'), 'host:' || pg_temp.id('Quiet'))), 0, 'and nothing opened, nothing logged');

select * from finish();
rollback;
