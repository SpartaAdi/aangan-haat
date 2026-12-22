-- S13b run 1 · Levels and badges (docs/ARCHITECTURE.md, decision of 22 Dec 2026). Additive only: 5 tables, 1 app setting
-- (Off), new functions, 1 trigger, and the newest version of 6 functions replaced with the same arguments and result.
-- Rules that live here, not in the app:
--   * No level or badge without that parent's own yes for that child and class (child-3). Levels and badges hang off the
--     yes row, so they can't exist without it and go when it goes (Stop, take-back, unlinking, account deletion).
--   * A host can't say yes for a student linked to her own account (Q6).
--   * The host sees "ok" or "waiting", never why. Other parents, residents, other hosts and admins can read nothing.
--   * Admin switch Off = nothing saved and nothing returned to a host or parent screen. The parent can still see that
--     data exists and delete it.
--   * The yes is NOT in public.consent: its purpose list is fixed, and take-back reads the latest child_data row there.

-- ---------------------------------------------------------------------------
-- 1. Switch (admin), Off
-- ---------------------------------------------------------------------------
insert into private.app_setting (key, value) values ('levels_badges', 'off') on conflict (key) do nothing;

create function private.levels_available()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value = 'on' from private.app_setting s where s.key = 'levels_badges'), false)
$$;

