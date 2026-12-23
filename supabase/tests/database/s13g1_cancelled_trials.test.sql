-- S13g1 · A cancelled class and the free trial in it. Run: supabase test db (fresh database).
-- Proves, with a fixed clock: a cancelled / holiday / ended class tells the person who asked exactly once, Undo inside the
-- delay tells nobody, a new time and "back on" are told once each, never a child's name, flat or number; only the server
-- can ask who to tell; the child can ask again after a cancelled class and never after one that took place (even when the
-- class is ended for good later); the host can't answer a cancelled day and isn't asked "Enrol?"; the nightly job closes
-- it as cancelled; an old alert record can't cause a second alert; the parent's other rules (3 open, 30 days) still hold.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 host · 2 parent · 3 another host · 4 another parent
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('13910000-0000-0000-0000-00000000000' || i)::uuid, '91987651391' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 4) i;
create function pg_temp.u(i int) returns uuid language sql as $$ select ('13910000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select md5('s13g1 ' || p)::uuid $$;
create function pg_temp.as_user(i int) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', 'aal1')::text, true); end $$;
create temp table t (k text primary key, v text) on commit drop;
insert into t select 'today', private.india_today()::text;
create function pg_temp.d(plus int) returns date language sql as $$ select v::date + plus from t where k = 'today' $$;
create function pg_temp.at(plus int, hhmm text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$',
                 ((pg_temp.d(plus) + hhmm::time) at time zone 'Asia/Kolkata')::text);
end $$;
-- Ask as user i: the new request's id (or the problem). Only the next 3 class days are open, so for a later day the
-- question is asked 2 days before it, and the clock goes back to where it was.
create function pg_temp.ask(i int, b text, plus int, kid text) returns text language plpgsql as $$
declare r jsonb; was timestamptz := private.clock();
begin
  if was < ((pg_temp.d(plus - 2) + time '10:00') at time zone 'Asia/Kolkata') then perform pg_temp.at(plus - 2, '10:00'); end if;
  perform pg_temp.as_user(i);
  r := public.trial_request_create(pg_temp.id(b), pg_temp.d(plus), kid is null, kid, '5-7', 'child-1', 'en');
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$', was::text);
  return coalesce(r ->> 'id', r ->> 'problem');
end $$;
create function pg_temp.yes(rid text) returns text language plpgsql as $$
declare r jsonb;
begin perform pg_temp.as_user(1); r := public.host_trial_decide(rid::uuid, true); return coalesce(r ->> 'state', r ->> 'problem'); end $$;
-- What the server would send now, as text: "off Kathak +3 16:30" (day as an offset from today).
create function pg_temp.told(i int) returns text[] language sql as $$
  select coalesce(array_agg(concat_ws(' ', x.kind, x.class, '+' || (x.slot_date - pg_temp.d(0)), x.slot_start) order by x.trial), '{}') from public.system_push_trial_changes(pg_temp.u(i)) x $$;
create function pg_temp.mine(i int, rid text) returns jsonb language plpgsql as $$
begin perform pg_temp.as_user(i); return (select x from jsonb_array_elements(public.my_trials()) x where x ->> 'id' = rid); end $$;
create function pg_temp.hers(rid text) returns jsonb language plpgsql as $$
begin perform pg_temp.as_user(1); return (select x from jsonb_array_elements(public.host_trial_requests()) x where x ->> 'id' = rid); end $$;
create function pg_temp.cancel(b text, plus int) returns text language plpgsql as $$
begin perform pg_temp.as_user(1); return public.batch_cancel_set(pg_temp.id(b), pg_temp.d(plus)) ->> 'ok'; end $$;
create function pg_temp.uncancel(b text, plus int) returns void language plpgsql as $$
begin perform pg_temp.as_user(1); perform public.batch_cancel_remove(pg_temp.id(b), pg_temp.d(plus)); end $$;

select pg_temp.at(0, '10:00');
update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-1187' where id = pg_temp.u(1);
update public.profile set full_name = 'Neha Gupta', flat_no = 'A3-7071' where id = pg_temp.u(2);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at, offers_trial, trial_note)
select pg_temp.id(p), pg_temp.u(o), 'class', 'dance', p || ' Classes', 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', now(), 'live', now(), true, 'Water bottle'
  from (values ('priya', 1), ('second', 1), ('other', 3)) v(p, o);
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
select pg_temp.id(b), pg_temp.id(p), b, '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 10, 98765, 'monthly'
  from (values ('kathak', 'priya'), ('garba', 'priya'), ('bhangra', 'second'), ('chess', 'other')) v(b, p);

