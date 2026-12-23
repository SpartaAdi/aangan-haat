-- S13g2 run 2 · /admin/rwa. Run: supabase test db (fresh database).
-- Proves, with a fixed clock: fewer than 5 hosts in all gives no number at all; a type or a time of day with 4 hosts is
-- never a number and can't be worked out; one host with 3 pages is one host; closed, paused, draft pages, leavers and
-- (Events Off) event pages don't count; the month is right around 1 January in India; the answer has no name, page,
-- tower, flat, fee or student count; only a fresh admin session gets it; one audit_log line with the month only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Hosts 1 … 8 · resident r = 20 · admin = 30. Nothing else is live in this transaction.
create function pg_temp.u(i int) returns uuid language sql as $$ select ('13920000-0000-0000-0001-0000000000' || lpad(i::text, 2, '0'))::uuid $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select md5('s13g2r ' || p)::uuid $$;
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select pg_temp.u(i), '9198765144' || lpad(i::text, 2, '0'), now(), 'authenticated', 'authenticated' from unnest(array[1, 2, 3, 4, 5, 6, 7, 8, 20, 30]) i;
update public.profile set full_name = 'Zarina Qureshi', flat_no = 'B2-1187' where id in (select pg_temp.u(i) from generate_series(1, 20) i);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.u(30);
update public.business set status = 'draft' where status <> 'draft';
create function pg_temp.as_user(i int, aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', aal, 'amr',
    case when aal = 'aal2' then json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)) else '[]'::json end)::text, true);
end $$;
create function pg_temp.at(ts text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$', (ts::timestamp at time zone 'Asia/Kolkata')::text);
end $$;
create function pg_temp.r() returns jsonb language plpgsql as $$ begin perform pg_temp.as_user(30, 'aal2'); return public.admin_rwa_month(); end $$;
-- "class 5, service 6, other 7" as one line.
create function pg_temp.types() returns text language sql as $$
  select concat_ws(', ', (select string_agg((t ->> 'type') || ' ' || (t ->> 'pages'), ', ' order by o) from jsonb_array_elements(x -> 'types') with ordinality y (t, o)), 'other ' || coalesce(x ->> 'other', '-')) from pg_temp.r() x $$;
create function pg_temp.times() returns text language sql as $$
  select concat_ws(' ', coalesce(x ->> 'before_12', '-'), coalesce(x ->> 'from_12', '-'), coalesce(x ->> 'from_4', '-'), coalesce(x ->> 'from_8', '-')) from (select pg_temp.r() -> 'times' as x) q $$;
create function pg_temp.page(p text, host int, kind text) returns void language sql as $$
  insert into public.business (id, owner_id, type, category, category_other, name, location_kind, tower_id, bio, timings_note, host_states_at, fssai_no, fssai_status, status, published_at)
  values (pg_temp.id(p), pg_temp.u(host), kind, 'other', 'thing', 'Paper stars', 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', 'Evenings', now(),
          case when kind = 'food' then '12345678901234' end, case when kind = 'food' then 'checked' else 'none' end, 'live', '2026-06-01') $$;
create function pg_temp.batch(b text, p text, days int[], starts text, day_times jsonb default null) returns void language sql as $$
  insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle, day_times)
  values (pg_temp.id(b), pg_temp.id(p), 'Paper batch', days, starts, to_char(starts::time + interval '45 minutes', 'HH24:MI'), '5-7', 10, 98765, 'monthly', day_times) $$;
create function pg_temp.held(b text, p text, day date) returns void language sql as $$
  insert into public.class_day (business_id, batch_id, session_date) values (pg_temp.id(p), pg_temp.id(b), day) $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- Now = Wed 23 Dec 2026, 12:00. Hosts 1 … 4 have a class page each, host 1 three of them.
select pg_temp.at('2026-12-23 12:00');
select pg_temp.page('c' || i, i, 'class') from generate_series(1, 4) i;
select pg_temp.page('c1b', 1, 'class'), pg_temp.page('c1c', 1, 'class');
select pg_temp.batch('b' || i, 'c' || i, '{1,3,5}', '17:00') from generate_series(1, 4) i;
select pg_temp.held('b' || i, 'c' || i, d) from generate_series(1, 4) i, unnest(array['2026-11-02', '2026-11-04']::date[]) d;

