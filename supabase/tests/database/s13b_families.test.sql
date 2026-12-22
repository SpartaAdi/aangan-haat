-- S13b run 2 · Families list and offer text. Run: supabase test db (fresh database).
-- Proves: RLS and no direct reads or writes on family_tag; both switches start Off and Off answers nothing; the list
-- shows no number, name or detail the host can't already see (open and closed trials, waitlist before and after Offer
-- seat, one of two classes left, past the clean-up); one line per family, joined only when the parent confirmed;
-- "Asked not to be messaged" takes the whole family out of Offer text; tags go in every deletion path and move when a
-- family joins; the family and the host find them in their downloads, nobody else reads them anywhere.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- H host · H2 other host · M admin · X resident · p1 … p9 parents
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('a0000000-0000-0000-0000-0000013f000' || i)::uuid, '9198765016' || lpad(i::text, 2, '0'), now(), 'authenticated', 'authenticated' from generate_series(1, 9) i
union all select ('b0000000-0000-0000-0000-0000013f000' || i)::uuid, '91999000136' || i, now(), 'authenticated', 'authenticated' from generate_series(1, 4) i;
create function pg_temp.pid(i int) returns uuid language sql as $$ select ('a0000000-0000-0000-0000-0000013f000' || i)::uuid $$;
create function pg_temp.hid(i int) returns uuid language sql as $$ select ('b0000000-0000-0000-0000-0000013f000' || i)::uuid $$; -- 1 H · 2 H2 · 3 M · 4 X
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2',
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)))::text, true); end $$;
create function pg_temp.p(i int) returns void language sql as $$ select pg_temp.as_user(pg_temp.pid(i)) $$;
create function pg_temp.h(i int default 1) returns void language sql as $$ select pg_temp.as_user(pg_temp.hid(i)) $$;
create function pg_temp.d(n int) returns date language sql security definer as $$ select private.india_today() + n $$;
create function pg_temp.biz(i int default 1) returns uuid language sql as $$ select ('13f11111-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.b(i int default 1) returns uuid language sql as $$ select ('13fb0000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.sid(i int) returns uuid language sql as $$ select ('13f50000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.tr(i int) returns uuid language sql as $$ select ('13fc0000-0000-0000-0000-00000000000' || i)::uuid $$;
create function pg_temp.wa(i int) returns uuid language sql as $$ select ('13fd0000-0000-0000-0000-00000000000' || i)::uuid $$;
-- The host's line that names this child, as she gets it.
create function pg_temp.line(c text) returns jsonb language sql as $$
  select l from jsonb_array_elements(public.host_families()) l where exists (select 1 from jsonb_array_elements(l -> 'children') k where k ->> 'name' = c) $$;
-- "class: Aarav, Zoya | left: …" who may get an offer.
create function pg_temp.offers(g text) returns text language sql as $$
  select coalesce(string_agg(p ->> 'phone', ' ' order by p ->> 'phone'), '') from jsonb_array_elements(public.host_offer_people() -> g) p $$;
create function pg_temp.tags(k text, i uuid) returns text language sql security definer as $$
  select coalesce(string_agg(g.tag, ' ' order by g.tag), '') from public.family_tag g
   where (k = 's' and g.student_id = i) or (k = 't' and g.trial_id = i) or (k = 'w' and g.waitlist_id = i) $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

update public.profile set full_name = 'Priya Sharma', flat_no = 'B2-102' where id = pg_temp.hid(1);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.hid(3);
update public.profile set full_name = 'Parent' || right(id::text, 1) || ' Surname', flat_no = 'A4-707' where id in (select pg_temp.pid(i) from generate_series(1, 9) i);
insert into public.business (id, owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at)
select pg_temp.biz(i), pg_temp.hid(case when i = 3 then 2 else 1 end), 'class', 'dance', 'Page ' || i, 'tower', (select id from public.tower where code = 'B2'), 'Classes for children, every week.', now(), 'live', now() from generate_series(1, 3) i;
insert into public.batch (id, business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
values (pg_temp.b(1), pg_temp.biz(1), 'Dance', '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 30, 1500, 'monthly'),
       (pg_temp.b(2), pg_temp.biz(1), 'Chess', '{1,3}', '18:30', '19:30', '5-7', 30, 1500, 'monthly'),
       (pg_temp.b(3), pg_temp.biz(2), 'Art', '{2}', '18:30', '19:30', '5-7', 30, 1500, 'monthly'),
       (pg_temp.b(4), pg_temp.biz(3), 'Other host', '{2}', '18:30', '19:30', '5-7', 30, 1500, 'monthly');
-- 1 Aarav (p1, linked): left Dance, still in Chess · 2 Zoya, his sister (p1): in Art, on the second page
-- 3 Kabir (p3, NOT confirmed): in Dance · 4 Myra (p4): left 10 days ago · 5 Ira (p5): left 89 days ago
-- 6 Old (p6): left 90 days ago, the clean-up hasn't run yet · 7 the host's own child · 8 "Not me" · 9 the other host's student
insert into public.student (id, business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state, parent_not_them_at) values
  (pg_temp.sid(1), pg_temp.biz(1), '9876501601', 'Neha Gupta', 'Aarav', '5-7', pg_temp.pid(1), 'parent_confirmed', null),
  (pg_temp.sid(2), pg_temp.biz(2), '9876501601', 'Neha', 'Zoya', '5-7', pg_temp.pid(1), 'parent_confirmed', null),
  (pg_temp.sid(3), pg_temp.biz(1), '9876501603', 'Asha', 'Kabir', '5-7', null, 'host_only', null),
  (pg_temp.sid(4), pg_temp.biz(1), '9876501604', 'Dev', 'Myra', '5-7', pg_temp.pid(4), 'parent_confirmed', null),
  (pg_temp.sid(5), pg_temp.biz(1), '9876501605', null, 'Ira', '5-7', null, 'host_only', null),
  (pg_temp.sid(6), pg_temp.biz(1), '9876501606', 'Om', 'Oldchild', '5-7', null, 'host_only', null),
  (pg_temp.sid(7), pg_temp.biz(1), '9990001361', 'Priya', 'Tara', '5-7', pg_temp.hid(1), 'parent_confirmed', null),
  (pg_temp.sid(8), pg_temp.biz(1), '9876501608', 'Wrong', 'Vir', '5-7', null, 'host_only', now()),
  (pg_temp.sid(9), pg_temp.biz(3), '9876501601', 'Neha', 'Secretchild', '5-7', pg_temp.pid(1), 'parent_confirmed', null);
insert into public.enrollment (batch_id, student_id, joined_on, status, left_on) values
  (pg_temp.b(1), pg_temp.sid(1), pg_temp.d(-200), 'left', pg_temp.d(-5)), (pg_temp.b(2), pg_temp.sid(1), pg_temp.d(-200), 'active', null),
  (pg_temp.b(3), pg_temp.sid(2), pg_temp.d(-200), 'active', null), (pg_temp.b(1), pg_temp.sid(3), pg_temp.d(-200), 'active', null),
  (pg_temp.b(1), pg_temp.sid(4), pg_temp.d(-200), 'left', pg_temp.d(-10)), (pg_temp.b(1), pg_temp.sid(5), pg_temp.d(-200), 'left', pg_temp.d(-89)),
  (pg_temp.b(1), pg_temp.sid(6), pg_temp.d(-200), 'left', pg_temp.d(-90)), (pg_temp.b(1), pg_temp.sid(7), pg_temp.d(-200), 'active', null),
  (pg_temp.b(1), pg_temp.sid(8), pg_temp.d(-200), 'active', null), (pg_temp.b(4), pg_temp.sid(9), pg_temp.d(-200), 'active', null);
-- Trials: 1 Dia (p7) open · 2 already declined (p8) · 3 Aarav's little brother Neel (p1, confirmed) · 4 Reva, asked by p3, whose number the host has but p3 never confirmed
insert into public.trial_request (id, business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key, status, decided_at) values
  (pg_temp.tr(1), pg_temp.biz(1), pg_temp.b(1), pg_temp.d(3), '16:30', '17:30', pg_temp.pid(7), 'Dia', '5-7', 'k1', 'requested', null),
  (pg_temp.tr(2), pg_temp.biz(1), pg_temp.b(1), pg_temp.d(3), '16:30', '17:30', pg_temp.pid(8), null, '5-7', 'k2', 'declined', now()),
  (pg_temp.tr(3), pg_temp.biz(1), pg_temp.b(1), pg_temp.d(3), '16:30', '17:30', pg_temp.pid(1), 'Neel', '5-7', 'k3', 'requested', null),
  (pg_temp.tr(4), pg_temp.biz(1), pg_temp.b(1), pg_temp.d(3), '16:30', '17:30', pg_temp.pid(3), 'Reva', '5-7', 'k4', 'accepted', now()),
  -- Its time has passed but the nightly job hasn't wiped the name yet.
  (pg_temp.tr(5), pg_temp.biz(1), pg_temp.b(1), pg_temp.d(-2), '16:30', '17:30', pg_temp.pid(9), 'Latechild', '5-7', 'k5', 'requested', null);
insert into public.waitlist_entry (id, business_id, batch_id, profile_id, child_first_name, age_band, child_key)
values (pg_temp.wa(1), pg_temp.biz(1), pg_temp.b(1), pg_temp.pid(2), 'Isha', '5-7', 'w1');

-- ---------- Shape and RLS ----------
select ok((select relrowsecurity from pg_class where oid = 'public.family_tag'::regclass), '@critical RLS on family_tag');
select is((select count(*)::int from information_schema.role_table_grants where table_name = 'family_tag' and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')), 0, '@critical no direct reads or writes for anyone');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname ~ 'famil|host_offer_people' and has_function_privilege('anon', p.oid, 'execute')), 0, '@critical logged-out can call none of the new functions');
select is((select array_agg(p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname ~ 'famil|class_page|first_name' and has_function_privilege('authenticated', p.oid, 'execute')), null, 'the helpers are private');
set local role anon;
select throws_ok($$ select * from public.family_tag $$, '42501', null, '@critical logged-out reads no tag');
reset role;
select throws_ok($$ insert into public.family_tag (student_id, trial_id, tag) values (pg_temp.sid(1), pg_temp.tr(1), 'not_now') $$, '23514', null, 'a tag hangs on exactly one record');
select throws_ok($$ insert into public.family_tag (student_id, tag) values (pg_temp.sid(1), 'rude') $$, '23514', null, 'fixed list only');

-- ---------- Off means off ----------
select is((select value from private.app_setting where key = 'families_campaigns'), 'off', '@critical the switch starts Off');
insert into public.host_tool (profile_id, tool, enabled) values (pg_temp.hid(1), 'families_campaigns', true); -- the host's own already On
set local role authenticated;
select pg_temp.h(1);
select throws_ok($$ select public.host_tool_set('families_campaigns', true) $$, '42501', 'not available', '@critical admin Off: a host can''t turn the tool on');
select is(public.features_all_mine() #>> '{tools,families_campaigns}', 'false', '@critical admin Off: the tool reads as Off');
select is(public.features_all_mine() #>> '{available,families_campaigns}', 'false', 'admin Off: More tools has no switch for it');
select is(public.host_families(), null, '@critical admin Off: no list');
select is(public.host_offer_people(), null, '@critical admin Off: nobody for Offer text');
select is(public.host_families_offer(pg_temp.biz()), false, '@critical admin Off: no offer');
select throws_ok($$ select public.family_tag_set('student', pg_temp.sid(1), 'not_now', true) $$, '55000', 'off', '@critical admin Off: no tag saved');
select throws_ok($$ select public.admin_families_set(true) $$, '42501', 'admin only', '@critical a host can''t touch the switch');
select throws_ok($$ select public.admin_families() $$, '42501', 'admin only', '… or read it');
select pg_temp.h(3);
select is(public.admin_families(), false, 'admin reads Off');
select lives_ok($$ select public.admin_families_set(true) $$, 'admin turns it On');
select is(public.host_families(), null, '@critical an admin without a class page gets no list');
reset role;
select is((select action || ':' || reason from public.audit_log order by id desc limit 1), 'settings.families_campaigns:on', 'in the audit log');
delete from public.host_tool where profile_id = pg_temp.hid(1);
set local role authenticated;
select pg_temp.h(1);
select is(public.host_families(), null, '@critical the host''s own switch Off: no list');
select is(public.host_offer_people(), null, '@critical … nobody for Offer text');
select throws_ok($$ select public.family_tag_set('student', pg_temp.sid(1), 'not_now', true) $$, '55000', 'off', '@critical … no tag saved');
select is(public.features_all_mine() #>> '{available,families_campaigns}', 'true', 'More tools shows the switch now');
select is(public.host_families_offer(pg_temp.biz()), false, 'O4 needs 10 families (8 now)');
select pg_temp.h(4);
select throws_ok($$ select public.host_tool_set('families_campaigns', true) $$, '42501', null, 'not for someone with no page');
select pg_temp.h(1);
select lives_ok($$ select public.host_tool_set('families_campaigns', true) $$, 'the host turns the tool on');
select is(public.features_all_mine() -> 'tools', '{"levels_badges":false,"families_campaigns":true,"scheduling":false,"events":false}'::jsonb, 'On, and only this tool');

-- ---------- The list ----------
select is((select string_agg(x.g || ':' || x.n, ' ' order by x.g) from (select l ->> 'group' as g, count(*) as n from jsonb_array_elements(public.host_families()) l group by 1) x),
  'asked:2 class:4 left:2 waiting:1', 'one line per family, in four groups');
select is(pg_temp.line('Aarav') ->> 'group', 'class', '@critical left Dance, still in Chess: In class');
select is(pg_temp.line('Aarav') -> 'children', '[{"name": "Aarav", "adult": false, "classes": ["Chess"]}, {"name": "Zoya", "adult": false, "classes": ["Art"]}]'::jsonb, 'two children on two pages, one line, only the classes they are in now');
select is(pg_temp.line('Aarav') ->> 'phone', '9876501601', '… with the number she has on Students');
select is(pg_temp.line('Aarav') ->> 'parent', 'Neha Gupta', '… and the name she typed');
select is(pg_temp.line('Neel'), null, '@critical a confirmed parent''s new request is under her own family, and the line doesn''t say so');
select is(pg_temp.line('Dia') - 'id', '{"kind": "trial", "group": "asked", "parent": "Parent7", "phone": null, "left": null, "own": false, "wrong": false, "tags": [], "children": [{"name": "Dia", "adult": false, "classes": ["Dance"]}]}'::jsonb,
  '@critical an open trial: first names and class, no number');
select is(pg_temp.line('Reva') - 'id' ->> 'phone', null, '@critical asked by someone whose number she has but who never confirmed it: a line of its own, no number');
select is(pg_temp.line('Kabir') ->> 'group', 'class', '… and the student''s line stays as it was');
select is((select count(*)::int from jsonb_array_elements(public.host_families()) l where l ->> 'parent' = 'Parent8'), 0, '@critical a closed trial isn''t listed');
select is(pg_temp.line('Latechild'), null, '@critical an expired trial isn''t either, even before the nightly wipe');
select is(pg_temp.line('Isha') - 'id', '{"kind": "wait", "group": "waiting", "parent": "Parent2", "phone": null, "left": null, "own": false, "wrong": false, "tags": [], "children": [{"name": "Isha", "adult": false, "classes": ["Dance"]}]}'::jsonb,
  '@critical waiting: no number before Offer seat');
select is((pg_temp.line('Tara') ->> 'own') || (pg_temp.line('Vir') ->> 'wrong') || (pg_temp.line('Kabir') ->> 'own'), 'truetruefalse', 'her own child and a "Not me" number are marked');
select is(pg_temp.line('Myra') ->> 'left', pg_temp.d(-10)::text, 'left: with the date');
select is(pg_temp.line('Ira') ->> 'phone', '9876501605', 'left 89 days ago: still there');
select is(pg_temp.line('Oldchild'), null, '@critical left 90 days ago: gone, even before the nightly clean-up');
select ok(public.host_families()::text !~* 'A4-707|B2|Surname|Secretchild|Page', '@critical never a flat, a tower, an asker''s surname or another host''s student');
select lives_ok($$ select public.host_waitlist_offer(pg_temp.wa(1)) $$, 'Offer seat');
select is(pg_temp.line('Isha') ->> 'phone', '9876501602', '@critical after Offer seat: the number, as on the Waitlist screen');

-- ---------- Tags ----------
select is(public.family_tag_set('student', pg_temp.sid(1), 'call_back', true), '["call_back"]'::jsonb, 'a tag');
select is(public.family_tag_set('student', pg_temp.sid(2), 'no_messages', true), '["call_back", "no_messages"]'::jsonb, 'a second one, tapped on her sister''s record: the same family');
select is(public.family_tag_set('student', pg_temp.sid(2), 'no_messages', true), '["call_back", "no_messages"]'::jsonb, 'a double tap changes nothing');
select is(pg_temp.line('Aarav') -> 'tags', '["call_back", "no_messages"]'::jsonb, 'on the family''s line');
select is(pg_temp.tags('s', pg_temp.sid(1)) || '/' || pg_temp.tags('s', pg_temp.sid(2)) || '/' || pg_temp.tags('t', pg_temp.tr(3)) || '/' || pg_temp.tags('s', pg_temp.sid(9)),
  'call_back no_messages/call_back no_messages/call_back no_messages/', '@critical saved on each of this family''s records at this host, not at another host''s');
select throws_ok($$ select public.family_tag_set('student', pg_temp.sid(1), 'lazy', true) $$, '22023', 'bad tag', 'fixed list only');
select is(public.family_tag_set('student', pg_temp.sid(9), 'not_now', true), null, '@critical not on another host''s student');
select is(public.family_tag_set('trial', pg_temp.tr(2), 'not_now', true), null, 'not on a closed request');
select is(public.family_tag_set('trial', pg_temp.tr(1), 'another_time', true), '["another_time"]'::jsonb, 'on a request');
select is(public.family_tag_set('trial', pg_temp.tr(1), 'another_time', false), '[]'::jsonb, 'tap again: gone');
select is(public.family_tag_set('trial', pg_temp.tr(1), 'another_time', true), '["another_time"]'::jsonb, '… and back');
select is(public.family_tag_set('wait', pg_temp.wa(1), 'not_now', true), '["not_now"]'::jsonb, 'on a waitlist entry');

-- ---------- Offer text ----------
select is(pg_temp.offers('class'), '9876501603', '@critical In class: not the family that asked not to be messaged, not "Not me", not the host herself');
select is(pg_temp.offers('left'), '9876501604 9876501605', 'Left in the last 90 days');
select ok(public.host_offer_people()::text !~ 'Dia|Isha|9876501602', '@critical nobody who only asked or waits');
select is(public.family_tag_set('student', pg_temp.sid(4), 'no_messages', true), '["no_messages"]'::jsonb, 'a family that left asks not to be messaged');
select is(pg_temp.offers('left'), '9876501605', '@critical … and is out');
select is(public.family_tag_set('student', pg_temp.sid(1), 'no_messages', false), '["call_back"]'::jsonb, 'taking it off one child');
select is(pg_temp.offers('class'), '9876501601 9876501603', '… takes it off the family');
select is(public.family_tag_set('student', pg_temp.sid(1), 'no_messages', true), '["call_back", "no_messages"]'::jsonb, 'on again');

-- ---------- Who else ----------
select pg_temp.h(2);
select lives_ok($$ select public.host_tool_set('families_campaigns', true) $$, 'the other host has the tool too');
select is((select string_agg(k ->> 'name', ' ') from jsonb_array_elements(public.host_families()) l, jsonb_array_elements(l -> 'children') k), 'Secretchild', '@critical another host sees only her own');
select is((select l -> 'tags' from jsonb_array_elements(public.host_families()) l), '[]'::jsonb, '@critical … and no tag of the first host''s, for the same parent');
select is(public.family_tag_set('student', pg_temp.sid(1), 'call_back', false), null, '@critical … and can''t remove one');
select is(public.my_data_export() ->> 'family_tags', null, '@critical … or download one');
select pg_temp.p(4);
select is(public.host_families(), null, '@critical a parent has no list');
select throws_ok($$ select public.family_tag_set('student', pg_temp.sid(1), 'call_back', false) $$, '55000', 'off', '@critical … and sets no tag');
select throws_ok($$ select * from public.family_tag $$, '42501', null, '@critical … and reads none');
select is(jsonb_path_query_array(public.my_data_export(), '$.tags_about_me[*].child'), '["Myra"]'::jsonb, '@critical another parent''s download has only their own');
select pg_temp.h(4);
select is(public.host_families(), null, '@critical a resident has no list');
select is(public.my_data_export() ->> 'tags_about_me', null, '@critical … and downloads no tag');
select pg_temp.h(3);
select is(public.host_families(), null, '@critical nor the admin');
select throws_ok($$ select * from public.family_tag $$, '42501', null, '@critical the admin reads no tag');
select pg_temp.p(1);
select is((select string_agg((r ->> 'page') || ':' || coalesce(r ->> 'child', '-') || ':' || (r ->> 'tag'), ' | ' order by r ->> 'page', r ->> 'child', r ->> 'tag') from jsonb_array_elements(public.my_data_export() -> 'tags_about_me') r),
  'Page 1:Aarav:Asked not to be messaged | Page 1:Aarav:Call back | Page 1:Neel:Asked not to be messaged | Page 1:Neel:Call back | Page 2:Zoya:Asked not to be messaged | Page 2:Zoya:Call back', '@critical the family''s own download has every tag about them');
select pg_temp.p(7);
select is(jsonb_path_query_array(public.my_data_export(), '$.tags_about_me[*].tag'), '["Wants another time"]'::jsonb, '@critical … also when they have only asked');
select pg_temp.h(1);
select ok(public.my_data_export()::text !~ '9876501607', 'the host''s download has no asker''s number');
select is(jsonb_array_length(public.my_data_export() -> 'family_tags'), 9, 'the host''s download has her tags');

-- Off again: nothing on screen, kept, still in the download, still deletable.
select pg_temp.h(3);
select lives_ok($$ select public.admin_families_set(false) $$, 'admin Off again');
select pg_temp.h(1);
select is(public.host_families(), null, '@critical Off: nothing comes back');
select pg_temp.p(4);
select is(jsonb_array_length(public.my_data_export() -> 'tags_about_me'), 1, '@critical Off: the family still finds its tag in the download');

-- ---------- Every way out (with the switch Off) ----------
select is(public.child_data_withdraw(pg_temp.sid(4), 'en'), 'ok', 'a parent takes back a child''s details');
select is(pg_temp.tags('s', pg_temp.sid(4)), '', '@critical take-back: tags gone at once');
select pg_temp.p(7);
select is(public.child_data_withdraw(pg_temp.tr(1), 'en'), 'ok', 'take-back on an open trial');
select is(pg_temp.tags('t', pg_temp.tr(1)), '', '@critical … tag gone at once');
select pg_temp.p(2);
select is(public.waitlist_leave(pg_temp.wa(1)), 'left', 'leaving the waitlist');
select is(pg_temp.tags('w', pg_temp.wa(1)), '', '@critical … tag gone at once');
reset role;
-- 90 days after the last class. Zoya leaves; "Asked not to be messaged" stays on her brother.
delete from public.family_tag where student_id = pg_temp.sid(1);
insert into public.family_tag (student_id, tag) values (pg_temp.sid(5), 'not_now');
update public.enrollment set status = 'left', left_on = pg_temp.d(-90) where student_id in (pg_temp.sid(2), pg_temp.sid(5));
select lives_ok($$ select public.system_purge_left_students() $$, 'the nightly clean-up');
select is(pg_temp.tags('s', pg_temp.sid(5)) || pg_temp.tags('s', pg_temp.sid(2)), '', '@critical 90 days after leaving: tags gone');
select is(pg_temp.tags('s', pg_temp.sid(1)), 'no_messages', '@critical "Asked not to be messaged" stays for the brother still in class; the other tag goes');
-- The nightly trial job.
insert into public.family_tag (trial_id, tag) values (pg_temp.tr(5), 'call_back');
select lives_ok($$ select public.system_purge_trials() $$, 'the nightly trial job');
select is(pg_temp.tags('t', pg_temp.tr(5)), '', '@critical an expired trial''s tag is gone');

-- Joining: the tag moves to the student.
insert into public.family_tag (trial_id, tag) values (pg_temp.tr(4), 'call_back'), (pg_temp.tr(4), 'no_messages');
update public.trial_request set status = 'enrolled', decided_at = now(), child_first_name = null, child_student_id = pg_temp.sid(3) where id = pg_temp.tr(4);
select is(pg_temp.tags('s', pg_temp.sid(3)) || '/' || pg_temp.tags('t', pg_temp.tr(4)), 'call_back no_messages/', '@critical a trial family joins: the tags move to the student');
insert into public.waitlist_entry (id, business_id, batch_id, profile_id, child_first_name, age_band, child_key, status, offered_at)
values (pg_temp.wa(2), pg_temp.biz(1), pg_temp.b(1), pg_temp.pid(8), 'Vir', '5-7', 'w2', 'offered', now());
insert into public.family_tag (waitlist_id, tag) values (pg_temp.wa(2), 'another_time');
select private.waitlist_close(pg_temp.wa(2), 'joined', pg_temp.sid(8));
select is(pg_temp.tags('s', pg_temp.sid(8)) || '/' || pg_temp.tags('w', pg_temp.wa(2)), 'another_time/', '@critical … and from the waitlist');

-- The host removes a wrong row; a family member's own "no messages" stays on the other record.
insert into public.student (id, business_id, parent_phone, child_first_name, age_band) values ('13f50000-0000-0000-0000-000000000010', pg_temp.biz(1), '9876501603', 'Twin', '5-7');
set local role authenticated;
select pg_temp.h(1);
select lives_ok($$ select public.student_delete(pg_temp.sid(3)) $$, 'the host deletes a student row');
reset role;
select is(pg_temp.tags('s', '13f50000-0000-0000-0000-000000000010'), 'no_messages', '… "Asked not to be messaged" stays for the family');

-- Account deletion (the parent's, then the host's).
select lives_ok($$ insert into public.account_deletion (profile_id, requested_at, due_at) values (pg_temp.pid(1), now() - interval '8 days', now() - interval '1 day') $$, 'p1 asked for deletion 8 days ago');
select is((select count(*)::int from public.system_account_delete_due()), 1, 'the nightly deletion');
delete from auth.users where id = pg_temp.pid(1);
select is((select count(*)::int from public.family_tag g where g.student_id in (pg_temp.sid(1), pg_temp.sid(2), pg_temp.sid(9)) or g.trial_id = pg_temp.tr(3)), 0, '@critical the parent''s account deleted: every tag gone');
select isnt((select count(*)::int from public.family_tag), 0, '(others are still there)');
delete from auth.users where id = pg_temp.hid(1);
select is((select count(*)::int from public.family_tag), 0, '@critical the host''s account deleted: every tag gone');

-- ---------- The offer on Message (O4) ----------
update private.app_setting set value = 'on' where key = 'families_campaigns';
delete from public.host_tool where profile_id = pg_temp.hid(2);
insert into public.student (business_id, parent_phone, child_first_name, age_band) select pg_temp.biz(3), '98765017' || lpad(i::text, 2, '0'), 'Kid', '5-7' from generate_series(10, 18) i;
insert into public.enrollment (batch_id, student_id, joined_on) select pg_temp.b(4), s.id, pg_temp.d(-3) from public.student s where s.business_id = pg_temp.biz(3) and s.parent_phone >= '9876501710';
set local role authenticated;
select pg_temp.h(2);
select is(public.host_families_offer(pg_temp.biz(3)), false, '9 families: no offer');
reset role;
insert into public.student (id, business_id, parent_phone, child_first_name, age_band) values ('13f50000-0000-0000-0000-000000000011', pg_temp.biz(3), '9876501719', 'Tenth', '5-7');
insert into public.enrollment (batch_id, student_id, joined_on) values (pg_temp.b(4), '13f50000-0000-0000-0000-000000000011', pg_temp.d(-3));
set local role authenticated;
select pg_temp.h(2);
select is(public.host_families_offer(pg_temp.biz(3)), true, '10 families: offered');
select throws_ok($$ select public.tool_offer_dismiss('families', pg_temp.b(4)) $$, '42501', 'not yours', 'the target is her page, not a class');
select lives_ok($$ select public.tool_offer_dismiss('families', pg_temp.biz(3)) $$, 'Not now');
select is(public.host_families_offer(pg_temp.biz(3)), false, 'quiet');
select pg_temp.h(4);
select throws_ok($$ select public.tool_offer_dismiss('families', pg_temp.biz(3)) $$, '42501', 'not yours', 'only her own page');
select is(public.host_families_offer(pg_temp.biz(3)), false, 'nobody else is offered it');
reset role;
update public.tool_offer set quiet_until = now() - interval '1 minute';
set local role authenticated;
select pg_temp.h(2);
select is(public.host_families_offer(pg_temp.biz(3)), true, '30 days later: once more');
select lives_ok($$ select public.tool_offer_dismiss('families', pg_temp.biz(3)) $$, 'Not now, twice');
reset role;
select is((select quiet_until from public.tool_offer where offer = 'families'), null, '… for good');
select lives_ok($$ select public.system_purge_left_students() $$, 'nightly');
select is((select count(*)::int from public.tool_offer where offer = 'families'), 1, 'kept while the page is there');
update public.business set status = 'draft', closed_at = now() where id = pg_temp.biz(3);
select lives_ok($$ select public.system_purge_left_students() $$, 'nightly');
select is((select count(*)::int from public.tool_offer where offer = 'families'), 0, 'gone with the page');
update public.business set closed_at = null where id = pg_temp.biz(3);
insert into public.host_tool (profile_id, tool, enabled) values (pg_temp.hid(2), 'families_campaigns', false);
set local role authenticated;
select pg_temp.h(2);
select is(public.host_families_offer(pg_temp.biz(3)), false, 'used once and turned Off: never offered again');

-- ---------- Step 0: "What it means" ----------
reset role;
update private.app_setting set value = 'on' where key = 'levels_badges';
insert into public.host_tool (profile_id, tool, enabled) values (pg_temp.hid(2), 'levels_badges', true);
set local role authenticated;
select pg_temp.h(2);
select is(public.host_levels_save(pg_temp.b(4), '[{"name":"Level 1","meaning":"Call 9876543210 to ask"}]') ->> 'problem', 'meaning', '@critical no phone number in "What it means"');
select is(public.host_levels_save(pg_temp.b(4), '[{"name":"Level 1","meaning":"Come to B2-102"}]') ->> 'problem', 'meaning', '@critical … and no flat number');
select is(public.host_levels_save(pg_temp.b(4), '[{"name":"Level 1","meaning":"  "},{"name":"Level 2"}]') ->> 'ok', 'true', '… empty is fine');
select is(public.host_levels_save(pg_temp.b(4), jsonb_build_array(jsonb_build_object('name', 'Level 1', 'meaning', repeat('x', 100)))) ->> 'ok', 'true', '… and 100 letters');

select * from finish();
rollback;
