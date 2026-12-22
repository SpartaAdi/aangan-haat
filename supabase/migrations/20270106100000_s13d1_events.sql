-- S13d1 run 1 · Events, workshops and camps (docs/plans/IA-replan.md; brief of 22 Dec 2026).
-- Additive only: two new tables, one new admin setting, new functions, and new versions of five functions, each started
-- from its newest version (marked S13d1). Nothing is dropped, renamed or made stricter.
--
-- Rules enforced here, not only on the screens:
--   * Two switches: the admin's `events` (Off) and, for a class page, the host's own Events tool. An event page needs only
--     the admin's. Off = nobody creates or answers, and nothing is shown. Rows stay, and stay in downloads and deletions.
--   * A goer gives numbers of people only: never a child's name, an age or a flat. Nobody but the host reads who is going.
--   * A seat is claimed with the event row locked, so two people can't take the last one.
--   * Children can come only to events of at most 4 hours a day (Host Agreement §4: no daycare).

-- ---------------------------------------------------------------------------
-- 1. Switch (admin), Off
-- ---------------------------------------------------------------------------
insert into private.app_setting (key, value) values ('events', 'off') on conflict (key) do nothing;

create function private.events_available()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value = 'on' from private.app_setting s where s.key = 'events'), false)
$$;

-- The host's own tool (class pages): both switches, and a class page.
create function private.events_tool_on(p_host uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.events_available() and private.has_class_page(p_host)
     and exists (select 1 from public.host_tool h where h.profile_id = p_host and h.tool = 'events' and h.enabled)
$$;

-- May this page have events now? (Whether it is live is asked separately.)
create function private.events_on(b public.business)
returns boolean language sql stable security definer set search_path = '' as $$
  select b.owner_id is not null
     and case b.type when 'event' then private.events_available() when 'class' then private.events_tool_on(b.owner_id) else false end
$$;

-- ---------------------------------------------------------------------------
-- 2. Tables (functions only: no direct reads or writes)
-- ---------------------------------------------------------------------------
create table public.event (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  about text check (char_length(btrim(about)) between 1 and 300),
  kind text not null check (kind in ('event', 'workshop', 'camp')),
  start_date date not null,
  end_date date not null,
  start_time text not null check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text not null check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  place text not null check (place in ('home', 'clubhouse')),
  age_band text not null check (age_band in ('2-4', '5-7', '8-10', '11-13', 'adults')),
  age_band_to text check (age_band_to is null or age_band_to = private.band_to(age_band, age_band_to)),
  seats int check (seats between 1 and 500), -- null = no limit
  price int not null default 0 check (price between 0 and 100000), -- rupees per person, whole event
  photo_id uuid references public.business_photo (id) on delete set null,
  status text not null default 'on' check (status in ('on', 'cancelled')),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_days check (end_date = start_date or (kind = 'camp' and end_date between start_date and start_date + 13)),
  constraint event_times check (end_time > start_time),
  constraint event_child_hours check (age_band = 'adults' or end_time::time - start_time::time <= interval '4 hours'),
  constraint event_cancelled_date check ((status = 'cancelled') = (cancelled_at is not null))
);
create index event_page on public.event (business_id, start_date);
comment on table public.event is 'S13d1: a one-off event, workshop or camp of a class or event page. No personal data.';

create table public.event_rsvp (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.event (id) on delete cascade,
  profile_id uuid not null references public.profile (id) on delete cascade,
  answer text not null check (answer in ('going', 'interested')),
  adults smallint not null,
  children smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_rsvp_once unique (event_id, profile_id),
  constraint event_rsvp_people check (case answer when 'going' then adults between 1 and 6 and children between 0 and 6 else adults = 0 and children = 0 end)
);
create index event_rsvp_person on public.event_rsvp (profile_id);
comment on table public.event_rsvp is 'S13d1: one answer per person per event. Numbers of people only, never a child''s name. Deleted 90 days after the event.';

alter table public.event enable row level security;
alter table public.event_rsvp enable row level security;
revoke all on public.event, public.event_rsvp from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------------
create function private.event_starts(e public.event)
returns timestamptz language sql stable set search_path = '' as $$ select private.class_at(e.start_date, e.start_time) $$;

create function private.event_ends(e public.event)
returns timestamptz language sql stable set search_path = '' as $$ select private.class_at(e.end_date, e.end_time) $$;

-- Seats taken: everyone who comes, parents too (Q6).
create function private.event_people(p_event uuid)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce(sum(r.adults + r.children), 0)::int from public.event_rsvp r where r.event_id = p_event and r.answer = 'going'
$$;

-- What anyone may see. Never who or how many are going, the host's flat or number.
create function private.event_card(e public.event, b public.business)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'about', e.about, 'kind', e.kind,
    'start_date', e.start_date, 'end_date', e.end_date, 'start', e.start_time, 'end', e.end_time,
    'place', e.place,
    'tower', case when e.place = 'home' then (select t.code from public.tower t
                                               where t.id = coalesce(b.tower_id, (select p.tower_id from public.profile p where p.id = b.owner_id))) end,
    'age_band', e.age_band, 'age_band_to', e.age_band_to, 'price', e.price,
    'seats_left', case when e.seats is not null then greatest(e.seats - private.event_people(e.id), 0) end,
    'photo', (select ph.id from public.business_photo ph
               where ph.id = e.photo_id and ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null))
