-- S13f · This week, tower on "What neighbours are asking for", and a trial card that follows the class. 23 Dec 2026.
-- Additive: no new table, column or setting; nothing dropped or renamed.
--   * my_week(): the caller's own next 7 days (India time): classes, extra and second classes, accepted trials, events they
--     are going to. Signed-out people can't call it. Never a flat, number or fee.
--   * demand_terms(): same arguments; a signed-in caller may also get "tower" on a term. Old code ignores the key.
--   * my_trials(): same arguments; an accepted trial follows a changed time, plus one new key "off" (class cancelled).
-- Undo: restore demand_terms() from 20261218100000_s9_discovery.sql and my_trials() from 20261219100000_s10_trials.sql;
--       my_week() can stay (nothing else calls it).

-- ---------------------------------------------------------------------------
-- 1. An accepted trial, as the class really runs that day
-- ---------------------------------------------------------------------------
-- The request keeps the time it was asked for. If the class still meets that day, its own time that day wins; if that date
-- is cancelled or the class is archived, "off".
create function private.trial_day(r public.trial_request)
returns table (starts text, ends text, off boolean)
language sql stable security definer set search_path = '' as $$
  select case when k.meets then private.batch_start_on(x.id, r.slot_date) else r.slot_start end,
         case when k.meets then private.batch_end_on(x.id, r.slot_date) else r.slot_end end,
         not x.active or (private.is_cancelled(x.id, r.slot_date) and not private.is_extra(x.id, r.slot_date))
    from public.batch x
   cross join lateral (select extract(isodow from r.slot_date)::int = any (x.days) or private.is_extra(x.id, r.slot_date) as meets) k
   where x.id = r.batch_id
$$;
revoke execute on function private.trial_day(public.trial_request) from public, anon, authenticated, service_role;

create or replace function public.my_trials()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(row order by (row ->> 'sort') desc), '[]'::jsonb) from (
    select jsonb_build_object(
             'id', r.id,
             'state', private.trial_state(r),
             'page', b.name,
             'code', b.page_code,
             'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
             'batch', x.name,
             'date', r.slot_date,
             'start', case when r.status = 'accepted' then d.starts else r.slot_start end, -- S13f
             'end', case when r.status = 'accepted' then d.ends else r.slot_end end, -- S13f
             'off', r.status = 'accepted' and d.off, -- S13f
             'for_self', r.for_self,
             'child', coalesce(r.child_first_name, (select s.child_first_name from public.student s where s.id = r.child_student_id)),
             'age_band', r.age_band,
             'can_cancel', private.trial_state(r) in ('requested', 'accepted') and private.clock() < private.class_at(r.slot_date, r.slot_start),
             'flat', case when private.trial_reveal(r) then (select p.flat_no from public.profile p where p.id = b.owner_id) end,
             'note', case when private.trial_reveal(r) then b.trial_note end,
             'sort', to_char(r.slot_date, 'YYYY-MM-DD') || r.slot_start || r.created_at::text) as row
      from public.trial_request r
      join public.business b on b.id = r.business_id
      join public.batch x on x.id = r.batch_id
      join lateral private.trial_day(r) d on true
     where (select auth.uid()) is not null and r.requester_id = (select auth.uid())
       and r.slot_date >= private.trial_today() - 30
  ) t