-- Both switches: Aangan's and this host's own.
create function private.levels_on(p_host uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.levels_available()
     and exists (select 1 from public.host_tool h where h.profile_id = p_host and h.tool = 'levels_badges' and h.enabled)
$$;

-- ---------------------------------------------------------------------------
-- 2. Tables (functions only: no direct reads or writes)
-- ---------------------------------------------------------------------------
create table public.progress_consent (
  enrollment_id uuid primary key references public.enrollment (id) on delete cascade,
  profile_id uuid not null references public.profile (id) on delete cascade,
  text_version text not null check (text_version in ('child-3', 'progress-self-1')), -- a parent's box · an adult student's button
  locale text not null check (locale in ('en', 'hi')),
  agreed_at timestamptz not null default now()
);
comment on table public.progress_consent is 'S13b: a parent''s (or adult student''s) yes to levels and badges, per child and class. Stop deletes the row, and with it student_level and student_badge.';
create index progress_consent_profile on public.progress_consent (profile_id);

create table public.batch_level (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batch (id) on delete cascade,
  sort int not null check (sort between 1 and 10),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  meaning text check (char_length(btrim(meaning)) between 1 and 100),
  updated_at timestamptz not null default now()
);
comment on table public.batch_level is 'S13b: a class''s own list of levels (up to 10), in the host''s words. No child in it.';
create index batch_level_batch on public.batch_level (batch_id, sort);

create table public.student_level (
  enrollment_id uuid not null references public.progress_consent (enrollment_id) on delete cascade,
  level_id uuid not null references public.batch_level (id) on delete cascade,
  reached_on date not null,
  primary key (enrollment_id, level_id)
);
comment on table public.student_level is 'S13b: one row per level a student reached, with its date. No marks, scores, notes or comments.';
create index student_level_level on public.student_level (level_id);

create table public.student_badge (
  enrollment_id uuid not null references public.progress_consent (enrollment_id) on delete cascade,
  badge text not null check (badge in ('stage', 'competition', 'project')),
  given_on date not null,
  primary key (enrollment_id, badge)
);
comment on table public.student_badge is 'S13b: 3 plain facts a host can record, once each per class. Attendance badges are counted live and never stored.';

-- "Not now" on an offer. host_offer has a fixed list, so later offers (O4, O5) use this one: the function checks the name.
create table public.tool_offer (
  profile_id uuid not null references public.profile (id) on delete cascade,
  offer text not null check (offer ~ '^[a-z_]{2,30}$'),
  target uuid not null,
  dismissed int not null default 1 check (dismissed >= 1),
  quiet_until timestamptz, -- null = for good
  updated_at timestamptz not null default now(),
  primary key (profile_id, offer, target)
);
do $$
declare
  r text;
begin
  foreach r in array array['progress_consent', 'batch_level', 'student_level', 'student_badge', 'tool_offer'] loop
    execute format('alter table public.%I enable row level security', r);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', r);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. The yes follows the link: a new parent, no parent, or child <-> adult voids it (and everything under it)
-- ---------------------------------------------------------------------------
create function private.progress_link_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.progress_consent c using public.enrollment e
   where e.id = c.enrollment_id and e.student_id = new.id
     and (new.parent_profile_id is null or new.consent_state <> 'parent_confirmed' or c.profile_id <> new.parent_profile_id
          or (c.text_version = 'progress-self-1') <> (new.age_band = 'adults'));
  return null;
end;
$$;
create trigger student_progress_link after update on public.student for each row
  when (old.parent_profile_id is distinct from new.parent_profile_id or old.consent_state is distinct from new.consent_state
        or old.age_band is distinct from new.age_band)
  execute function private.progress_link_changed();

-- ---------------------------------------------------------------------------
-- 4. Parent (or adult student)
-- ---------------------------------------------------------------------------
-- What the caller's own enrolment is, or nothing at all.
create function private.progress_mine(p_enrollment uuid)
returns table (enrollment_id uuid, student_id uuid, batch_id uuid, business_id uuid, owner_id uuid, child text, adult boolean, class text, page text, host text, open boolean, agreed boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, s.id, x.id, b.id, b.owner_id, s.child_first_name, s.age_band = 'adults', x.name, b.name,
         (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
         e.status = 'active' and x.active and private.levels_on(b.owner_id),
         exists (select 1 from public.progress_consent c where c.enrollment_id = e.id and c.profile_id = s.parent_profile_id)
    from public.enrollment e
    join public.student s on s.id = e.student_id and s.purged_at is null and s.consent_state = 'parent_confirmed'
    join public.batch x on x.id = e.batch_id
    join public.business b on b.id = x.business_id
   where e.id = p_enrollment and s.parent_profile_id = (select auth.uid()) and b.owner_id is distinct from s.parent_profile_id
$$;

-- The row on the class page: null unless both switches are On and this adult is linked (and isn't the host).
create function public.progress_row(p_enrollment uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('child', m.child, 'adult', m.adult) from private.progress_mine(p_enrollment) m where m.open
$$;

-- Classes attended, counted live from every "Present" of this child in this class (second classes too). Never stored.
-- On its own on purpose: if the lawyer says no to counting (LAWYER-CHECKS row 56), make this return no rows.
create function private.attended_badges(p_enrollment uuid)
returns table (n int, on_date date) language sql stable security definer set search_path = '' as $$
  select q.i::int, q.session_date
    from (select a.session_date, row_number() over (order by a.session_date, a.start_time nulls first, a.id) as i
            from private.attendance_all a
            join public.enrollment e on e.id = a.enrollment_id
            join public.enrollment mine on mine.id = p_enrollment and mine.batch_id = e.batch_id and mine.student_id = e.student_id
           where a.status = 'present') q
   where q.i in (10, 25, 50, 100)
$$;

-- The progress screen. Null = nothing for this person. state: ask (no yes yet) · on (yes, everything) · held (there is
-- a yes, but a switch is Off: only that it exists, so it can be deleted).
create function public.my_progress(p_enrollment uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  m record;
  head jsonb;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into m from private.progress_mine(p_enrollment);
  if not found or not (m.open or m.agreed) then return null; end if;
  head := jsonb_build_object('child', m.child, 'adult', m.adult, 'class', m.class, 'page', m.page, 'host', m.host,
    'live', exists (select 1 from public.enrollment e where e.id = m.enrollment_id and e.status in ('trial', 'active')));
  if not m.agreed then return head || jsonb_build_object('state', 'ask'); end if;
  if not private.levels_on(m.owner_id) then return head || jsonb_build_object('state', 'held'); end if;
  return head || jsonb_build_object('state', 'on',
    'levels', coalesce((select jsonb_agg(jsonb_build_object('name', l.name, 'meaning', l.meaning, 'on', k.reached_on) order by l.sort desc)
                          from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = m.enrollment_id), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', g.badge, 'on', g.given_on) order by g.given_on desc, g.badge)
                          from public.student_badge g where g.enrollment_id = m.enrollment_id), '[]'::jsonb),
    'attended', coalesce((select jsonb_agg(jsonb_build_object('n', a.n, 'on', a.on_date) order by a.n desc)
                            from private.attended_badges(m.enrollment_id) a), '[]'::jsonb));
end;
$$;

-- Yes, by the linked parent (child-3, one ticked box) or the adult student (progress-self-1). True = saved.
create function public.progress_agree(p_enrollment uuid, p_version text, p_locale text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  m record;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  if coalesce(p_locale, '') not in ('en', 'hi') then raise exception 'bad locale' using errcode = '22023'; end if;
  -- Serialise with an unlink or an age change (the trigger above runs under the same row lock).
  perform 1 from public.student s join public.enrollment e on e.student_id = s.id where e.id = p_enrollment for update of s;
  select * into m from private.progress_mine(p_enrollment);
  if not found or not m.open then return false; end if;
  if p_version is distinct from (case when m.adult then 'progress-self-1' else 'child-3' end) then
    raise exception 'bad version' using errcode = '22023';
  end if;
  insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) values (m.enrollment_id, (select auth.uid()), p_version, p_locale)
  on conflict (enrollment_id) do nothing;
  return true;
end;
$$;

-- Stop: always works, whatever the switches or the class say. Deletes the yes, levels and badges for that class at once.
create function public.progress_stop(p_enrollment uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  biz uuid;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select x.business_id into biz from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = p_enrollment;
  -- The whole class, also a time before if the child left and came back.
  delete from public.progress_consent c using public.enrollment e, public.enrollment asked
   where asked.id = p_enrollment and e.batch_id = asked.batch_id and e.student_id = asked.student_id and c.enrollment_id = e.id and c.profile_id = uid;
  if not found then return false; end if;
  perform private.audit_count(uid, 'progress.stopped', 'business:' || biz::text, 1);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Host
-- ---------------------------------------------------------------------------
-- Her own active class with the tool On, or an error.
create function private.my_levels_batch(p_batch uuid, p_lock boolean default false)
returns public.batch language plpgsql security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch, p_lock);
begin
  if not x.active or not private.levels_on((select auth.uid())) then raise exception 'off' using errcode = '55000'; end if;
  return x;
end;
$$;

-- Her own student, still in the class, whose parent said yes. The same error for "no" and "not answered".
create function private.my_levels_student(p_enrollment uuid)
returns public.enrollment language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
begin
  perform private.my_levels_batch(e.batch_id);
  -- Locked, so a tap and the parent's Stop can't cross.
  perform 1 from public.progress_consent c join public.student s on s.id = e.student_id
    where c.enrollment_id = e.id and c.profile_id = s.parent_profile_id for update of c;
  if not found or e.status <> 'active' then raise exception 'waiting' using errcode = '55000'; end if;
  return e;
end;
$$;

-- The row and the offer on the class's Students page.
create function public.host_levels_state(p_batch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch);
  uid uuid := (select auth.uid());
begin
  return jsonb_build_object('on', x.active and private.levels_on(uid),
    -- O2: 4 or more marked classes, never used, not "Not now".
    'offer', x.active and private.levels_available()
      and not exists (select 1 from public.host_tool h where h.profile_id = uid and h.tool = 'levels_badges')
      and (select count(*) from (select distinct a.session_date, a.slot_id from private.attendance_all a where a.batch_id = x.id) d) >= 4
      and not exists (select 1 from public.tool_offer o where o.profile_id = uid and o.offer = 'levels' and o.target = x.id
                       and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > now())));
end;
$$;

-- The class's levels, its students (with the number she already has on Students, so a message can't go to another family),
-- and her other classes' lists to copy from. Null while the tool is Off.
-- link: ok (yes) · waiting (linked, no yes: never says which) · invite (parent not linked) · own (linked to the host herself).
create function public.host_levels(p_batch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch);
  uid uuid := (select auth.uid());
begin
  if not x.active or not private.levels_on(uid) then return null; end if;
  return jsonb_build_object(
    'levels', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'meaning', l.meaning,
                          'reached', exists (select 1 from public.student_level k where k.level_id = l.id)) order by l.sort)
                          from public.batch_level l where l.batch_id = x.id), '[]'::jsonb),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'student', s.id, 'child', s.child_first_name, 'parent', s.parent_name, 'phone', s.parent_phone, 'adult', s.age_band = 'adults',
                            'link', case when s.parent_profile_id = uid then 'own' when c.enrollment_id is not null then 'ok'
                                         when s.parent_profile_id is not null and s.consent_state = 'parent_confirmed' then 'waiting' else 'invite' end,
                            'level', (select k.level_id from public.student_level k join public.batch_level l on l.id = k.level_id
                                       where k.enrollment_id = c.enrollment_id order by l.sort desc limit 1),
                            'badges', coalesce((select jsonb_agg(g.badge order by g.badge) from public.student_badge g where g.enrollment_id = c.enrollment_id), '[]'::jsonb))
                          order by lower(coalesce(s.child_first_name, s.parent_name)), e.id)
                            from public.enrollment e join public.student s on s.id = e.student_id and s.purged_at is null
                            left join public.progress_consent c on c.enrollment_id = e.id and c.profile_id = s.parent_profile_id
                           where e.batch_id = x.id and e.status = 'active'), '[]'::jsonb),
    'others', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'class', o.name, 'levels',
                          (select jsonb_agg(jsonb_build_object('name', l.name, 'meaning', l.meaning) order by l.sort) from public.batch_level l where l.batch_id = o.id)) order by o.name)
                          from public.batch o join public.business b on b.id = o.business_id
                         where b.owner_id = uid and o.active and o.id <> x.id and exists (select 1 from public.batch_level l where l.batch_id = o.id)), '[]'::jsonb));
