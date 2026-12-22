-- S13e · Trust: ratings, recommendations, facts, milestones (docs/ARCHITECTURE.md, decision of 22 Dec 2026).
-- Additive only: 4 tables, 2 app settings (both Off), new functions, and the newest version of 4 functions replaced
-- with the same arguments and result (new keys only).
-- Rules that live here, not in the app:
--   * Only an adult whose linked student(s) have 4 "Present" marks on a CLASS page rate it. One rating per adult per page.
--   * Nothing below 5 ratings ever leaves the database, except the host's own "4 ratings so far".
--   * Nobody can read who rated or recommended: the person reads only their own rows; host and admin get totals.
--   * A switch that is Off stops saving AND reading (the person can still see and remove their own).
--   * Stars and recommendations are never used to order anything.

-- ---------------------------------------------------------------------------
-- 1. Switches (admin). Both start Off (Q1).
-- ---------------------------------------------------------------------------
insert into private.app_setting (key, value) values ('ratings', 'off'), ('recommendations', 'off') on conflict (key) do nothing;

create function private.trust_on(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value = 'on' from private.app_setting s where s.key = p_key and p_key in ('ratings', 'recommendations')), false)
$$;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------
create table public.page_rating (
  business_id uuid not null references public.business (id) on delete cascade,
  profile_id uuid not null references public.profile (id) on delete cascade,
  overall smallint not null check (overall between 1 and 5),
  teaching smallint check (teaching between 1 and 5),
  behaviour smallint check (behaviour between 1 and 5),
  service smallint check (service between 1 and 5),
  -- The class it came from. Kept for later; never shown, never a score of its own.
  batch_id uuid references public.batch (id) on delete set null,
  -- An adult learner rating for themselves ("from 12 students and parents").
  as_learner boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, profile_id)
);
create index page_rating_profile on public.page_rating (profile_id);
create index page_rating_batch on public.page_rating (batch_id);
alter table public.page_rating enable row level security;
revoke all on public.page_rating from public, anon, authenticated, service_role;
grant select on public.page_rating to authenticated;
-- Own row only. The host and the admin can't read rows at all: they get totals, through functions.
create policy "person reads own rating" on public.page_rating
  for select to authenticated using (profile_id = (select auth.uid()));