$$;
revoke execute on function public.my_trials() from public, anon;
grant execute on function public.my_trials() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. This week
-- ---------------------------------------------------------------------------
-- One row per line. The person and the moment are arguments so the tests can stand at midnight or a month end; only
-- my_week() below can be called, and it passes the caller and now.
--   thing = what the line belongs to (one child in one class, one trial, one event): the screen shows the strip from 2.
--   who is expected comes only from days_on / is_extra / is_cancelled / in_slot, as on the class page.
create function private.week_of(p_person uuid, p_now timestamptz)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select (p_now at time zone 'Asia/Kolkata')::date as today),
  d as (select t.today + i as day from t cross join generate_series(0, 6) i),
  kid as (
    select e.id, e.batch_id, e.joined_on, x.name as title, s.child_first_name as child, s.age_band
      from public.student s
      join public.enrollment e on e.student_id = s.id and e.status in ('trial', 'active')
      join public.batch x on x.id = e.batch_id and x.active
     where s.parent_profile_id = p_person and s.consent_state = 'parent_confirmed' and s.purged_at is null
  ),
  line as (
    -- The child's own days, and one-off extra classes for the whole batch.
    select d.day, private.batch_start_on(k.batch_id, d.day) as starts, private.batch_end_on(k.batch_id, d.day) as ends,
           case when z.extra then 'extra' else 'class' end as kind, null::int as n, k.id as thing, k.title, k.child, k.age_band,
           case when private.is_cancelled(k.batch_id, d.day) and not z.extra then 'cancelled' end as off, k.id as enrollment
      from kid k cross join d
     cross join lateral (select private.is_extra(k.batch_id, d.day) as extra) z
     where k.joined_on <= d.day and (z.extra or extract(isodow from d.day)::smallint = any (private.days_on(k.id, d.day)))
    union all
    -- A second class that day: the whole batch's, or this child's when only chosen students come.
    select o.session_date, o.start_time, o.end_time, 'slot', private.slot_nth(o.id, k.id), k.id, k.title, k.child, k.age_band, null, k.id
      from kid k
      join public.batch_extra_slot o on o.batch_id = k.batch_id and o.session_date in (select d.day from d)
     where private.in_slot(o.id, k.id)
    union all
    -- Accepted trials. Once the child is enrolled the class lines take over.
    select r.slot_date, y.starts, y.ends, 'trial', null, r.id, x.name,
           case when not r.for_self then coalesce(r.child_first_name, (select s.child_first_name from public.student s where s.id = r.child_student_id)) end,
           case when r.for_self then 'adults' else r.age_band end, case when y.off then 'cancelled' end, null
      from public.trial_request r
      join public.batch x on x.id = r.batch_id
      join lateral private.trial_day(r) y on true
     where r.requester_id = p_person and r.status = 'accepted' and r.slot_date in (select d.day from d)
    union all
    -- Events this person is going to, on each of their days, only while Events is On.
    select d.day, e.start_time, e.end_time, 'event', null, e.id, e.name, null, null,
           case when e.status = 'cancelled' then 'cancelled' when b.status <> 'live' then 'paused' end, null
      from public.event_rsvp r
      join public.event e on e.id = r.event_id
      join public.business b on b.id = e.business_id
      join d on d.day between e.start_date and e.end_date
     where r.profile_id = p_person and r.answer = 'going' and private.events_on(b)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'day', l.day, 'start', l.starts, 'end', l.ends, 'kind', l.kind, 'n', l.n, 'thing', l.thing, 'title', l.title,
           'child', l.child, 'age_band', l.age_band, 'off', l.off, 'away', w.kind)
         order by l.day, l.starts, l.title, l.child nulls last, l.thing), '[]'::jsonb)
    from line l
    left join lateral (select n.kind from public.attendance_notice n
                        where n.enrollment_id = l.enrollment and n.kind in ('leave', 'absent') and n.cancelled_at is null
                          and l.day between n.date_from and n.date_to
                        order by n.kind desc limit 1) w on true
   where private.class_at(l.day, l.ends) > p_now
$$;
revoke execute on function private.week_of(uuid, timestamptz) from public, anon, authenticated, service_role;

create function public.my_week()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.week_of((select auth.uid()), private.clock())
$$;
revoke execute on function public.my_week() from public, anon;
grant execute on function public.my_week() to authenticated;
comment on function public.my_week() is 'S13f: the caller''s own next 7 days. Never a flat, phone number, fee or another family.';

-- ---------------------------------------------------------------------------
-- 3. What neighbours are asking for: which tower, for signed-in people
-- ---------------------------------------------------------------------------
-- As before (known terms, 2 or more people, 90 days, counts only). New: "tower" on a term when at least 3 different people
-- of one tower asked and no other tower has as many. Never how many. Signed-out callers don't get the key at all.
create or replace function public.demand_terms()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with ask as (
    select distinct d.term, d.profile_id from public.demand_request d
     where d.created_at > now() - interval '90 days' and d.term = any (private.demand_known_terms())
  ),
  q as (select a.term, count(*)::int as n from ask a group by a.term having count(*) >= 2 order by count(*) desc, a.term limit 8),
  by_tower as (
    select a.term, w.code, count(*) as c from ask a
      join public.profile p on p.id = a.profile_id
      join public.tower w on w.id = p.tower_id
     where (select auth.uid()) is not null and a.term in (select q.term from q)
     group by a.term, w.code having count(*) >= 3
  ),
  top as (
    select b.term, min(b.code) as code from by_tower b
     where b.c = (select max(o.c) from by_tower o where o.term = b.term)
     group by b.term having count(*) = 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('term', q.term, 'n', q.n)
                            || case when top.code is not null then jsonb_build_object('tower', top.code) else '{}'::jsonb end
                            order by q.n desc, q.term), '[]'::jsonb)
    from q left join top on top.term = q.term
$$;
revoke execute on function public.demand_terms() from public;
grant execute on function public.demand_terms() to anon, authenticated;
