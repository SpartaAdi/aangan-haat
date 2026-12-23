-- S13g2 run 1 · Ideas and kits an admin adds (6.4, 6.9), private notes on a complaint (6.8), the FSSAI guide (6.4).
-- Additive only: two new tables, new functions, and three functions replaced with the same arguments
-- (admin_idea_status, admin_idea_save, my_data_export). Production's S13d2 code runs on this database the moment it is
-- pushed: nothing it reads changes, except one new key per complaint in Download my data.
--   * Ideas: a new draft gets its web address and permission lines from the database, never from the form. The one-line
--     summary can't be empty in the table (S9 check), so "not written yet" is stored as '---'; the app shows it as blank.
--   * "Draft an idea" takes one of the 32 fixed words and nothing else. It never reads demand_request: a neighbour's own
--     words can't reach a draft, an address, a log or the answer.
--   * grievance_note hangs off the complaint (on delete cascade), so the nightly clean-up and account deletion take the
--     notes with it unchanged. The person sees only how many there are, in Download my data.
--   * guide_version keeps every version: sellers tick "I have read the FSSAI guide in Aangan Haat" (decl1).
-- Every admin function checks is_admin() itself (role + aal2 + a fresh code).

-- ---------------------------------------------------------------------------
-- 1. Ideas and kits
-- ---------------------------------------------------------------------------
-- Same lists as src/lib/onboarding/catalog.ts, plus 'other' (ideas.test.ts compares them).
create function private.idea_categories(p_type text)
returns text[] language sql immutable set search_path = '' as $$
  select case p_type
    when 'class' then array['dance','art_craft','music','tuition','phonics','abacus','chess','yoga_fitness','coding','languages','public_speaking','other']
    when 'food' then array['tiffin','cakes_bakes','snacks','festive_sweets','pickles','healthy_meals','other']
    when 'service' then array['tailoring','mehendi','beauty','pet_sitting','tutoring_1on1','other']
    when 'made' then array['candles','jewellery','crafts_decor','plants','gifts','other']
    when 'event' then array['playdate','workshop','birthday','competition','movie_story','other']
  end
$$;
revoke execute on function private.idea_categories(text) from public, anon, authenticated, service_role;

-- The permission lines a new item starts with: what the seeded items of that type carry together. Made at home has no
-- seeded item, so it takes the service lines.
create function private.idea_rules(p_type text)
returns text[] language sql immutable set search_path = '' as $$
  select case p_type
    when 'class' then array['truth','parents','photos','excluded']
    when 'food' then array['truth','photos','food','excluded']
    when 'event' then array['truth','photos']
    else array['truth','photos','number']
  end
$$;
revoke execute on function private.idea_rules(text) from public, anon, authenticated, service_role;

-- What is still missing before an item can be shown to residents, in the order of the form. '{}' = finished.
create function private.idea_missing(p_kind text, p_summary text, p_body jsonb)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(k order by n), '{}')
    from unnest(case when p_kind = 'kit' then array['summary','prepare','run','safety'] else array['summary','what','need','start'] end) with ordinality w(k, n)
   where case
     when k = 'summary' then btrim(coalesce(p_summary, '')) in ('', '---')
     when k = 'what' then jsonb_typeof(p_body -> k) is distinct from 'string' or btrim(p_body ->> k) = ''
     else jsonb_typeof(p_body -> k) is distinct from 'array'
          or not exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(p_body -> k) = 'array' then p_body -> k else '[]'::jsonb end) e where btrim(e) <> '')
   end
$$;
revoke execute on function private.idea_missing(text, text, jsonb) from public, anon, authenticated, service_role;

-- The start of a web address from a title: English letters and digits only. 'disclaimer' is a page of its own, and
-- 'ask-…' belongs to the fixed words below.
create function private.idea_slug(p_title text)
returns text language sql volatile set search_path = '' as $$
  select case
    when s !~ '[a-z]' then 'idea-' || substr(md5(gen_random_uuid()::text), 1, 6)
    when char_length(s) < 3 or s = 'disclaimer' or s = 'ask' or s like 'ask-%' then btrim(left('idea-' || s, 34), '-')
    else s
  end
    from (select btrim(left(btrim(regexp_replace(lower(coalesce(p_title, '')), '[^a-z0-9]+', '-', 'g'), '-'), 34), '-') as s) q
$$;
revoke execute on function private.idea_slug(text) from public, anon, authenticated, service_role;

-- A new draft: returns its web address. Two taps on Create within a minute give the same draft.
create function public.admin_idea_create(p_kind text, p_type text, p_category text, p_title text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := regexp_replace(btrim(coalesce(p_title, '')), '\s+', ' ', 'g');
  v_base text;
  v_slug text;
  v_id uuid;
  n int := 1;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('idea', 'kit') or p_type is null or (p_kind = 'kit' and p_type <> 'event')
     or not coalesce(p_category = any (private.idea_categories(p_type)), false) then
    raise exception 'bad kind' using errcode = '22023';
  end if;
  if char_length(v_title) not between 3 and 80 then raise exception 'bad title' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('idea.create'));
  select i.slug into v_slug from public.idea i
   where i.kind = p_kind and i.type = p_type and i.category = p_category and i.title = v_title and i.status = 'draft'
     and i.created_at > now() - interval '1 minute' limit 1;
  if v_slug is not null then return v_slug; end if;
  v_base := private.idea_slug(v_title);
  v_slug := v_base;
  while exists (select 1 from public.idea i where i.slug = v_slug) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;
  insert into public.idea (slug, kind, type, category, title, summary, rules, sort)
  values (v_slug, p_kind, p_type, p_category, v_title, '---', private.idea_rules(p_type), 100)
  returning id into v_id;
  perform private.audit((select auth.uid()), 'idea.created', 'idea:' || v_id);
  return v_slug;