-- ---------- Who may call what ----------
select ok(not has_function_privilege(r, 'public.system_push_trial_changes(uuid)', 'execute'), '@critical ' || r || ' can''t ask who has a trial')
  from unnest(array['anon', 'authenticated']) r;
select ok(has_function_privilege('service_role', 'public.system_push_trial_changes(uuid)', 'execute'), 'the server can');
select ok(not has_function_privilege('anon', f, 'execute'), '@critical signed out can''t call ' || f)
  from unnest(array['public.my_trials()', 'public.my_trial_updates()', 'public.host_trial_requests()', 'public.host_trial_waiting()',
                    'public.host_trial_decide(uuid, boolean)', 'public.trial_request_create(uuid, date, boolean, text, text, text, text)']) f;
select ok(not has_function_privilege(r, 'private.trial_day(public.trial_request)', 'execute'), '@critical ' || r || ' can''t call trial_day')
  from unnest(array['anon', 'authenticated', 'service_role']) r;
select ok(not has_function_privilege('authenticated', 'public.system_purge_trials()', 'execute'), '@critical signed in can''t run the nightly job');

-- ---------- One alert, Undo, back on, a new time ----------
insert into t select 'riya', pg_temp.ask(2, 'kathak', 3, 'Riya');
select is(pg_temp.told(1), '{}', 'nothing to tell before the host answers');
select is(pg_temp.yes(v), 'accepted', 'accepted') from t where k = 'riya';
select is(pg_temp.told(1), '{}', 'nor right after');
select is(pg_temp.cancel('kathak', 3), 'true', 'she cancels that day');
select pg_temp.uncancel('kathak', 3);
select is(pg_temp.told(1), '{}', '@critical Undo inside the delay: nobody is told');
select pg_temp.cancel('kathak', 3);
select is(pg_temp.told(3), '{}', '@critical another host''s id tells nothing about this trial');
select is(pg_temp.told(1), array['off kathak +3 16:30'], '@critical a cancelled class: told once');
select is(pg_temp.told(1), '{}', '@critical and never again for the same change');
delete from private.push_log where created_at < now() - interval '3 days';
select ok((select created_at > now() + interval '2 days' from private.push_log where key like 'trialday:%'), 'the record outlives the nightly 3-day clean-up');
select pg_temp.uncancel('kathak', 3);
select is(pg_temp.told(1), array['back kathak +3 16:30'], 'back on: told once');
select is(pg_temp.told(1), '{}', 'once');
select pg_temp.cancel('kathak', 3);
select is(pg_temp.told(1), array['off kathak +3 16:30'], 'cancelled again after "back on": told again');
select pg_temp.uncancel('kathak', 3);
select is(pg_temp.told(1), array['back kathak +3 16:30'], '(back on)');
select pg_temp.as_user(1);
select public.batch_time_change_set(pg_temp.id('kathak'), pg_temp.d(3), '18:00', '19:00');
select is(pg_temp.told(1), array['time kathak +3 18:00'], '@critical a new time: told once, with the new time');
select is(pg_temp.told(1), '{}', 'once');
select is(pg_temp.mine(2, v) ->> 'start', '18:00', 'the card shows it') from t where k = 'riya';
select pg_temp.as_user(1);
select public.batch_time_change_remove(pg_temp.id('kathak'), pg_temp.d(3));
select is(pg_temp.told(1), array['time kathak +3 16:30'], 'the usual time again');
-- What an alert can hold: these columns, and nothing about a child, a flat or a number in them.
select is((select array_agg(p.parameter_name::text order by p.ordinal_position) from information_schema.parameters p
            join information_schema.routines r on r.specific_name = p.specific_name
           where r.routine_schema = 'public' and r.routine_name = 'system_push_trial_changes' and p.parameter_mode = 'OUT'),
          array['profile_id', 'trial', 'kind', 'class', 'slot_date', 'slot_start'], '@critical an alert has no child, flat, number or host name');
select pg_temp.cancel('kathak', 3);
select ok((select x::text !~* '(Riya|Priya|Neha|1187|7071|98765139)' and x.profile_id = pg_temp.u(2) from public.system_push_trial_changes(pg_temp.u(1)) x), '@critical and goes to the person who asked');