end;
$$;

-- Save the whole list, in order: [{id?, name, meaning?}]. A level someone reached can be reworded, not removed, and
-- reached levels keep their order (or a child's level would change by itself).
create function public.host_levels_save(p_batch uuid, p_levels jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x public.batch := private.my_levels_batch(p_batch, true);
  n int;
  r record;
begin
  if p_levels is null or jsonb_typeof(p_levels) <> 'array' then raise exception 'bad levels' using errcode = '22023'; end if;
  n := jsonb_array_length(p_levels);
  if n > 10 then return jsonb_build_object('ok', false, 'problem', 'many'); end if;
  for r in select v.j, v.i from jsonb_array_elements(p_levels) with ordinality v(j, i) loop
    if jsonb_typeof(r.j) <> 'object' then raise exception 'bad level' using errcode = '22023'; end if;
    if not coalesce(private.name_ok(r.j ->> 'name', 30), false) then return jsonb_build_object('ok', false, 'problem', 'name', 'at', r.i); end if;
    if char_length(btrim(coalesce(r.j ->> 'meaning', ''))) > 100 then return jsonb_build_object('ok', false, 'problem', 'meaning', 'at', r.i); end if;
  end loop;
  if (select count(distinct lower(btrim(v ->> 'name'))) from jsonb_array_elements(p_levels) v) < n then return jsonb_build_object('ok', false, 'problem', 'twice'); end if;
  -- Every id sent is one of this class's levels, once.
  if exists (select 1 from jsonb_array_elements(p_levels) v where nullif(v ->> 'id', '') is not null
              and not exists (select 1 from public.batch_level l where l.batch_id = x.id and l.id::text = v ->> 'id'))
     or (select count(nullif(v ->> 'id', '')) <> count(distinct nullif(v ->> 'id', '')) from jsonb_array_elements(p_levels) v) then
    return jsonb_build_object('ok', false, 'problem', 'changed');
  end if;
  perform 1 from public.batch_level l where l.batch_id = x.id for update;
  if exists (select 1 from public.batch_level l where l.batch_id = x.id and exists (select 1 from public.student_level k where k.level_id = l.id)
              and not exists (select 1 from jsonb_array_elements(p_levels) v where v ->> 'id' = l.id::text)) then
    return jsonb_build_object('ok', false, 'problem', 'reached');
  end if;
  if exists (select 1 from (select l.sort, v.i, lag(v.i) over (order by l.sort) as before
                              from public.batch_level l join jsonb_array_elements(p_levels) with ordinality v(j, i) on v.j ->> 'id' = l.id::text
                             where l.batch_id = x.id and exists (select 1 from public.student_level k where k.level_id = l.id)) q where q.before > q.i) then
    return jsonb_build_object('ok', false, 'problem', 'order');
  end if;
  delete from public.batch_level l where l.batch_id = x.id
     and not exists (select 1 from jsonb_array_elements(p_levels) v where v ->> 'id' = l.id::text);
  update public.batch_level l set sort = v.i, name = btrim(v.j ->> 'name'), meaning = nullif(btrim(coalesce(v.j ->> 'meaning', '')), ''), updated_at = now()
    from jsonb_array_elements(p_levels) with ordinality v(j, i) where l.batch_id = x.id and v.j ->> 'id' = l.id::text;
  insert into public.batch_level (batch_id, sort, name, meaning)
  select x.id, v.i, btrim(v.j ->> 'name'), nullif(btrim(coalesce(v.j ->> 'meaning', '')), '')
    from jsonb_array_elements(p_levels) with ordinality v(j, i) where nullif(v.j ->> 'id', '') is null;
  return jsonb_build_object('ok', true);
end;
$$;

-- Plain words for Download my data (English, like its other fixed values).
create function private.badge_words(p_badge text)
returns text language sql immutable set search_path = '' as $$
  select case p_badge when 'stage' then 'Performed on stage' when 'competition' then 'Took part in a competition' when 'project' then 'Finished a project' end
$$;

-- What is recorded now, so a tap can be undone with its old dates.
create function private.progress_now(p_enrollment uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'levels', coalesce((select jsonb_agg(jsonb_build_object('id', k.level_id, 'on', k.reached_on)) from public.student_level k where k.enrollment_id = p_enrollment), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('id', g.badge, 'on', g.given_on)) from public.student_badge g where g.enrollment_id = p_enrollment), '[]'::jsonb))
$$;

