-- S9 Part B · Ideas library, kits, Trending this week.
--   * idea: business ideas and playdate/event kits. Admin-editable, seeded as drafts; residents see an item only
--     after an admin publishes it. RLS on, no grants: ideas_published() / idea_get() for everyone,
--     admin_ideas() / admin_idea_status() / admin_idea_save() for admins (is_admin(), audit_log).
--     `rules` names the Terms of Use lines the app quotes on the permissions card (text comes from
--     content/legal/<version>/terms.en.md, never from this table).
--   * trending_week(): per catalog category with ≥ 4 live pages, up to 3 live pages whose saves + new
--     enrolments in the last 7 days grew over the 7 days before (and are ≥ 2 this week). Ids only, no numbers.
-- Additive only: Production's S9 Part A code runs on this database the moment this is pushed.

create table public.idea (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  kind text not null check (kind in ('idea', 'kit')),
  type text not null check (type in ('class', 'food', 'service', 'made', 'event')),
  category text not null check (char_length(category) between 1 and 40),
  title text not null check (char_length(btrim(title)) between 3 and 80),
  summary text not null check (char_length(btrim(summary)) between 3 and 200),
  body jsonb not null default '{}'::jsonb check (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 8000),
  rules text[] not null default '{}' check (rules <@ array['truth', 'parents', 'photos', 'number', 'food', 'excluded']::text[]),
  status text not null default 'draft' check (status in ('draft', 'published')),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
alter table public.idea enable row level security;
revoke all on public.idea from public, anon, authenticated, service_role;

-- Published items for the /ideas list (no body).
create or replace function public.ideas_published()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', i.slug, 'kind', i.kind, 'type', i.type, 'category', i.category,
                                               'title', i.title, 'summary', i.summary)
                            order by i.kind, i.sort, i.title), '[]'::jsonb)
    from public.idea i
   where i.status = 'published'
$$;
revoke execute on function public.ideas_published() from public;
grant execute on function public.ideas_published() to anon, authenticated;

-- One item: published for everyone; drafts only for admins (preview before publishing).
create or replace function public.idea_get(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('slug', i.slug, 'kind', i.kind, 'type', i.type, 'category', i.category, 'title', i.title,
                            'summary', i.summary, 'body', i.body, 'rules', to_jsonb(i.rules), 'status', i.status)
    from public.idea i
   where i.slug = p_slug and (i.status = 'published' or public.is_admin())
$$;
revoke execute on function public.idea_get(text) from public;
grant execute on function public.idea_get(text) to anon, authenticated;

create or replace function public.admin_ideas()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('slug', i.slug, 'kind', i.kind, 'type', i.type, 'category', i.category,
                                        'title', i.title, 'summary', i.summary, 'body', i.body, 'status', i.status,
                                        'updated_at', i.updated_at, 'published_at', i.published_at)
                     order by i.kind, i.sort, i.title)
      from public.idea i), '[]'::jsonb);
end;
$$;
revoke execute on function public.admin_ideas() from public, anon;
grant execute on function public.admin_ideas() to authenticated;

