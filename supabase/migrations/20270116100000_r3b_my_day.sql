-- R3b · "Your child's day" on Home, and the same card on My classes and the class page.
-- One read-only function, additive: no table, no column, no changed data. The week's lines still come from my_week().
-- It answers only for the caller's own children whose card they have confirmed: first name, class, page, host's first
-- name, today's real times, the caller's own open notes, and fees that are due. Never a flat, a phone number, a UPI ID,
-- another family, or a name in the number of questions that wait.

-- What this child owes and hasn't told the host about: this month as my_fees would write it, and earlier unpaid months.
-- A fee per class counts up until the month is over, so the running month isn't in it (Aditya, 27 Dec 2026).
create or replace function private.fees_open(p_enrollment uuid, p_today date)
returns table (period date, amount integer)
language sql stable security definer set search_path = '' as $$
  with m as (select date_trunc('month', p_today)::date as now),
  cycle as (select x.fee_cycle as c from public.enrollment e join public.batch x on x.id = e.batch_id where e.id = p_enrollment)
  select d.period, d.amount
    from public.due d cross join m
   where d.enrollment_id = p_enrollment and d.status = 'due' and d.parent_said_at is null and d.amount > 0
     and d.period < m.now and d.period >= (m.now - interval '12 months')::date
  union all
  select m.now, f.amount
    from m cross join cycle cross join lateral private.fee_for(p_enrollment, m.now) f
   where cycle.c <> 'per_session' and f.base is not null and f.amount > 0
     and not exists (select 1 from public.due d
                      where d.enrollment_id = p_enrollment and d.period = m.now and (d.status <> 'due' or d.parent_said_at is not null))
$$;

-- This month so far, by the rule of the class page (monthSummary): own class days up to today, make-ups apart.
create or replace function private.month_so_far(p_enrollment uuid, p_today date)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with day as (
    select a.status
      from generate_series(date_trunc('month', p_today)::date, p_today, interval '1 day') g(dt)
      left join private.attendance_all a on a.enrollment_id = p_enrollment and a.session_date = g.dt::date and a.slot_id is null
     where a.is_makeup is not true and private.on_their_day(p_enrollment, g.dt::date)
    union all
    select a.status
      from public.enrollment e
      join public.batch_extra_slot k on k.batch_id = e.batch_id and k.session_date between date_trunc('month', p_today)::date and p_today
      left join private.attendance_all a on a.slot_id = k.id and a.enrollment_id = e.id
     where e.id = p_enrollment and (a.enrollment_id is not null or private.in_slot(k.id, e.id))
  )
  select jsonb_build_object('present', count(*) filter (where status = 'present'), 'marked', count(status), 'unmarked', count(*) filter (where status is null)) from day
$$;

create or replace function private.day_of(p_person uuid, p_now timestamptz, p_month boolean)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select (p_now at time zone 'Asia/Kolkata')::date as today)
  select jsonb_build_object(
    'today', t.today,
    -- "Is that you?" and "Please confirm…" cards that wait on My classes: how many, nothing about them.
    'asks', (select count(*)::int from private.match_rows(p_person)) + jsonb_array_length(public.my_consent_cards()),
    'parent', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = p_person),
    'kids', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', e.id, 'child', s.child_first_name, 'age_band', s.age_band, 'batch', x.name, 'page', b.name,
               'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
               'code', case when b.status = 'live' then b.page_code end,
               'days', to_jsonb(private.days_on(e.id, t.today)), 'joined_on', e.joined_on,
               'start', private.batch_start_on(x.id, t.today), 'end', private.batch_end_on(x.id, t.today),
               'usual_start', private.usual_start(x.id, t.today), 'usual_end', private.usual_end(x.id, t.today),
               'expected', private.on_their_day(e.id, t.today),
               'new', case when private.times_from(x.times_before) is not null then
                        jsonb_build_object('from', private.times_from(x.times_before), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times) end,
               'notices', coalesce((
                 select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'from', n.date_from, 'to', n.date_to, 'reason', n.reason, 'seen', n.seen_at is not null)
                                  order by n.date_from, n.kind)
                   from public.attendance_notice n
                  where n.enrollment_id = e.id and n.cancelled_at is null and n.date_to >= t.today), '[]'::jsonb),
               'fees', coalesce((select jsonb_agg(jsonb_build_object('period', f.period, 'amount', f.amount) order by f.period)
                                   from private.fees_open(e.id, t.today) f), '[]'::jsonb))
             || case when p_month then jsonb_build_object('month', private.month_so_far(e.id, t.today)) else '{}'::jsonb end
             order by s.child_first_name nulls last, s.age_band, x.name, e.id)
        from public.student s
        join public.enrollment e on e.student_id = s.id and e.status in ('trial', 'active')
        join public.batch x on x.id = e.batch_id and x.active
        join public.business b on b.id = x.business_id
       where s.parent_profile_id = p_person and s.consent_state = 'parent_confirmed' and s.purged_at is null), '[]'::jsonb))
    from t
$$;

create or replace function public.my_day(p_month boolean default false)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is not null then private.day_of((select auth.uid()), private.clock(), p_month) end
$$;

revoke execute on function private.fees_open(uuid, date), private.month_so_far(uuid, date), private.day_of(uuid, timestamptz, boolean) from public, anon, authenticated, service_role;
revoke execute on function public.my_day(boolean) from public, anon;
grant execute on function public.my_day(boolean) to authenticated;
comment on function public.my_day(boolean) is 'R3b: the caller''s own confirmed children today, their open notes and fees that are due. Never a flat, a phone number, a UPI ID or another family.';
