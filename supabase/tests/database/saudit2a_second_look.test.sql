-- S-AUDIT 2a · Second look at the page rules, account deletion and tiffin payments. Run: supabase test db.
-- Proves: the reason on a page follows the report that was decided; events follow the page rules; a draft that changed its
-- type is read as what it is now; a host's name is a name; an account whose deletion has begun can't be kept; no tiffin
-- month is added after a plan ends, and a customer stays as long as a month on their row does.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('a0000000-0000-0000-0000-00000002e00' || i)::uuid, '91999008250' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 5) i;
update public.profile set full_name = 'Hema Kulkarni', tower_id = (select id from public.tower where code = 'B2') where id = 'a0000000-0000-0000-0000-00000002e001';
select private.grant_admin_by_phone('919990082503');
create function pg_temp.u(i int) returns uuid language sql immutable as $$ select ('a0000000-0000-0000-0000-00000002e00' || i)::uuid $$;
create function pg_temp.as_user(i int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true);
end $$;
create function pg_temp.pg(n int) returns uuid language sql immutable as $$ select ('2ae00000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.d(n int) returns date language sql security definer as $$ select private.india_today() + n $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, timings_note, host_states_at, status, published_at)
select pg_temp.pg(n), pg_temp.u(o), ty, cat, 'Page ' || nm, 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', 'Weekdays', now(), st, case st when 'live' then now() end
  from (values (1, 1, 'class', 'art_craft', 'One', 'live'), (2, 1, 'class', 'art_craft', 'Two', 'live'), (3, 4, 'class', 'art_craft', 'Three', 'live'),
               (4, 5, 'food', 'tiffin', 'Four', 'draft'), (5, 5, 'class', 'art_craft', 'Five', 'draft')) q(n, o, ty, cat, nm, st);
create function pg_temp.report(n int, r text) returns uuid language sql security definer as $$
  insert into public.page_report (business_id, page_name, reporter_id, reason, respond_by) values (pg_temp.pg(n), 'Page', case r when 'child_safety' then pg_temp.u(2) else pg_temp.u(1) end, r, now() + interval '1 day') returning id $$;
grant execute on function pg_temp.report(int, text) to authenticated;
create function pg_temp.why(n int) returns text language sql security definer as $$ select concat_ws(' ', b.status, b.status_reason, b.stop_reason) from public.business b where b.id = pg_temp.pg(n) $$;
grant execute on function pg_temp.why(int) to authenticated;

-- ---------- 1. The reason follows the report ----------
set local role authenticated;
select pg_temp.as_user(3);
select lives_ok($$select public.admin_page_status(pg_temp.pg(3), 'pause', 'photos')$$, 'a page is paused for its photos');
select lives_ok($$select public.admin_page_report_decide(pg_temp.report(3, 'child_safety'), 'keep')$$, 'then a report is decided: keep paused');
select is(pg_temp.why(3), 'paused child_safety', '@critical the page now carries the reason of that report');
select lives_ok($$select public.admin_page_report_decide(pg_temp.report(3, 'misleading'), 'keep')$$, 'a lighter report after it');
select is(pg_temp.why(3), 'paused child_safety', '@critical does not replace the reason');
select lives_ok($$select public.admin_page_report_decide(pg_temp.report(5, 'child_safety'), 'unpublish')$$, 'a report about a page that is a draft by now');
select is(pg_temp.why(5), 'draft child_safety child_safety', '@critical is remembered on the draft');

-- ---------- 2. Events ----------
reset role;
update private.app_setting set value = 'on' where key = 'events';
insert into public.host_tool (profile_id, tool, enabled) values (pg_temp.u(1), 'events', true);
create function pg_temp.save(n int, e uuid default null, nm text default 'Clay workshop') returns jsonb language sql as $$
  select public.host_event_save(pg_temp.pg(n), e, jsonb_build_object('name', nm, 'about', 'Make two pots.', 'kind', 'workshop', 'start_date', pg_temp.d(5), 'start_time', '16:00',
    'end_time', '18:00', 'place', 'home', 'age_band', '5-7', 'seats', '4', 'price', '300')) $$;
grant execute on function pg_temp.save(int, uuid, text) to authenticated;
set local role authenticated;
select pg_temp.as_user(1);
select is(pg_temp.save(1) ->> 'ok', 'true', 'a host adds an event');
reset role;
select id as ev from public.event where business_id = pg_temp.pg(1) \gset
set local role authenticated;
select pg_temp.as_user(3);
select lives_ok($$select public.admin_page_status(pg_temp.pg(2), 'pause', 'child_safety')$$, 'one of their pages is paused');
select pg_temp.as_user(1);
select is(pg_temp.save(1) ->> 'problem', 'held', '@critical no new event on the other page meanwhile');
select is(pg_temp.save(1, :'ev', 'Pot painting') ->> 'problem', 'held', 'and no change to one');
select is(public.host_event_cancel(:'ev') ->> 'ok', 'true', 'cancelling still works');
select pg_temp.as_user(3);
select lives_ok($$select public.admin_page_status(pg_temp.pg(2), 'resume')$$, 'resumed');
select pg_temp.as_user(1);
select is(pg_temp.save(1) ->> 'ok', 'true', 'events work again');
reset role;
alter table public.event disable trigger event_content_guard;
update public.event set about = 'Order your tiffin here.' where business_id = pg_temp.pg(1) and status = 'on';
alter table public.event enable trigger event_content_guard;
select is((private.page_content_problem(b))[1], 'class_food', '@critical the last look before publishing reads the events too') from public.business b where b.id = pg_temp.pg(1);

-- ---------- 3. A draft that changed its type ----------
insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values (pg_temp.pg(4), 'Paneer thali', 12000, 'veg', '{none}');
update public.business set type = 'service', category = 'tailoring' where id = pg_temp.pg(4);
select is(private.page_content_problem(b), null, 'an item from before is not shown, so it does not stop the page') from public.business b where b.id = pg_temp.pg(4);
select throws_ok($$update public.business set category = 'fresh_tiffin_home' where id = pg_temp.pg(4)$$, '23514', null, '@critical a category that is not on the list is read like any word');

-- ---------- 4. A host's name ----------
set local role authenticated;
select pg_temp.as_user(1);
select throws_ok($$update public.profile set full_name = '9876543210 Hema' where id = auth.uid()$$, '23514', 'no phone number on a public page', '@critical a phone number is not a name');
select throws_ok($$update public.profile set full_name = 'B2-102 Hema' where id = auth.uid()$$, '23514', 'no flat number on a public page', '@critical nor is a flat number');
select lives_ok($$update public.profile set full_name = 'Hema K. Kulkarni 2nd' where id = auth.uid()$$, 'any other name is fine');
reset role;

-- ---------- 5. An account whose deletion has begun ----------
select pg_temp.as_user(2);
select isnt(public.account_delete_request(), null, 'a resident asks');
update public.account_deletion set requested_at = now() - interval '8 days', due_at = now() - interval '1 minute' where profile_id = pg_temp.u(2);
select is((select count(*)::int from public.system_account_delete_due() where profile_id = pg_temp.u(2)), 1, 'the nightly job begins');
select is(public.account_delete_cancel(), false, '@critical it can no longer be kept');
select public.account_delete_request();
select ok((select due_at < now() and cancelled_at is null from public.account_deletion where profile_id = pg_temp.u(2)), 'asking again does not move the date');

-- ---------- 6. Tiffin: no month after the end, and a month keeps its customer ----------
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id) values (pg_temp.pg(6), pg_temp.u(4), 'food', 'tiffin', 'Page Six', 'tower', (select id from public.tower where code = 'B2'));
insert into public.tiffin_plan (id, business_id, name, days, price_paise, active, off_on) values
  (pg_temp.pg(61), pg_temp.pg(6), 'On', '{1}', 300000, true, null),
  (pg_temp.pg(62), pg_temp.pg(6), 'Off this month', '{1}', 300000, false, pg_temp.d(0)),
  (pg_temp.pg(63), pg_temp.pg(6), 'Off before', '{1}', 300000, false, (date_trunc('month', pg_temp.d(0)) - interval '1 day')::date),
  (pg_temp.pg(64), pg_temp.pg(6), 'Off long ago', '{1}', 300000, false, (date_trunc('month', pg_temp.d(0)) - interval '15 months')::date);
