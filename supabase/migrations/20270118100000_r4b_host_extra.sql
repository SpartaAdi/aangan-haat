-- R4b part 1 · Extra tools (PLAN.md part 12; Aditya, 28 Dec 2026: "Go with the defaults")
-- One new table, host_extra: which extra tool a host has On, when it was turned on, opened and last used, and how often
-- "Not now" was said. Only its owner reads it; it is written only through the functions below.
-- The four old tables (profile_feature, host_tool, host_offer, tool_offer) stay and are kept in step, so the app before
-- this one still works. Additive only: no DROP, no rename, no change to an old row.

-- ---------------------------------------------------------------------------
-- 1. The table
-- ---------------------------------------------------------------------------
create table public.host_extra (
  profile_id uuid not null references public.profile (id) on delete cascade,
  -- A short name. No fixed list here: the app's own list decides. The row 'reminder' is the rhythm of the reminder itself.
  tool text not null check (tool ~ '^[a-z_]{2,30}$'),
  is_on boolean,                       -- null = never chosen: then what the host used before decides (private.extra_old)
  on_at timestamptz,
  opened_at timestamptz,               -- null while On = "New"
  used_at timestamptz,
  no_count smallint not null default 0 check (no_count >= 0),
  quiet_until timestamptz,             -- 'infinity' = never ask again
  created_at timestamptz not null default now(),
  primary key (profile_id, tool)
);
comment on table public.host_extra is 'R4b: a host''s extra tools and the memory of their suggestions. Owner only.';
alter table public.host_extra enable row level security;
revoke all on public.host_extra from public, anon, authenticated, service_role;
grant select on public.host_extra to authenticated;
create policy "only the owner reads extra tools" on public.host_extra for select to authenticated
  using (profile_id = (select auth.uid()));

-- The moment this release reached the database: the 14 days of a host who was here before start here.
insert into private.app_setting (key, value) values ('extra_tools_since', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) on conflict (key) do nothing;
create function private.extra_since()
returns timestamptz language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value::timestamptz from private.app_setting s where s.key = 'extra_tools_since'), now())
$$;

-- ---------------------------------------------------------------------------
-- 2. On or off
-- ---------------------------------------------------------------------------
-- What decided before R4b: the old switch, else whether the tool is in use. Nobody loses a tool.
create function private.extra_old(p_profile uuid, p_tool text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_tool in ('waitlist', 'second_class', 'pause_fee') then
      -- The one old switch speaks for all three only until one of them is chosen here (from then on it only mirrors them).
      exists (select 1 from public.host_tool h where h.profile_id = p_profile and h.tool = 'scheduling' and h.enabled)
      and not exists (select 1 from public.host_extra x where x.profile_id = p_profile and x.tool in ('waitlist', 'second_class', 'pause_fee') and x.is_on is not null)
    when p_tool = 'discounts' then
      coalesce((select f.enabled from public.profile_feature f where f.profile_id = p_profile and f.feature = 'discounts'),
        exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id join public.business b on b.id = x.business_id
                 where b.owner_id = p_profile and (e.discount_pct is not null or e.discount_off is not null)))
    when p_tool = 'fee_types' then
      coalesce((select f.enabled from public.profile_feature f where f.profile_id = p_profile and f.feature = 'fee_types'),
        exists (select 1 from public.batch x join public.business b on b.id = x.business_id where b.owner_id = p_profile and x.fee_cycle <> 'monthly'))
    when p_tool = 'poster' then
      -- Food, service, made-at-home and event pages had the poster without any switch.
      exists (select 1 from public.business b where b.owner_id = p_profile and b.type <> 'class' and b.published_at < private.extra_since())
      or coalesce((select f.enabled from public.profile_feature f where f.profile_id = p_profile and f.feature = 'poster'),
        exists (select 1 from public.page_open_count o join public.business b on b.id = o.business_id
                 where b.owner_id = p_profile and o.source = 'qr' and o.n > 0))
    when p_tool = 'tiffin_list' then
      exists (select 1 from public.tiffin_plan t join public.business b on b.id = t.business_id where b.owner_id = p_profile)
    when p_tool = 'special_menu' then
      exists (select 1 from public.menu_drop d join public.business b on b.id = d.business_id where b.owner_id = p_profile)
    when p_tool = 'levels_badges' then private.levels_on(p_profile)
    when p_tool = 'families_campaigns' then private.families_on(p_profile)
    when p_tool = 'events' then private.events_tool_on(p_profile)
    else false end
$$;