-- ---------- What both sides see ----------
select is((select concat_ws(' ', x ->> 'state', x ->> 'off', x ->> 'again', x ->> 'can_cancel', x ->> 'flat', x ->> 'note') from pg_temp.mine(2, v) x), 'accepted true true false', '@critical the card: cancelled, ask again, no address') from t where k = 'riya';
select is((select concat_ws(' ', x ->> 'state', x ->> 'off', x ->> 'flat') from jsonb_array_elements(public.my_trial_updates()) x where x ->> 'id' = v), 'accepted true', '@critical Updates says so too, without the address') from t where k = 'riya';
select is((select concat_ws(' ', x ->> 'state', x ->> 'off', x ->> 'decide') from pg_temp.hers(v) x), 'accepted true false', 'the host: class cancelled') from t where k = 'riya';
select pg_temp.at(3, '18:30');
select is(pg_temp.hers(v) ->> 'decide', 'false', '@critical after the class time: no "Enrol?"') from t where k = 'riya';
select pg_temp.as_user(1);
select is(public.host_trial_waiting(), 0, 'nothing waits for her');
select pg_temp.at(4, '09:00');
select is(pg_temp.hers(v), null, 'the next day it leaves her list') from t where k = 'riya';
select pg_temp.at(0, '10:00');

-- ---------- The child can ask again ----------
insert into t select 'riya2', pg_temp.ask(2, 'kathak', 4, 'riya');
select ok(v ~ '^[0-9a-f-]{36}$', '@critical after a cancelled class the same child can ask again') from t where k = 'riya2';
select results_eq($$ select status, child_first_name from public.trial_request where id = (select v::uuid from t where k = 'riya') $$,
                  $$ values ('cancelled', null::text) $$, 'the old one is closed in the same step, without the name');
select pg_temp.uncancel('kathak', 3);
select is((select status from public.trial_request where id = (select v::uuid from t where k = 'riya')), 'cancelled', 'and stays closed when that class comes back');
select is(pg_temp.told(1), '{}', 'with no alert about it');
select pg_temp.as_user(2);
select is((select array_agg(x ->> 'state' order by x ->> 'date') from jsonb_array_elements(public.my_trials()) x where x ->> 'child' = 'riya' or x ->> 'id' = (select v from t where k = 'riya')), array['cancelled', 'requested'], 'the parent sees both');
select is(pg_temp.ask(2, 'kathak', 5, 'Riya'), 'already', '@critical but not a third while the second is open');
select is(pg_temp.ask(2, 'garba', 5, 'Riya'), 'already', 'nor in another class of the same page');

-- ---------- Not answered yet ----------
select is(pg_temp.mine(2, v) ->> 'off', 'false', 'waiting, class on') from t where k = 'riya2';
select pg_temp.cancel('kathak', 4);
select is((select concat_ws(' ', x ->> 'state', x ->> 'off', x ->> 'again', x ->> 'can_cancel') from pg_temp.mine(2, v) x), 'requested true true false', 'waiting, class cancelled: the card says so') from t where k = 'riya2';
select is(pg_temp.yes(v), 'gone', '@critical she can''t accept a trial for a cancelled day') from t where k = 'riya2';
select is(public.host_trial_decide(v::uuid, false) ->> 'problem', 'gone', 'nor decline it (that would block the child for 30 days)') from t where k = 'riya2';
select is(public.host_trial_waiting(), 0, 'it doesn''t wait for her answer');
select is(pg_temp.told(1), '{}', 'no alert for a request she never answered');
insert into t select 'riya3', pg_temp.ask(2, 'kathak', 5, 'Riya');
select ok(v ~ '^[0-9a-f-]{36}$', 'the parent can ask for another day') from t where k = 'riya3';

-- ---------- 3 open requests: a cancelled one doesn't count ----------
insert into t select 'k' || i, pg_temp.ask(2, 'kathak', 6, k) from unnest(array['Aarav', 'Esha']) with ordinality x(k, i);
select is(pg_temp.ask(2, 'kathak', 7, 'Mira'), 'max_open', '@critical three open requests are still the limit');
select pg_temp.cancel('kathak', 6);
select ok(pg_temp.ask(2, 'kathak', 7, 'Mira') ~ '^[0-9a-f-]{36}$', 'two of them cancelled: there is room');

