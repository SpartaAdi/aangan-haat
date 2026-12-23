-- S13g2 run 1 · ideas an admin adds, private notes on a complaint, the FSSAI guide. Run: supabase test db (fresh database).
-- Proves: a resident, a host, a signed-out visitor and an admin without a fresh code can call none of the admin
-- functions; an unfinished item can't be published (all 10 seeded ones can); a neighbour's typed text reaches no draft,
-- address, log or answer; one draft per fixed word; a note is never readable by the person, only its number is in the
-- download; notes go with the complaint (1 year after resolving, account deletion) and with nothing else; each filter and
-- count with more than 300 resolved complaints and a fixed clock; the guide's shape, versions and date.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 the person who complains · 2 a host · 3 a resident without complaints · 9 admin
insert into auth.users (id, phone, phone_confirmed_at, aud, role)
select ('13920000-0000-0000-0000-0000000001' || i || '0')::uuid, '9198765140' || i || '0', now(), 'authenticated', 'authenticated' from unnest(array[1, 2, 3, 9]) i;
create function pg_temp.u(i int) returns uuid language sql as $$ select ('13920000-0000-0000-0000-0000000001' || i || '0')::uuid $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select md5('s13g2 ' || p)::uuid $$;
create function pg_temp.as_user(i int, aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(i), 'role', 'authenticated', 'aal', aal, 'amr',
    case when aal = 'aal2' then json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint - 60)) else '[]'::json end)::text, true);
