-- R3b · "Your child's day" (my_day). Run: supabase test db (fresh database).
-- Proves: only the caller's own confirmed children; another parent of the same class, the host, someone the host added but
-- who hasn't said yes, and a signed-out visitor get nothing of it; no flat, phone, UPI ID or other child inside; the
-- number of waiting questions names nobody; today's real times (moved, extra, cancelled); one child's note never stands
-- at a sister; a fee is the one my_fees shows, month by month; a fee per class waits until the month is over; "I've paid",
-- paid and "no fee" are not due; the month's count is the class page's count.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 host · 2 parent (Riya, Kabir) · 3 another parent of the same class (Zoya) · 4 added by the host, no yes yet · 5 nobody
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('3b000000-0000-0000-0000-00000000000' || i)::uuid, '91987651340' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 5) i;
create function pg_temp.u(i int) returns uuid language sql as $$ select ('3b000000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select md5('r3b ' || p)::uuid $$;
create function pg_temp.as_user(i int) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create function pg_temp.nobody() returns void language sql as $$ select set_config('request.jwt.claims', '{"role":"anon"}', true) $$;
create function pg_temp.at(i int, at text) returns jsonb language sql security definer as $$ select private.day_of(pg_temp.u(i), at::timestamp at time zone 'Asia/Kolkata', true) $$;
create function pg_temp.kid(d jsonb, child text, batch text default 'Chess') returns jsonb language sql as $$
  select k from jsonb_array_elements(d -> 'kids') k where k ->> 'child' = child and k ->> 'batch' = batch $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = pg_temp.u(1);
update public.profile set full_name = 'Neha Gupta', flat_no = 'A3-7071', tower_id = (select id from public.tower where code = 'A3') where id = pg_temp.u(2);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at, upi_id)
values (pg_temp.id('page'), pg_temp.u(1), 'class', 'dance', 'Priya Classes', 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', now(), 'live', now(), 'secret-9876513401@okaxis');
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values
  (pg_temp.id('chess'), pg_temp.id('page'), 'Chess', '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 10, 1800, 'monthly'),
  (pg_temp.id('drop'), pg_temp.id('page'), 'Drop-in', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 200, 'per_session'),
  (pg_temp.id('gone'), pg_temp.id('page'), 'Gone', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 300, 'monthly');
insert into public.student (id, business_id, parent_profile_id, parent_phone, parent_name, child_first_name, age_band, consent_state) values
  (pg_temp.id('riya'), pg_temp.id('page'), pg_temp.u(2), '9876513402', 'Neha', 'Riya', '5-7', 'parent_confirmed'),
  (pg_temp.id('kabir'), pg_temp.id('page'), pg_temp.u(2), '9876513402', 'Neha', 'Kabir', '8-10', 'parent_confirmed'),
  (pg_temp.id('zoya'), pg_temp.id('page'), pg_temp.u(3), '9876513403', 'Farah', 'Zoya', '5-7', 'parent_confirmed'),
  (pg_temp.id('unsure'), pg_temp.id('page'), null, '9876513404', 'Asha', 'Unsure', '5-7', 'host_only');
insert into public.enrollment (id, batch_id, student_id, status, joined_on) values
  (pg_temp.id('e-riya'), pg_temp.id('chess'), pg_temp.id('riya'), 'active', private.india_today() - 100),
  (pg_temp.id('e-kabir'), pg_temp.id('chess'), pg_temp.id('kabir'), 'active', private.india_today() - 100),
  (pg_temp.id('e-riya-drop'), pg_temp.id('drop'), pg_temp.id('riya'), 'active', private.india_today() - 100),
  (pg_temp.id('e-riya-gone'), pg_temp.id('gone'), pg_temp.id('riya'), 'active', private.india_today() - 100),
  (pg_temp.id('e-zoya'), pg_temp.id('chess'), pg_temp.id('zoya'), 'active', private.india_today() - 100),
  (pg_temp.id('e-unsure'), pg_temp.id('chess'), pg_temp.id('unsure'), 'active', private.india_today() - 100);
update public.batch set active = false, archived_at = now() where id = pg_temp.id('gone');

-- ---------- Who may ask ----------
select ok(not has_function_privilege('anon', 'public.my_day(boolean)', 'execute'), '@critical signed out can''t call my_day');
select ok(has_function_privilege('authenticated', 'public.my_day(boolean)', 'execute'), 'signed in can');
select ok(not has_function_privilege(r, f, 'execute'), '@critical ' || r || ' can''t call ' || f)
  from unnest(array['anon', 'authenticated', 'service_role']) r,
       unnest(array['private.day_of(uuid, timestamptz, boolean)', 'private.fees_open(uuid, date)', 'private.month_so_far(uuid, date)']) f;

-- ---------- Whose ----------
select pg_temp.as_user(2);
select is((select array_agg((k ->> 'child') || ' ' || (k ->> 'batch') order by o) from jsonb_array_elements(public.my_day() -> 'kids') with ordinality x(k, o)),
  array['Kabir Chess', 'Riya Chess', 'Riya Drop-in'], '@critical her own two children, each class once; the closed class is gone');
select ok(public.my_day()::text !~ 'Zoya|Unsure|Farah|Asha', '@critical no other child and no other parent');
select ok(public.my_day(true)::text !~ '1187|7071|98765134|secret|okaxis|Sharma|Gupta', '@critical no flat, phone number, UPI ID or surname, in the long form too');
select is(public.my_day() -> 'asks', '2'::jsonb, 'two cards wait (Riya, Kabir: no tick on record), as a number');
select ok(not (public.my_day() -> 'kids' -> 0) ? 'month', 'Home doesn''t ask for the month');
select pg_temp.as_user(3);
select is(jsonb_array_length(public.my_day() -> 'kids'), 1, '@critical another parent of the same class sees one child');
select ok(public.my_day(true)::text !~ 'Riya|Kabir|Neha', '@critical … and it is their own');
select pg_temp.as_user(1);
select is(public.my_day() -> 'kids', '[]'::jsonb, '@critical the host gets no child here');
select pg_temp.as_user(4);
select is(public.my_day() -> 'kids', '[]'::jsonb, '@critical added by the host, no yes yet: no child');
select is(public.my_day() -> 'asks', '1'::jsonb, '… one question waits');
select ok(public.my_day()::text !~ 'Unsure|Chess|Priya', '@critical … and it names nobody');
select pg_temp.as_user(5);
select is(public.my_day() - 'today' - 'parent', '{"asks": 0, "kids": []}'::jsonb, 'a neighbour without a child: nothing');
select pg_temp.nobody();
select is(public.my_day(), null, '@critical signed out: nothing at all');

-- ---------- The real day ----------
select pg_temp.as_user(2);
create function pg_temp.day() returns text language sql as $$ select private.india_today()::text $$;
select is((select concat_ws(' ', k ->> 'start', k ->> 'end', k ->> 'expected') from pg_temp.kid(public.my_day(), 'Riya') k), '16:30 17:30 true', 'the usual time');
insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values (pg_temp.id('chess'), private.india_today(), '18:00', '19:00');
select is((select concat_ws(' ', k ->> 'start', k ->> 'end', k ->> 'usual_start') from pg_temp.kid(public.my_day(), 'Riya') k), '18:00 19:00 16:30', 'moved today: the new time, and the usual one');
insert into public.batch_cancel (batch_id, session_date) values (pg_temp.id('drop'), private.india_today());
select is(pg_temp.kid(public.my_day(), 'Riya', 'Drop-in') ->> 'expected', 'false', 'cancelled today: not expected');
select is(pg_temp.kid(pg_temp.at(2, pg_temp.day() || ' 00:00'), 'Riya') ->> 'expected', 'true', 'right after midnight in India it is the new day');

-- ---------- Notes: each child their own ----------
insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason, created_by)
values (pg_temp.id('page'), pg_temp.id('chess'), pg_temp.id('e-kabir'), pg_temp.id('kabir'), 'leave', private.india_today(), private.india_today() + 2, 'travel', pg_temp.u(2));
select is(pg_temp.kid(public.my_day(), 'Kabir') -> 'notices' -> 0 ->> 'kind', 'leave', 'Kabir''s leave stands at Kabir');
select is(pg_temp.kid(public.my_day(), 'Riya') -> 'notices', '[]'::jsonb, '@critical … and never at his sister');
update public.attendance_notice set cancelled_at = now() where enrollment_id = pg_temp.id('e-kabir');
select is(pg_temp.kid(public.my_day(), 'Kabir') -> 'notices', '[]'::jsonb, 'taken back: gone');

-- ---------- Fees: what my_fees shows ----------
create function pg_temp.m(n int default 0) returns date language sql as $$ select (date_trunc('month', private.india_today()) - make_interval(months => n))::date $$;
create function pg_temp.open(child text, batch text default 'Chess') returns text language sql as $$
  select coalesce(string_agg((f ->> 'period') || ' ' || (f ->> 'amount'), ', ' order by f ->> 'period'), '-') from jsonb_array_elements(pg_temp.kid(public.my_day(), child, batch) -> 'fees') f $$;
create function pg_temp.page(e text) returns text language sql as $$
  select coalesce(string_agg((r ->> 'period') || ' ' || (r ->> 'amount'), ', ' order by r ->> 'period'), '-')
    from jsonb_array_elements(public.my_fees(pg_temp.id(e)) -> 'rows') r where r ->> 'status' = 'due' and r ->> 'parent_said_at' is null $$;
select is(pg_temp.open('Riya'), pg_temp.m() || ' 1800', 'this month is due before anyone opened the class page');
select is(pg_temp.open('Riya'), pg_temp.page('e-riya'), '@critical the same sum as on the class page');
update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = pg_temp.id('e-riya');
select is(pg_temp.open('Riya'), pg_temp.m() || ' 1620', 'the discount is in it at once');
select is(pg_temp.open('Riya'), pg_temp.page('e-riya'), '@critical … and on the class page');
insert into public.due (business_id, enrollment_id, period, base, amount) values (pg_temp.id('page'), pg_temp.id('e-riya'), pg_temp.m(1), 1800, 1800);
select is(pg_temp.open('Riya'), pg_temp.m(1) || ' 1800, ' || pg_temp.m() || ' 1620', 'two unpaid months stand apart');
select is(pg_temp.open('Riya'), pg_temp.page('e-riya'), '@critical … the same two');
select lives_ok($$ select public.due_parent_paid((select id from public.due where enrollment_id = pg_temp.id('e-riya') and period = pg_temp.m(1)), true) $$, 'she says the older one is paid');
select is(pg_temp.open('Riya'), pg_temp.m() || ' 1620', '@critical only that month goes, the other stays');
select is(pg_temp.open('Kabir'), pg_temp.m() || ' 1800', '@critical and her brother''s fee is untouched');
update public.due set status = 'waived' where enrollment_id = pg_temp.id('e-riya') and period = pg_temp.m();
select is(pg_temp.open('Riya'), '-', 'no fee this month: nothing is due');
-- F2, 1 Jan 2027: on the first of a month "the first day of this month" is today, whose class was cancelled above, and the
-- database (rightly) takes no mark for a cancelled day, so this file was red on that one day. There the cancellation
-- steps aside for the mark, and comes back in the mark's place before the count "with a cancelled day" below. On every
-- other day these two statements change nothing. Every check runs on every day.
delete from public.batch_cancel where batch_id = pg_temp.id('drop') and session_date = pg_temp.m();
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by) values (pg_temp.id('drop'), pg_temp.id('e-riya-drop'), pg_temp.id('riya'), pg_temp.m(), 'present', pg_temp.u(1));
select is(pg_temp.open('Riya', 'Drop-in'), '-', 'a fee per class waits until the month is over');
select isnt(pg_temp.page('e-riya-drop'), '-', '… the class page counts it up, as before');
insert into public.due (business_id, enrollment_id, period, base, amount, sessions) values (pg_temp.id('page'), pg_temp.id('e-riya-drop'), pg_temp.m(1), 800, 800, 4);
select is(pg_temp.open('Riya', 'Drop-in'), pg_temp.m(1) || ' 800', '… last month''s is due');
with gone as (delete from public.attendance where batch_id = pg_temp.id('drop') and session_date = pg_temp.m() and pg_temp.m() = private.india_today() returning 1)
insert into public.batch_cancel (batch_id, session_date) select pg_temp.id('drop'), private.india_today() from gone;