-- ---------- Who gets it (AC 5) ----------
select ok(not has_function_privilege('anon', 'public.admin_rwa_month()', 'execute'), '@critical signed out can''t call admin_rwa_month');
set local role anon;
select throws_ok('select public.admin_rwa_month()', '42501', null, '@critical signed out: refused');
set local role authenticated;
select pg_temp.as_user(20);
select throws_ok('select public.admin_rwa_month()', '42501', null, '@critical a resident: refused');
select pg_temp.as_user(1);
select throws_ok('select public.admin_rwa_month()', '42501', null, '@critical a host: refused');
select pg_temp.as_user(30);
select throws_ok('select public.admin_rwa_month()', '42501', null, '@critical the admin without a fresh code: refused');
select pg_temp.as_user(30, 'aal2');
select lives_ok('select public.admin_rwa_month()', 'the admin with a fresh code: allowed');
reset role;
select results_eq($$ select actor_id, action, target, reason, n, count(*)::int from public.audit_log where action = 'rwa.report_opened' group by 1, 2, 3, 4, 5 $$,
  $$ values (pg_temp.u(30), 'rwa.report_opened'::text, 'month:2026-11'::text, null::text, null::int, 1) $$, '@critical one line in the audit log, the month only; a refused call writes none');

-- ---------- Fewer than 5 hosts: nothing (AC 1, 3) ----------
select is(pg_temp.r(), '{"month": "2026-11", "day": "2026-12-23", "enough": false}'::jsonb, '@critical 4 hosts with 6 pages: the month and the day, no number, not even how many hosts');
select pg_temp.page('s5', 5, 'service');
update public.business set status = 'paused', status_reason = 'other' where id = pg_temp.id('s5');
select is(pg_temp.r() ->> 'enough', 'false', '@critical a fifth host whose page is paused: still nothing');
update public.business set status = 'draft', status_reason = null where id = pg_temp.id('s5');
select is(pg_temp.r() ->> 'enough', 'false', '@critical … a draft or hidden page: nothing');
update public.business set closed_at = now() where id = pg_temp.id('s5');
select is(pg_temp.r() ->> 'enough', 'false', '@critical … a closed page: nothing');
update public.business set closed_at = null, status = 'live' where id = pg_temp.id('s5');
insert into public.account_deletion (profile_id, requested_at, due_at) values (pg_temp.u(5), now(), now() + interval '7 days');
select is(pg_temp.r() ->> 'enough', 'false', '@critical … a host who is deleting her account: nothing');
delete from public.account_deletion where profile_id = pg_temp.u(5);

-- ---------- 5 hosts in all: numbers (AC 1), but only what comes from 5 (AC 2) ----------
select is(pg_temp.r() ->> 'enough', 'true', '@critical a fifth host with a live page: numbers');
select is(pg_temp.types(), 'other 7', '@critical classes has 4 hosts: every type joins one line, no "class" anywhere');
select is(pg_temp.times(), '- - - -', '@critical 4 class hosts: no time of day is a number');
select is(pg_temp.r() -> 'held', 'null'::jsonb, '@critical … and no classes held');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.r()) k), array['day', 'enough', 'held', 'month', 'other', 'times', 'types'], '@critical these keys and no others');

-- ---------- Types ----------
-- Classes: 5 hosts (7 pages), services: 5 hosts (5 pages), food and made: none. They count as fewer than 5.
select pg_temp.page('c5', 5, 'class');
select pg_temp.page('s' || i, i, 'service') from generate_series(1, 4) i;
select is(pg_temp.types(), 'class 7, other 5', '@critical two empty types: the next smallest (services) joins, so 0 looks like 1 to 4');
select pg_temp.page('f' || i, i, 'food') from generate_series(1, 4) i;
select is(pg_temp.types(), 'class 7, other 9', '@critical food has 4 hosts: it joins Other types with services, never alone');
select ok(pg_temp.r()::text !~ '(food|service|made|event)', '@critical … and the answer doesn''t say which types those are');
select pg_temp.page('m5', 5, 'made');
select is(pg_temp.types(), 'class 7, service 5, other 5', '@critical food (4 hosts) + made at home (a 5th person) = 5: services stands alone again');
delete from public.business where id = pg_temp.id('m5');
select pg_temp.page('m1', 1, 'made');
select is(pg_temp.types(), 'class 7, other 10', '@critical food''s 4 hosts + one of the same people = still 4: services joins');
delete from public.business where id = pg_temp.id('m1');
select pg_temp.page('f1b', 1, 'food'), pg_temp.page('f1c', 1, 'food');
select is(pg_temp.types(), 'class 7, other 11', '@critical one host with 3 food pages is one host: food is still not a line of its own');
select pg_temp.page('f5', 5, 'food');
select pg_temp.page('m' || i, i, 'made') from generate_series(1, 5) i;
select is(pg_temp.types(), 'class 7, food 7, service 5, made 5, other -', 'every type has 5 hosts: no Other line');

-- Event pages: only while the Events switch is On.
select pg_temp.page('e6', 6, 'event');
select is(pg_temp.types(), 'class 7, food 7, service 5, made 5, other -', '@critical Events Off: event pages are in no line');
update private.app_setting set value = 'on' where key = 'events';
select is(pg_temp.types(), 'class 7, food 7, service 5, other 6', '@critical Events On, one event host: joins Other types with the next smallest');
select pg_temp.page('e' || i, i, 'event') from generate_series(1, 4) i;
select is(pg_temp.types(), 'class 7, food 7, service 5, made 5, event 5, other -', '5 event hosts: a line of its own');
update private.app_setting set value = 'off' where key = 'events';

