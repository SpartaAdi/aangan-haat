-- S13d2 · Competitions with certificates (docs/plans/IA-replan.md 4.6; brief of 23 Dec 2026).
-- Additive only: one new column with a default, one new table, one new admin setting (Off), new functions, and new versions
-- of ten functions, each started from its newest version (marked S13d2). Nothing is dropped, renamed or made stricter.
--
-- Rules enforced here, not only on the screens:
--   * Three things must be On: Events, Competitions (both the admin's) and, for a class page, the host's own Events tool.
--     Off = no tick, no entry, no result, no certificate and no sign of them. Rows stay, and stay in downloads and deletions.
--   * A child's first name is saved only by the adult who said Going, with that adult's own yes (child-4). The host can't.
--   * An entry hangs off that adult's answer: whatever deletes the answer (cancel, either account, the page, 90 days) deletes
--     the entry and its result in the same step.
--   * Only that adult and that host ever read a result. No public, admin, preview, alert or log line has a name or a result.

-- ---------------------------------------------------------------------------
-- 1. Switch (admin), Off. It works only while Events is On too.
-- ---------------------------------------------------------------------------
insert into private.app_setting (key, value) values ('competitions', 'off') on conflict (key) do nothing;

create function private.competitions_available()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.events_available() and coalesce((select s.value = 'on' from private.app_setting s where s.key = 'competitions'), false)
$$;

create function private.competitions_on(b public.business)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.competitions_available() and private.events_on(b)
$$;

-- ---------------------------------------------------------------------------
-- 2. The tick, and the entries (functions only: no direct reads or writes)
-- ---------------------------------------------------------------------------
alter table public.event add column competition boolean not null default false;
alter table public.event add constraint event_competition_children check (not competition or (kind = 'event' and age_band <> 'adults'));

create table public.event_entry (
  id uuid primary key default gen_random_uuid(),
  rsvp_id uuid not null references public.event_rsvp (id) on delete cascade,
  child_first_name text not null check (char_length(btrim(child_first_name)) between 1 and 30),
  text_version text not null check (text_version ~ '^child-\d+$'), -- which sentence the adult ticked
  locale text not null check (locale in ('en', 'hi')),
  agreed_at timestamptz not null default now(),
  result text check (result in ('part', 'first', 'second', 'third')), -- null = not recorded yet
  result_on date,
  constraint event_entry_result_day check ((result is null) = (result_on is null))
);
create unique index event_entry_once on public.event_entry (rsvp_id, lower(btrim(child_first_name)));
comment on table public.event_entry is 'S13d2: a child in a competition: first name, the adult''s yes, and took part / 1st / 2nd / 3rd. Goes with the adult''s answer (cascade). No age, surname, marks or remarks.';
alter table public.event_entry enable row level security;
revoke all on public.event_entry from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------------
-- A parent can enter a child until 7 days after the end.
create function private.entry_closes(e public.event)
returns timestamptz language sql stable set search_path = '' as $$ select private.event_ends(e) + interval '7 days' $$;

-- For Download my data only (the screens have their own words).
create function private.result_words(p text)
returns text language sql immutable set search_path = '' as $$
  select case p when 'part' then 'Took part' when 'first' then '1st place' when 'second' then '2nd place' when 'third' then '3rd place' end
$$;

-- ---------------------------------------------------------------------------
-- 4. Parent
-- ---------------------------------------------------------------------------
-- Enter one child. The event row is share-locked (no edit, cancel or change of numbers can cross) and the answer row is
-- locked, so two taps can't pass the number of children coming.
create function public.event_entry_add(p_event uuid, p_child text, p_version text, p_locale text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  e public.event;
  b public.business;
  r public.event_rsvp;
  cn text := nullif(btrim(coalesce(p_child, '')), '');
  rid uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into e from public.event x where x.id = p_event for share;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  select * into b from public.business z where z.id = e.business_id;
  if not private.competitions_on(b) or not e.competition or e.status <> 'on' or b.status <> 'live' then
    return jsonb_build_object('ok', false, 'problem', 'gone');
  end if;
  if private.clock() >= private.entry_closes(e) then return jsonb_build_object('ok', false, 'problem', 'late'); end if;
  select * into r from public.event_rsvp x where x.event_id = e.id and x.profile_id = uid for update;
  if not found or r.answer <> 'going' then return jsonb_build_object('ok', false, 'problem', 'not_going'); end if;
  if p_version is distinct from 'child-4' or coalesce(p_locale, '') not in ('en', 'hi') then return jsonb_build_object('ok', false, 'problem', 'consent'); end if;
  if cn is null or not private.name_ok(cn, 30) or cn ~ '\d' then return jsonb_build_object('ok', false, 'problem', 'child'); end if;
  if exists (select 1 from public.event_entry x where x.rsvp_id = r.id and lower(btrim(x.child_first_name)) = lower(cn)) then
    return jsonb_build_object('ok', false, 'problem', 'twice');
  end if;
  if (select count(*) from public.event_entry x where x.rsvp_id = r.id) >= r.children then return jsonb_build_object('ok', false, 'problem', 'count'); end if;
  if not public.rate_limit_hit('event_entry', md5(uid::text), 40, 86400) then return jsonb_build_object('ok', false, 'problem', 'daily'); end if;
  insert into public.event_entry (rsvp_id, child_first_name, text_version, locale) values (r.id, cn, p_version, p_locale) returning id into rid;
  perform private.count_event('event_entry'); -- a daily total, never who
  return jsonb_build_object('ok', true, 'id', rid);
end;
$$;

-- Take one entry back. Always works: before, during and after the event, on a paused page and with any switch Off. The name,
-- the yes and the result go at once. True also when it was already gone: the same answer for the person.
create function public.event_entry_remove(p_entry uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  rid uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select r.id into rid from public.event_rsvp r join public.event_entry x on x.rsvp_id = r.id where x.id = p_entry and r.profile_id = uid for update of r;
  if found then delete from public.event_entry x where x.id = p_entry and x.rsvp_id = rid; end if;
  return true;
end;
$$;

-- One certificate, for the adult who entered the child and nobody else: not the host, not the admin. Null = "not here".
-- Both admin switches must be On; the host pausing her page or her own Events tool doesn't take it away.
create function public.event_certificate(p_entry uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('child', x.child_first_name, 'result', x.result, 'event_id', e.id, 'event', e.name, 'date', e.start_date,
                            'host', private.first_name(b.owner_id), 'page', b.name)
    from public.event_entry x
    join public.event_rsvp r on r.id = x.rsvp_id
    join public.event e on e.id = r.event_id
    join public.business b on b.id = e.business_id
   where x.id = p_entry and r.profile_id = (select auth.uid()) and r.answer = 'going' and x.result is not null
     and e.competition and e.status = 'on' and e.end_date > private.india_today() - 90 and private.competitions_available()
$$;

-- ---------------------------------------------------------------------------
-- 5. Host: one save for the whole list. {entry id: "part" | "first" | "second" | "third" | ""}
-- ---------------------------------------------------------------------------
-- `changed` = an id on her screen isn't there any more. The same answer for "taken back" and "never hers", so it says nothing.
create function public.host_event_results(p_event uuid, p_results jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.event := private.my_event(p_event, true);
  b public.business;
  sent int;
  known int;
  n int;
begin
  select * into b from public.business z where z.id = e.business_id;
  if not e.competition or not private.competitions_on(b) then raise exception 'off' using errcode = '55000'; end if;
  if e.status <> 'on' then return jsonb_build_object('ok', false, 'problem', 'cancelled'); end if;
  if private.event_starts(e) > private.clock() then return jsonb_build_object('ok', false, 'problem', 'early'); end if;
  if e.end_date <= private.india_today() - 90 then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if p_results is null or jsonb_typeof(p_results) <> 'object' then raise exception 'bad results' using errcode = '22023'; end if;
  select count(*) into sent from jsonb_each_text(p_results);
  if sent > 3000 or exists (select 1 from jsonb_each_text(p_results) k
                             where k.key !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' or coalesce(k.value, '') not in ('', 'part', 'first', 'second', 'third')) then
    raise exception 'bad results' using errcode = '22023';
  end if;
  -- Locked first, in one order, so a parent's Take back and this save can't cross.
  perform 1 from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = e.id order by x.id for update of x;
  select count(*) into known from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = e.id and p_results ? x.id::text;
  update public.event_entry x
     set result = nullif(p_results ->> x.id::text, ''),
         result_on = case when nullif(p_results ->> x.id::text, '') is not null then private.india_today() end
    from public.event_rsvp r
   where r.id = x.rsvp_id and r.event_id = e.id and p_results ? x.id::text and nullif(p_results ->> x.id::text, '') is distinct from x.result;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count((select auth.uid()), 'event.results', 'business:' || b.id::text, n); end if; -- how many, never who or what
  return jsonb_build_object('ok', true, 'changed', known < sent);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Admin: the switch
-- ---------------------------------------------------------------------------
create function public.admin_competitions_set(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_on is null then raise exception 'bad setting' using errcode = '22023'; end if;
  update private.app_setting set value = case when p_on then 'on' else 'off' end, updated_at = now() where key = 'competitions';
  perform private.audit((select auth.uid()), 'settings.competitions', null, case when p_on then 'on' else 'off' end);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Who may call what
-- ---------------------------------------------------------------------------
do $$
declare
  f regprocedure;
begin
  foreach f in array array['private.competitions_available()', 'private.competitions_on(public.business)', 'private.entry_closes(public.event)',
                           'private.result_words(text)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['public.event_entry_add(uuid, text, text, text)', 'public.event_entry_remove(uuid)', 'public.event_certificate(uuid)',
                           'public.host_event_results(uuid, jsonb)', 'public.admin_competitions_set(boolean)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, service_role', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 8. Newest versions replaced: same arguments and result, new keys / lines only (marked S13d2)
-- ---------------------------------------------------------------------------

-- event_card (from S13d1): + competition, only when it is one and everything is On.
CREATE OR REPLACE FUNCTION private.event_card(e event, b business)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    || case when e.competition and private.competitions_on(b) then '{"competition": true}'::jsonb else '{}'::jsonb end -- S13d2
$function$;

-- event_info (from S13d1): the caller's own entries. Never how many others entered, or who.
CREATE OR REPLACE FUNCTION public.event_info(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  e public.event;
  b public.business;
  r public.event_rsvp;
  going boolean;
  state text;
  card jsonb;
begin
  select * into e from public.event x where x.id = p_event;
  if not found then return null; end if;
  select * into b from public.business z where z.id = e.business_id;
  if not private.events_on(b) then return null; end if;
  if uid is not null then select * into r from public.event_rsvp x where x.event_id = e.id and x.profile_id = uid; end if;
  going := coalesce(r.answer = 'going', false);
  state := case when e.status = 'cancelled' then 'cancelled' when private.event_ends(e) <= private.clock() then 'over' when b.status <> 'live' then 'page_off'
                when private.event_starts(e) <= private.clock() then 'started' else 'open' end;
  if state in ('cancelled', 'over', 'page_off') and not going then return null; end if;
  card := private.event_card(e, b);
  return card || jsonb_build_object(
    'state', state, 'code', b.page_code, 'page', b.name, 'page_id', b.id, 'host', private.first_name(b.owner_id),
    'own', coalesce(b.owner_id = uid, false),
    'mine', case when r.id is not null then jsonb_build_object('answer', r.answer, 'adults', r.adults, 'children', r.children) end)
    -- S13d2: only for someone going to a competition.
    || case when going and card ? 'competition' then jsonb_build_object(
      'entries', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'child', x.child_first_name, 'result', x.result) order by x.agreed_at, x.id)
                             from public.event_entry x where x.rsvp_id = r.id and e.end_date > private.india_today() - 90), '[]'::jsonb),
      'enter_until', (private.entry_closes(e) at time zone 'Asia/Kolkata')::date,
      'can_enter', state in ('open', 'started', 'over') and b.status = 'live' and private.clock() < private.entry_closes(e)) else '{}'::jsonb end;
end;
$function$;

-- event_rsvp_set (from S13d1): the number of children can't go below the entries; Interested deletes them.
CREATE OR REPLACE FUNCTION public.event_rsvp_set(p_event uuid, p_answer text, p_adults integer, p_children integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  e public.event;
  b public.business;
  taken int;
  mine uuid;
  entered int;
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
  if private.event_starts(e) <= private.clock() then return jsonb_build_object('ok', false, 'problem', 'started'); end if;
  if p_answer = 'going' then
    if private.my_confirmed_phone() is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
    if a is null or a not between 1 and 6 or c not between 0 and 6 then return jsonb_build_object('ok', false, 'problem', 'people'); end if;
    if e.age_band = 'adults' and c > 0 then return jsonb_build_object('ok', false, 'problem', 'adults_only'); end if;
  end if;
  -- S13d2: the answer row is locked, so an entry and this change can't cross. Also while Competitions is Off.
  select r.id into mine from public.event_rsvp r where r.event_id = e.id and r.profile_id = uid for update;
  if p_answer = 'going' and mine is not null then
    select count(*) into entered from public.event_entry x where x.rsvp_id = mine;
    if c < entered then return jsonb_build_object('ok', false, 'problem', 'entries', 'left', entered); end if;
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
  if p_answer = 'interested' then delete from public.event_entry x where x.rsvp_id = mine; end if; -- S13d2: entries only while Going
  perform private.count_event('event_' || p_answer); -- a daily total, never who
  return jsonb_build_object('ok', true);
end;
$function$;

-- my_events (from S13d1): a competition stays for 7 days after it ends for someone who brought a child, so they can enter the child
-- or open the certificate.
CREATE OR REPLACE FUNCTION public.my_events()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(private.event_card(e, b) - 'about' - 'photo' - 'seats_left' - 'price' || jsonb_build_object(
           'page', b.name, 'host', private.first_name(b.owner_id), 'adults', r.adults, 'children', r.children,
           'state', case when e.status = 'cancelled' then 'cancelled' when private.event_ends(e) <= private.clock() then 'over' when b.status <> 'live' then 'page_off'
                         when private.event_starts(e) <= private.clock() then 'started' else 'open' end)
         order by private.event_ends(e) <= private.clock(), e.start_date, e.start_time, e.id), '[]'::jsonb)
    from public.event_rsvp r join public.event e on e.id = r.event_id join public.business b on b.id = e.business_id
   where r.profile_id = (select auth.uid()) and r.answer = 'going' and private.events_on(b)
     and (private.event_ends(e) > private.clock()
          or (e.competition and e.status = 'on' and r.children > 0 and private.competitions_on(b) and private.entry_closes(e) > private.clock())) -- S13d2
$function$;

-- host_event (from S13d1): for a competition, each parent's entered children by first name, with the result.
CREATE OR REPLACE FUNCTION public.host_event(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e public.event := private.my_event(p_event);
  b public.business;
  kept boolean := e.end_date > private.india_today() - 90;
  card jsonb;
begin
  select * into b from public.business z where z.id = e.business_id;
  card := private.event_card(e, b);
  return card || jsonb_build_object(
    'page_id', b.id, 'code', b.page_code, 'page', b.name, 'live', b.status = 'live', 'status', e.status,
    'started', private.event_starts(e) <= private.clock(), 'over', private.event_ends(e) <= private.clock(), 'seats', e.seats,
    'people', case when kept then private.event_people(e.id) end,
    'interested', case when kept then (select count(*)::int from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested') end,
    'going', coalesce((select jsonb_agg(jsonb_build_object(
                'name', private.first_name(r.profile_id),
                'tower', (select t.code from public.profile p join public.tower t on t.id = p.tower_id where p.id = r.profile_id),
                'adults', r.adults, 'children', r.children,
                'phone', (select substr(u.phone, 3) from auth.users u where u.id = r.profile_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$'))
                -- S13d2
                || case when card ? 'competition' then jsonb_build_object('entries', coalesce((
                     select jsonb_agg(jsonb_build_object('id', x.id, 'child', x.child_first_name, 'result', x.result) order by x.agreed_at, x.id)
                       from public.event_entry x where x.rsvp_id = r.id), '[]'::jsonb)) else '{}'::jsonb end
              order by r.created_at, r.id) from public.event_rsvp r where kept and r.event_id = e.id and r.answer = 'going'), '[]'::jsonb))
    -- S13d2: until when a parent can still enter a child.
    || case when card ? 'competition' then jsonb_build_object('enter_until', (private.entry_closes(e) at time zone 'Asia/Kolkata')::date,
         'can_enter', e.status = 'on' and b.status = 'live' and private.clock() < private.entry_closes(e)) else '{}'::jsonb end;
end;
$function$;

-- host_event_save (from S13d1): the Competition tick, and what stays put once a child is entered or a result is saved.
CREATE OR REPLACE FUNCTION public.host_event_save(p_business uuid, p_event uuid, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  b public.business;
  e public.event;
  n public.event;
  taken int := 0;
  bad text;
  comp boolean;
  entered boolean := false;
  scored boolean := false;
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
    if e.status <> 'on' or private.event_ends(e) <= private.clock() then return jsonb_build_object('ok', false, 'problem', 'over'); end if;
    taken := private.event_people(e.id);
    -- S13d2 (the event row is locked: no entry or result can slip in)
    select count(*) > 0, coalesce(bool_or(x.result is not null), false) into entered, scored
      from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = e.id;
  end if;
  comp := private.competitions_on(b);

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
  -- S13d2: with a result saved, the day and the start stay. Off = the same rule in words that say nothing of competitions.
  if scored and (n.start_date, n.start_time) is distinct from (e.start_date, e.start_time) then
    return jsonb_build_object('ok', false, 'problem', case when comp then 'scored' else 'fixed' end);
  end if;
  -- A camp that has begun can still get a new end or a new time; its start can't move into the past.
  if private.event_ends(n) <= private.clock()
     or (private.event_starts(n) <= private.clock() and (p_event is null or private.event_starts(e) > private.clock() or n.start_date <> e.start_date)) then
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
  -- S13d2: a competition is one Event that children can come to. No `competition` sent, or the switch Off: it stays as it is.
  n.competition := case when comp and p ? 'competition' then coalesce(p ->> 'competition' = 'true', false) else coalesce(e.competition, false) end;
  if entered and (n.kind <> e.kind or not n.competition) then
    return jsonb_build_object('ok', false, 'problem', case when comp then 'entered' else 'fixed' end);
  end if;
  if n.competition and (n.kind <> 'event' or n.age_band = 'adults') then
    if comp and p ->> 'competition' = 'true' then return jsonb_build_object('ok', false, 'problem', 'competition'); end if;
    n.competition := false;
  end if;
  if nullif(p ->> 'photo', '') is not null then
    select ph.id into n.photo_id from public.business_photo ph
     where ph.id::text = p ->> 'photo' and ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null;
    if not found then return jsonb_build_object('ok', false, 'problem', 'photo'); end if;
  end if;

  if p_event is null then
    if (select count(*) from public.event x where x.business_id = b.id and x.status = 'on' and private.event_ends(x) > private.clock()) >= 10 then
      return jsonb_build_object('ok', false, 'problem', 'limit');
    end if;
    if not public.rate_limit_hit('event_new', md5(uid::text), 30, 86400) then return jsonb_build_object('ok', false, 'problem', 'daily'); end if;
    insert into public.event (business_id, name, about, kind, start_date, end_date, start_time, end_time, place, age_band, age_band_to, seats, price, photo_id, competition)
    values (b.id, n.name, n.about, n.kind, n.start_date, n.end_date, n.start_time, n.end_time, n.place, n.age_band, n.age_band_to, n.seats, n.price, n.photo_id, n.competition)
    returning id into n.id;
    perform private.audit_count(uid, 'event.added', 'business:' || b.id::text, 1);
    return jsonb_build_object('ok', true, 'id', n.id, 'changed', false);
  end if;
  update public.event x set name = n.name, about = n.about, kind = n.kind, start_date = n.start_date, end_date = n.end_date, start_time = n.start_time,
         end_time = n.end_time, place = n.place, age_band = n.age_band, age_band_to = n.age_band_to, seats = n.seats, price = n.price, photo_id = n.photo_id, competition = n.competition, updated_at = now()
   where x.id = e.id;
  perform private.audit_count(uid, 'event.changed', 'business:' || b.id::text, 1);
  return jsonb_build_object('ok', true, 'id', e.id, 'changed',
    taken > 0 and (e.start_date, e.end_date, e.start_time, e.end_time, e.place) is distinct from (n.start_date, n.end_date, n.start_time, n.end_time, n.place));
end;
$function$;

-- host_event_cancel (from S13d1): the entries and results go at once; the answers stay, so people still see Cancelled.
CREATE OR REPLACE FUNCTION public.host_event_cancel(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e public.event := private.my_event(p_event, true);
begin
  if e.status <> 'on' or private.event_ends(e) <= private.clock() then return jsonb_build_object('ok', false, 'problem', 'over'); end if;
  update public.event set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = e.id;
  delete from public.event_entry x using public.event_rsvp r where r.id = x.rsvp_id and r.event_id = e.id; -- S13d2
  perform private.audit_count((select auth.uid()), 'event.cancelled', 'business:' || e.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$function$;

-- admin_events (from S13d1): + the second switch. Never an entry or a result, not even a count.
CREATE OR REPLACE FUNCTION public.admin_events()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object('on', private.events_available(),
    'competitions', coalesce((select s.value = 'on' from private.app_setting s where s.key = 'competitions'), false), -- S13d2
    'events', coalesce((
    select jsonb_agg(q.j order by q.start_date, q.start_time)
      from (select e.start_date, e.start_time, jsonb_build_object('id', e.id, 'page', b.name, 'name', e.name, 'date', e.start_date, 'status', e.status,
                     'people', private.event_people(e.id),
                     'interested', (select count(*)::int from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested')) as j
              from public.event e join public.business b on b.id = e.business_id
             where e.end_date >= private.india_today() order by e.start_date, e.start_time limit 100) q), '[]'::jsonb));
end;
$function$;

-- features_all_mine (from S13d1): whether the form shows the tick.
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
    'available', jsonb_build_object('levels_badges', private.levels_available(), 'families_campaigns', private.families_available(), 'events', private.events_available(), 'competitions', private.competitions_available())); -- S13b, S13d1, S13d2
end $function$;

-- my_consents (from S13b): the yes for a competition, per child (also while a switch is Off, so it can be taken back).
CREATE OR REPLACE FUNCTION public.my_consents()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when (select auth.uid()) is null then null else jsonb_build_object(
    'account', coalesce((
      select jsonb_agg(jsonb_build_object('purpose', c.purpose, 'granted', c.granted, 'version', c.text_version, 'at', c.decided_at)
                       order by array_position(array['adult_declaration', 'terms_privacy', 'alerts', 'class_photos', 'batchmate_visibility'], c.purpose))
        from (select distinct on (x.purpose) x.purpose, x.granted, x.text_version, x.decided_at
                from public.consent x
               where x.profile_id = (select auth.uid()) and x.purpose <> 'child_data'
               order by x.purpose, x.decided_at desc, x.id desc) c), '[]'::jsonb),
    'children', coalesce((
      select jsonb_agg(k order by k ->> 'kind', k ->> 'child')
        from (
          select jsonb_build_object('kind', 'student', 'id', s.id, 'child', s.child_first_name, 'age_band', s.age_band, 'page', b.name,
                   'granted', d.granted, 'version', d.text_version, 'at', d.decided_at) as k
            from public.student s
            join public.business b on b.id = s.business_id
            left join lateral (
              select x.granted, x.text_version, x.decided_at from public.consent x
               where x.profile_id = s.parent_profile_id and x.purpose = 'child_data'
                 and (x.subject_ref = s.id or x.subject_ref in (select t.id from public.trial_request t where t.child_student_id = s.id))
               order by x.decided_at desc, x.id desc limit 1) d on true
           where s.parent_profile_id = (select auth.uid()) and s.purged_at is null and s.age_band <> 'adults'
          union all
          select jsonb_build_object('kind', 'trial', 'id', t.id, 'child', t.child_first_name, 'age_band', t.age_band, 'page', b.name,
                   'granted', d.granted, 'version', d.text_version, 'at', d.decided_at)
            from public.trial_request t
            join public.business b on b.id = t.business_id
            left join lateral (
              select x.granted, x.text_version, x.decided_at from public.consent x
               where x.profile_id = t.requester_id and x.purpose = 'child_data' and x.subject_ref = t.id
               order by x.decided_at desc, x.id desc limit 1) d on true
           where t.requester_id = (select auth.uid()) and t.child_first_name is not null and t.child_student_id is null
             and t.status in ('requested', 'accepted')
          union all
          -- S13c run 2: open waitlist entries (child-2).
          select jsonb_build_object('kind', 'waitlist', 'id', w.id, 'child', w.child_first_name, 'age_band', w.age_band, 'page', b.name,
                   'granted', d.granted, 'version', d.text_version, 'at', d.decided_at)
            from public.waitlist_entry w
            join public.business b on b.id = w.business_id
            left join lateral (
              select x.granted, x.text_version, x.decided_at from public.consent x
               where x.profile_id = w.profile_id and x.purpose = 'child_data' and x.subject_ref = w.id
               order by x.decided_at desc, x.id desc limit 1) d on true
           where w.profile_id = (select auth.uid()) and w.status in ('waiting', 'offered') and w.child_first_name is not null
        ) z), '[]'::jsonb),
    -- S13b: the yes for levels and badges, per child and class (also while a switch is Off, so it can be stopped).
    'progress', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.enrollment_id, 'child', s.child_first_name, 'adult', s.age_band = 'adults', 'class', x.name, 'page', b.name,
                         'version', c.text_version, 'at', c.agreed_at) order by s.child_first_name, x.name)
        from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
        join public.batch x on x.id = e.batch_id join public.business b on b.id = x.business_id
       where c.profile_id = (select auth.uid())), '[]'::jsonb),
    -- S13d2
    'competitions', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'child', x.child_first_name, 'event', e.name, 'date', e.start_date, 'page', b.name,
                         'version', x.text_version, 'at', x.agreed_at,
                         'certificate', x.result is not null and e.status = 'on' and e.end_date > private.india_today() - 90 and private.competitions_available())
                       order by e.start_date desc, x.agreed_at, x.id)
        from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id join public.event e on e.id = r.event_id
        join public.business b on b.id = e.business_id
       where r.profile_id = (select auth.uid())), '[]'::jsonb)
  ) end
$function$;

-- my_data_export (from S13d1): my_entries (the parent) and entry_results (the host: only what she recorded). Also while Off.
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