end;
$$;
revoke execute on function public.admin_idea_create(text, text, text, text) from public, anon;
grant execute on function public.admin_idea_create(text, text, text, text) to authenticated;

-- "Draft an idea" beside one of the 32 fixed words. The title is our own label for that word (messages › discover.terms;
-- ideas.test.ts compares them). One draft per word, at a fixed address: a second tap finds the first one.
create function public.admin_idea_from_term(p_term text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_type text;
  v_category text;
  v_title text;
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  -- The refusal never repeats what was sent.
  if not coalesce(p_term = any (private.demand_known_terms()), false) then raise exception 'not a fixed word' using errcode = '22023'; end if;
  select w.type, w.category, w.title into strict v_type, v_category, v_title from (values
    ('swimming', 'class', 'other', 'Swimming'),
    ('dance', 'class', 'dance', 'Dance'),
    ('yoga', 'class', 'yoga_fitness', 'Yoga'),
    ('art', 'class', 'art_craft', 'Art & craft'),
    ('music', 'class', 'music', 'Music'),
    ('tuition', 'class', 'tuition', 'Tuition'),
    ('phonics', 'class', 'phonics', 'Phonics'),
    ('abacus', 'class', 'abacus', 'Abacus'),
    ('chess', 'class', 'chess', 'Chess'),
    ('coding', 'class', 'coding', 'Coding'),
    ('languages', 'class', 'languages', 'Languages'),
    ('public_speaking', 'class', 'public_speaking', 'Public speaking'),
    ('sports', 'class', 'other', 'Sports'),
    ('tiffin', 'food', 'tiffin', 'Tiffin'),
    ('cake', 'food', 'cakes_bakes', 'Cakes & baking'),
    ('snacks', 'food', 'snacks', 'Snacks'),
    ('sweets', 'food', 'festive_sweets', 'Sweets'),
    ('pickles', 'food', 'pickles', 'Pickles'),
    ('healthy', 'food', 'healthy_meals', 'Healthy food'),
    ('tailoring', 'service', 'tailoring', 'Tailoring'),
    ('mehendi', 'service', 'mehendi', 'Mehendi'),
    ('beauty', 'service', 'beauty', 'Beauty'),
    ('pets', 'service', 'pet_sitting', 'Pet care'),
    ('candles', 'made', 'candles', 'Candles'),
    ('jewellery', 'made', 'jewellery', 'Jewellery'),
    ('decor', 'made', 'crafts_decor', 'Home decor'),
    ('plants', 'made', 'plants', 'Plants'),
    ('gifts', 'made', 'gifts', 'Gifts'),
    ('playdate', 'event', 'playdate', 'Playdates'),
    ('workshop', 'event', 'workshop', 'Workshops'),
    ('birthday', 'event', 'birthday', 'Birthday parties'),
    ('movie', 'event', 'movie_story', 'Movie nights')
  ) w(term, type, category, title) where w.term = p_term;
  v_slug := 'ask-' || replace(p_term, '_', '-');
  insert into public.idea (slug, kind, type, category, title, summary, rules, sort)
  values (v_slug, case when v_type = 'event' then 'kit' else 'idea' end, v_type, v_category, v_title, '---', private.idea_rules(v_type), 100)
  on conflict (slug) do nothing
  returning id into v_id;
  if v_id is not null then perform private.audit((select auth.uid()), 'idea.created', 'idea:' || v_id); end if;
  return v_slug;
end;
$$;
revoke execute on function public.admin_idea_from_term(text) from public, anon;
grant execute on function public.admin_idea_from_term(text) to authenticated;

-- Drafts only: a published item is unpublished first. Already gone = nothing to do (a second tap).
create function public.admin_idea_delete(p_slug text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.idea;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into i from public.idea x where x.slug = p_slug for update;
  if not found then return; end if;
  if i.status <> 'draft' then raise exception 'published' using errcode = '55000'; end if;
  delete from public.idea x where x.id = i.id;
  perform private.audit((select auth.uid()), 'idea.deleted', 'idea:' || i.id);
end;
$$;
revoke execute on function public.admin_idea_delete(text) from public, anon;
grant execute on function public.admin_idea_delete(text) to authenticated;

-- From S9. New: an unfinished item can't be published; the error's detail lists what is missing ('what,start').
create or replace function public.admin_idea_status(p_slug text, p_publish boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.idea;
  missing text[];
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_publish is null then raise exception 'bad value' using errcode = '22023'; end if;
  select * into i from public.idea x where x.slug = p_slug for update;
  if not found or (i.status = 'published') = p_publish then return; end if;
  if p_publish then
    missing := private.idea_missing(i.kind, i.summary, i.body);
    if missing <> '{}' then raise exception 'unfinished' using errcode = '55000', detail = array_to_string(missing, ','); end if;
  end if;
  update public.idea
     set status = case when p_publish then 'published' else 'draft' end,
         published_at = case when p_publish then coalesce(published_at, now()) else null end,
         updated_at = now()
   where id = i.id;
  perform private.audit((select auth.uid()), case when p_publish then 'idea.published' else 'idea.unpublished' end, 'idea:' || i.id);
end;
$$;
revoke execute on function public.admin_idea_status(text, boolean) from public, anon;
grant execute on function public.admin_idea_status(text, boolean) to authenticated;

-- From S9. New: a draft may be saved without a summary; a published item can't be edited until it is unfinished.
create or replace function public.admin_idea_save(p_slug text, p_title text, p_summary text, p_body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
  v jsonb;
  i public.idea;
  v_summary text := coalesce(nullif(btrim(p_summary), ''), '---');
  missing text[];
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_body is null or jsonb_typeof(p_body) <> 'object' then raise exception 'bad body' using errcode = '22023'; end if;
  for k, v in select key, value from jsonb_each(p_body) loop
    if k not in ('what', 'need', 'start', 'prepare', 'timeline', 'run', 'group', 'safety') then
      raise exception 'bad key' using errcode = '22023';
    end if;
    if jsonb_typeof(v) = 'string' then
      if char_length(v #>> '{}') > 400 then raise exception 'too long' using errcode = '22023'; end if;
    elsif jsonb_typeof(v) = 'array' then
      if jsonb_array_length(v) > 12 or exists (select 1 from jsonb_array_elements(v) e
                                                where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') > 200) then
        raise exception 'bad list' using errcode = '22023';
      end if;
    else
      raise exception 'bad value' using errcode = '22023';
    end if;
  end loop;
  select * into i from public.idea x where x.slug = p_slug for update;
  if not found then raise exception 'no such idea' using errcode = 'P0002'; end if;
  if i.status = 'published' then
    missing := private.idea_missing(i.kind, v_summary, p_body);
    if missing <> '{}' then raise exception 'unfinished' using errcode = '55000', detail = array_to_string(missing, ','); end if;
  end if;
  update public.idea
     set title = btrim(p_title), summary = v_summary, body = p_body, updated_at = now()
   where id = i.id;
  perform private.audit((select auth.uid()), 'idea.edited', 'idea:' || i.id);
end;
$$;
revoke execute on function public.admin_idea_save(text, text, text, jsonb) from public, anon;
grant execute on function public.admin_idea_save(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Private notes on a complaint, and the filtered list
-- ---------------------------------------------------------------------------
create table public.grievance_note (
  id uuid primary key default gen_random_uuid(),
  grievance_id uuid not null references public.grievance (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  author_id uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now()
);
create index grievance_note_of on public.grievance_note (grievance_id, created_at desc);
create index grievance_note_author on public.grievance_note (author_id);
alter table public.grievance_note enable row level security;
revoke all on public.grievance_note from public, anon, authenticated, service_role; -- functions only

-- Late = the red timer, the Overdue filter and the red box on /admin: not acknowledged in 24 h, or not resolved in 15 days.
create function private.grievance_late(g public.grievance)
returns boolean language sql stable set search_path = '' as $$
  select (g.status = 'open' and g.ack_due_at < private.clock()) or (g.status <> 'resolved' and g.resolve_due_at < private.clock())
$$;
revoke execute on function private.grievance_late(public.grievance) from public, anon, authenticated, service_role;

-- {counts: {todo, overdue, resolved, all}, rows: [… ≤ 300, each with its notes]}. The filter runs before the limit, so
-- old resolved complaints can't push out a new one. Counts are for the chosen kind, like the rows.
create function public.admin_grievances(p_view text, p_category text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  out jsonb;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_view is null or p_view not in ('todo', 'overdue', 'resolved', 'all')
     or coalesce(p_category, 'none') not in ('listing', 'payment', 'safety', 'privacy', 'app', 'other', 'none') then
    raise exception 'bad filter' using errcode = '22023';
  end if;
  with mine as (
    select g.*, private.grievance_late(g) as late, case when g.status = 'open' then g.ack_due_at else g.resolve_due_at end as due
      from public.grievance g
     where p_category is null or coalesce(g.category, 'none') = p_category
  ), shown as (
    select m.*, row_number() over (order by (m.status = 'resolved'), case when m.status <> 'resolved' then m.due end asc, m.resolved_at desc nulls last, m.ref desc) as pos
      from mine m
     where case p_view when 'todo' then m.status <> 'resolved' when 'overdue' then m.late when 'resolved' then m.status = 'resolved' else true end
     order by pos
     limit 300
  )
  select jsonb_build_object(
    'counts', (select jsonb_build_object('todo', count(*) filter (where m.status <> 'resolved'), 'overdue', count(*) filter (where m.late),
                                         'resolved', count(*) filter (where m.status = 'resolved'), 'all', count(*)) from mine m),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'ref', s.ref, 'category', s.category, 'body', s.body, 'status', s.status, 'created_at', s.created_at,
                         'due', s.due, 'late', s.late, 'resolved_at', s.resolved_at, 'reply_note', s.reply_note,
                         'person_name', p.full_name, 'has_phone', p.phone is not null,
                         'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'at', n.created_at) order by n.created_at desc, n.id)
                                              from public.grievance_note n where n.grievance_id = s.id), '[]'::jsonb)) order by s.pos)
        from shown s join public.profile p on p.id = s.profile_id), '[]'::jsonb)
  ) into out;
  return out;
end;
$$;
revoke execute on function public.admin_grievances(text, text) from public, anon;
grant execute on function public.admin_grievances(text, text) to authenticated;

-- 'ok' · 'empty' · 'long' (over 500 after cleaning) · 'limit' (30 per complaint) · 'gone'. Any stage, also resolved.
-- Cleaned like page reports (emails, flats, numbers, names on Aangan). Two taps within a minute save one note.
create function public.admin_grievance_note_add(p_id uuid, p_body text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  clean text := btrim(coalesce(p_body, ''));
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if clean = '' then return 'empty'; end if;
  if char_length(clean) > 500 then return 'long'; end if;
  clean := btrim(private.demand_scrub(clean));
  if char_length(clean) > 500 then return 'long'; end if;
  perform 1 from public.grievance g where g.id = p_id for update;
  if not found then return 'gone'; end if;
  if exists (select 1 from public.grievance_note n where n.grievance_id = p_id and n.body = clean and n.created_at > now() - interval '1 minute') then
    return 'ok';
  end if;
  if (select count(*) from public.grievance_note n where n.grievance_id = p_id) >= 30 then return 'limit'; end if;
  insert into public.grievance_note (grievance_id, body, author_id) values (p_id, clean, uid);
  perform private.audit(uid, 'grievance.noted', 'grievance:' || p_id::text);
  return 'ok';
end;
$$;
revoke execute on function public.admin_grievance_note_add(uuid, text) from public, anon;
grant execute on function public.admin_grievance_note_add(uuid, text) to authenticated;

-- Already gone = nothing to do (a second tap). The log keeps the complaint's id, never the words.
create function public.admin_grievance_note_delete(p_note uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  gid uuid;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  delete from public.grievance_note n where n.id = p_note returning n.grievance_id into gid;
  if gid is not null then perform private.audit((select auth.uid()), 'grievance.note_deleted', 'grievance:' || gid::text); end if;
end;
$$;
revoke execute on function public.admin_grievance_note_delete(uuid) from public, anon;
grant execute on function public.admin_grievance_note_delete(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. The FSSAI guide: every save is a new version, the newest one is shown
-- ---------------------------------------------------------------------------
create table public.guide_version (
  id bigint generated always as identity primary key,
  guide text not null check (guide in ('fssai')),
  words jsonb not null check (jsonb_typeof(words) = 'object' and octet_length(words::text) <= 40000),
  checked_on date not null,
  saved_by uuid references public.profile (id) on delete set null,
  created_at timestamptz not null default now()
);
create index guide_version_newest on public.guide_version (guide, id desc);
create index guide_version_saved_by on public.guide_version (saved_by);
alter table public.guide_version enable row level security;
revoke all on public.guide_version from public, anon, authenticated, service_role; -- functions only

-- The newest words and their date, for everyone. Null = nothing saved yet: the app shows its built-in words.
create function public.guide_latest(p_guide text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('words', v.words, 'checked_on', v.checked_on) from public.guide_version v where v.guide = p_guide order by v.id desc limit 1
$$;
revoke execute on function public.guide_latest(text) from public;
grant execute on function public.guide_latest(text) to anon, authenticated;

-- p_words = {"en": {8 lines}, "hi": {8 lines}}: guide1 … guide6, guideFact1, guideFact2. All 16, each 1–300 characters.
create function public.admin_guide_save(p_guide text, p_words jsonb, p_checked_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  keys constant text[] := array['guide1', 'guide2', 'guide3', 'guide4', 'guide5', 'guide6', 'guideFact1', 'guideFact2'];
  clean jsonb := '{}'::jsonb;
  part jsonb;
  l text;
  k text;
  s text;
  v_id bigint;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_guide is distinct from 'fssai' then raise exception 'bad guide' using errcode = '22023'; end if;
  if p_checked_on is null or p_checked_on > (private.clock() at time zone 'Asia/Kolkata')::date or p_checked_on < '2026-01-01' then
    raise exception 'bad date' using errcode = '22023';
  end if;
  if jsonb_typeof(p_words) is distinct from 'object' or (select array_agg(x order by x) from jsonb_object_keys(p_words) x) is distinct from array['en', 'hi'] then
    raise exception 'bad words' using errcode = '22023';
  end if;
  foreach l in array array['en', 'hi'] loop
    if jsonb_typeof(p_words -> l) <> 'object' or (select count(*) from jsonb_object_keys(p_words -> l)) <> 8 then raise exception 'bad words' using errcode = '22023'; end if;
    part := '{}'::jsonb;
    foreach k in array keys loop
      if jsonb_typeof(p_words -> l -> k) is distinct from 'string' then raise exception 'bad words' using errcode = '22023'; end if;
      s := btrim(regexp_replace(p_words -> l ->> k, '\s+', ' ', 'g'));
      if char_length(s) not between 1 and 300 then raise exception 'bad words' using errcode = '22023'; end if;
      part := part || jsonb_build_object(k, s);
    end loop;
    clean := clean || jsonb_build_object(l, part);
  end loop;
  perform pg_advisory_xact_lock(hashtext('guide.save'));
  -- Nothing changed (a second tap): no new version.
  if public.guide_latest(p_guide) = jsonb_build_object('words', clean, 'checked_on', p_checked_on) then return; end if;
  insert into public.guide_version (guide, words, checked_on, saved_by) values (p_guide, clean, p_checked_on, (select auth.uid())) returning id into v_id;
  perform private.audit((select auth.uid()), 'guide.saved', 'guide_version:' || v_id);
end;
$$;
revoke execute on function public.admin_guide_save(text, jsonb, date) from public, anon;
grant execute on function public.admin_guide_save(text, jsonb, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Download my data (from S13d2): one new key per complaint, how many private notes there are. Never their words.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.my_data_export()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  out jsonb;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if (select count(*) from public.audit_log a
       where a.action = 'data.exported' and a.actor_id = uid
         and (a.at at time zone 'Asia/Kolkata')::date = private.india_today()) >= 3 then
    raise exception 'limit' using errcode = '54000';
  end if;

  select jsonb_build_object(
    'profile', (select jsonb_agg(jsonb_build_object('name', p.full_name, 'phone', p.phone, 'tower', t.code, 'flat', p.flat_no,
                  'flat_status', p.flat_status, 'language', p.locale, 'text_size', p.text_size, 'roles', array_to_string(p.roles, ', '),
                  'created', p.created_at, 'last_sign_in', p.last_sign_in_at))
                  from public.profile p left join public.tower t on t.id = p.tower_id where p.id = uid),
    'consents', (select jsonb_agg(jsonb_build_object('purpose', c.purpose, 'granted', c.granted, 'version', c.text_version,
                   'language', c.locale, 'date', c.decided_at,
                   'child', (select s.child_first_name from public.student s where s.id = c.subject_ref and s.parent_profile_id = uid)) order by c.decided_at, c.id)
                   from public.consent c where c.profile_id = uid),
    'flat_checks', (select jsonb_agg(jsonb_build_object('flat', v.flat_no, 'document', v.method, 'status', v.status, 'reason', v.reason,
                      'sent', v.submitted_at, 'decided', v.decided_at, 'file_deleted', v.file_deleted_at) order by v.created_at)
                      from public.verification_request v where v.profile_id = uid),
    'preferences', (select jsonb_agg(jsonb_build_object('interests', array_to_string(r.interests, ', '),
                      'kid_ages', array_to_string(r.kid_age_bands, ', '), 'no_kids', r.no_kids, 'updated', r.updated_at))
                      from public.resident_prefs r where r.profile_id = uid),
    'saved', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', s.created_at) order by s.created_at)
                from public.saved_listing s join public.business b on b.id = s.business_id where s.profile_id = uid),
    'follows', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', f.created_at) order by f.created_at)
                  from public.kitchen_follow f join public.business b on b.id = f.business_id where f.profile_id = uid),
    'looking_for', (select jsonb_agg(jsonb_build_object('text', d.text, 'date', d.day) order by d.day)
                      from public.demand_request d where d.profile_id = uid),
    'help_requests', (select jsonb_agg(jsonb_build_object('kind', h.kind, 'text', h.note, 'status', h.status, 'date', h.created_at,
                        'closed', h.closed_at) order by h.created_at)
                        from public.help_request h where h.profile_id = uid),
    'complaints', (select jsonb_agg(jsonb_build_object('ref', g.ref, 'kind', g.category, 'text', g.body, 'status', g.status,
                     'date', g.created_at, 'reply', g.reply_note, 'closed', g.resolved_at,
                     'private_notes', (select count(*) from public.grievance_note n where n.grievance_id = g.id)) order by g.created_at)
                     from public.grievance g where g.profile_id = uid),
    'page_reports', (select jsonb_agg(jsonb_build_object('ref', r.ref, 'page', r.page_name, 'reason', r.reason, 'text', r.note,
                       'status', r.status, 'date', r.created_at) order by r.created_at)
                       from public.page_report r where r.reporter_id = uid),
    'trials', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'date', t.slot_date, 'time', t.slot_start,
                 'child', t.child_first_name, 'age_band', t.age_band, 'status', t.status, 'asked', t.created_at) order by t.created_at)
                 from public.trial_request t join public.business b on b.id = t.business_id join public.batch x on x.id = t.batch_id
                where t.requester_id = uid),
    -- S13c run 2: the caller's own waitlist entries, and (hosts) the ones on their classes. Never another adult's number.
    'waitlists', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'child', w.child_first_name, 'age_band', w.age_band,
                    'status', w.status, 'asked', w.created_at, 'offered', w.offered_at, 'closed', w.closed_at) order by w.created_at)
                    from public.waitlist_entry w join public.business b on b.id = w.business_id join public.batch x on x.id = w.batch_id
                   where w.profile_id = uid),
    -- S13e: what this person gave (also while a switch is Off).
    'my_ratings', (select jsonb_agg(jsonb_build_object('page', b.name, 'overall', r.overall, 'teaching', r.teaching, 'behaviour', r.behaviour,
                     'service', r.service, 'date', r.created_at, 'changed', r.updated_at) order by r.created_at)
                     from public.page_rating r join public.business b on b.id = r.business_id where r.profile_id = uid),
    'my_recommendations', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', r.created_at) order by r.created_at)
                     from public.page_recommendation r join public.business b on b.id = r.business_id where r.profile_id = uid),
    -- S13d1: this person's own answers to events (also while a switch is Off).
    'my_events', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'date', e.start_date, 'time', e.start_time, 'answer', r.answer,
                    'adults', r.adults, 'children_n', r.children, 'cancelled', e.cancelled_at, 'said', r.created_at) order by e.start_date, r.created_at)
                    from public.event_rsvp r join public.event e on e.id = r.event_id join public.business b on b.id = e.business_id where r.profile_id = uid),
    -- S13d2: the children this person entered in a competition, and what was recorded.
    'my_entries', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'date', e.start_date, 'child', x.child_first_name, 'version', x.text_version,
                     'language', x.locale, 'agreed', x.agreed_at, 'result', private.result_words(x.result), 'recorded', x.result_on) order by e.start_date, x.agreed_at)
                     from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id join public.event e on e.id = r.event_id
                     join public.business b on b.id = e.business_id where r.profile_id = uid),
    -- S13b run 2: the tags hosts keep about this family (also while the tool is Off).
    'tags_about_me', (select jsonb_agg(jsonb_build_object('page', q.page, 'child', q.child, 'tag', private.family_tag_words(q.tag), 'date', q.created_at) order by q.created_at, q.page, q.child, q.tag)
                        from (select b.name as page, s.child_first_name as child, g.tag, g.created_at
                                from public.family_tag g join public.student s on s.id = g.student_id join public.business b on b.id = s.business_id
                               where s.parent_profile_id = uid and s.purged_at is null
                              union all
                              select b.name, r.child_first_name, g.tag, g.created_at
                                from public.family_tag g join public.trial_request r on r.id = g.trial_id join public.business b on b.id = r.business_id
                               where r.requester_id = uid
                              union all
                              select b.name, w.child_first_name, g.tag, g.created_at
                                from public.family_tag g join public.waitlist_entry w on w.id = g.waitlist_id join public.business b on b.id = w.business_id
                               where w.profile_id = uid) q),
    'children', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'age_band', s.age_band, 'page', b.name,
                   'class', x.name, 'status', e.status, 'joined', e.joined_on, 'left', e.left_on) order by s.created_at, e.joined_on)
                   from public.student s join public.business b on b.id = s.business_id
                   join public.enrollment e on e.student_id = s.id join public.batch x on x.id = e.batch_id
                  where s.parent_profile_id = uid and s.purged_at is null),
    'children_attendance', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'date', a.session_date,
                              'status', a.status, 'reason', a.absent_reason)
                              || case when a.slot_id is null then '{}'::jsonb else jsonb_build_object('class_time', a.start_time || '–' || a.end_time) end order by a.session_date, s.child_first_name, a.start_time nulls first)
                              from private.attendance_all a join public.student s on s.id = a.student_id join public.batch x on x.id = a.batch_id
                             where s.parent_profile_id = uid and s.purged_at is null),
    'children_notices', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'kind', n.kind, 'from', n.date_from,
                           'to', n.date_to, 'reason', n.reason, 'sent', n.created_at, 'cancelled', n.cancelled_at) order by n.created_at)
                           from public.attendance_notice n join public.student s on s.id = n.student_id
                          where s.parent_profile_id = uid and s.purged_at is null),
    'children_fees', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'month', d.period,
                        'amount', d.amount, 'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at)
                        || coalesce((select jsonb_build_object('paused', z.date_from::text || ' – ' || z.date_to::text) from public.fee_pause z
                                      where z.enrollment_id = d.enrollment_id and z.month = d.period), '{}'::jsonb) order by d.period)
                        from public.due d join public.enrollment e on e.id = d.enrollment_id join public.student s on s.id = e.student_id
                        join public.batch x on x.id = e.batch_id
                       where s.parent_profile_id = uid and s.purged_at is null),
    -- S13b: the yes for levels and badges, and what is kept under it (also while a switch is Off).
    'progress_agreed', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'version', c.text_version, 'date', c.agreed_at) order by c.agreed_at)
                          from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
                          join public.batch x on x.id = e.batch_id where c.profile_id = uid),
    'progress', (select jsonb_agg(jsonb_build_object('child', q.child, 'class', q.class, 'kind', q.kind, 'name', q.name, 'date', q.on_date) order by q.on_date, q.child, q.name)
                   from (select s.child_first_name as child, x.name as class, z.kind, z.name, z.on_date
                           from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
                           join public.batch x on x.id = e.batch_id
                           cross join lateral (
                             select 'Level' as kind, l.name, k.reached_on as on_date from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = c.enrollment_id
                             union all select 'Badge', private.badge_words(g.badge), g.given_on from public.student_badge g where g.enrollment_id = c.enrollment_id
                             union all select 'Badge', a.n || ' classes attended', a.on_date from private.attended_badges(c.enrollment_id) a) z
                          where c.profile_id = uid) q),
    'messages_to_me', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', m.kind, 'text', m.body, 'date', m.created_at) order by m.created_at)
                         from public.host_message_to mt join public.host_message m on m.id = mt.message_id
                         join public.business b on b.id = m.business_id where mt.parent_profile_id = uid),
    'tiffin', (select jsonb_agg(jsonb_build_object('page', b.name, 'plan', p.name, 'start', ts.start_on, 'end', ts.ends_on) order by ts.created_at)
                 from public.tiffin_subscriber ts join public.business b on b.id = ts.business_id join public.tiffin_plan p on p.id = ts.plan_id
                where ts.linked_profile_id = uid),
    'phones_for_alerts', (select jsonb_build_array(jsonb_build_object('devices', count(*)::int)) from public.push_subscription ps where ps.profile_id = uid),
    -- Hosts: their own pages and everything they keep on Aangan.
    'pages', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', b.type, 'category', b.category, 'status', b.status,
                'link_code', b.page_code, 'about', b.bio, 'upi', b.upi_id, 'fssai', b.fssai_no, 'created', b.created_at,
                'published', b.published_at, 'closed', b.closed_at) order by b.created_at)
                from public.business b where b.owner_id = uid),
    -- S13e: a host gets the totals she can see on her own screen, nothing more.
    'page_ratings', (select jsonb_agg(jsonb_build_object('page', b.name, 'ratings', h.j -> 'ratings' -> 'n', 'average', h.j -> 'ratings' -> 'avg',
                       'teaching', h.j -> 'ratings' -> 'teaching' -> 'avg', 'behaviour', h.j -> 'ratings' -> 'behaviour' -> 'avg',
                       'service', h.j -> 'ratings' -> 'service' -> 'avg', 'recommendations', h.j -> 'recommends', 'classes_held', h.j -> 'milestones' -> 'classes') order by b.created_at)
                       from public.business b cross join lateral (select private.host_trust_json(b.id) as j) h where b.owner_id = uid
                        and (b.type = 'class' or h.j -> 'recommends' <> 'null'::jsonb)),
    'classes', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'days', array_to_string(x.days, ', '),
                  'start', x.start_time, 'end', x.end_time, 'age_band', x.age_band, 'places', x.capacity, 'fee', x.fee_amount,
                  'fee_cycle', x.fee_cycle, 'active', x.active) order by b.created_at, x.created_at)
                  from public.batch x join public.business b on b.id = x.business_id where b.owner_id = uid),
    -- S13b: a host's level lists, and what she recorded for students whose parent said yes.
    'class_levels', (select jsonb_agg(jsonb_build_object('class', x.name, 'number', l.sort, 'name', l.name, 'meaning', l.meaning) order by x.created_at, l.sort)
                       from public.batch_level l join public.batch x on x.id = l.batch_id join public.business b on b.id = x.business_id where b.owner_id = uid),
    'levels_recorded', (select jsonb_agg(jsonb_build_object('class', q.class, 'child', q.child, 'kind', q.kind, 'name', q.name, 'date', q.on_date) order by q.on_date, q.class, q.child)
                          from (select x.name as class, s.child_first_name as child, z.kind, z.name, z.on_date
                                  from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
                                  join public.batch x on x.id = e.batch_id join public.business b on b.id = x.business_id
                                  cross join lateral (
                                    select 'Level' as kind, l.name, k.reached_on as on_date from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = c.enrollment_id
                                    union all select 'Badge', private.badge_words(g.badge), g.given_on from public.student_badge g where g.enrollment_id = c.enrollment_id) z
                                 where b.owner_id = uid) q),
    'students', (select jsonb_agg(jsonb_build_object('page', b.name, 'child', s.child_first_name, 'parent', s.parent_name,
                   'age_band', s.age_band, 'linked', s.consent_state, 'added', s.created_at, 'removed', s.purged_at) order by b.created_at, s.created_at)
                   from public.student s join public.business b on b.id = s.business_id where b.owner_id = uid),
    'attendance', (select jsonb_agg(jsonb_build_object('class', x.name, 'child', s.child_first_name, 'date', a.session_date,
                     'status', a.status) || case when a.slot_id is null then '{}'::jsonb else jsonb_build_object('class_time', a.start_time || '–' || a.end_time) end order by a.session_date, x.name, a.start_time nulls first)
                     from private.attendance_all a join public.batch x on x.id = a.batch_id join public.business b on b.id = x.business_id
                     join public.student s on s.id = a.student_id where b.owner_id = uid),
    'fees', (select jsonb_agg(jsonb_build_object('class', x.name, 'child', s.child_first_name, 'month', d.period, 'amount', d.amount,
               'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at)
                        || coalesce((select jsonb_build_object('paused', z.date_from::text || ' – ' || z.date_to::text) from public.fee_pause z
                                      where z.enrollment_id = d.enrollment_id and z.month = d.period), '{}'::jsonb) order by d.period, x.name)
               from public.due d join public.enrollment e on e.id = d.enrollment_id join public.batch x on x.id = e.batch_id
               join public.student s on s.id = e.student_id join public.business b on b.id = d.business_id where b.owner_id = uid),
    'waitlist_requests', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'child', w.child_first_name, 'age_band', w.age_band,
                    'status', w.status, 'asked', w.created_at, 'offered', w.offered_at, 'closed', w.closed_at) order by w.created_at)
                    from public.waitlist_entry w join public.business b on b.id = w.business_id join public.batch x on x.id = w.batch_id
                   where b.owner_id = uid),
    -- S13b run 2: the tags this host set. First names only for someone who has only asked.
    'family_tags', (select jsonb_agg(jsonb_build_object('page', q.page, 'parent', q.parent, 'child', q.child, 'tag', private.family_tag_words(q.tag), 'date', q.created_at) order by q.created_at, q.page, q.child, q.tag)
                      from (select b.name as page, s.parent_name as parent, s.child_first_name as child, g.tag, g.created_at
                              from public.family_tag g join public.student s on s.id = g.student_id join public.business b on b.id = s.business_id
                             where b.owner_id = uid and s.purged_at is null
                            union all
                            select b.name, private.first_name(r.requester_id), r.child_first_name, g.tag, g.created_at
                              from public.family_tag g join public.trial_request r on r.id = g.trial_id join public.business b on b.id = r.business_id
                             where b.owner_id = uid and private.trial_state(r) in ('requested', 'accepted')
                            union all
                            select b.name, private.first_name(w.profile_id), w.child_first_name, g.tag, g.created_at
                              from public.family_tag g join public.waitlist_entry w on w.id = g.waitlist_id join public.business b on b.id = w.business_id
                             where b.owner_id = uid) q),
    -- S13d1: a host's own events with headcounts, never who. Empty numbers = already deleted (90 days after the event).
    'events', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'kind', e.kind, 'text', e.about, 'date', e.start_date, 'until', e.end_date,
                 'start', e.start_time, 'end', e.end_time, 'place', case e.place when 'home' then 'My home' else 'Clubhouse' end,
                 'age_band', coalesce(e.age_band || ' – ' || e.age_band_to, e.age_band), 'places', e.seats, 'price', e.price, 'cancelled', e.cancelled_at,
                 'people_going', case when e.end_date > private.india_today() - 90 then private.event_people(e.id) end,
                 'interested', case when e.end_date > private.india_today() - 90 then (select count(*) from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested') end)
                 order by e.start_date, e.created_at) from public.event e join public.business b on b.id = e.business_id where b.owner_id = uid),
    -- S13d2: the results a host recorded, for as long as she can see them herself.
    'entry_results', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'date', e.start_date, 'child', x.child_first_name,
                        'result', private.result_words(x.result), 'recorded', x.result_on) order by e.start_date, x.agreed_at)
                        from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id join public.event e on e.id = r.event_id
                        join public.business b on b.id = e.business_id
                       where b.owner_id = uid and x.result is not null and e.end_date > private.india_today() - 90),
    'offers', (select jsonb_agg(jsonb_build_object('offer', o.offer, 'dismissed', o.dismissed, 'date', o.updated_at) order by o.updated_at)
                 from (select f.offer, f.dismissed, f.updated_at, f.profile_id from public.host_offer f
                       union all select g.offer, g.dismissed, g.updated_at, g.profile_id from public.tool_offer g) o where o.profile_id = uid),
    'menu', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', m.name, 'price', m.price_paise / 100.0, 'unit', m.unit,
               'on', m.is_on) order by b.created_at, m.sort)
               from public.menu_item m join public.business b on b.id = m.business_id where b.owner_id = uid),
    'catalogue', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', c.name, 'price', c.price_paise / 100.0, 'unit', c.unit,
                    'on', c.is_on) order by b.created_at, c.sort)
                    from public.catalog_item c join public.business b on b.id = c.business_id where b.owner_id = uid),
    'food_orders', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', o.customer_name, 'pickup', o.pickup_on,
                      'status', o.status, 'paid_by', o.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.food_order_line l where l.order_id = o.id))
                      order by o.pickup_on)
                      from public.food_order o join public.business b on b.id = o.business_id where b.owner_id = uid),
    'jobs', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', j.customer_name, 'date', j.job_on, 'status', j.status,
               'paid_by', j.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.catalog_job_line l where l.job_id = j.id))
               order by j.job_on)
               from public.catalog_job j join public.business b on b.id = j.business_id where b.owner_id = uid),
    'tiffin_customers', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'plan', p.name,
                           'start', ts.start_on, 'end', ts.ends_on) order by ts.created_at)
                           from public.tiffin_subscriber ts join public.business b on b.id = ts.business_id
                           join public.tiffin_plan p on p.id = ts.plan_id where b.owner_id = uid),
    'messages_sent', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', m.kind, 'text', m.body, 'date', m.created_at) order by m.created_at)
                        from public.host_message m join public.business b on b.id = m.business_id where b.owner_id = uid),
    -- S-IA build: the host's tool switches (today's 3 in profile_feature + the new groups in host_tool).
    'tools', (select jsonb_agg(jsonb_build_object('tool', w.tool, 'on', w.enabled, 'changed', w.updated_at) order by w.updated_at, w.tool)
                from (select case f.feature when 'discounts' then 'Discounts' when 'fee_types' then 'Per-class and one-time fees'
                             else 'Poster and QR code' end as tool, f.enabled, f.updated_at
                        from public.profile_feature f where f.profile_id = uid and f.feature <> 'nudge'
                      union all
                      select case h.tool when 'levels_badges' then 'Levels & badges' when 'families_campaigns' then 'Families list & campaigns'
                             when 'scheduling' then 'Scheduling' else 'Events' end, h.enabled, h.updated_at
                        from public.host_tool h where h.profile_id = uid) w)
  ) into out;

  insert into public.audit_log (actor_id, actor_kind, action, target, n) values (uid, 'user', 'data.exported', 'profile:' || uid::text, 1);
  perform private.count_event('data_exported');
  return out;
end;
$function$;