-- ---------- When classes usually run ----------
select is(pg_temp.times(), '- - - -', '@critical 5 class hosts, but only 4 with classes between 4 and 8: no number');
select pg_temp.batch('b5', 'c5', '{2}', '16:00');
select is(pg_temp.times(), '- - 13 -', '@critical the 5th host starts at 4 sharp: 4 x 3 days + 1, nothing said about the other three');
select pg_temp.batch('b1x', 'c1b', '{6,7}', '09:00'), pg_temp.batch('b1y', 'c1c', '{6}', '08:00'), pg_temp.batch('b1z', 'c1', '{7}', '07:00');
select pg_temp.batch('n' || i, 'c' || i, '{6}', '11:59') from generate_series(2, 4) i;
select is(pg_temp.times(), '- - 13 -', '@critical before 12: one host with 3 pages and 3 more hosts are 4 hosts, no number');
select pg_temp.batch('n5', 'c5', '{6}', '12:00');
select is(pg_temp.times(), '- - 13 -', 'noon is in "12 to 4", not before 12');
update public.batch set start_time = '11:45' where id = pg_temp.id('n5');
select is(pg_temp.times(), '8 - 13 -', 'five hosts before 12: 4 + 3 + 1 classes a week');
update public.batch set day_times = '{"6": ["20:00", "20:45"]}' where id = pg_temp.id('n5');
select is(pg_temp.times(), '- - 13 -', '@critical a different usual time on that day counts: 8 sharp is "after 8", so before 12 has 4 again');
update public.batch set day_times = null where id = pg_temp.id('n5');
insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values (pg_temp.id('n5'), '2026-12-26', '20:00', '20:45');
select is(pg_temp.times(), '8 - 13 -', 'a change on one date only is not a normal week');
update public.batch set active = false, archived_at = now() where id = pg_temp.id('n5');
select is(pg_temp.times(), '- - 13 -', 'an ended batch doesn''t count');
update public.business set status = 'paused', status_reason = 'other' where id = pg_temp.id('c5');
select is(pg_temp.times(), '- - - -', '@critical a paused page''s classes don''t count');
update public.business set status = 'live', status_reason = null where id = pg_temp.id('c5');

-- ---------- Classes held last month ----------
select is(pg_temp.r() -> 'held', 'null'::jsonb, '@critical held by 4 hosts: no number');
select pg_temp.held('b5', 'c5', '2026-10-31'), pg_temp.held('b5', 'c5', '2026-12-01');
select is(pg_temp.r() -> 'held', 'null'::jsonb, '@critical the 5th host held classes the day before and the day after that month: still none');
select pg_temp.held('b5', 'c5', '2026-11-30');
select is(pg_temp.r() ->> 'held', '9', '@critical 5 hosts: 4 x 2 + 1');
select pg_temp.held('b5', 'c5', '2026-11-01');
select is(pg_temp.r() ->> 'held', '10', 'the 1st and the last day of the month are in it');
update public.business set status = 'draft', closed_at = now() where id = pg_temp.id('c5');
select is(pg_temp.r() -> 'held', 'null'::jsonb, '@critical a closed page''s classes don''t count');
update public.business set closed_at = null, status = 'live' where id = pg_temp.id('c5');

-- ---------- Nothing that points to someone (AC 4) ----------
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
values (pg_temp.id('kid'), pg_temp.id('c1'), '9876514477', 'Farida', 'Ishaan', '5-7', 'host_only');
insert into public.enrollment (batch_id, student_id, status) values (pg_temp.id('b1'), pg_temp.id('kid'), 'active');
select ok(pg_temp.r()::text !~* '(zarina|qureshi|farida|ishaan|paper|thing|B2|1187|98765|14477|student|child|fee|tower|host|name|[0-9a-f]{8}-)', '@critical no name, page, tower, flat, number, fee, id or student count in the answer');

-- ---------- The month, in India ----------
select pg_temp.at('2026-12-31 23:59');
select is(pg_temp.r() ->> 'month', '2026-11', '31 December, 23:59 in India: November');
select pg_temp.at('2027-01-01 00:00');
select is(concat_ws(' ', pg_temp.r() ->> 'month', pg_temp.r() ->> 'day'), '2026-12 2027-01-01', '@critical 1 January, 00:00 in India (still 31 December elsewhere): December');
select is(pg_temp.r() -> 'held', 'null'::jsonb, 'December: one host only');
select pg_temp.at('2027-03-31 12:00');
select is(pg_temp.r() ->> 'month', '2027-02', '31 March: February');
select is((select array_agg(distinct target order by target) from public.audit_log where action = 'rwa.report_opened'), array['month:2026-11', 'month:2026-12', 'month:2027-02'], '@critical the audit log holds months, nothing else');

select * from finish();
rollback;