-- The three tools behind an admin switch keep their own check: with Aangan's switch Off they are Off, whatever is stored.
create function private.extra_on(p_profile uuid, p_tool text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_tool in ('levels_badges', 'families_campaigns', 'events') then private.extra_old(p_profile, p_tool)
              else coalesce((select x.is_on from public.host_extra x where x.profile_id = p_profile and x.tool = p_tool), private.extra_old(p_profile, p_tool)) end
$$;

create function private.extra_available(p_tool text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_tool when 'levels_badges' then private.levels_available() when 'families_campaigns' then private.families_available()
                     when 'events' then private.events_available() else true end
$$;

-- May this tool be suggested now? Never when it is On, not while it rests (after "Not now", or 30 days after the host turned
-- it Off by hand), and never again after "Don't remind me".
create function private.extra_may_ask(p_profile uuid, p_tool text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.extra_available(p_tool) and not private.extra_on(p_profile, p_tool)
     and not exists (select 1 from public.host_extra x where x.profile_id = p_profile
                      and ((x.tool = p_tool and x.quiet_until > private.clock())
                        or (x.tool = 'reminder' and x.quiet_until = 'infinity')))
$$;

-- Writes a choice. "New" stays away once a tool has been opened; a new choice ends the row of "Not now".
create function private.extra_keep(p_profile uuid, p_tools text[], p_on boolean)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.host_extra as x (profile_id, tool, is_on, on_at)
  select p_profile, t, p_on, case when p_on then private.clock() end from unnest(p_tools) t
  on conflict (profile_id, tool) do update
    set is_on = excluded.is_on, on_at = case when excluded.is_on and x.is_on is true then x.on_at else coalesce(excluded.on_at, x.on_at) end,
        no_count = case when excluded.is_on then 0 else x.no_count end
$$;

-- All tools of the signed-in host: {tool: {on, new, ask}}. A tool whose admin switch is Off isn't named at all.
-- The first read fills the table from the old ones; so does a later one for a tool that came into use since.
create function public.host_extras()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  names constant text[] := array['waitlist', 'second_class', 'pause_fee', 'discounts', 'fee_types', 'poster', 'tiffin_list', 'special_menu',
                                 'levels_badges', 'families_campaigns', 'events'];
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if exists (select 1 from public.business b where b.owner_id = me) then
    -- In use before R4b (or since): On, and not "New".
    insert into public.host_extra as x (profile_id, tool, is_on, on_at, opened_at, used_at)
    select me, n, true, private.clock(), private.clock(), private.clock() from unnest(names) n
     where private.extra_available(n) and not exists (select 1 from public.host_extra h where h.profile_id = me and h.tool = n and h.is_on is not null)
       and private.extra_old(me, n)
    on conflict (profile_id, tool) do update set is_on = true, on_at = excluded.on_at, opened_at = excluded.opened_at, used_at = excluded.used_at
      where x.is_on is null;
    -- Switched Off by hand before R4b: stays Off.
    insert into public.host_extra (profile_id, tool, is_on, quiet_until)
    select me, f.feature, false, private.clock() + interval '30 days' from public.profile_feature f where f.profile_id = me and f.feature in ('discounts', 'fee_types', 'poster') and not f.enabled
       and not exists (select 1 from public.host_extra h where h.profile_id = me and h.tool = f.feature) and not private.extra_old(me, f.feature)
    union all
    select me, t.tool, false, private.clock() + interval '30 days' from public.host_tool h
      cross join lateral unnest(case h.tool when 'scheduling' then array['waitlist', 'second_class', 'pause_fee'] else array[h.tool] end) as t(tool)
     where h.profile_id = me and not h.enabled and not exists (select 1 from public.host_extra z where z.profile_id = me and z.tool = t.tool)
    on conflict (profile_id, tool) do nothing;
    -- "Not now" from before R4b. The old rows go on resting their own class or page; here only the tool's own rest starts.
    insert into public.host_extra (profile_id, tool, no_count, quiet_until)
    select me, o.tool, least(max(o.dismissed), 2), max(o.quiet_until)
      from (select case f.offer when 'pause' then 'pause_fee' else f.offer end as tool, f.dismissed, f.quiet_until from public.host_offer f where f.profile_id = me
            union all select case g.offer when 'levels' then 'levels_badges' else 'families_campaigns' end, g.dismissed, g.quiet_until
              from public.tool_offer g where g.profile_id = me and g.offer in ('levels', 'families')) o
     group by o.tool
    on conflict (profile_id, tool) do nothing;
  end if;
  return coalesce((select jsonb_object_agg(q.n, jsonb_build_object('on', q.is_on, 'new', q.is_on and q.fresh, 'ask', not q.is_on and private.extra_may_ask(me, q.n)))
    from (select n, private.extra_on(me, n) as is_on,
                 exists (select 1 from public.host_extra h where h.profile_id = me and h.tool = n and h.is_on and h.opened_at is null) as fresh
            from unnest(names) n where private.extra_available(n)) q), '{}'::jsonb)
    || case when private.competitions_available() then '{"competitions": {"on": true, "new": false, "ask": false}}'::jsonb else '{}'::jsonb end;
end $$;

-- The switch. The old tables are written too, so the app before R4b shows the same.
create function public.host_extra_set(p_tool text, p_on boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_on is null or p_tool is null or p_tool !~ '^[a-z_]{2,30}$' or p_tool = 'reminder' then raise exception 'bad tool' using errcode = '22023'; end if;
  if not exists (select 1 from public.business b where b.owner_id = me) then raise exception 'hosts only' using errcode = '42501'; end if;
  if not private.extra_available(p_tool) then raise exception 'not available' using errcode = '42501'; end if;
  if (select count(*) from public.host_extra x where x.profile_id = me and x.tool <> p_tool) >= 40 then raise exception 'too many' using errcode = '22023'; end if;
  if p_tool in ('levels_badges', 'families_campaigns', 'events') then
    perform public.host_tool_set(p_tool, p_on); -- its own checks, and extra_keep
  else
    -- A first choice about one of the three that shared a switch must not turn the other two Off.
    if p_tool in ('waitlist', 'second_class', 'pause_fee') then
      insert into public.host_extra (profile_id, tool, is_on, on_at, opened_at, used_at)
      select me, n, true, private.clock(), private.clock(), private.clock() from unnest(array['waitlist', 'second_class', 'pause_fee']) n
       where n <> p_tool and private.extra_old(me, n)
      on conflict (profile_id, tool) do update set is_on = true where public.host_extra.is_on is null;
    end if;
    perform private.extra_keep(me, array[p_tool], p_on);
    if p_tool in ('waitlist', 'second_class', 'pause_fee') then
      insert into public.host_tool (profile_id, tool, enabled)
      values (me, 'scheduling', exists (select 1 from public.host_extra x where x.profile_id = me and x.tool in ('waitlist', 'second_class', 'pause_fee') and x.is_on))
      on conflict (profile_id, tool) do update set enabled = excluded.enabled, updated_at = now();
    elsif p_tool in ('discounts', 'fee_types', 'poster') then
      insert into public.profile_feature (profile_id, feature, enabled) values (me, p_tool, p_on)
      on conflict (profile_id, feature) do update set enabled = excluded.enabled, updated_at = now();
    end if;
  end if;
  -- An answer: the regular reminder rests 15 days from here, and "Not now" in a row starts again. "Don't remind me" stays.
  if p_on then
    insert into public.host_extra as x (profile_id, tool, quiet_until) values (me, 'reminder', private.clock() + interval '15 days')
    on conflict (profile_id, tool) do update set no_count = 0, quiet_until = greatest(x.quiet_until, excluded.quiet_until);
  else
    update public.host_extra x set quiet_until = greatest(x.quiet_until, private.clock() + interval '30 days') where x.profile_id = me and x.tool = p_tool;
  end if;
end $$;

-- Opened or used: "New" goes, and the day is kept (at most one write a day).
create function public.host_extra_used(p_tool text)
returns void language sql volatile security definer set search_path = '' as $$
  update public.host_extra x set opened_at = coalesce(x.opened_at, private.clock()), used_at = private.clock()
   where x.profile_id = (select auth.uid()) and x.tool = p_tool and x.is_on
     and (x.opened_at is null or x.used_at is null or x.used_at < private.clock() - interval '1 day')
$$;

-- ---------------------------------------------------------------------------
-- 3. The reason: only the host's own records
-- ---------------------------------------------------------------------------
-- host_pause_offer's own question, for one host (the reminder asks it too). Unchanged but for whose switch it reads.
CREATE OR REPLACE FUNCTION private.pause_offer(p_profile uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('notice', q.id, 'enrollment', q.eid, 'child', q.child, 'days', q.days, 'on', private.extra_on(p_profile, 'pause_fee'))
    from (
      select k.id, e.id as eid, coalesce(s.child_first_name, split_part(btrim(s.parent_name), ' ', 1)) as child,
             least(k.date_to, mm.m_end) - greatest(k.date_from, mm.m) + 1 as days, k.date_from, mm.m, greatest(k.date_from, mm.m) as f, least(k.date_to, mm.m_end) as t
        from (select date_trunc('month', private.india_today())::date as m, (date_trunc('month', private.india_today()) + interval '1 month')::date - 1 as m_end) mm
        join public.attendance_notice k on k.kind = 'leave' and k.cancelled_at is null and k.date_from <= mm.m_end and k.date_to >= mm.m
        join public.enrollment e on e.id = k.enrollment_id and e.status = 'active'
        join public.student s on s.id = e.student_id and s.purged_at is null
        join public.batch x on x.id = e.batch_id and x.active and x.fee_cycle = 'monthly'
        join public.business b on b.id = x.business_id and b.owner_id = p_profile and b.type = 'class'
       where coalesce(s.child_first_name, s.parent_name) is not null
         and not exists (select 1 from public.fee_pause z where z.enrollment_id = e.id and z.month = mm.m)
         and not exists (select 1 from public.host_offer o where o.profile_id = p_profile and o.offer = 'pause' and o.target = k.id)
    ) q
   where q.days >= 7 and private.pause_problem(q.eid, q.m) is null
     and (select c.paused > 0 and c.paused < c.total from private.pause_days(q.eid, q.m, q.f, q.t) c)
   order by q.date_from, q.id limit 1
$function$;

-- p_target: one batch (waitlist), one enrolment (discounts) or one page (poster, tiffin_list); null = look at all of them.
-- Null = no reason, and then nothing is shown.
create function private.extra_reason(p_profile uuid, p_tool text, p_target uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case p_tool
    when 'waitlist' then (
      select jsonb_build_object('target', x.id, 'batch', x.name, 'n', c.n, 'seats', x.capacity)
        from public.batch x join public.business b on b.id = x.business_id cross join lateral (select private.busiest_day(x.id) as n) c
       where b.owner_id = p_profile and b.status = 'live' and b.closed_at is null and x.active and (p_target is null or x.id = p_target)
         and c.n >= x.capacity
         and not exists (select 1 from public.host_offer o where o.profile_id = p_profile and o.offer = 'waitlist' and o.target = x.id
                          and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > private.clock()))
       order by x.start_time, x.name, x.id limit 1)
    when 'pause_fee' then (
      select jsonb_build_object('target', o.j ->> 'enrollment', 'notice', o.j ->> 'notice', 'child', o.j ->> 'child', 'days', (o.j ->> 'days')::int)
        from (select private.pause_offer(p_profile) as j) o where o.j is not null)
    when 'discounts' then (
      -- Two children of the same parent, neither with a discount yet. The one who joined later gets the question.
      select jsonb_build_object('target', e.id, 'child', s.child_first_name, 'other', s2.child_first_name)
        from public.enrollment e join public.batch x on x.id = e.batch_id and x.active
        join public.business b on b.id = x.business_id and b.owner_id = p_profile and b.closed_at is null
        join public.student s on s.id = e.student_id and s.purged_at is null and s.age_band <> 'adults' and s.child_first_name is not null
        join public.student s2 on s2.business_id = s.business_id and s2.id <> s.id and s2.purged_at is null and s2.age_band <> 'adults'
         and s2.child_first_name is not null and lower(btrim(s2.child_first_name)) <> lower(btrim(s.child_first_name)) and s2.parent_phone = s.parent_phone
        join public.enrollment e2 on e2.student_id = s2.id and e2.status = 'active' and e2.discount_pct is null and e2.discount_off is null
        join public.batch x2 on x2.id = e2.batch_id and x2.active
       where e.status = 'active' and e.discount_pct is null and e.discount_off is null and (p_target is null or e.id = p_target)
       order by (e.joined_on, e.created_at) desc, e.id, s2.id limit 1)
    when 'poster' then (
      select jsonb_build_object('target', q.id, 'page', q.name, 'n', q.n) from (
        select b.id, b.name, b.published_at, sum(o.n)::int as n from public.business b join public.page_open_count o on o.business_id = b.id and o.source = 'wa'
         where b.owner_id = p_profile and b.status = 'live' and b.closed_at is null and (p_target is null or b.id = p_target)
         group by b.id) q
       where q.n >= 3 order by q.n desc, q.id limit 1)
    when 'tiffin_list' then (
      select jsonb_build_object('target', q.business_id, 'customer', q.name, 'days', q.days) from (
        select o.business_id, min(btrim(o.customer_name)) as name, count(distinct o.pickup_on) as days
          from public.food_order o join public.business b on b.id = o.business_id
         where b.owner_id = p_profile and b.type = 'food' and b.closed_at is null and (p_target is null or b.id = p_target)
           and o.pickup_on between (private.clock() at time zone 'Asia/Kolkata')::date - 13 and (private.clock() at time zone 'Asia/Kolkata')::date
         group by o.business_id, lower(btrim(o.customer_name)), o.tower_id) q
       where q.days >= 5 order by q.days desc, q.name limit 1)
    -- The festival itself comes from the app's list; here only: a live kitchen with no special menu running or just made.
    when 'special_menu' then (
      select jsonb_build_object('target', b.id) from public.business b
       where b.owner_id = p_profile and b.type = 'food' and b.status = 'live' and b.closed_at is null and (p_target is null or b.id = p_target)
         and not exists (select 1 from public.menu_drop d where d.business_id = b.id
                          and (d.ended_at is null and d.ends_on >= (private.clock() at time zone 'Asia/Kolkata')::date or d.created_at > private.clock() - interval '14 days'))
       order by b.created_at, b.id limit 1)
    else null end
$$;

-- The moment of need, on the screen where it happens.
create function public.host_extra_offer(p_tool text, p_target uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is not null and private.extra_may_ask((select auth.uid()), p_tool)
              then private.extra_reason((select auth.uid()), p_tool, p_target) end
$$;

-- ---------------------------------------------------------------------------
-- 4. The regular reminder: at most every 15 days
-- ---------------------------------------------------------------------------
-- When the host last finished a job, and on how many days in India anything was done. Read from the records themselves;
-- no visit is stored for it.
create function private.extra_done(p_profile uuid)
returns table (at timestamptz) language sql stable security definer set search_path = '' as $$
  with pages as (select b.id from public.business b where b.owner_id = p_profile)
  select a.marked_at from public.batch x join private.attendance_all a on a.batch_id = x.id where x.business_id in (select id from pages)
  union all select d.marked_at from public.due d where d.business_id in (select id from pages) and d.marked_at is not null
  union all select m.created_at from public.host_message m where m.business_id in (select id from pages)
  union all select o.created_at from public.food_order o where o.business_id in (select id from pages)
  union all select o.updated_at from public.food_order o where o.business_id in (select id from pages)
  union all select j.created_at from public.catalog_job j where j.business_id in (select id from pages)
  union all select j.updated_at from public.catalog_job j where j.business_id in (select id from pages)
$$;

-- Something waits for the host: a trial to answer, a parent's note not seen yet, "says paid".
create function private.extra_waits(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trial_request r join public.business b on b.id = r.business_id
                  where b.owner_id = p_profile and r.status in ('requested', 'accepted')
                    and (private.trial_state(r) = 'requested' or (private.trial_state(r) = 'accepted' and private.clock() >= private.class_at(r.slot_date, r.slot_end))))
      or exists (select 1 from public.attendance_notice n join public.business b on b.id = n.business_id join public.batch x on x.id = n.batch_id and x.active
                    join public.enrollment e on e.id = n.enrollment_id and e.status in ('trial', 'active')
                  where b.owner_id = p_profile and n.cancelled_at is null and n.seen_at is null and n.date_to >= (private.clock() at time zone 'Asia/Kolkata')::date
                    and n.date_from <= (private.clock() at time zone 'Asia/Kolkata')::date + 7)
      or exists (select 1 from public.due d join public.business b on b.id = d.business_id
                  where b.owner_id = p_profile and d.status = 'due' and d.parent_said_at is not null)
$$;

-- Is a tool that is On really in use? Then nobody asks to hide it.
create function private.extra_in_use(p_profile uuid, p_tool text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_tool
    when 'waitlist' then exists (select 1 from public.waitlist_entry w join public.batch x on x.id = w.batch_id join public.business b on b.id = x.business_id
                                  where b.owner_id = p_profile and w.status in ('waiting', 'offered'))
    when 'second_class' then exists (select 1 from public.batch_extra_slot s join public.batch x on x.id = s.batch_id join public.business b on b.id = x.business_id
                                      where b.owner_id = p_profile and s.session_date > (private.clock() at time zone 'Asia/Kolkata')::date - 30)
    when 'pause_fee' then exists (select 1 from public.fee_pause z join public.enrollment e on e.id = z.enrollment_id join public.batch x on x.id = e.batch_id
                                    join public.business b on b.id = x.business_id where b.owner_id = p_profile and z.date_to > (private.clock() at time zone 'Asia/Kolkata')::date - 30)
    when 'discounts' then exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id join public.business b on b.id = x.business_id
                                   where b.owner_id = p_profile and e.status <> 'left' and (e.discount_pct is not null or e.discount_off is not null))
    when 'fee_types' then exists (select 1 from public.batch x join public.business b on b.id = x.business_id where b.owner_id = p_profile and x.active and x.fee_cycle <> 'monthly')
    when 'poster' then exists (select 1 from public.page_open_count o join public.business b on b.id = o.business_id
                                where b.owner_id = p_profile and o.source = 'qr' and o.n > 0 and o.day > (private.clock() at time zone 'Asia/Kolkata')::date - 30)
    when 'tiffin_list' then exists (select 1 from public.tiffin_plan t join public.business b on b.id = t.business_id where b.owner_id = p_profile and t.active)
    when 'special_menu' then exists (select 1 from public.menu_drop d join public.business b on b.id = d.business_id
                                      where b.owner_id = p_profile and d.ends_on > (private.clock() at time zone 'Asia/Kolkata')::date - 30)
    else true end
$$;

-- Null, or {tools: [{tool, …reason}], hide: tool | null}: the app shows one question at most. Only for classes and food;
-- services and things made at home get no regular reminder.
create function public.host_extra_reminder()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  t timestamptz := private.clock();
  since timestamptz;
  list jsonb;
  hide text;
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  select min(b.published_at) into since from public.business b
   where b.owner_id = me and b.type in ('class', 'food') and b.published_at is not null and b.closed_at is null;
  if since is null or greatest(since, private.extra_since()) > t - interval '14 days' then return null; end if;
  if exists (select 1 from public.host_extra x where x.profile_id = me and x.tool = 'reminder' and x.quiet_until > t) then return null; end if;
  -- A job was finished just now (she is back on Today), and there were 5 days with real work.
  if not exists (select 1 from private.extra_done(me) d where d.at > t - interval '10 minutes' and d.at <= t) then return null; end if;
  if (select count(distinct (d.at at time zone 'Asia/Kolkata')::date) from private.extra_done(me) d) < 5 then return null; end if;
  if private.extra_waits(me) then return null; end if;
  select jsonb_agg(jsonb_build_object('tool', q.n) || q.r order by q.i) into list
    from (select n, i, private.extra_reason(me, n) as r
            from unnest(array['waitlist', 'pause_fee', 'discounts', 'tiffin_list', 'special_menu', 'poster']) with ordinality u(n, i)
           where private.extra_may_ask(me, n)
             -- Turned Off by hand: only the moment of need may bring it up again, never this reminder.
             and not exists (select 1 from public.host_extra x where x.profile_id = me and x.tool = n and x.is_on is false)) q
   where q.r is not null;
  -- On, but not used for 30 days: one offer to hide it.
  select x.tool into hide from public.host_extra x
   where x.profile_id = me and x.is_on and (x.quiet_until is null or x.quiet_until <= t)
     and greatest(x.on_at, x.opened_at, x.used_at) <= t - interval '30 days' and not private.extra_in_use(me, x.tool)
   order by greatest(x.on_at, x.opened_at, x.used_at), x.tool limit 1;
  if list is null and hide is null then return null; end if;
  return jsonb_build_object('tools', coalesce(list, '[]'::jsonb), 'hide', hide);
end $$;

-- The answer. p_regular = it came from the regular reminder.
--   shown   · the regular one is on the screen: the next at the earliest in 15 days
--   not_now · this tool rests 15 days, then 30, then for good; so does the regular reminder when it asked
--   never   · "Don't remind me": no suggestion of any extra tool again. Extra tools stays in More
--   hide    · Off, nothing is deleted · keep · stays On, never asked again
create function public.host_extra_answer(p_tool text, p_answer text, p_regular boolean default false)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  t timestamptz := private.clock();
  counted boolean;
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_tool is null or p_tool !~ '^[a-z_]{2,30}$' or p_tool = 'reminder' or p_answer is null
     or p_answer not in ('shown', 'not_now', 'never', 'hide', 'keep') then raise exception 'bad answer' using errcode = '22023'; end if;
  if not exists (select 1 from public.business b where b.owner_id = me) then raise exception 'hosts only' using errcode = '42501'; end if;
  if not private.extra_available(p_tool) then raise exception 'not available' using errcode = '42501'; end if;
  if (select count(*) from public.host_extra x where x.profile_id = me and x.tool <> p_tool) >= 40 then raise exception 'too many' using errcode = '22023'; end if;
  insert into public.host_extra as x (profile_id, tool, quiet_until) values (me, 'reminder', t + interval '15 days')
  on conflict (profile_id, tool) do update set quiet_until = greatest(x.quiet_until, excluded.quiet_until);
  if p_answer = 'never' then
    update public.host_extra x set quiet_until = 'infinity' where x.profile_id = me and x.tool = 'reminder';
  elsif p_answer = 'not_now' then
    -- A double tap is one "Not now": it counts again only once the tool has rested.
    insert into public.host_extra as x (profile_id, tool, no_count, quiet_until) values (me, p_tool, 1, t + interval '15 days')
    on conflict (profile_id, tool) do update
      set no_count = least(x.no_count + 1, 3), quiet_until = case when x.no_count + 1 >= 3 then 'infinity'::timestamptz when x.no_count + 1 = 2 then t + interval '30 days' else t + interval '15 days' end
      where x.quiet_until is null or x.quiet_until <= t
    returning true into counted;
    if counted and p_regular then
      update public.host_extra x set no_count = least(x.no_count + 1, 3),
             quiet_until = greatest(x.quiet_until, case when x.no_count + 1 >= 3 then 'infinity'::timestamptz when x.no_count + 1 = 2 then t + interval '30 days' else t + interval '15 days' end)
       where x.profile_id = me and x.tool = 'reminder';
    end if;
  elsif p_answer in ('hide', 'keep') then
    if p_answer = 'hide' then perform public.host_extra_set(p_tool, false); end if;
    update public.host_extra x set quiet_until = 'infinity' where x.profile_id = me and x.tool = p_tool;
  end if;
end $$;

-- The names in "Download my data".
create function private.extra_words(p_tool text)
returns text language sql immutable set search_path = '' as $$
  select case p_tool when 'waitlist' then 'Waitlist' when 'second_class' then 'Second class, or a few students' when 'pause_fee' then 'Pause a fee'
    when 'discounts' then 'Discounts' when 'fee_types' then 'Per-class and one-time fees' when 'poster' then 'Poster and QR' when 'tiffin_list' then 'Tiffin list'
    when 'special_menu' then 'Special menu' when 'levels_badges' then 'Levels and badges' when 'families_campaigns' then 'Families and offers'
    when 'events' then 'Events' when 'reminder' then 'Reminder' else p_tool end
$$;

-- ---------------------------------------------------------------------------
-- 5. Changed functions: same arguments and result (only the lines marked R4b are new)
-- ---------------------------------------------------------------------------

-- The waitlist is a tool of its own now (it was one of three behind "Scheduling"). The four functions neighbours use
-- (waitlist_open, waitlist_info, waitlist_join, and host_waitlist_state below) ask this one helper, so they stay as they are.
create or replace function private.scheduling_on(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.extra_on(p_profile, 'waitlist')
$$;

-- R4b: the offer also rests when the host said "Not now" or "Don't remind me".
CREATE OR REPLACE FUNCTION public.host_waitlist_state(p_batch uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  x public.batch := private.my_batch(p_batch);
  uid uuid := (select auth.uid());
begin
  return jsonb_build_object('full', private.batch_full(x.id), 'on', private.scheduling_on(uid),
    'waiting', (select count(*)::int from public.waitlist_entry w where w.batch_id = x.id and w.status in ('waiting', 'offered')),
    'offer', x.active and private.batch_full(x.id) and private.extra_may_ask(uid, 'waitlist') -- R4b
             and not exists (select 1 from public.host_offer o where o.profile_id = uid and o.offer = 'waitlist' and o.target = x.id
                              and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > now())));
end;
$function$;

-- R4b: "Pause a fee" has its own switch.
CREATE OR REPLACE FUNCTION public.fee_pause_sheet(p_enrollment uuid, p_month date, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  m date := private.fee_month(p_month);
  m_end date := (m + interval '1 month')::date - 1;
  r record;
  z public.fee_pause;
  n record;
  u record;
  c record;
  f date := p_from;
  t date := p_to;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select e.id, e.joined_on, e.status, e.left_on, s.child_first_name, s.parent_name, x.name as batch into r
    from public.enrollment e join public.student s on s.id = e.student_id join public.batch x on x.id = e.batch_id
    join public.business b on b.id = x.business_id
   where e.id = p_enrollment and b.owner_id = uid and s.purged_at is null;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  select * into z from public.fee_pause p where p.enrollment_id = r.id and p.month = m;
  select greatest(k.date_from, m) as f, least(k.date_to, m_end) as t into n from public.attendance_notice k
   where k.enrollment_id = r.id and k.kind = 'leave' and k.cancelled_at is null and k.date_from <= m_end and k.date_to >= m
   order by (least(k.date_to, m_end) - greatest(k.date_from, m)) desc, k.date_from limit 1;
  if f is null or t is null then f := coalesce(z.date_from, n.f); t := coalesce(z.date_to, n.t); end if;
  select * into u from private.fee_usual(r.id, m);
  if f is not null and t is not null and f >= m and t <= m_end and f <= t then
    select * into c from private.pause_days(r.id, m, f, t);
  else
    select null::int as total, null::int as paused into c;
  end if;
  return jsonb_build_object('child', r.child_first_name, 'parent', r.parent_name, 'batch', r.batch, 'month', m, 'month_end', m_end,
    'from', f, 'to', t, 'from_leave', z.id is null and n.f is not null and f = n.f and t = n.t,
    'saved', case when z.id is not null then jsonb_build_object('from', z.date_from, 'to', z.date_to) end,
    'on', private.extra_on(uid, 'pause_fee'), 'problem', private.pause_problem(r.id, m),
    'fee', u.amount, 'total', c.total, 'paused', c.paused, 'amount', private.paused_fee(u.amount, c.total, c.paused));
end;
$function$;

CREATE OR REPLACE FUNCTION public.fee_pause_set(p_enrollment uuid, p_month date, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  m date := private.fee_month(p_month);
  uid uuid := (select auth.uid());
  bid uuid;
  c record;
  why text;
begin
  select x.business_id into bid from public.batch x where x.id = e.batch_id;
  perform 1 from public.due d where d.enrollment_id = e.id and d.period = m for update; -- "I've paid" or Mark paid at the same moment waits
  if not private.extra_on(uid, 'pause_fee') and not exists (select 1 from public.fee_pause z where z.enrollment_id = e.id and z.month = m) then
    return jsonb_build_object('ok', false, 'problem', 'off');
  end if;
  why := private.pause_problem(e.id, m);
  if why is not null then return jsonb_build_object('ok', false, 'problem', why); end if;
  if p_from is null or p_to is null or p_from < m or p_to < p_from or p_to >= (m + interval '1 month')::date then
    return jsonb_build_object('ok', false, 'problem', 'dates');
  end if;
  select * into c from private.pause_days(e.id, m, p_from, p_to);
  if c.paused = 0 then return jsonb_build_object('ok', false, 'problem', 'none'); end if;
  if c.paused = c.total then return jsonb_build_object('ok', false, 'problem', 'all'); end if;
  insert into public.fee_pause (enrollment_id, month, date_from, date_to, created_by) values (e.id, m, p_from, p_to, uid)
  on conflict (enrollment_id, month) do update set date_from = excluded.date_from, date_to = excluded.date_to, updated_at = now();
  perform private.sync_dues(bid, m, e.id);
  perform private.audit_count(uid, 'fee.paused', 'business:' || bid::text, 1);
  return jsonb_build_object('ok', true, 'amount', (select f.amount from private.fee_for(e.id, m) f));
end;
$function$;

-- With the tool On the card opens the pause; Off it is an offer, so it rests like every other one.
create or replace function public.host_pause_offer()
returns jsonb language sql stable security definer set search_path = '' as $$
  select o.j from (select private.pause_offer((select auth.uid())) as j) o
   where (o.j ->> 'on')::boolean or private.extra_may_ask((select auth.uid()), 'pause_fee')
$$;

-- R4b: "Second class, or a few students" has its own switch.
CREATE OR REPLACE FUNCTION public.host_extra_slot_create(p_batch uuid, p_date date, p_start text, p_end text, p_enrollments uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  x public.batch := private.my_batch(p_batch, true);
  uid uuid := (select auth.uid());
  today date := private.india_today();
  want uuid[];
  nid uuid;
begin
  if not private.extra_on(uid, 'second_class') then
    raise exception 'tool off' using errcode = '55000';
  end if;
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if exists (select 1 from public.business z where z.id = x.business_id and z.closed_at is not null) then
    raise exception 'page closed' using errcode = '55000';
  end if;
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'bad date' using errcode = '22023'; end if;
  if p_start is null or p_end is null or p_start !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end !~ '^([01]\d|2[0-3]):[0-5]\d$'
     or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if p_enrollments is null then
    if not private.normal_on(x.id, p_date) then raise exception 'no class that day' using errcode = '22023'; end if;
  else
    select array_agg(distinct u) into want from unnest(p_enrollments) u;
    if want is null or cardinality(want) > 200 then raise exception 'pick who' using errcode = '22023'; end if;
    if (select count(*) from public.enrollment e join public.student s on s.id = e.student_id
         where e.id = any(want) and e.batch_id = x.id and e.status in ('trial', 'active') and e.joined_on <= p_date
           and s.purged_at is null) <> cardinality(want) then
      raise exception 'not in this batch' using errcode = '22023';
    end if;
  end if;
  if (select count(*) from public.batch_extra_slot s where s.batch_id = x.id and s.session_date = p_date) >= 2 then
    raise exception 'too many that day' using errcode = '54000';
  end if;
  if (private.normal_on(x.id, p_date) and p_start < private.batch_end_on(x.id, p_date) and private.batch_start_on(x.id, p_date) < p_end)
     or exists (select 1 from public.batch_extra_slot s where s.batch_id = x.id and s.session_date = p_date
                   and p_start < s.end_time and s.start_time < p_end) then
    raise exception 'overlaps' using errcode = '23P01';
  end if;
  insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only, created_by)
  values (x.id, p_date, p_start, p_end, want is not null, uid) returning id into nid;
  if want is not null then insert into public.extra_slot_student (slot_id, enrollment_id) select nid, u from unnest(want) u; end if;
  perform private.audit_count(uid, 'batch.slot_added', 'batch:' || x.id::text, coalesce(cardinality(want), 1));
  return jsonb_build_object('ok', true, 'id', nid, 'date', p_date, 'start', p_start, 'end', p_end, 'n', private.slot_nth(nid));
end;
$function$;

-- The two switches of the app before R4b keep working: what they save is written here too.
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
  perform private.extra_keep(me, case when p_tool = 'scheduling' then array['waitlist', 'second_class', 'pause_fee'] else array[p_tool] end, p_on); -- R4b
end $function$;

CREATE OR REPLACE FUNCTION public.feature_set(p_feature text, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_feature is null or p_feature not in ('discounts', 'fee_types', 'poster', 'nudge') or p_on is null then
    raise exception 'bad feature' using errcode = '22023';
  end if;
  insert into public.profile_feature (profile_id, feature, enabled) values (me, p_feature, p_on)
  on conflict (profile_id, feature) do update set enabled = excluded.enabled, updated_at = now();
  if p_feature <> 'nudge' then perform private.extra_keep(me, array[p_feature], p_on); end if; -- R4b
end $function$;

-- Levels and Families: the same offers, with the same rest as every other tool.
CREATE OR REPLACE FUNCTION public.host_levels_state(p_batch uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  x public.batch := private.my_batch(p_batch);
  uid uuid := (select auth.uid());
begin
  return jsonb_build_object('on', x.active and private.levels_on(uid),
    -- O2: 4 or more marked classes, never used, not "Not now".
    'offer', x.active and private.levels_available() and private.extra_may_ask(uid, 'levels_badges') -- R4b
      and not exists (select 1 from public.host_tool h where h.profile_id = uid and h.tool = 'levels_badges')
      and (select count(*) from (select distinct a.session_date, a.slot_id from private.attendance_all a where a.batch_id = x.id) d) >= 4
      and not exists (select 1 from public.tool_offer o where o.profile_id = uid and o.offer = 'levels' and o.target = x.id
                       and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > now())));
end;
$function$;

CREATE OR REPLACE FUNCTION public.host_families_offer(p_business uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not private.families_available() or not private.extra_may_ask(me, 'families_campaigns') -- R4b
     or not exists (select 1 from public.business b where b.id = p_business and b.owner_id = me and b.type = 'class' and b.closed_at is null)
     or exists (select 1 from public.host_tool h where h.profile_id = me and h.tool = 'families_campaigns')
     or exists (select 1 from public.tool_offer o where o.profile_id = me and o.offer = 'families' and o.target = p_business
                 and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > now())) then
    return false;
  end if;
  return (select count(distinct x.fam) >= 10 from private.family_records(me) x);
end;
$function$;

-- ---------- Download my data ----------
CREATE OR REPLACE FUNCTION private.my_data_more(p_person uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'host_agreement', (select jsonb_agg(jsonb_build_object('version', h.version, 'language', h.locale, 'agreed', h.accepted_at) order by h.accepted_at, h.id)
                         from public.host_agreement_acceptance h where h.profile_id = p_person),
    'food_declarations', (select jsonb_agg(jsonb_build_object('page', b.name, 'version', d.text_version, 'agreed', d.accepted_at) order by d.accepted_at)
                            from public.food_declaration d join public.business b on b.id = d.business_id where b.owner_id = p_person),
    'fssai_checks', (select jsonb_agg(jsonb_build_object('page', b.name, 'fssai', c.fssai_no, 'status', c.decision, 'reason', c.reason, 'text', c.reason_note, 'date', c.at) order by c.at)
                       from public.fssai_check c join public.business b on b.id = c.business_id where b.owner_id = p_person),
    -- Their own tiffin plan: breaks, and what was marked paid.
    'tiffin_breaks', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on, 'sent', n.created_at,
                        'cancelled', n.cancelled_at) order by n.created_at)
                        from public.tiffin_notice n join public.tiffin_subscriber ts on ts.id = n.subscriber_id join public.business b on b.id = ts.business_id
                       where ts.linked_profile_id = p_person),
    'tiffin_paid', (select jsonb_agg(jsonb_build_object('page', b.name, 'month', d.month, 'amount', d.amount_paise / 100.0, 'paid_by', d.paid_method,
                      'marked', d.paid_at) order by d.month)
                      from public.tiffin_due d join public.tiffin_subscriber ts on ts.id = d.subscriber_id join public.business b on b.id = ts.business_id
                     where ts.linked_profile_id = p_person),
    -- A kitchen's own tiffin list.
    'tiffin_notices', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on,
                         'sent', n.created_at, 'cancelled', n.cancelled_at) order by n.created_at)
                         from public.tiffin_notice n join public.tiffin_subscriber ts on ts.id = n.subscriber_id join public.business b on b.id = ts.business_id
                        where b.owner_id = p_person),
    'tiffin_money', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'month', d.month, 'amount', d.amount_paise / 100.0,
                       'paid_by', d.paid_method, 'marked', d.paid_at) order by d.month, ts.first_name)
                       from public.tiffin_due d join public.tiffin_subscriber ts on ts.id = d.subscriber_id join public.business b on b.id = ts.business_id
                      where b.owner_id = p_person),
    -- R4b: the extra tools, and how often a suggestion was closed.
    'extra_tools', (select jsonb_agg(jsonb_build_object('tool', private.extra_words(x.tool), 'on', x.is_on, 'turned_on', x.on_at, 'last_used', x.used_at,
                      'not_now', x.no_count, 'no_suggestion_until', case when x.quiet_until = 'infinity' then 'never again' else x.quiet_until::text end) order by x.tool)
                      from public.host_extra x where x.profile_id = p_person))
$function$;

-- ---------------------------------------------------------------------------
-- 6. Who may call what
-- ---------------------------------------------------------------------------
revoke execute on function private.extra_since(), private.extra_old(uuid, text), private.extra_on(uuid, text), private.extra_available(text),
  private.extra_may_ask(uuid, text), private.extra_keep(uuid, text[], boolean), private.extra_reason(uuid, text, uuid), private.extra_done(uuid),
  private.extra_waits(uuid), private.extra_in_use(uuid, text), private.extra_words(text), private.pause_offer(uuid) from public, anon, authenticated, service_role;
revoke execute on function public.host_extras(), public.host_extra_set(text, boolean), public.host_extra_used(text), public.host_extra_offer(text, uuid),
  public.host_extra_reminder(), public.host_extra_answer(text, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.host_extras(), public.host_extra_set(text, boolean), public.host_extra_used(text), public.host_extra_offer(text, uuid),
  public.host_extra_reminder(), public.host_extra_answer(text, text, boolean) to authenticated;
