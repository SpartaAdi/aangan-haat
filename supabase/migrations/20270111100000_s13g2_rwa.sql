-- S13g2 run 2 · The monthly page for the RWA (/admin/rwa; brief Part D; Host Agreement §3, Privacy §4).
-- Additive only: one new function. No table, column or setting.
--
-- Society-wide totals that point to nobody. The rules are applied HERE, so the screen never receives a number it must hide:
--   * Hosts are counted, not pages: one host with 3 pages is one host.
--   * Fewer than 5 hosts in all: no number of any kind, and not how many there are.
--   * A total that comes from fewer than 5 different hosts is left out (null). Null means "0 to 4", never which.
--   * Only pages that are live now: not draft, hidden, paused or closed, and nobody who is deleting her account.
--   * Never in the answer: a student, a fee, a tower, a page, a name.
-- It only reads, except for its own audit_log line: who opened it and which month, nothing else.

-- {month, day, enough: false}, or {month, day, enough: true,
--   types: [{type, pages}] (5 or more hosts each), other: pages of the types that joined "Other types" | null (none did),
--   times: {before_12, from_12, from_4, from_8: classes in a normal week | null}, held: classes held last month | null}
create function public.admin_rwa_month()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  least_hosts constant int := 5;
  today date := private.trial_today(); -- India time
  first date := (date_trunc('month', today::timestamp) - interval '1 month')::date;
  has_events boolean := private.events_available();
  answer jsonb := jsonb_build_object('month', to_char(first, 'YYYY-MM'), 'day', today);
  pages uuid[];
  k record;
  joined text[] := '{}';
  joined_hosts int := 0;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  perform private.audit((select auth.uid()), 'rwa.report_opened', 'month:' || to_char(first, 'YYYY-MM'));

  -- The pages that count today. With the Events switch Off an event page isn't in any line.
  select coalesce(array_agg(b.id), '{}') into pages
    from public.business b
   where b.status = 'live' and b.owner_id is not null and b.closed_at is null
     and (b.type <> 'event' or has_events)
     and not exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null);

  if (select count(distinct b.owner_id) from public.business b where b.id = any (pages)) < least_hosts then
    return answer || jsonb_build_object('enough', false);
  end if;

  -- "Other types": every type with fewer than 5 hosts; while those together are still fewer than 5 different people, the
  -- next smallest type joins them. (An empty type joins too, so the page never tells 0 from 1 to 4.)
  for k in
    select t.type, count(distinct b.owner_id)::int as hosts
      from unnest(array['class', 'food', 'service', 'made', 'event']) with ordinality t (type, ord)
      left join public.business b on b.type = t.type and b.id = any (pages)
     where t.type <> 'event' or has_events
     group by t.type, t.ord
     order by hosts, t.ord desc
  loop
    exit when k.hosts >= least_hosts and (cardinality(joined) = 0 or joined_hosts >= least_hosts);
    joined := joined || k.type;
    select count(distinct b.owner_id)::int into joined_hosts from public.business b where b.id = any (pages) and b.type = any (joined);
  end loop;

  return answer || jsonb_build_object(
    'enough', true,
    'types', (
      select coalesce(jsonb_agg(jsonb_build_object('type', q.type, 'pages', q.n) order by q.ord), '[]'::jsonb)
        from (select t.type, t.ord, count(*)::int as n
                from unnest(array['class', 'food', 'service', 'made', 'event']) with ordinality t (type, ord)
                join public.business b on b.type = t.type and b.id = any (pages)
               where t.type <> all (joined)
               group by t.type, t.ord) q),
    'other', case when cardinality(joined) > 0 then
      (select count(*)::int from public.business b where b.id = any (pages) and b.type = any (joined)) end,
    -- Each active batch once per usual day, at that day's usual start (one-day changes and extra classes don't count).
    'times', (
      select jsonb_object_agg(p.part, c.n)
        from unnest(array['before_12', 'from_12', 'from_4', 'from_8']) p (part)
       cross join lateral (
         select case when count(distinct w.owner_id) >= least_hosts then count(*)::int end as n
           from (select b.owner_id, private.usual_start(x.id, date '2024-01-01' + d.day - 1)::time as starts -- 1 Jan 2024: a Monday
                   from public.business b
                   join public.batch x on x.business_id = b.id and x.active
                  cross join lateral (select distinct u.day from unnest(x.days) u (day)) d
                  where b.id = any (pages) and b.type = 'class') w
          where p.part = case when w.starts < '12:00' then 'before_12' when w.starts < '16:00' then 'from_12'
                              when w.starts < '20:00' then 'from_4' else 'from_8' end) c),
    'held', (
      select case when count(distinct b.owner_id) >= least_hosts then count(*)::int end
        from public.class_day c
        join public.business b on b.id = c.business_id
       where b.id = any (pages) and c.session_date >= first and c.session_date < (first + interval '1 month')::date));
end;
$$;
revoke execute on function public.admin_rwa_month() from public, anon;
grant execute on function public.admin_rwa_month() to authenticated;