$$;

-- "Coming up" on the public page: on, not over yet.
create function private.events_upcoming(b public.business)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.events_on(b) then coalesce((
    select jsonb_agg(private.event_card(e, b) - 'about' - 'photo' order by e.start_date, e.start_time, e.created_at)
      from public.event e where e.business_id = b.id and e.status = 'on' and private.event_ends(e) > now()), '[]'::jsonb) else '[]'::jsonb end
$$;

-- The caller's own event, for a host whose events are On. Null = not hers, or Off.
create function private.my_event(p_event uuid, p_lock boolean default false)
returns public.event language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  e public.event;
  b public.business;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_lock then
    select x.* into e from public.event x join public.business z on z.id = x.business_id where x.id = p_event and z.owner_id = uid for update of x;
  else
    select x.* into e from public.event x join public.business z on z.id = x.business_id where x.id = p_event and z.owner_id = uid;
  end if;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  select * into b from public.business z where z.id = e.business_id;
  if not private.events_on(b) then raise exception 'off' using errcode = '55000'; end if;
  return e;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Residents
-- ---------------------------------------------------------------------------
-- One event, for its own screen. Null = "not available": Off, not published, cancelled or over (unless the caller is going).
create function public.event_info(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  e public.event;
  b public.business;
  r public.event_rsvp;
  going boolean;
  state text;
begin
  select * into e from public.event x where x.id = p_event;
  if not found then return null; end if;
  select * into b from public.business z where z.id = e.business_id;
  if not private.events_on(b) then return null; end if;
  if uid is not null then select * into r from public.event_rsvp x where x.event_id = e.id and x.profile_id = uid; end if;
  going := coalesce(r.answer = 'going', false);
  state := case when e.status = 'cancelled' then 'cancelled' when private.event_ends(e) <= now() then 'over' when b.status <> 'live' then 'page_off'
                when private.event_starts(e) <= now() then 'started' else 'open' end;
  if state in ('cancelled', 'over', 'page_off') and not going then return null; end if;
  return private.event_card(e, b) || jsonb_build_object(
    'state', state, 'code', b.page_code, 'page', b.name, 'page_id', b.id, 'host', private.first_name(b.owner_id),
    'own', coalesce(b.owner_id = uid, false),
    'mine', case when r.id is not null then jsonb_build_object('answer', r.answer, 'adults', r.adults, 'children', r.children) end);
end;
$$;

-- Going / Interested, or a change of either. The event row is locked first, so seats are counted one answer at a time.
create function public.event_rsvp_set(p_event uuid, p_answer text, p_adults int, p_children int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  e public.event;
  b public.business;
  taken int;
  a int := case when p_answer = 'going' then p_adults else 0 end;
  c int := case when p_answer = 'going' then coalesce(p_children, 0) else 0 end;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_answer is null or p_answer not in ('going', 'interested') then raise exception 'bad answer' using errcode = '22023'; end if;
  select * into e from public.event x where x.id = p_event for update;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  select * into b from public.business z where z.id = e.business_id;
  if not private.events_on(b) or b.status <> 'live' or e.status <> 'on' then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if b.owner_id = uid then return jsonb_build_object('ok', false, 'problem', 'own'); end if;
  if private.event_starts(e) <= now() then return jsonb_build_object('ok', false, 'problem', 'started'); end if;
  if p_answer = 'going' then
    if private.my_confirmed_phone() is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
    if a is null or a not between 1 and 6 or c not between 0 and 6 then return jsonb_build_object('ok', false, 'problem', 'people'); end if;
    if e.age_band = 'adults' and c > 0 then return jsonb_build_object('ok', false, 'problem', 'adults_only'); end if;
  end if;
  if not public.rate_limit_hit('event_rsvp', md5(uid::text), 40, 86400) then return jsonb_build_object('ok', false, 'problem', 'daily'); end if;
  if p_answer = 'going' and e.seats is not null then
    select coalesce(sum(r.adults + r.children), 0) into taken from public.event_rsvp r
     where r.event_id = e.id and r.answer = 'going' and r.profile_id <> uid;
    if taken + a + c > e.seats then
      return jsonb_build_object('ok', false, 'problem', case when taken >= e.seats then 'full' else 'seats' end, 'left', greatest(e.seats - taken, 0));
    end if;
  end if;
  insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values (e.id, uid, p_answer, a, c)
  on conflict (event_id, profile_id) do update set answer = excluded.answer, adults = excluded.adults, children = excluded.children, updated_at = now();
  perform private.count_event('event_' || p_answer); -- a daily total, never who
  return jsonb_build_object('ok', true);
end;
$$;

-- Take the answer back. Works while the page or a switch is Off too (it is the person's own row), until the event starts;
-- a cancelled event's row can always go.
create function public.event_rsvp_cancel(p_event uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  e public.event;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into e from public.event x where x.id = p_event for update;
  if not found then return 'gone'; end if;
  if e.status = 'on' and private.event_starts(e) <= now() then return 'started'; end if;
  delete from public.event_rsvp r where r.event_id = e.id and r.profile_id = uid;
  return case when found then 'cancelled' else 'gone' end;
end;
$$;

-- My activities › You're going: until the event is over.
create function public.my_events()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.event_card(e, b) - 'about' - 'photo' - 'seats_left' - 'price' || jsonb_build_object(
           'page', b.name, 'host', private.first_name(b.owner_id), 'adults', r.adults, 'children', r.children,
           'state', case when e.status = 'cancelled' then 'cancelled' when b.status <> 'live' then 'page_off'
                         when private.event_starts(e) <= now() then 'started' else 'open' end)
         order by e.start_date, e.start_time, e.id), '[]'::jsonb)
    from public.event_rsvp r join public.event e on e.id = r.event_id join public.business b on b.id = e.business_id
   where r.profile_id = (select auth.uid()) and r.answer = 'going' and private.event_ends(e) > now() and private.events_on(b)
$$;

-- ---------------------------------------------------------------------------
-- 5. Host
-- ---------------------------------------------------------------------------
-- Her events on one page: upcoming first, then past and cancelled ones. Null = Off. After the 90-day clean-up the numbers
-- are gone, so they come back as null, never as 0.
create function public.host_events(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business := private.my_business(p_business);
begin
  if not private.events_on(b) then return null; end if;
  return jsonb_build_object('live', b.status = 'live', 'events', coalesce((
    select jsonb_agg(q.j order by q.past, case when q.past then -q.day else q.day end, q.start_time, q.created_at)
      from (select e.start_time, e.created_at, (e.status = 'cancelled' or private.event_ends(e) <= now()) as past, e.start_date - date '2026-01-01' as day,
                   jsonb_build_object('id', e.id, 'name', e.name, 'kind', e.kind, 'start_date', e.start_date, 'end_date', e.end_date,
                     'start', e.start_time, 'end', e.end_time, 'status', e.status, 'over', private.event_ends(e) <= now(), 'seats', e.seats,
                     'people', case when e.end_date > private.india_today() - 90 then private.event_people(e.id) end,
                     'interested', case when e.end_date > private.india_today() - 90 then (select count(*)::int from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested') end) as j
              from public.event e where e.business_id = b.id
             order by past, e.start_date desc limit 100) q), '[]'::jsonb));
end;
$$;

-- One event with who is going: first name, tower, numbers, confirmed mobile. Never a flat. Also while the page is paused,
-- so she can still tell people.
create function public.host_event(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  e public.event := private.my_event(p_event);
  b public.business;
  kept boolean := e.end_date > private.india_today() - 90;
begin
  select * into b from public.business z where z.id = e.business_id;
  return private.event_card(e, b) || jsonb_build_object(
    'page_id', b.id, 'code', b.page_code, 'page', b.name, 'live', b.status = 'live', 'status', e.status,
    'started', private.event_starts(e) <= now(), 'over', private.event_ends(e) <= now(), 'seats', e.seats,
    'people', case when kept then private.event_people(e.id) end,
    'interested', case when kept then (select count(*)::int from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested') end,
    'going', coalesce((select jsonb_agg(jsonb_build_object(
                'name', private.first_name(r.profile_id),
                'tower', (select t.code from public.profile p join public.tower t on t.id = p.tower_id where p.id = r.profile_id),
                'adults', r.adults, 'children', r.children,
                'phone', (select substr(u.phone, 3) from auth.users u where u.id = r.profile_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$'))
              order by r.created_at, r.id) from public.event_rsvp r where kept and r.event_id = e.id and r.answer = 'going'), '[]'::jsonb));
end;
$$;

-- Add (p_event null) or edit. Every rule of the form is checked again here. `changed` = date, time or place moved after
-- someone said Going, so the screen offers the ready message.
create function public.host_event_save(p_business uuid, p_event uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  e public.event;
  n public.event;
  taken int := 0;
  bad text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'bad event' using errcode = '22023'; end if;
  -- One save at a time per page: the limit of 10 holds, and a pause can't slip in between.
  select * into b from public.business z where z.id = p_business and z.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if not private.events_on(b) then raise exception 'off' using errcode = '55000'; end if;
  if b.status <> 'live' then return jsonb_build_object('ok', false, 'problem', 'page'); end if;
  if p_event is not null then
    select * into e from public.event x where x.id = p_event and x.business_id = b.id for update;
    if not found then raise exception 'not yours' using errcode = '42501'; end if;
    if e.status <> 'on' or private.event_ends(e) <= now() then return jsonb_build_object('ok', false, 'problem', 'over'); end if;
    taken := private.event_people(e.id);
  end if;

  n.name := btrim(coalesce(p ->> 'name', ''));
  n.about := nullif(btrim(coalesce(p ->> 'about', '')), '');
  n.kind := p ->> 'kind';
  n.place := p ->> 'place';
  n.age_band := p ->> 'age_band';
  n.start_time := p ->> 'start_time';
  n.end_time := p ->> 'end_time';
  if not private.name_ok(n.name, 60) then bad := 'name';
  elsif n.about is not null and not private.name_ok(n.about, 300) then bad := 'about';
  elsif coalesce(n.kind, '') not in ('event', 'workshop', 'camp') then bad := 'kind';
  elsif coalesce(p ->> 'start_date', '') !~ '^\d{4}-\d{2}-\d{2}$' or (n.kind = 'camp' and coalesce(p ->> 'end_date', '') !~ '^\d{4}-\d{2}-\d{2}$') then bad := 'date';
  elsif coalesce(n.start_time, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(n.end_time, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or n.end_time <= n.start_time then bad := 'time';
  elsif coalesce(n.place, '') not in ('home', 'clubhouse') then bad := 'place';
  elsif coalesce(n.age_band, '') not in ('2-4', '5-7', '8-10', '11-13', 'adults') then bad := 'ages';
  elsif coalesce(p ->> 'seats', '') !~ '^\d{0,3}$' or (nullif(p ->> 'seats', '') is not null and (p ->> 'seats')::int not between 1 and 500) then bad := 'seats';
  elsif coalesce(p ->> 'price', '') !~ '^\d{0,6}$' or coalesce(nullif(p ->> 'price', ''), '0')::int > 100000 then bad := 'price';
  end if;
  if bad is not null then return jsonb_build_object('ok', false, 'problem', bad); end if;
  begin
    n.start_date := (p ->> 'start_date')::date;
    n.end_date := case when n.kind = 'camp' then (p ->> 'end_date')::date else n.start_date end;
  exception when others then -- 31 February
    return jsonb_build_object('ok', false, 'problem', 'date');
  end;
  n.age_band_to := private.band_to(n.age_band, p ->> 'age_band_to');
  n.seats := nullif(p ->> 'seats', '')::int;
  n.price := coalesce(nullif(p ->> 'price', '')::int, 0);
  if n.end_date < n.start_date then return jsonb_build_object('ok', false, 'problem', 'date'); end if;
  if n.end_date > n.start_date + 13 then return jsonb_build_object('ok', false, 'problem', 'days'); end if;
  if n.start_date > private.india_today() + 365 then return jsonb_build_object('ok', false, 'problem', 'far'); end if;
  -- A camp that has begun can still get a new end or a new time; its start can't move into the past.
  if private.event_ends(n) <= now()
     or (private.event_starts(n) <= now() and (p_event is null or private.event_starts(e) > now() or n.start_date <> e.start_date)) then
    return jsonb_build_object('ok', false, 'problem', 'past');
  end if;
  if n.age_band <> 'adults' and n.end_time::time - n.start_time::time > interval '4 hours' then return jsonb_build_object('ok', false, 'problem', 'hours'); end if;
  if n.place = 'home' and b.tower_id is null and not exists (select 1 from public.profile q where q.id = uid and q.tower_id is not null) then
    return jsonb_build_object('ok', false, 'problem', 'tower');
  end if;
  if n.seats is not null and n.seats < taken then return jsonb_build_object('ok', false, 'problem', 'taken', 'taken', taken); end if;
  if p_event is not null and n.age_band = 'adults' and exists (select 1 from public.event_rsvp r where r.event_id = e.id and r.children > 0) then
    return jsonb_build_object('ok', false, 'problem', 'children');
  end if;
  if nullif(p ->> 'photo', '') is not null then
    select ph.id into n.photo_id from public.business_photo ph
     where ph.id::text = p ->> 'photo' and ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null;
    if not found then return jsonb_build_object('ok', false, 'problem', 'photo'); end if;
  end if;

  if p_event is null then
    if (select count(*) from public.event x where x.business_id = b.id and x.status = 'on' and private.event_ends(x) > now()) >= 10 then
      return jsonb_build_object('ok', false, 'problem', 'limit');
    end if;
    if not public.rate_limit_hit('event_new', md5(uid::text), 30, 86400) then return jsonb_build_object('ok', false, 'problem', 'daily'); end if;
    insert into public.event (business_id, name, about, kind, start_date, end_date, start_time, end_time, place, age_band, age_band_to, seats, price, photo_id)
    values (b.id, n.name, n.about, n.kind, n.start_date, n.end_date, n.start_time, n.end_time, n.place, n.age_band, n.age_band_to, n.seats, n.price, n.photo_id)
    returning id into n.id;
    perform private.audit_count(uid, 'event.added', 'business:' || b.id::text, 1);
    return jsonb_build_object('ok', true, 'id', n.id, 'changed', false);
  end if;
  update public.event x set name = n.name, about = n.about, kind = n.kind, start_date = n.start_date, end_date = n.end_date, start_time = n.start_time,
         end_time = n.end_time, place = n.place, age_band = n.age_band, age_band_to = n.age_band_to, seats = n.seats, price = n.price, photo_id = n.photo_id, updated_at = now()
   where x.id = e.id;
  perform private.audit_count(uid, 'event.changed', 'business:' || b.id::text, 1);
  return jsonb_build_object('ok', true, 'id', e.id, 'changed',
    taken > 0 and (e.start_date, e.end_date, e.start_time, e.end_time, e.place) is distinct from (n.start_date, n.end_date, n.start_time, n.end_time, n.place));
end;
$$;

-- Cancel, for good. People who said Going keep seeing it as Cancelled; it disappears for everyone else.
create function public.host_event_cancel(p_event uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.event := private.my_event(p_event, true);
begin
  if e.status <> 'on' or private.event_ends(e) <= now() then return jsonb_build_object('ok', false, 'problem', 'over'); end if;
  update public.event set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = e.id;
  perform private.audit_count((select auth.uid()), 'event.cancelled', 'business:' || e.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Admin: the switch, and events with counts (no names)
-- ---------------------------------------------------------------------------
create function public.admin_events()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object('on', private.events_available(), 'events', coalesce((
    select jsonb_agg(q.j order by q.start_date, q.start_time)
      from (select e.start_date, e.start_time, jsonb_build_object('id', e.id, 'page', b.name, 'name', e.name, 'date', e.start_date, 'status', e.status,
                     'people', private.event_people(e.id),
                     'interested', (select count(*)::int from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested')) as j
              from public.event e join public.business b on b.id = e.business_id
             where e.end_date >= private.india_today() order by e.start_date, e.start_time limit 100) q), '[]'::jsonb));
end;
$$;

create function public.admin_events_set(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_on is null then raise exception 'bad setting' using errcode = '22023'; end if;
  update private.app_setting set value = case when p_on then 'on' else 'off' end, updated_at = now() where key = 'events';
  perform private.audit((select auth.uid()), 'settings.events', null, case when p_on then 'on' else 'off' end);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Clean-up: answers go 90 days after the event. The event itself holds no personal data and stays for the host.
-- ---------------------------------------------------------------------------
create function public.system_purge_events()
returns int language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  delete from public.event_rsvp r using public.event e where e.id = r.event_id and e.end_date <= private.india_today() - 90;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'event_rsvp.purged', null, n); end if;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Who may call what
-- ---------------------------------------------------------------------------
do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'private.events_available()', 'private.events_tool_on(uuid)', 'private.events_on(public.business)', 'private.event_starts(public.event)',
    'private.event_ends(public.event)', 'private.event_people(uuid)', 'private.event_card(public.event, public.business)',
    'private.events_upcoming(public.business)', 'private.my_event(uuid, boolean)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array[
    'public.event_rsvp_set(uuid, text, int, int)', 'public.event_rsvp_cancel(uuid)', 'public.my_events()', 'public.host_events(uuid)', 'public.host_event(uuid)',
    'public.host_event_save(uuid, uuid, jsonb)', 'public.host_event_cancel(uuid)', 'public.admin_events()', 'public.admin_events_set(boolean)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, service_role', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  revoke execute on function public.event_info(uuid) from public, service_role;
  grant execute on function public.event_info(uuid) to anon, authenticated;
  revoke execute on function public.system_purge_events() from public, anon, authenticated;
  grant execute on function public.system_purge_events() to service_role;
end $$;

-- ---------------------------------------------------------------------------
-- 9. Newest versions replaced: same arguments and result, new keys / lines only (marked S13d1)
-- ---------------------------------------------------------------------------
-- host_tool_set (from S13b run 2): Events needs the admin switch and a class page.
CREATE OR REPLACE FUNCTION public.host_tool_set(p_tool text, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_tool is null or p_tool not in ('levels_badges', 'families_campaigns', 'scheduling', 'events') or p_on is null then
    raise exception 'bad tool' using errcode = '22023';
  end if;
  if not exists (select 1 from public.business b where b.owner_id = me) then
    raise exception 'hosts only' using errcode = '42501';
  end if;
  if p_tool = 'levels_badges' and not (private.levels_available() and exists (select 1 from public.business b where b.owner_id = me and b.type = 'class')) then -- S13b
    raise exception 'not available' using errcode = '42501';
  end if;
  if p_tool = 'families_campaigns' and not (private.families_available() and private.has_class_page(me)) then -- S13b run 2
    raise exception 'not available' using errcode = '42501';
  end if;
  if p_tool = 'events' and not (private.events_available() and private.has_class_page(me)) then -- S13d1
    raise exception 'not available' using errcode = '42501';
  end if;
  insert into public.host_tool (profile_id, tool, enabled) values (me, p_tool, p_on)
  on conflict (profile_id, tool) do update set enabled = excluded.enabled, updated_at = now();
end $function$;

-- features_all_mine (from S13b run 2): Events = admin AND host, plus whether it is available.
CREATE OR REPLACE FUNCTION public.features_all_mine()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  return public.features_mine() || jsonb_build_object('tools', jsonb_build_object(
    'levels_badges', private.levels_on(me), -- S13b
    'families_campaigns', private.families_on(me), -- S13b run 2
    'scheduling', coalesce((select h.enabled from public.host_tool h where h.profile_id = me and h.tool = 'scheduling'), false),
    'events', private.events_tool_on(me)), -- S13d1
    'available', jsonb_build_object('levels_badges', private.levels_available(), 'families_campaigns', private.families_available(), 'events', private.events_available())); -- S13b, S13d1
end $function$;

-- public_page (from S13e): + events, only while they are On for this page.
CREATE OR REPLACE FUNCTION public.public_page(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b public.business;
  answers jsonb;
begin
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then
    return jsonb_build_object('state', 'gone');
  end if;
  select * into b from public.business x where x.page_code = p_code and x.owner_id is not null;
  if not found or b.status = 'draft' then return jsonb_build_object('state', 'gone'); end if;
  if b.status = 'paused' then return jsonb_build_object('state', 'paused', 'name', b.name, 'code', b.page_code); end if;
  if b.host_answers is not null then
    select coalesce(jsonb_agg(jsonb_build_object('key', k, 'yes', (b.host_answers ->> k)::boolean) order by ord), '[]'::jsonb)
      into answers
      from unnest(private.host_state_keys(b.type)) with ordinality as u(k, ord)
     where b.host_answers ? k;
  else
    select coalesce(jsonb_agg(jsonb_build_object('key', k, 'yes', true)), '[]'::jsonb)
      into answers from unnest(coalesce(b.host_states, '{}')) k;
  end if;
  return jsonb_build_object(
    'state', 'live',
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'bio', b.bio,
    'when', b.timings_note,
    'timings', b.timings,
    'audience', to_jsonb(b.audience),
    'host_answers', answers,
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'w', ph.width, 'h', ph.height) order by ph.sort, ph.created_at)
                          from public.business_photo ph
                         where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null), '[]'::jsonb),
    -- S6a: seats left = capacity − the busiest day's trial + active count, never below 0. No student data.
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
               'age_band', x.age_band, 'age_band_to', x.age_band_to, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end,
    'updated_at', b.updated_at,
    'trust', private.page_trust(b.id, b.type) -- S13e: since, classes (10+), stars (5+), recommends (5+)
  ) || case when private.events_on(b) then jsonb_build_object('events', private.events_upcoming(b)) else '{}'::jsonb end; -- S13d1: Coming up
end;
$function$;

-- account_delete_request (from S12a): events and answers.
CREATE OR REPLACE FUNCTION public.account_delete_request()
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  due timestamptz := now() + interval '7 days';
  b record;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  -- An admin account owns concierge imports and drafts (no ON DELETE on those links): another admin removes the
  -- admin role first.
  if exists (select 1 from public.profile p where p.id = uid and 'admin' = any (p.roles)) then
    raise exception 'admin account' using errcode = '55000';
  end if;
  insert into public.account_deletion (profile_id, requested_at, due_at) values (uid, now(), due)
    on conflict (profile_id) do update set requested_at = now(), due_at = excluded.due_at, cancelled_at = null;
  for b in select x.id from public.business x where x.owner_id = uid and (x.closed_at is null or x.status <> 'draft') loop
    perform private.page_close_for_delete(b.id, uid);
  end loop;
  -- S13d1: their answers go at once and free the seats; a host's events go with everyone's answers to them.
  delete from public.event_rsvp r where r.profile_id = uid;
  delete from public.event e using public.business x where x.id = e.business_id and x.owner_id = uid;
  perform private.audit_user(uid, 'account.delete_requested', 'profile:' || uid::text);
  perform private.count_event('account_delete_requested');
  return due;
end;
$function$;

-- my_data_export (from S13b run 2): my_events (the person) and events (the host).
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
                     'date', g.created_at, 'reply', g.reply_note, 'closed', g.resolved_at) order by g.created_at)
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