end $$;
create function pg_temp.at(ts text) returns void language plpgsql as $$
begin
  execute format('create or replace function private.clock() returns timestamptz language sql stable set search_path = '''' as $f$ select %L::timestamptz $f$', (ts::timestamp at time zone 'Asia/Kolkata')::text);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
create temp table t (k text primary key, v text);
grant all on t to authenticated, anon;

update public.profile set full_name = 'Meera Pillai', flat_no = 'B2-1187' where id = pg_temp.u(1);
update public.profile set full_name = 'Priya Sharma', roles = array['resident', 'host'] where id = pg_temp.u(2);
update public.profile set full_name = 'Omar Khan' where id = pg_temp.u(3);
update public.profile set roles = array['resident', 'admin'] where id = pg_temp.u(9);
insert into public.grievance (id, profile_id, category, body) values
  (pg_temp.id('g1'), pg_temp.u(1), 'listing', 'The class did not happen.'), (pg_temp.id('g2'), pg_temp.u(1), 'app', 'The app is slow.');
insert into public.grievance_note (id, grievance_id, body, author_id) values (pg_temp.id('n0'), pg_temp.id('g1'), 'PRIVATEWORDS first', pg_temp.u(9));

-- ---------- Tables ----------
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.grievance_note'::regclass, 'public.guide_version'::regclass)), '@critical both new tables have RLS on');
select is((select count(*)::int from unnest(array['public.grievance_note', 'public.guide_version']) tb, unnest(array['anon', 'authenticated', 'service_role']) r, unnest(array['select', 'insert', 'update', 'delete']) p
            where has_table_privilege(r, tb, p)), 0, '@critical nobody reads or writes them directly');
select is((select count(*)::int from pg_policies where tablename in ('grievance_note', 'guide_version')), 0, 'no policy opens them');

-- ---------- Who may call what ----------
create temp table calls (q text);
grant select on calls to authenticated, anon;
insert into calls values
  ($$select public.admin_idea_create('idea', 'class', 'dance', 'Sneaky')$$),
  ($$select public.admin_idea_from_term('dance')$$),
  ($$select public.admin_idea_delete('kit-art-jam')$$),
  ($$select public.admin_idea_status('kit-art-jam', true)$$),
  ($$select public.admin_idea_save('kit-art-jam', 'Sneaky', 'Sneaky', '{}'::jsonb)$$),
  ($$select public.admin_grievances('all')$$),
  ($$select public.admin_grievance_note_add(pg_temp.id('g1'), 'Sneaky')$$),
  ($$select public.admin_grievance_note_delete(pg_temp.id('n0'))$$),
  ($$select public.admin_guide_save('fssai', '{}'::jsonb, current_date)$$);
set local role anon;
select throws_ok(q, '42501', null, '@critical signed out: ' || q) from calls;
set local role authenticated;
select pg_temp.as_user(1);
select throws_ok(q, '42501', null, '@critical the person who complained: ' || q) from calls;
select pg_temp.as_user(2);
select throws_ok(q, '42501', null, '@critical a host: ' || q) from calls;
select pg_temp.as_user(9);
select throws_ok(q, '42501', null, '@critical an admin without a fresh code: ' || q) from calls;
reset role;
select is((select count(*)::int from public.idea), 10, 'nothing was added or deleted by any of them');
select is((select count(*)::int from public.grievance_note), 1, 'nor a note');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'private' and p.proname in ('idea_categories', 'idea_rules', 'idea_missing', 'idea_slug', 'grievance_late')
              and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 0, '@critical the helpers are not callable');

-- ---------- Ideas: create ----------
select pg_temp.as_user(9, 'aal2');
set local role authenticated;
select is(public.admin_idea_create('idea', 'class', 'dance', '  Garba   for grown-ups '), 'garba-for-grown-ups', 'the address comes from the title');
select is(public.admin_idea_create('idea', 'class', 'dance', 'Garba for grown-ups'), 'garba-for-grown-ups', 'a second tap gives the same draft');
select is(public.admin_idea_create('kit', 'event', 'birthday', 'Garba for grown-ups'), 'garba-for-grown-ups-2', 'a taken address gets a number');
select is(public.admin_idea_create('idea', 'service', 'other', 'Garba, for grown-ups!'), 'garba-for-grown-ups-3', 'and the next number');
select matches(public.admin_idea_create('idea', 'made', 'candles', 'मोमबत्ती बनाना'), '^idea-[0-9a-f]{6}$', 'a title without English letters');
select matches(public.admin_idea_create('idea', 'made', 'candles', '123 456'), '^idea-[0-9a-f]{6}$', 'digits only: the same');
select is(public.admin_idea_create('idea', 'class', 'other', 'AI ✨'), 'idea-ai', 'too short for an address');
select is(public.admin_idea_create('idea', 'class', 'other', 'Disclaimer'), 'idea-disclaimer', 'never the address of the disclaimer page');
select is(public.admin_idea_create('idea', 'class', 'dance', 'Ask dance'), 'idea-ask-dance', 'never the address of a fixed word');
select ok(char_length(public.admin_idea_create('idea', 'food', 'snacks', repeat('Very long title ', 5))) <= 40, 'a long title fits');
select throws_ok($$select public.admin_idea_create('kit', 'class', 'dance', 'A kit')$$, '22023', null, 'a kit is an event');
select throws_ok($$select public.admin_idea_create('idea', 'class', 'tiffin', 'Mixed up')$$, '22023', null, 'the category belongs to the type');
select throws_ok($$select public.admin_idea_create('idea', 'nothing', 'other', 'Mixed up')$$, '22023', null, 'an unknown type');
select throws_ok($$select public.admin_idea_create('idea', 'class', 'dance', 'ab')$$, '22023', null, 'a title of 2 letters');
reset role;
select is((select array_agg(distinct i.rules::text) from public.idea i where i.type = 'food'), array['{truth,photos,food,excluded}'], 'food always gets food and excluded');
select ok((select bool_and('photos' = any (rules)) from public.idea where sort = 100), 'every new item gets photos');
select is((select status || ' ' || summary || ' ' || body::text from public.idea where slug = 'garba-for-grown-ups'), 'draft --- {}', 'it starts as an empty draft');
select is((select count(*)::int from public.audit_log a join public.idea i on a.target = 'idea:' || i.id where a.action = 'idea.created' and i.slug like 'garba%'), 3, 'one log line per draft, not per tap');

-- ---------- Ideas: publish ----------
set local role anon;
select set_config('request.jwt.claims', '', true);
select is(public.idea_get('garba-for-grown-ups'), null, '@critical signed out: a draft can''t be opened');
select is(public.ideas_published(), '[]'::jsonb, '@critical nor listed');
set local role authenticated;
select pg_temp.as_user(1);
select is(public.idea_get('garba-for-grown-ups'), null, '@critical a resident: a draft can''t be opened');
select pg_temp.as_user(9, 'aal2');
create function pg_temp.detail(q text) returns text language plpgsql as $$
declare d text; begin execute q; return 'ok'; exception when others then get stacked diagnostics d = pg_exception_detail; return sqlstate || ' ' || d; end $$;
grant execute on function pg_temp.detail(text) to authenticated;
select is(pg_temp.detail($$select public.admin_idea_status('garba-for-grown-ups', true)$$), '55000 summary,what,need,start', 'an empty idea can''t be published');
select is(pg_temp.detail($$select public.admin_idea_status('garba-for-grown-ups-2', true)$$), '55000 summary,prepare,run,safety', 'an empty kit can''t be published');
select lives_ok($$select public.admin_idea_save('garba-for-grown-ups', 'Garba for grown-ups', '', '{"what": " ", "need": [" "], "start": "one string"}'::jsonb)$$, 'a draft can be saved half-written');
select is(pg_temp.detail($$select public.admin_idea_status('garba-for-grown-ups', true)$$), '55000 summary,what,need,start', 'spaces and the wrong shape don''t count as written');
select lives_ok($$select public.admin_idea_save('garba-for-grown-ups', 'Garba for grown-ups', 'An evening of garba.', '{"what": "Garba steps.", "need": ["A floor"], "start": ["Pick a day"]}'::jsonb)$$, 'finished');
select is(pg_temp.detail($$select public.admin_idea_status('garba-for-grown-ups', true)$$), 'ok', 'a finished idea is published');
select is(pg_temp.detail($$select public.admin_idea_save('garba-for-grown-ups', 'Garba for grown-ups', '', '{"what": "Garba steps.", "need": ["A floor"]}'::jsonb)$$), '55000 summary,start', 'a published one can''t be emptied by editing');
select throws_ok($$select public.admin_idea_delete('garba-for-grown-ups')$$, '55000', null, 'a published one can''t be deleted');
set local role anon;
select is(public.idea_get('garba-for-grown-ups') ->> 'title', 'Garba for grown-ups', 'signed out: the published idea opens');
set local role authenticated;
select lives_ok($$select public.admin_idea_status(s, true) from unnest(array['dance-class', 'home-tuition', 'phonics-early', 'home-baking', 'tiffin-service', 'tailoring-service', 'kit-storytelling', 'kit-art-jam', 'kit-treasure-hunt', 'kit-movie-night']) s$$, 'all 10 seeded items pass');
reset role;
select is((select count(*)::int from public.idea where status = 'published' and sort <> 100), 10, 'and are published');
set local role authenticated;
select lives_ok($$select public.admin_idea_status('garba-for-grown-ups', false)$$, 'unpublish');
select lives_ok($$select public.admin_idea_delete('garba-for-grown-ups')$$, 'then delete');
select lives_ok($$select public.admin_idea_delete('garba-for-grown-ups')$$, 'a second tap on Delete is harmless');
reset role;
select is((select count(*)::int from public.idea where slug = 'garba-for-grown-ups'), 0, 'it is gone');
select is((select count(*)::int from public.audit_log where action = 'idea.deleted'), 1, 'logged once');

-- ---------- Draft an idea: the fixed words only ----------
insert into public.demand_request (profile_id, text, term, day) values
  (pg_temp.u(1), 'dance class for Zubeen in Tower A3', 'dance', private.india_today()),
  (pg_temp.u(1), 'someone to teach zubeen drums', 'someone to teach zubeen drums', private.india_today());
set local role authenticated;
select pg_temp.as_user(9, 'aal2');
insert into t select 'terms', string_agg(public.admin_idea_from_term(w), ',') from unnest(array['swimming','dance','yoga','art','music','tuition','phonics','abacus','chess','coding','languages',
  'public_speaking','sports','tiffin','cake','snacks','sweets','pickles','healthy','tailoring','mehendi','beauty','pets','candles','jewellery','decor','plants','gifts','playdate','workshop','birthday','movie']) w;
select is(public.admin_idea_from_term('dance'), 'ask-dance', '@critical a second tap opens the same draft');
insert into t select 'refusal', '';
do $$ begin perform public.admin_idea_from_term('someone to teach zubeen drums'); exception when others then update t set v = sqlstate || sqlerrm where k = 'refusal'; end $$;
select is((select v from t where k = 'refusal'), '22023not a fixed word', '@critical a neighbour''s text is refused, and the refusal doesn''t repeat it');
select throws_ok($$select public.admin_idea_from_term(null)$$, '22023', null, 'nothing is not a word');
reset role;
select is((select count(*)::int from public.idea where slug like 'ask-%'), 32, '@critical one draft per fixed word');
select is((select array_agg(w order by w) from unnest(private.demand_known_terms()) w), (select array_agg(replace(substr(slug, 5), '-', '_') order by replace(substr(slug, 5), '-', '_')) from public.idea where slug like 'ask-%'), 'every word on the fixed list');
select is((select count(*)::int from public.idea where slug like 'ask-%' and not category = any (private.idea_categories(type))), 0, 'each with a real category');
select is((select array_agg(slug order by slug) from public.idea where slug like 'ask-%' and kind = 'kit'), array['ask-birthday', 'ask-movie', 'ask-playdate', 'ask-workshop'], 'the four kits');
select is((select array_agg(slug order by slug) from public.idea where slug like 'ask-%' and category = 'other'), array['ask-sports', 'ask-swimming'], 'swimming and sports are Class, Other');
select is((select count(*)::int from public.idea where slug like 'ask-%' and (status <> 'draft' or summary <> '---' or body <> '{}')), 0, 'the rest is empty');
select is((select count(*)::int from public.idea i where concat_ws(' ', i.slug, i.title, i.summary, i.category, i.body) ~* 'zubeen|tower a3|someone'), 0, '@critical no neighbour''s word is in any idea');
select is((select count(*)::int from public.audit_log a where row_to_json(a)::text ~* 'zubeen'), 0, '@critical nor in the log');
select ok((select v !~* 'zubeen' from t where k = 'terms'), '@critical nor in an address or answer');
select ok((select prosrc !~* 'demand_request' from pg_proc where proname = 'admin_idea_from_term'), '@critical the function never reads what was typed');

-- ---------- Private notes ----------
set local role authenticated;
select pg_temp.as_user(9, 'aal2');
select is(public.admin_grievance_note_add(pg_temp.id('g1'), ' Called Priya on 98765 43210, flat B2-1187. PRIVATEWORDS '), 'ok', 'a note is saved');
select is(public.admin_grievance_note_add(pg_temp.id('g1'), 'Called Priya on 98765 43210, flat B2-1187. PRIVATEWORDS'), 'ok', 'a second tap');
select is(public.admin_grievance_note_add(pg_temp.id('g1'), '   '), 'empty', 'an empty note');
select is(public.admin_grievance_note_add(pg_temp.id('g1'), repeat('x', 501)), 'long', '501 characters');
select is(public.admin_grievance_note_add(pg_temp.id('g1'), repeat('Omar ', 100)), 'long', 'too long after cleaning: refused, never cut');
select is(public.admin_grievance_note_add(pg_temp.id('nothing'), 'Hello'), 'gone', 'a complaint that is gone');
reset role;
select is((select array_agg(body order by body) from public.grievance_note where grievance_id = pg_temp.id('g1')), array['Called [name] on [phone], flat [flat]. PRIVATEWORDS', 'PRIVATEWORDS first'], 'cleaned, once');
select is((select count(*)::int from public.audit_log where action = 'grievance.noted' and target = 'grievance:' || pg_temp.id('g1')), 1, 'logged once, with the complaint''s id');
select is((select count(*)::int from public.audit_log a where row_to_json(a)::text like '%PRIVATEWORDS%'), 0, '@critical the log never holds the words');
insert into public.grievance_note (grievance_id, body) select pg_temp.id('g2'), 'Note ' || i from generate_series(1, 30) i;
set local role authenticated;
select is(public.admin_grievance_note_add(pg_temp.id('g2'), 'Number 31'), 'limit', 'at most 30');
select lives_ok($$select public.admin_grievance_update(pg_temp.id('g1'), 'resolved', 'Sorted out, thank you.')$$, 'resolved');
select is(public.admin_grievance_note_add(pg_temp.id('g1'), 'Checked again later PRIVATEWORDS'), 'ok', 'a note after it is resolved');
select is((select jsonb_array_length(r -> 'notes') from jsonb_array_elements(public.admin_grievances('resolved') -> 'rows') r where (r ->> 'id')::uuid = pg_temp.id('g1')), 3, 'the admin sees all three');
select is((select array_agg(k order by k) from jsonb_object_keys(public.admin_grievances('all') -> 'rows' -> 0 -> 'notes' -> 0) k), array['at', 'body', 'id'], 'a note: words and time');

-- The person: the reply, never a note.
select pg_temp.as_user(1);
select is((select reply_note from public.grievance where id = pg_temp.id('g1')), 'Sorted out, thank you.', '@critical the person reads the reply');
select throws_ok('select * from public.grievance_note', '42501', null, '@critical and can''t read the notes');
select throws_ok('select count(*) from public.grievance_note', '42501', null, '@critical nor count them directly');
insert into t select 'export', public.my_data_export()::text;
select is((select array_agg((c ->> 'private_notes')::int order by (c ->> 'ref')::int) from t, jsonb_array_elements(v::jsonb -> 'complaints') c where k = 'export'), array[3, 30], '@critical the download gives the number of notes');
select ok((select v !~ 'PRIVATEWORDS|Note 1|\[phone\]' from t where k = 'export'), '@critical and none of their words');
select pg_temp.as_user(3);
select is(public.my_data_export() -> 'complaints', 'null'::jsonb, '@critical no complaints: no sheet');
select pg_temp.as_user(2);
select ok(public.my_data_export()::text !~ 'PRIVATEWORDS', '@critical the host in the note doesn''t get it either');

-- Delete one.
select pg_temp.as_user(9, 'aal2');
select lives_ok($$select public.admin_grievance_note_delete(pg_temp.id('n0'))$$, 'delete a note');
select lives_ok($$select public.admin_grievance_note_delete(pg_temp.id('n0'))$$, 'a second tap');
reset role;
select is((select count(*)::int from public.grievance_note where grievance_id = pg_temp.id('g1')), 2, 'one fewer');
select is((select array_agg(target) from public.audit_log where action = 'grievance.note_deleted'), array['grievance:' || pg_temp.id('g1')], 'logged once');

-- ---------- They go together: 1 year after resolving, and with the account ----------
insert into public.grievance (id, profile_id, category, body, status, acknowledged_at, resolved_at) values
  (pg_temp.id('old'), pg_temp.u(2), 'other', 'More than a year ago', 'resolved', now() - interval '400 days', now() - interval '1 year' - interval '1 minute'),
  (pg_temp.id('young'), pg_temp.u(2), 'other', 'Not yet a year ago', 'resolved', now() - interval '400 days', now() - interval '1 year' + interval '1 minute');
insert into public.grievance_note (grievance_id, body, created_at) values (pg_temp.id('old'), 'Old', now() - interval '390 days'), (pg_temp.id('old'), 'Old, noted last week', now() - interval '7 days'), (pg_temp.id('young'), 'Young', now() - interval '390 days');
set local role service_role;
select is((public.system_purge_closed_records() ->> 'complaints')::int, 1, '@critical one minute past the year: one complaint goes');
reset role;
select is((select count(*)::int from public.grievance_note where grievance_id = pg_temp.id('old')), 0, '@critical with all its notes');
select is((select count(*)::int from public.grievance_note), 2 + 30 + 1, '@critical and no other note');
-- A note's author is only an admin's id: his account going leaves the note.
update public.grievance_note set author_id = pg_temp.u(3) where grievance_id = pg_temp.id('young');
delete from auth.users where id = pg_temp.u(3);
select is((select body || coalesce(author_id::text, ' -') from public.grievance_note where grievance_id = pg_temp.id('young')), 'Young -', 'an author who is gone');
delete from auth.users where id = pg_temp.u(1);
select is((select count(*)::int from public.grievance where profile_id = pg_temp.u(1)), 0, '@critical account deleted: her complaints go');
select is((select array_agg(body) from public.grievance_note), array['Young'], '@critical with their notes, and only theirs');

-- ---------- Filter and counts, fixed clock ----------
delete from public.grievance;
select pg_temp.at('2027-03-01 12:00');
insert into public.grievance (id, profile_id, category, body, status, created_at, ack_due_at, resolve_due_at, acknowledged_at, resolved_at)
select pg_temp.id('f' || n), pg_temp.u(2), c, 'Filter ' || n, s, '2027-02-01', ack::timestamp at time zone 'Asia/Kolkata', res::timestamp at time zone 'Asia/Kolkata', case when s <> 'open' then '2027-02-01'::timestamptz end, null
  from (values (1, 'open', 'safety', '2027-03-01 12:00', '2027-03-15 12:00'),            -- due this very second: not late
               (2, 'open', 'payment', '2027-03-01 11:59:59', '2027-03-15 12:00'),         -- one second late
               (3, 'acknowledged', 'safety', '2027-02-02 12:00', '2027-03-01 12:00'),     -- acknowledged, due now: not late
               (4, 'acknowledged', null, '2027-02-02 12:00', '2027-03-01 11:59:59')) v(n, s, c, ack, res); -- one second late
insert into public.grievance (profile_id, category, body, status, created_at, ack_due_at, resolve_due_at, acknowledged_at, resolved_at)
select pg_temp.u(2), case when i <= 5 then 'safety' else 'app' end, 'Resolved long ago ' || i, 'resolved', '2026-12-01', '2026-12-02', '2026-12-16', '2026-12-02', '2026-12-10'::timestamptz + i * interval '1 minute' from generate_series(1, 310) i;
create function pg_temp.got(p_view text, p_category text default null) returns text language sql as $$
  select (x ->> 'counts') || ' ' || jsonb_array_length(x -> 'rows') from (select public.admin_grievances(p_view, p_category) as x) q $$;
create function pg_temp.bodies(p_view text, p_category text default null) returns text[] language sql as $$
  select array_agg(r ->> 'body' order by n) from jsonb_array_elements(public.admin_grievances(p_view, p_category) -> 'rows') with ordinality q(r, n) $$;
grant execute on all functions in schema pg_temp to authenticated;
select pg_temp.as_user(9, 'aal2');
set local role authenticated;
select is(pg_temp.got('todo'), '{"all": 314, "todo": 4, "overdue": 2, "resolved": 310} 4', 'To do: all 4, though 310 resolved ones are in the database');
select is((pg_temp.bodies('todo'))[1:2], array['Filter 4', 'Filter 2'], 'the most overdue first'); -- 1 and 3 are due at the same second
select is((select array_agg(b order by b) from unnest(pg_temp.bodies('overdue')) b), array['Filter 2', 'Filter 4'], 'Overdue: one second past, not on the second');
select is((select array_agg(r ->> 'body' order by r ->> 'body') from jsonb_array_elements(public.admin_grievances('all') -> 'rows') r where (r ->> 'late')::boolean), array['Filter 2', 'Filter 4'], 'the red timer says the same');
select is(pg_temp.got('resolved'), '{"all": 314, "todo": 4, "overdue": 2, "resolved": 310} 300', 'Resolved: 300 shown, 310 counted');
select is((pg_temp.bodies('resolved'))[1], 'Resolved long ago 310', 'the newest first');
select is((select array_agg(b order by b) from unnest((pg_temp.bodies('all'))[1:4]) b), array['Filter 1', 'Filter 2', 'Filter 3', 'Filter 4'], 'All: what is still open comes first');
select is(pg_temp.got('todo', 'safety'), '{"all": 7, "todo": 2, "overdue": 0, "resolved": 5} 2', 'one kind: counts and rows');
select is(pg_temp.got('overdue', 'none'), '{"all": 1, "todo": 1, "overdue": 1, "resolved": 0} 1', 'no kind picked');
select is(pg_temp.got('overdue', 'privacy'), '{"all": 0, "todo": 0, "overdue": 0, "resolved": 0} 0', 'an empty filter');
select throws_ok($$select public.admin_grievances('everything')$$, '22023', null, 'an unknown filter');
select throws_ok($$select public.admin_grievances('all', 'x')$$, '22023', null, 'an unknown kind');
reset role;

-- ---------- The FSSAI guide ----------
create function pg_temp.words(p text) returns jsonb language sql as $$
  select jsonb_build_object('en', w, 'hi', w) from (select jsonb_object_agg(k, p || ' ' || k) as w from unnest(array['guide1', 'guide2', 'guide3', 'guide4', 'guide5', 'guide6', 'guideFact1', 'guideFact2']) k) q $$;
grant execute on function pg_temp.words(text) to authenticated, anon;
set local role anon;
select is(public.guide_latest('fssai'), null, 'nothing saved yet: null, so the app shows its own words');
set local role authenticated;
select lives_ok($$select public.admin_guide_save('fssai', pg_temp.words('  First '), '2027-02-28')$$, 'a first version');
select lives_ok($$select public.admin_guide_save('fssai', pg_temp.words('First'), '2027-02-28')$$, 'a second tap');
select lives_ok($$select public.admin_guide_save('fssai', pg_temp.words('Second'), '2027-03-01')$$, 'a second version, checked today');
select throws_ok($$select public.admin_guide_save('fssai', pg_temp.words('Third'), '2027-03-02')$$, '22023', null, 'tomorrow is refused');
select throws_ok($$select public.admin_guide_save('fssai', pg_temp.words('Third'), null)$$, '22023', null, 'no date');
select throws_ok($$select public.admin_guide_save('other', pg_temp.words('Third'), '2027-03-01')$$, '22023', null, 'another guide');
select throws_ok($$select public.admin_guide_save('fssai', pg_temp.words('Third') #- '{hi,guide4}', '2027-03-01')$$, '22023', null, 'one box missing');
select throws_ok($$select public.admin_guide_save('fssai', jsonb_set(pg_temp.words('Third'), '{hi,guide4}', '"   "'), '2027-03-01')$$, '22023', null, 'one box with only spaces');
select throws_ok($$select public.admin_guide_save('fssai', jsonb_set(pg_temp.words('Third'), '{en,guide4}', to_jsonb(repeat('x', 301))), '2027-03-01')$$, '22023', null, '301 characters');
select throws_ok($$select public.admin_guide_save('fssai', jsonb_set(pg_temp.words('Third'), '{en,price}', '"x"'), '2027-03-01')$$, '22023', null, 'an unknown line');
select throws_ok($$select public.admin_guide_save('fssai', pg_temp.words('Third') || '{"fr": {}}', '2027-03-01')$$, '22023', null, 'a third language');
select throws_ok($$select public.admin_guide_save('fssai', null, '2027-03-01')$$, '22023', null, 'nothing');
set local role anon;
select is(public.guide_latest('fssai'), jsonb_build_object('words', pg_temp.words('Second'), 'checked_on', '2027-03-01'), '@critical everyone reads the newest: words and date, not who saved it');
select throws_ok('select * from public.guide_version', '42501', null, '@critical the versions themselves are closed');
reset role;
select is((select array_agg(words -> 'en' ->> 'guide1' order by id) from public.guide_version), array['First guide1', 'Second guide1'], 'the old version is kept, once');
select is((select count(*)::int from public.audit_log where action = 'guide.saved' and target in (select 'guide_version:' || id from public.guide_version)), 2, 'one log line per version');

select * from finish();
rollback;