-- ---------- This month: the host's marks, counted as on the class page ----------
create function pg_temp.count_page(e text) returns text language sql as $$
  select concat_ws('/', count(*) filter (where r ->> 'status' = 'present'), count(r ->> 'status'), count(*) filter (where r ->> 'status' is null))
    from jsonb_array_elements(public.my_attendance(pg_temp.id(e)) -> 'rows') r
   where (r ->> 'makeup')::boolean is not true and (r ->> 'date')::date >= pg_temp.m() $$;
create function pg_temp.count_day(child text, batch text) returns text language sql as $$
  select concat_ws('/', k -> 'month' ->> 'present', k -> 'month' ->> 'marked', k -> 'month' ->> 'unmarked') from pg_temp.kid(public.my_day(true), child, batch) k $$;
insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by)
select pg_temp.id('chess'), pg_temp.id('e-riya'), pg_temp.id('riya'), d::date, case when extract(day from d)::int % 3 = 0 then 'absent' else 'present' end, pg_temp.u(1)
  from generate_series(pg_temp.m(), private.india_today(), interval '1 day') d where extract(day from d)::int % 5 <> 4;
select is(pg_temp.count_day('Riya', 'Chess'), pg_temp.count_page('e-riya'), '@critical the count is the class page''s count');
select is(pg_temp.count_day('Riya', 'Drop-in'), pg_temp.count_page('e-riya-drop'), '… also with a cancelled day');
insert into public.batch_extra_slot (id, batch_id, session_date, start_time, end_time, picked_only) values (pg_temp.id('slot'), pg_temp.id('chess'), private.india_today(), '20:00', '21:00', false);
select is(pg_temp.count_day('Kabir', 'Chess'), pg_temp.count_page('e-kabir'), '… and with a second class today');
select is(pg_temp.kid(public.my_day(true), 'Kabir') -> 'month' ->> 'present', '0', 'his sister''s marks are not his');

select * from finish();
rollback;