create table public.page_recommendation (
  business_id uuid not null references public.business (id) on delete cascade,
  profile_id uuid not null references public.profile (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (business_id, profile_id)
);
create index page_recommendation_profile on public.page_recommendation (profile_id);
alter table public.page_recommendation enable row level security;
revoke all on public.page_recommendation from public, anon, authenticated, service_role;
grant select on public.page_recommendation to authenticated;
create policy "person reads own recommendation" on public.page_recommendation
  for select to authenticated using (profile_id = (select auth.uid()));

-- Stars hidden by Aangan while something is checked. A row = hidden.
create table public.page_stars_hidden (
  business_id uuid primary key references public.business (id) on delete cascade,
  reason text not null check (reason in ('organised', 'complaint', 'legal')),
  hidden_at timestamptz not null default now()
);
alter table public.page_stars_hidden enable row level security;
revoke all on public.page_stars_hidden from public, anon, authenticated, service_role; -- functions only

-- One row per class held (a batch's normal class on a date, or one second / chosen-students class). No person in it, so
-- "140 classes held" doesn't fall when a child leaves and their marks are deleted. slot_id has no foreign key on
-- purpose: an old slot is cleaned up once no mark points to it, and the class was still held.
create table public.class_day (
  business_id uuid not null references public.business (id) on delete cascade,
  batch_id uuid not null references public.batch (id) on delete cascade,
  session_date date not null,
  slot_id uuid,
  constraint class_day_once unique nulls not distinct (batch_id, session_date, slot_id)
);
create index class_day_business on public.class_day (business_id, session_date);
alter table public.class_day enable row level security;
revoke all on public.class_day from public, anon, authenticated, service_role; -- functions only

insert into public.class_day (business_id, batch_id, session_date, slot_id)
select distinct x.business_id, a.batch_id, a.session_date, a.slot_id
  from private.attendance_all a join public.batch x on x.id = a.batch_id
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 3. Classes held: kept in step with the marks
-- ---------------------------------------------------------------------------
create function private.class_day_add()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.class_day (business_id, batch_id, session_date, slot_id)
  select x.business_id, x.id, new.session_date, (to_jsonb(new) ->> 'slot_id')::uuid from public.batch x where x.id = new.batch_id
  on conflict do nothing;
  return null;
end;
$$;

-- Only the host undoing the last mark of a class takes it off the count. The nightly clean-up, a parent's take-back, a
-- deleted account or a deleted student row delete marks too, and the class was still held.
create function private.class_day_undo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  slot uuid := (to_jsonb(old) ->> 'slot_id')::uuid;
begin
  if coalesce(current_setting('aangan.keep_class_days', true), '') = '1' then return null; end if;
  if not exists (select 1 from public.batch x join public.business b on b.id = x.business_id
                  where x.id = old.batch_id and b.owner_id = (select auth.uid())) then return null; end if;
  if not exists (select 1 from public.student s where s.id = old.student_id) then return null; end if;
  if not exists (select 1 from private.attendance_all a
                  where a.batch_id = old.batch_id and a.session_date = old.session_date and a.slot_id is not distinct from slot) then
    delete from public.class_day d
     where d.batch_id = old.batch_id and d.session_date = old.session_date and d.slot_id is not distinct from slot;
  end if;
  return null;
end;
$$;
create trigger attendance_class_day_add after insert on public.attendance for each row execute function private.class_day_add();
create trigger attendance_class_day_undo after delete on public.attendance for each row execute function private.class_day_undo();
create trigger attendance_extra_class_day_add after insert on public.attendance_extra for each row execute function private.class_day_add();
create trigger attendance_extra_class_day_undo after delete on public.attendance_extra for each row execute function private.class_day_undo();

-- ---------------------------------------------------------------------------
-- 4. Who may rate / recommend, and what counts (private)
-- ---------------------------------------------------------------------------
-- Both have a CONFIRMED flat and it is the same one.
create function private.same_flat(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profile a join public.profile b on b.id = p_b
                  where a.id = p_a and a.flat_status = 'verified' and b.flat_status = 'verified'
                    and a.tower_id = b.tower_id and upper(btrim(a.flat_no)) = upper(btrim(b.flat_no)))
$$;

-- This adult's linked students on the page (left ones too, until the 90-day clean-up).
create function private.linked_students(p_uid uuid, p_business uuid)
returns table (student_id uuid, age_band text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.age_band from public.student s
   where s.business_id = p_business and s.parent_profile_id = p_uid and s.consent_state = 'parent_confirmed' and s.purged_at is null
$$;

-- 'ok' or why not: off · gone (not a live class page) · own · flat (the host's flat) · link · marks (fewer than 4).
-- Someone who has rated already may change it while still linked, so a host can't lock a rating by removing a mark.
create function private.rate_state(p_uid uuid, p_business uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business;
begin
  if not private.trust_on('ratings') then return 'off'; end if;
  select * into b from public.business x where x.id = p_business;
  if not found or b.type <> 'class' or b.status <> 'live' or b.owner_id is null then return 'gone'; end if;
  if b.owner_id = p_uid then return 'own'; end if;
  if private.same_flat(p_uid, b.owner_id) then return 'flat'; end if;
  if not exists (select 1 from private.linked_students(p_uid, b.id)) then return 'link'; end if;
  if exists (select 1 from public.page_rating r where r.business_id = b.id and r.profile_id = p_uid) then return 'ok'; end if;
  if (select count(*) from private.attendance_all a
       where a.status = 'present' and a.student_id in (select l.student_id from private.linked_students(p_uid, b.id) l)) < 4 then
    return 'marks';
  end if;
  return 'ok';
end;
$$;

-- The ratings that count: never one from the host's own confirmed flat (she may have confirmed it later).
create function private.counted_ratings(p_business uuid)
returns setof public.page_rating language sql stable security definer set search_path = '' as $$
  select r.* from public.page_rating r join public.business b on b.id = r.business_id
   where r.business_id = p_business and r.profile_id <> b.owner_id and not private.same_flat(r.profile_id, b.owner_id)
$$;

-- One decimal, rounded DOWN, in whole numbers (4.95 is 4.9, never 5.0): the exact sum never leaves the database.
create function private.avg_down(p_sum bigint, p_n bigint)
returns numeric language sql immutable set search_path = '' as $$ select round((p_sum * 10 / p_n)::numeric / 10, 1) $$;

-- What everyone may see, or null: ratings Off, hidden by Aangan, or fewer than 5. Card and page both use this.
create function private.page_stars(p_business uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when c.n >= 5 then jsonb_build_object('avg', private.avg_down(c.total, c.n), 'n', c.n, 'learners', c.learners) end
    from (select count(*) as n, coalesce(sum(r.overall), 0)::bigint as total, coalesce(bool_or(r.as_learner), false) as learners
            from private.counted_ratings(p_business) r
           where private.trust_on('ratings')
             and not exists (select 1 from public.page_stars_hidden h where h.business_id = p_business)) c
$$;

-- A private score: only from 5 answers, and only in whole groups of 5 (5, 10, 15 …), so one new rating never moves it
-- by itself. A changed rating goes to the back of the queue. A removed one is gone at once.
create function private.score_shown(p_business uuid, p_score text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with a as (
    select q.v, row_number() over (order by q.updated_at, q.profile_id) as i, count(*) over () as n
      from (select case p_score when 'teaching' then r.teaching when 'behaviour' then r.behaviour when 'service' then r.service end as v,
                   r.updated_at, r.profile_id
              from private.counted_ratings(p_business) r) q
     where q.v is not null)
  select case when count(*) >= 5 then jsonb_build_object('avg', private.avg_down(sum(a.v)::bigint, count(*)), 'n', count(*)) end
    from a where a.i <= (a.n / 5) * 5
$$;

-- Confirmed flats that recommend the page: people in one flat count once (Q7), the host's own flat never.
create function private.recommend_count(p_business uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(distinct (p.tower_id, upper(btrim(p.flat_no))))::int
    from public.page_recommendation r
    join public.business b on b.id = r.business_id
    join public.profile p on p.id = r.profile_id
   where r.business_id = p_business and p.flat_status = 'verified' and p.flat_no is not null
     and r.profile_id <> b.owner_id and not private.same_flat(r.profile_id, b.owner_id)
     and private.trust_on('recommendations')
$$;

-- The first publish: published_at starts again each time a page is published, so the admin log's first row wins.
create function private.page_since(p_business uuid)
returns text language sql stable security definer set search_path = '' as $$
  select to_char(least(b.published_at, (select min(a.at) from public.audit_log a
                                         where a.action = 'page.published' and a.target = 'business:' || b.id::text))
                 at time zone 'Asia/Kolkata', 'YYYY-MM')
    from public.business b where b.id = p_business
$$;

create function private.classes_held(p_business uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.class_day d where d.business_id = p_business
$$;

-- The public extras of a live page. A key is there only when it may be shown.
create function private.page_trust(p_business uuid, p_type text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'since', private.page_since(p_business),
    'classes', case when p_type = 'class' and h.n >= 10 then h.n end,
    'stars', case when p_type = 'class' then private.page_stars(p_business) end,
    'recommends', case when k.n >= 5 then k.n end))
    from (select private.classes_held(p_business) as n) h, (select private.recommend_count(p_business) as n) k
$$;

-- ---------------------------------------------------------------------------
-- 5. The person: rate, change, remove, recommend, see their own
-- ---------------------------------------------------------------------------
create function public.rating_save(p_code text, p_overall int, p_teaching int default null, p_behaviour int default null, p_service int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b uuid;
  st text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select x.id into b from public.business x where x.page_code = p_code;
  st := private.rate_state(uid, b);
  if st <> 'ok' then return jsonb_build_object('ok', false, 'problem', st); end if;
  if p_overall is null or p_overall not between 1 and 5 then return jsonb_build_object('ok', false, 'problem', 'overall'); end if;
  if p_teaching not between 1 and 5 or p_behaviour not between 1 and 5 or p_service not between 1 and 5 then
    return jsonb_build_object('ok', false, 'problem', 'score');
  end if;
  insert into public.page_rating as r (business_id, profile_id, overall, teaching, behaviour, service, batch_id, as_learner)
  values (b, uid, p_overall, p_teaching, p_behaviour, p_service,
          (select a.batch_id from private.attendance_all a
            where a.status = 'present' and a.student_id in (select l.student_id from private.linked_students(uid, b) l)
            order by a.session_date desc, a.marked_at desc limit 1),
          exists (select 1 from private.linked_students(uid, b) l where l.age_band = 'adults'))
  on conflict (business_id, profile_id) do update
     set overall = excluded.overall, teaching = excluded.teaching, behaviour = excluded.behaviour, service = excluded.service,
         batch_id = coalesce(excluded.batch_id, r.batch_id), as_learner = excluded.as_learner, updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

-- Always works, whatever the switch or the page's state says. True = there was one.
create function public.rating_remove(p_business uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  delete from public.page_rating r where r.business_id = p_business and r.profile_id = (select auth.uid());
  return found;
end;
$$;

-- The rating screen: whether I may rate, and what I gave. Null = nothing to show (no live page and nothing of mine).
create function public.my_rating(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  mine jsonb;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into b from public.business x where x.page_code = p_code and x.owner_id is not null;
  if not found then return null; end if;
  select jsonb_build_object('overall', r.overall, 'teaching', r.teaching, 'behaviour', r.behaviour, 'service', r.service) into mine
    from public.page_rating r where r.business_id = b.id and r.profile_id = uid;
  if mine is null and (b.status <> 'live' or b.type <> 'class') then return null; end if;
  return jsonb_build_object('business', b.id, 'page', b.name, 'state', private.rate_state(uid, b.id), 'mine', mine,
    'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id));
end;
$$;

-- The row on a parent's class page: null until they may rate (no hint, no countdown).
create function public.my_rating_row(p_enrollment uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', b.page_code, 'rated', exists (select 1 from public.page_rating r
                                                                   where r.business_id = b.id and r.profile_id = (select auth.uid())))
    from public.enrollment e join public.student s on s.id = e.student_id join public.business b on b.id = s.business_id
   where e.id = p_enrollment and s.parent_profile_id = (select auth.uid()) and private.rate_state((select auth.uid()), b.id) = 'ok'
$$;

-- "Your ratings and recommendations": what I gave (even while a switch is Off), and pages I can rate.
create function public.my_trust()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  return jsonb_build_object(
    'ratings', coalesce((select jsonb_agg(jsonb_build_object('business', b.id, 'code', b.page_code, 'page', b.name, 'overall', r.overall,
                           'date', r.updated_at, 'can_change', private.rate_state(uid, b.id) = 'ok') order by r.updated_at desc, b.name)
                           from public.page_rating r join public.business b on b.id = r.business_id where r.profile_id = uid), '[]'::jsonb),
    'recommendations', coalesce((select jsonb_agg(jsonb_build_object('business', b.id, 'page', b.name, 'date', r.created_at) order by r.created_at desc, b.name)
                           from public.page_recommendation r join public.business b on b.id = r.business_id where r.profile_id = uid), '[]'::jsonb),
    'can_rate', coalesce((select jsonb_agg(jsonb_build_object('code', b.page_code, 'page', b.name) order by b.name)
                           from public.business b
                          where b.id in (select s.business_id from public.student s where s.parent_profile_id = uid and s.purged_at is null)
                            and not exists (select 1 from public.page_rating r where r.business_id = b.id and r.profile_id = uid)
                            and private.rate_state(uid, b.id) = 'ok'), '[]'::jsonb));
end;
$$;

-- Null = no button for this person (signed out, Off, own page, host's flat, flat not confirmed, page not live).
create function public.recommend_state(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.page_recommendation r where r.business_id = b.id and r.profile_id = p.id)
    from public.business b join public.profile p on p.id = (select auth.uid())
   where b.id = p_business and b.status = 'live' and b.owner_id is not null and b.owner_id <> p.id
     and p.flat_status = 'verified' and p.flat_no is not null and private.trust_on('recommendations') and not private.same_flat(p.id, b.owner_id)
$$;

-- p_on: what the person asked for (so a double tap can't undo itself). Removing always works.
create function public.recommend_set(p_business uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_on is not true then
    delete from public.page_recommendation r where r.business_id = p_business and r.profile_id = uid;
    return false;
  end if;
  if public.recommend_state(p_business) is null then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.page_recommendation (business_id, profile_id) values (p_business, uid) on conflict do nothing;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. The host: totals and her own milestones, never a person
-- ---------------------------------------------------------------------------
create function public.trust_switches()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ratings', private.trust_on('ratings'), 'recommendations', private.trust_on('recommendations'))
$$;

create function private.host_trust_json(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business;
  n int;
  hidden boolean;
  r jsonb;
  m jsonb;
begin
  select * into b from public.business x where x.id = p_business;
  hidden := exists (select 1 from public.page_stars_hidden h where h.business_id = b.id);
  if b.type = 'class' and private.trust_on('ratings') then
    select count(*)::int into n from private.counted_ratings(b.id);
    r := case when hidden then jsonb_build_object('hidden', true)
              when n < 5 then jsonb_build_object('hidden', false, 'n', n)
              else jsonb_build_object('hidden', false, 'n', n, 'avg', private.page_stars(b.id) -> 'avg', 'learners', private.page_stars(b.id) -> 'learners',
                     'teaching', private.score_shown(b.id, 'teaching'), 'behaviour', private.score_shown(b.id, 'behaviour'),
                     'service', private.score_shown(b.id, 'service')) end;
  end if;
  if b.type = 'class' then
    m := jsonb_build_object(
      'classes', private.classes_held(b.id),
      -- Families with a student in her classes now (a phone number = one family).
      'families', (select count(distinct coalesce(s.parent_phone, s.parent_profile_id::text, s.id::text))::int
                     from public.student s where s.business_id = b.id and s.purged_at is null
                      and exists (select 1 from public.enrollment e where e.student_id = s.id and e.status = 'active')),
      -- The longest run of calendar months with a class in each.
      'months', coalesce((select max(q.c)::int from (select count(*) as c from (
                    select d.m, (extract(year from d.m) * 12 + extract(month from d.m))::int - (row_number() over (order by d.m))::int as g
                      from (select distinct date_trunc('month', k.session_date)::date as m from public.class_day k where k.business_id = b.id) d) z
                    group by z.g) q), 0),
      -- Months with at least one fee marked paid; left out when every class is free.
      'fees', case when exists (select 1 from public.batch x where x.business_id = b.id and x.active and x.fee_amount > 0)
                     or exists (select 1 from public.due d where d.business_id = b.id and d.status = 'paid')
                   then (select count(distinct d.period)::int from public.due d where d.business_id = b.id and d.status = 'paid') end,
      'ratings', case when r is not null and not hidden then n end);
  end if;
  return jsonb_build_object('page', b.name, 'type', b.type, 'ratings', r, 'milestones', m,
    'recommends', case when private.trust_on('recommendations') then private.recommend_count(b.id) end);
end;
$$;

create function public.host_trust(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not exists (select 1 from public.business b where b.id = p_business and b.owner_id = (select auth.uid())) then
    raise exception 'not yours' using errcode = '42501';
  end if;
  return private.host_trust_json(p_business);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Admin: the switches, totals per page, Hide / Show stars. Never a name; a rating can't be edited.
-- ---------------------------------------------------------------------------
create function public.admin_trust_set(p_key text, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_key is null or p_key not in ('ratings', 'recommendations') or p_on is null then raise exception 'bad setting' using errcode = '22023'; end if;
  update private.app_setting set value = case when p_on then 'on' else 'off' end, updated_at = now() where key = p_key;
  if p_key = 'ratings' then
    perform private.audit((select auth.uid()), 'settings.ratings', null, case when p_on then 'on' else 'off' end);
  else
    perform private.audit((select auth.uid()), 'settings.recommendations', null, case when p_on then 'on' else 'off' end);
  end if;
end;
$$;

create function public.admin_ratings()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return public.trust_switches() || jsonb_build_object('pages', coalesce((
    select jsonb_object_agg(b.id, jsonb_build_object('n', c.n, 'avg', case when c.n > 0 then private.avg_down(c.total, c.n) end, 'hidden', h.reason, 'days', c.days))
      from public.business b
      left join public.page_stars_hidden h on h.business_id = b.id
      cross join lateral (
        select coalesce(sum(d.n), 0)::int as n, coalesce(sum(d.total), 0)::bigint as total,
               coalesce(jsonb_agg(jsonb_build_object('date', d.day, 'n', d.n) order by d.day desc), '[]'::jsonb) as days
          from (select (r.created_at at time zone 'Asia/Kolkata')::date as day, count(*)::int as n, sum(r.overall) as total
                  from public.page_rating r where r.business_id = b.id group by 1) d) c
     where b.type = 'class' and b.owner_id is not null and (c.n > 0 or h.business_id is not null)), '{}'::jsonb));
end;
$$;

create function public.admin_stars_set(p_business uuid, p_hide boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if not exists (select 1 from public.business b where b.id = p_business and b.type = 'class') then raise exception 'no page' using errcode = 'P0002'; end if;
  if p_hide then
    if p_reason is null or p_reason not in ('organised', 'complaint', 'legal') then raise exception 'bad reason' using errcode = '22023'; end if;
    insert into public.page_stars_hidden (business_id, reason) values (p_business, p_reason)
    on conflict (business_id) do update set reason = excluded.reason, hidden_at = now();
    perform private.audit((select auth.uid()), 'rating.stars_hidden', 'business:' || p_business::text, p_reason);
  else
    delete from public.page_stars_hidden h where h.business_id = p_business;
    if found then perform private.audit((select auth.uid()), 'rating.stars_shown', 'business:' || p_business::text); end if;
  end if;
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
    'private.trust_on(text)', 'private.class_day_add()', 'private.class_day_undo()', 'private.same_flat(uuid, uuid)', 'private.linked_students(uuid, uuid)',
    'private.rate_state(uuid, uuid)', 'private.counted_ratings(uuid)', 'private.avg_down(bigint, bigint)', 'private.page_stars(uuid)', 'private.score_shown(uuid, text)',
    'private.recommend_count(uuid)', 'private.page_since(uuid)', 'private.classes_held(uuid)', 'private.page_trust(uuid, text)', 'private.host_trust_json(uuid)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array[
    'public.rating_save(text, int, int, int, int)', 'public.rating_remove(uuid)', 'public.my_rating(text)', 'public.my_rating_row(uuid)', 'public.my_trust()',
    'public.recommend_state(uuid)', 'public.recommend_set(uuid, boolean)', 'public.trust_switches()', 'public.host_trust(uuid)',
    'public.admin_trust_set(text, boolean)', 'public.admin_ratings()', 'public.admin_stars_set(uuid, boolean, text)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, service_role', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 9. Newest versions replaced: same arguments and result, new keys / lines only (marked S13e)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.live_card(p_business uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'audience', to_jsonb(b.audience),
    'photo', (select ph.id from public.business_photo ph
               where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null
               order by ph.sort, ph.created_at limit 1),
    'photo_count', (select count(*)::int from public.business_photo ph
                     where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null),
    'published_at', b.published_at,
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
               'age_band', x.age_band, 'age_band_to', x.age_band_to, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end
  ) || case when st.j is null then '{}'::jsonb else jsonb_build_object('stars', st.j) end -- S13e: only from 5 ratings
  from public.business b
  cross join lateral (select case when b.type = 'class' then private.page_stars(b.id) end as j) st
  where b.id = p_business and b.owner_id is not null and b.status = 'live'
$function$;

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
  );
end;
$function$;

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
                 from public.host_offer o where o.profile_id = uid),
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