-- ---------- A trial that took place still blocks, whatever happens later ----------
insert into t select 'dev', pg_temp.ask(4, 'garba', 1, 'Dev');
select is(pg_temp.yes(v), 'accepted', '(accepted)') from t where k = 'dev';
select pg_temp.at(1, '17:31');
select is(pg_temp.hers(v) ->> 'decide', 'true', 'after a class that took place she is asked') from t where k = 'dev';
select pg_temp.at(2, '10:00');
select is(pg_temp.ask(4, 'garba', 4, 'Dev'), 'already', '@critical after a class that took place: no second free trial');
update public.batch set active = false, archived_at = private.clock() where id = pg_temp.id('garba');
select is(pg_temp.ask(4, 'kathak', 8, 'Dev'), 'already', '@critical not even when that class is ended for good afterwards');
select is(pg_temp.mine(4, v) ->> 'off', 'false', 'and the card doesn''t say cancelled') from t where k = 'dev';
select pg_temp.at(0, '10:00');

-- ---------- Holiday, class ended, page closed, a new usual time ----------
insert into t select 'zoya', pg_temp.ask(4, 'kathak', 9, 'Zoya');
select pg_temp.yes(v) from t where k = 'zoya';
select pg_temp.as_user(1);
select public.batch_holiday_set(pg_temp.id('priya'), null, pg_temp.d(8), pg_temp.d(10));
select is(pg_temp.told(1), array['off kathak +9 16:30'], 'a holiday: told once');
select pg_temp.uncancel('kathak', 9);
select is(pg_temp.told(1), array['back kathak +9 16:30'], '(back on)');
update public.batch set start_time = '17:00', end_time = '18:00' where id = pg_temp.id('kathak');
select is(pg_temp.told(1), array['time kathak +9 17:00'], 'a new usual time: told once');
update public.batch set days = array_remove(days, extract(isodow from pg_temp.d(9))::int), start_time = '19:00', end_time = '20:00' where id = pg_temp.id('kathak');
select is(pg_temp.told(1), '{}', 'moved to other weekdays: no "new time" for a day without a class');
insert into t select 'anu', pg_temp.ask(4, 'bhangra', 5, 'Anu');
select pg_temp.yes(v) from t where k = 'anu';
select pg_temp.as_user(1);
select public.business_close(pg_temp.id('second'));
update public.batch set archived_at = private.clock() where id = pg_temp.id('bhangra');
select is(pg_temp.told(1), array['off bhangra +5 16:30'], 'the page is closed: told once');
select is((select concat_ws(' ', x ->> 'off', x ->> 'again') from pg_temp.mine(4, v) x), 'true false', 'cancelled, but no "Ask for another day" on a closed page') from t where k = 'anu';

-- ---------- Accepting after a time change; the day is over ----------
insert into t select 'ira', pg_temp.ask(4, 'kathak', (select min(i) from generate_series(1, 3) i where extract(isodow from pg_temp.d(i)) <> extract(isodow from pg_temp.d(9)) and i <> 3), 'Ira');
select pg_temp.as_user(1);
select public.batch_time_change_set(pg_temp.id('kathak'), slot_date, '20:30', '21:30') from public.trial_request where id = (select v::uuid from t where k = 'ira');
select is(pg_temp.yes(v), 'accepted', 'accepted at the day''s new time') from t where k = 'ira';
select is((select r.slot_start from public.trial_request r where r.id = v::uuid), '20:30', 'which is the time she said yes to') from t where k = 'ira';
select is(pg_temp.told(1), '{}', 'so no second alert about it');
select pg_temp.at(14, '10:00');
update public.batch set active = false, archived_at = private.clock() where business_id = pg_temp.id('priya') and active;
select is(pg_temp.told(1), '{}', 'nothing is told about days that are over');

-- ---------- Nightly ----------
select is((select x ->> 'expired' || '/' || (x ->> 'class_off') from (select public.system_purge_trials() as x) y) is not null, true, 'the nightly job runs');
select is((select status from public.trial_request where id = (select v::uuid from t where k = 'dev')), 'ended', 'a trial that took place: ended');
select is((select status from public.trial_request where id = (select v::uuid from t where k = 'riya2')), 'cancelled', '@critical never answered, class cancelled: cancelled, not "didn''t answer in time"');
select is((select status from public.trial_request where id = (select v::uuid from t where k = 'k1')), 'cancelled', 'the same');
select is((select status from public.trial_request where id = (select v::uuid from t where k = 'riya3')), 'expired', 'never answered, class on: expired');
select is((select status from public.trial_request where id = (select v::uuid from t where k = 'anu')), 'cancelled', '@critical accepted, class cancelled: cancelled, not ended');
select is((select count(*)::int from public.trial_request where status not in ('requested', 'accepted') and child_first_name is not null), 0, '@critical every closed one has lost the child''s name');

select * from finish();
rollback;