insert into public.tiffin_subscriber (id, plan_id, business_id, first_name, tower_id, start_on)
select pg_temp.pg(10 + n), pg_temp.pg(n), pg_temp.pg(6), 'Cust' || n, (select id from public.tower where code = 'B2'), pg_temp.d(-500) from generate_series(61, 64) n;
select pg_temp.as_user(4);
select is((select string_agg(d ->> 'name', ' ' order by d ->> 'name') from jsonb_array_elements(public.tiffin_dues(pg_temp.pg(6))) d), 'Cust61 Cust62', '@critical no new month for a plan that ended before this one');
insert into public.tiffin_due (subscriber_id, business_id, month, amount_paise) values (pg_temp.pg(74), pg_temp.pg(6), (date_trunc('month', pg_temp.d(0)) - interval '2 months')::date, 300000);
select public.system_food_extras_nightly();
select ok(exists (select 1 from public.tiffin_subscriber where id = pg_temp.pg(74)), '@critical a customer with a recent month stays');
select is((select count(*)::int from public.tiffin_due where subscriber_id = pg_temp.pg(74)), 1, 'with the month');
update public.tiffin_due set month = (month - interval '13 months')::date where subscriber_id = pg_temp.pg(74);
select public.system_food_extras_nightly();
select is((select count(*)::int from public.tiffin_subscriber where id = pg_temp.pg(74)), 0, 'and goes after it');
update public.business set closed_at = now() - interval '40 days', status = 'draft' where id = pg_temp.pg(6);
delete from public.tiffin_due where business_id = pg_temp.pg(6);
select is(jsonb_array_length(public.tiffin_dues(pg_temp.pg(6))), 0, 'a closed page adds no month');

select * from finish();
rollback;