create or replace function public.admin_idea_status(p_slug text, p_publish boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.idea
     set status = case when p_publish then 'published' else 'draft' end,
         published_at = case when p_publish then coalesce(published_at, now()) else null end,
         updated_at = now()
   where slug = p_slug and status <> case when p_publish then 'published' else 'draft' end
  returning id into v_id;
  if v_id is null then return; end if;
  perform private.audit((select auth.uid()), case when p_publish then 'idea.published' else 'idea.unpublished' end, 'idea:' || v_id);
end;
$$;
revoke execute on function public.admin_idea_status(text, boolean) from public, anon;
grant execute on function public.admin_idea_status(text, boolean) to authenticated;

-- Edit the words. Lists stay lists of short lines; the shape is the seeded one (the app renders known keys only).
create or replace function public.admin_idea_save(p_slug text, p_title text, p_summary text, p_body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
  v jsonb;
  v_id uuid;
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
  update public.idea
     set title = btrim(p_title), summary = btrim(p_summary), body = p_body, updated_at = now()
   where slug = p_slug
  returning id into v_id;
  if v_id is null then raise exception 'no such idea' using errcode = 'P0002'; end if;
  perform private.audit((select auth.uid()), 'idea.edited', 'idea:' || v_id);
end;
$$;
revoke execute on function public.admin_idea_save(text, text, text, jsonb) from public, anon;
grant execute on function public.admin_idea_save(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Trending this week: {category: [business ids, ≤ 3]}. Growth only, never counts.
-- ---------------------------------------------------------------------------
create or replace function public.trending_week()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with live as (
    select b.id, b.category from public.business b
     where b.owner_id is not null and b.status = 'live' and b.category is not null and b.category <> 'other'
  ),
  big as (select category from live group by category having count(*) >= 4),
  act as (
    select l.id, l.category,
           (select count(*) from public.saved_listing s where s.business_id = l.id and s.created_at >= now() - interval '7 days')
         + (select count(*) from public.enrollment e join public.batch x on x.id = e.batch_id
             where x.business_id = l.id and e.created_at >= now() - interval '7 days') as wk,
           (select count(*) from public.saved_listing s where s.business_id = l.id
               and s.created_at >= now() - interval '14 days' and s.created_at < now() - interval '7 days')
         + (select count(*) from public.enrollment e join public.batch x on x.id = e.batch_id
             where x.business_id = l.id and e.created_at >= now() - interval '14 days' and e.created_at < now() - interval '7 days') as prev
      from live l
     where l.category in (select category from big)
  ),
  ranked as (
    select a.id, a.category, row_number() over (partition by a.category order by a.wk - a.prev desc, a.wk desc, a.id) as r
      from act a
     where a.wk >= 2 and a.wk > a.prev
  )
  select coalesce(jsonb_object_agg(category, ids), '{}'::jsonb)
    from (select category, jsonb_agg(id order by r) as ids from ranked where r <= 3 group by category) g
$$;
revoke execute on function public.trending_week() from public;
grant execute on function public.trending_week() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seed: 6 business ideas + 4 kits, all drafts. Aditya publishes them in /admin/ideas.
-- ---------------------------------------------------------------------------
insert into public.idea (slug, kind, type, category, title, summary, body, rules, sort) values
('dance-class', 'idea', 'class', 'dance', 'A small dance class at home',
 'Teach a style you know well to 6–8 children after school, in your living room or the clubhouse.',
 jsonb_build_object(
   'what', 'A weekly dance class for one age group. Bollywood, Kathak or freestyle: pick what you can teach with confidence.',
   'need', jsonb_build_array('A clear floor space (move the coffee table)', 'A speaker and a phone playlist', 'Water bottles and a place for shoes', 'One fixed day and time'),
   'start', jsonb_build_array('Pick one age group and one batch to begin with', 'Run a free first class for 3–4 neighbours'' children', 'Make your page on Aangan with the timing and the fee', 'Share the page link in your tower''s WhatsApp group')),
 array['truth', 'photos', 'parents'], 1),
('home-tuition', 'idea', 'class', 'tuition', 'Home tuition for one subject',
 'Help 3–5 children with a subject you are strong in, at your dining table, a few evenings a week.',
 jsonb_build_object(
   'what', 'Small-group tuition for one subject and one or two classes (for example Maths for Class 4–5).',
   'need', jsonb_build_array('A table with enough chairs', 'The school''s textbook for that class', 'A whiteboard or a notebook for rough work', 'A simple record of who came'),
   'start', jsonb_build_array('Decide the subject, classes and days', 'Start with a small group so each child gets time', 'Make your page and add the batch with seats', 'Mark attendance in Aangan so parents always know')),
 array['truth', 'parents'], 2),
('phonics-early', 'idea', 'class', 'phonics', 'Phonics and early reading',
 'An hour of sounds, stories and letter games for 4–6 year olds, two or three times a week.',
 jsonb_build_object(
   'what', 'A short reading-readiness class for young children, with a parent nearby. This is a class, not daycare.',
   'need', jsonb_build_array('Picture books and letter cards', 'A mat or low table', 'Crayons and simple worksheets', 'A parent''s number for each child'),
   'start', jsonb_build_array('Keep batches small (4–6 children)', 'Keep it to about an hour', 'Make your page with the age group and timing', 'Tell parents what each week covers')),
 array['truth', 'parents', 'photos', 'excluded'], 3),
('home-baking', 'idea', 'food', 'cakes_bakes', 'Cakes and bakes on order',
 'Bake birthday cakes, cookies or brownies on order for neighbours.',
 jsonb_build_object(
   'what', 'Made-to-order baking from your kitchen. Orders come on WhatsApp, never inside the app.',
   'need', jsonb_build_array('An oven and the tins you will use', 'A clean, separate shelf for ingredients', 'Boxes for delivery inside the society', 'An FSSAI registration number'),
   'start', jsonb_build_array('Choose 4–5 things you bake well', 'Note what goes in each (nuts, egg, gluten)', 'Make a food page as a draft', 'Your page can go live once food pages open')),
 array['truth', 'photos', 'food', 'excluded'], 4),
('tiffin-service', 'idea', 'food', 'tiffin', 'A weekday tiffin service',
 'Cook one extra meal and send tiffins to working neighbours, Monday to Friday.',
 jsonb_build_object(
   'what', 'A fixed daily vegetarian meal for a few households, delivered within the society.',
   'need', jsonb_build_array('Steel or reusable tiffin boxes', 'A weekly menu you can repeat', 'A cut-off time for the next day''s orders', 'An FSSAI registration number'),
   'start', jsonb_build_array('Start with a small number of tiffins', 'Share the week''s menu on Sunday', 'Make a food page as a draft', 'Your page can go live once food pages open')),
 array['truth', 'photos', 'food', 'excluded'], 5),
('tailoring-service', 'idea', 'service', 'tailoring', 'Alterations and tailoring',
 'Hemming, fitting and blouse stitching for neighbours, from your own sewing machine.',
 jsonb_build_object(
   'what', 'Small tailoring jobs with a fixed price list and a pickup time.',
   'need', jsonb_build_array('A sewing machine and basic tools', 'A measuring tape and a notebook for orders', 'A price list for common jobs', 'A shelf for clothes waiting to be picked up'),
   'start', jsonb_build_array('Write a short price list', 'Say how many days a job takes', 'Make your page with photos of your work (no people)', 'Share it in your tower''s WhatsApp group')),
 array['truth', 'photos', 'number'], 6),
('kit-storytelling', 'kit', 'event', 'movie_story', 'Storytelling hour',
 'A one-hour story session for 5–8 year olds, with a craft at the end.',
 jsonb_build_object(
   'prepare', jsonb_build_array('2 picture books and 1 story to tell from memory', 'Mats or cushions in a circle', 'Paper and crayons for the craft', 'A short list of parents'' numbers'),
   'timeline', jsonb_build_array('1 week before: pick the stories and make your event page', '3 days before: share the page in the tower group', 'On the day: set up 20 minutes early'),
   'run', jsonb_build_array('10 min: settle in, names', '25 min: two stories with questions', '20 min: draw your favourite part', '5 min: show and tell, goodbye'),
   'group', '6–10 children, with one more adult helping',
   'safety', jsonb_build_array('Children are picked up by a parent at the end', 'Keep water and a first-aid box handy', 'No photos of children on your page')),
 array['truth', 'photos'], 11),
('kit-art-jam', 'kit', 'event', 'workshop', 'Art jam',
 'A relaxed painting afternoon where every child takes home what they made.',
 jsonb_build_object(
   'prepare', jsonb_build_array('Washable paints, brushes and thick paper', 'Old newspapers or a plastic sheet for the floor', 'Aprons or old T-shirts', 'Wet wipes and a bucket of water'),
   'timeline', jsonb_build_array('1 week before: make your event page with age group and fee (or Free)', '2 days before: confirm numbers on WhatsApp', 'On the day: cover the floor before anyone arrives'),
   'run', jsonb_build_array('10 min: show the theme', '45 min: paint', '15 min: clean up together', '10 min: hang the paintings to dry, pick-up'),
   'group', '6–12 children aged 5–10',
   'safety', jsonb_build_array('Use washable, non-toxic paints made for children', 'Keep scissors with an adult', 'No photos of children on your page')),
 array['truth', 'photos'], 12),
('kit-treasure-hunt', 'kit', 'event', 'playdate', 'Treasure hunt in the society',
 'Clue cards around one garden or the clubhouse, solved in small teams.',
 jsonb_build_object(
   'prepare', jsonb_build_array('8–10 clue cards and a small prize for everyone', 'Permission to use the garden or clubhouse, as your society requires', 'Team colours or stickers', 'A whistle'),
   'timeline', jsonb_build_array('1 week before: walk the route and write the clues', '3 days before: make your event page', 'On the day: hide the clues 30 minutes early'),
   'run', jsonb_build_array('10 min: teams and rules', '40 min: the hunt', '10 min: prizes and juice'),
   'group', '10–16 children in teams of 4, one adult per team',
   'safety', jsonb_build_array('Stay inside the society, away from parking and the pool', 'Count children at the start and the end', 'Children are picked up by a parent')),
 array['truth', 'photos'], 13),
('kit-movie-night', 'kit', 'event', 'movie_story', 'Movie night',
 'A children''s film on a projector or TV, with popcorn, at home or in the clubhouse.',
 jsonb_build_object(
   'prepare', jsonb_build_array('A film suitable for the youngest child coming', 'A screen and speakers', 'Mats, cushions and popcorn', 'A clear way to the washroom'),
   'timeline', jsonb_build_array('1 week before: pick the film and make your event page', '2 days before: confirm numbers and any food allergies', 'On the day: test the screen and sound'),
   'run', jsonb_build_array('15 min: arrive and settle', '90 min: the film, with one break', '15 min: pick-up'),
   'group', '8–15 children, with two adults',
   'safety', jsonb_build_array('Ask parents about allergies before you serve snacks', 'Keep a light on near the door', 'Children are picked up by a parent at the end')),
 array['truth', 'photos'], 14);