-- Set the level (null = none yet). Moving down removes the higher rows; a level reached before keeps its date.
-- Returns what was there before, for Undo.
create function public.student_level_set(p_enrollment uuid, p_level uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_levels_student(p_enrollment);
  l public.batch_level;
  was jsonb := private.progress_now(e.id);
begin
  if p_level is null then
    delete from public.student_level k where k.enrollment_id = e.id;
    return was;
  end if;
  select * into l from public.batch_level z where z.id = p_level and z.batch_id = e.batch_id for share;
  if not found then raise exception 'no level' using errcode = 'P0002'; end if;
  delete from public.student_level k using public.batch_level h where k.enrollment_id = e.id and h.id = k.level_id and h.sort > l.sort;
  insert into public.student_level (enrollment_id, level_id, reached_on) values (e.id, l.id, private.india_today()) on conflict do nothing;
  return was;
end;
$$;

create function public.student_badge_set(p_enrollment uuid, p_badge text, p_on boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_levels_student(p_enrollment);
  was jsonb := private.progress_now(e.id);
begin
  if p_badge is null or p_badge not in ('stage', 'competition', 'project') or p_on is null then raise exception 'bad badge' using errcode = '22023'; end if;
  if p_on then
    insert into public.student_badge (enrollment_id, badge, given_on) values (e.id, p_badge, private.india_today()) on conflict do nothing;
  else
    delete from public.student_badge g where g.enrollment_id = e.id and g.badge = p_badge;
  end if;
  return was;
end;
$$;

-- Undo: puts back exactly what the last tap answered. Only this class's levels, only dates since the parent's yes.
create function public.student_progress_undo(p_enrollment uuid, p_was jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_levels_student(p_enrollment);
  since date;
begin
  if jsonb_typeof(p_was -> 'levels') is distinct from 'array' or jsonb_typeof(p_was -> 'badges') is distinct from 'array'
     or jsonb_array_length(p_was -> 'levels') > 10 or jsonb_array_length(p_was -> 'badges') > 3 then raise exception 'bad undo' using errcode = '22023'; end if;
  select (c.agreed_at at time zone 'Asia/Kolkata')::date into since from public.progress_consent c where c.enrollment_id = e.id;
  if exists (select 1 from jsonb_array_elements((p_was -> 'levels') || (p_was -> 'badges')) v
              where (v ->> 'on') is null or (v ->> 'on')::date not between since and private.india_today()) then
    raise exception 'bad date' using errcode = '22023';
  end if;
  delete from public.student_level k where k.enrollment_id = e.id;
  insert into public.student_level (enrollment_id, level_id, reached_on)
  select e.id, l.id, (v ->> 'on')::date from jsonb_array_elements(p_was -> 'levels') v join public.batch_level l on l.id::text = v ->> 'id' and l.batch_id = e.batch_id
  on conflict do nothing;
  delete from public.student_badge g where g.enrollment_id = e.id;
  insert into public.student_badge (enrollment_id, badge, given_on)
  select e.id, v ->> 'id', (v ->> 'on')::date from jsonb_array_elements(p_was -> 'badges') v on conflict do nothing;
end;
$$;

-- "Not now" on O2: quiet 30 days, the second time for good. Later offers add their name to the list here.
create function public.tool_offer_dismiss(p_offer text, p_target uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_offer is distinct from 'levels' then raise exception 'bad offer' using errcode = '22023'; end if;
  perform private.my_batch(p_target);
  insert into public.tool_offer (profile_id, offer, target, quiet_until) values ((select auth.uid()), p_offer, p_target, now() + interval '30 days')
  -- A double tap is one "Not now": it only counts again once the offer has been shown again.
  on conflict (profile_id, offer, target) do update set dismissed = public.tool_offer.dismissed + 1, quiet_until = null, updated_at = now()
     where public.tool_offer.quiet_until <= now();
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Admin: the switch only. No list, no count of who said yes.
-- ---------------------------------------------------------------------------
create function public.admin_levels()
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return private.levels_available();
end;
$$;

create function public.admin_levels_set(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_on is null then raise exception 'bad setting' using errcode = '22023'; end if;
  update private.app_setting set value = case when p_on then 'on' else 'off' end, updated_at = now() where key = 'levels_badges';
  perform private.audit((select auth.uid()), 'settings.levels_badges', null, case when p_on then 'on' else 'off' end);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Who may call what
-- ---------------------------------------------------------------------------
do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'private.levels_available()', 'private.levels_on(uuid)', 'private.progress_link_changed()', 'private.progress_mine(uuid)', 'private.attended_badges(uuid)',
    'private.my_levels_batch(uuid, boolean)', 'private.my_levels_student(uuid)', 'private.progress_now(uuid)', 'private.badge_words(text)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array[
    'public.progress_row(uuid)', 'public.my_progress(uuid)', 'public.progress_agree(uuid, text, text)', 'public.progress_stop(uuid)',
    'public.host_levels_state(uuid)', 'public.host_levels(uuid)', 'public.host_levels_save(uuid, jsonb)', 'public.student_level_set(uuid, uuid)',
    'public.student_badge_set(uuid, text, boolean)', 'public.student_progress_undo(uuid, jsonb)', 'public.tool_offer_dismiss(text, uuid)',
    'public.admin_levels()', 'public.admin_levels_set(boolean)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, service_role', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 8. Newest versions replaced: same arguments and result, new keys / lines only (marked S13b)
-- ---------------------------------------------------------------------------
-- host_tool_set (from S-IA build): Levels & badges only while Aangan's switch is On, and only with a class page.
create or replace function public.host_tool_set(p_tool text, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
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
  insert into public.host_tool (profile_id, tool, enabled) values (me, p_tool, p_on)
  on conflict (profile_id, tool) do update set enabled = excluded.enabled, updated_at = now();
end $$;

-- features_all_mine (from S-IA build): + "available", the groups Aangan's own switch allows. Off there = Off for the host.
create or replace function public.features_all_mine()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  return public.features_mine() || jsonb_build_object('tools', jsonb_build_object(
    'levels_badges', private.levels_on(me), -- S13b
    'families_campaigns', coalesce((select h.enabled from public.host_tool h where h.profile_id = me and h.tool = 'families_campaigns'), false),
    'scheduling', coalesce((select h.enabled from public.host_tool h where h.profile_id = me and h.tool = 'scheduling'), false),
    'events', coalesce((select h.enabled from public.host_tool h where h.profile_id = me and h.tool = 'events'), false)),
    'available', jsonb_build_object('levels_badges', private.levels_available())); -- S13b
end $$;

-- child_remove (from S13e).
CREATE OR REPLACE FUNCTION private.child_remove(p_student uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.student;
begin
  select * into s from public.student x where x.id = p_student and x.purged_at is null for update;
  if not found then return false; end if;
  delete from public.roster_invite k where k.student_id = s.id;
  -- S13b: the yes for levels and badges, and with it every level and badge of this child on the page.
  delete from public.progress_consent c using public.enrollment e where e.id = c.enrollment_id and e.student_id = s.id;
  -- S13e: the classes were still held, so "classes held" stays (this also covers a host's own child in her class).
  perform set_config('aangan.keep_class_days', '1', true);
  delete from public.attendance a where a.student_id = s.id;
  delete from public.attendance_extra a where a.student_id = s.id;
  perform set_config('aangan.keep_class_days', '', true);
  -- S13e: this adult's rating of the page goes too, unless another child of theirs is still linked there.
  delete from public.page_rating r
   where r.business_id = s.business_id and r.profile_id = s.parent_profile_id
     and not exists (select 1 from private.linked_students(s.parent_profile_id, s.business_id) l where l.student_id <> s.id);
  delete from public.extra_slot_student p using public.enrollment e where p.enrollment_id = e.id and e.student_id = s.id; -- S13c
  delete from public.attendance_notice a where a.student_id = s.id;
  -- S13c run 2: the pauses (the fee rows keep their amounts), and this child on any waitlist of the same page.
  delete from public.fee_pause p using public.enrollment e where p.enrollment_id = e.id and e.student_id = s.id;
  delete from public.waitlist_entry w where w.child_student_id = s.id
     or (w.business_id = s.business_id and w.profile_id = s.parent_profile_id and w.child_first_name is not null
         and lower(btrim(w.child_first_name)) = lower(btrim(s.child_first_name)));
  delete from public.enrollment_days d using public.enrollment e where d.enrollment_id = e.id and e.student_id = s.id;
  delete from public.host_message_to m using public.enrollment e where m.enrollment_id = e.id and e.student_id = s.id;
  update public.trial_request t
     set child_first_name = null,
         status = case when t.status in ('requested', 'accepted') then 'cancelled' else t.status end,
         decided_at = case when t.status in ('requested', 'accepted') then now() else t.decided_at end
   where t.child_student_id = s.id;
  update public.enrollment e set status = 'left', left_on = private.india_today()
   where e.student_id = s.id and e.status <> 'left';
  -- The stub stays (purged, no name or phone). Its fee rows stay on the host's Fees as "Removed student" (Q3):
  -- fees_month lists a purged student's dues while the enrolment left in the last 90 days.
  update public.student x
     set parent_phone = null, parent_name = null, child_first_name = null, parent_profile_id = null, purged_at = now()
   where x.id = s.id;
  -- The host learns that "a parent removed a child's details" from this row (count only, never a name).
  perform private.audit_count(p_actor, 'child.removed_by_parent', 'business:' || s.business_id::text, 1);
  perform private.count_event('child_removed');
  return true;
end;
$function$;

-- system_purge_left_students (from S13c run 2).
CREATE OR REPLACE FUNCTION public.system_purge_left_students()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ids uuid[];
  n int;
  na int;
  nn int;
begin
  -- S13b: levels and badges go 90 days after the student left THAT class, even if they are still in another one here.
  delete from public.progress_consent c using public.enrollment e
   where e.id = c.enrollment_id and e.status = 'left' and e.left_on <= private.india_today() - 90;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'progress.purged', null, n); end if;
  delete from public.tool_offer o where o.offer = 'levels' and not exists (select 1 from public.batch x where x.id = o.target and x.active);
  select array_agg(id) into ids from (
    select s.id from public.student s
     where s.purged_at is null
       and exists (select 1 from public.enrollment e where e.student_id = s.id)
       and not exists (select 1 from public.enrollment e where e.student_id = s.id and e.status <> 'left')
       and (select max(e.left_on) from public.enrollment e where e.student_id = s.id) <= private.india_today() - 90
     order by s.id
     limit 2000
     for update skip locked) due;
  if ids is null then return 0; end if;
  delete from public.roster_invite k where k.student_id = any(ids);
  delete from public.attendance a where a.student_id = any(ids);
  get diagnostics na = row_count;
  delete from public.attendance_extra a where a.student_id = any(ids);
  get diagnostics nn = row_count;
  na := na + nn;
  delete from public.extra_slot_student p using public.enrollment e where p.enrollment_id = e.id and e.student_id = any(ids); -- S13c
  delete from public.fee_pause p using public.enrollment e where p.enrollment_id = e.id and e.student_id = any(ids); -- S13c run 2
  delete from public.attendance_notice a where a.student_id = any(ids);
  get diagnostics nn = row_count;
  delete from public.enrollment_days d using public.enrollment e where d.enrollment_id = e.id and e.student_id = any(ids);
  update public.student s
     set parent_phone = null, parent_name = null, child_first_name = null, parent_profile_id = null, purged_at = now()
   where s.id = any(ids);
  get diagnostics n = row_count;
  if n > 0 then
    perform private.audit_count(null, 'roster.purged', null, n);
    perform private.count_event('roster_purged');
  end if;
  if na > 0 then perform private.audit_count(null, 'attendance.purged', null, na); end if;
  if nn > 0 then perform private.audit_count(null, 'notice.purged', null, nn); end if;
  return n;
end;
$function$;

-- my_consents (from S13c run 2).
create or replace function public.my_consents()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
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
       where c.profile_id = (select auth.uid())), '[]'::jsonb)
  ) end
$$;

-- my_data_export (from S13e).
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
