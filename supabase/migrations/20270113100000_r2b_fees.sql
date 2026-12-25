-- Redesign R2b (part 1) · Fees and the student card. Additive only: new functions, no table, no column, no changed data.
-- The app of before R2b keeps working on this database: due_mark, food_order_set_paid, tiffin_due_set and
-- catalog_job_set_paid stay as they are.
--   · pay_mark / pay_undo   one way to say "paid" for a class fee, a food order, a tiffin month and a job. A second tap or a
--                           lost connection never pays twice, UPI never turns into cash by itself, and Undo brings back
--                           exactly what was there, also the parent's "I've paid".
--   · fees_earlier          earlier months a class page kept track of that are still unpaid.
--   · payments_paid         what a food, service or made-at-home page has marked paid (orders of 30 days, tiffin months).
--   · tiffin_export         tiffin payments for the orders Excel.
--   · trial_left            a bug: a child on trial who didn't stay was asked for the whole month's fee. A trial has no fee.
--   · student_month         one student's marks of this month, for the student card.
--   · student_move_to / student_move   to another batch of the same page (Aditya's yes, 25 Dec 2026).

-- ── Paid, once ────────────────────────────────────────────────────────────────────────────────────────────────────────

-- p_amount is what stood on the screen: rupees for a fee, paise for the others. When it isn't that any more, nothing is
-- marked and the new amount comes back.
create function public.pay_mark(p_kind text, p_id uuid, p_how text, p_amount integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  d public.due;
  was text;
  amt bigint;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_how is null or p_how not in ('upi', 'cash', 'other', 'waived') or p_kind is null
     or p_kind not in ('fee', 'food', 'tiffin', 'catalog') or (p_how = 'waived' and p_kind <> 'fee') then
    raise exception 'bad mark' using errcode = '22023';
  end if;

  if p_kind = 'fee' then
    select * into d from public.due x where x.id = p_id and private.owns_business(x.business_id) for update;
    if not found then raise exception 'not yours' using errcode = '42501'; end if;
    -- This month's fee follows attendance, days and discount until it is settled. An earlier month stays as it was.
    if d.status = 'due' and d.period = date_trunc('month', private.india_today())::date then
      perform private.sync_dues(d.business_id, d.period, d.enrollment_id);
      select * into d from public.due x where x.id = p_id;
      if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
    end if;
    was := case when d.status = 'due' then null else coalesce(d.paid_method, d.status) end;
    amt := d.amount;
  elsif p_kind = 'food' then
    perform private.my_food_order(p_id);
    select o.paid_method, (private.food_order_json(o) ->> 'total')::bigint into was, amt from public.food_order o where o.id = p_id for update;
  elsif p_kind = 'catalog' then
    perform private.my_catalog_job(p_id);
    select j.paid_method, (private.catalog_job_json(j) ->> 'total')::bigint into was, amt from public.catalog_job j where j.id = p_id for update;
  else
    select t.paid_method, t.amount_paise into was, amt from public.tiffin_due t where t.id = p_id and private.owns_business(t.business_id) for update;
    if not found then raise exception 'not yours' using errcode = '42501'; end if;
  end if;

  if was = p_how then return jsonb_build_object('ok', true, 'again', true); end if;
  if was is not null then return jsonb_build_object('ok', false, 'problem', 'settled', 'how', was); end if;
  if p_how <> 'waived' and p_amount is distinct from amt then
    return jsonb_build_object('ok', false, 'problem', 'amount', 'amount', amt);
  end if;

  if p_kind = 'fee' then
    update public.due set status = case when p_how = 'waived' then 'waived' else 'paid' end,
           paid_method = nullif(p_how, 'waived'), marked_by = uid, marked_at = now() where id = p_id;
  elsif p_kind = 'food' then
    update public.food_order set paid_method = p_how, paid_at = now() where id = p_id;
  elsif p_kind = 'catalog' then
    update public.catalog_job set paid_method = p_how, paid_at = now() where id = p_id;
  else
    update public.tiffin_due set paid_method = p_how, paid_at = now() where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Undo right after a mark. Only while it still stands as it was marked; the parent's "I've paid" was never touched.
create function public.pay_undo(p_kind text, p_id uuid, p_how text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  d public.due;
  was text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_how is null or p_how not in ('upi', 'cash', 'other', 'waived') or p_kind is null or p_kind not in ('fee', 'food', 'tiffin', 'catalog') then
    raise exception 'bad mark' using errcode = '22023';
  end if;
  if p_kind = 'fee' then
    select * into d from public.due x where x.id = p_id and private.owns_business(x.business_id) for update;
    if not found then raise exception 'not yours' using errcode = '42501'; end if;
    was := case when d.status = 'due' then null else coalesce(d.paid_method, d.status) end;
  elsif p_kind = 'food' then
    perform private.my_food_order(p_id);
    select o.paid_method into was from public.food_order o where o.id = p_id for update;
  elsif p_kind = 'catalog' then
    perform private.my_catalog_job(p_id);
    select j.paid_method into was from public.catalog_job j where j.id = p_id for update;
  else
    select t.paid_method into was from public.tiffin_due t where t.id = p_id and private.owns_business(t.business_id) for update;
    if not found then raise exception 'not yours' using errcode = '42501'; end if;
  end if;

  if was is null then return jsonb_build_object('ok', true, 'again', true); end if;
  if was <> p_how then return jsonb_build_object('ok', false, 'problem', 'settled', 'how', was); end if;

  if p_kind = 'fee' then
    update public.due set status = 'due', paid_method = null, marked_by = null, marked_at = null where id = p_id;
    if d.period = date_trunc('month', private.india_today())::date then
      perform private.sync_dues(d.business_id, d.period, d.enrollment_id);
    end if;
  elsif p_kind = 'food' then
    update public.food_order set paid_method = null, paid_at = null where id = p_id;
  elsif p_kind = 'catalog' then
    update public.catalog_job set paid_method = null, paid_at = null where id = p_id;
  else
    update public.tiffin_due set paid_method = null, paid_at = null where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── Earlier months ────────────────────────────────────────────────────────────────────────────────────────────────────

-- Only months the page kept track of while they ran (or the parent says they paid): looking back at a month from before
-- the page used Aangan makes rows too, and those are no debt anybody wrote down. Reads only; amounts stay as they were.
create function public.fees_earlier(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business := private.my_class_business(p_business);
  m date := date_trunc('month', private.india_today())::date;
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', d.id, 'period', d.period, 'enrollment', d.enrollment_id, 'batch', x.name, 'cycle', x.fee_cycle,
             'child', s.child_first_name, 'parent', s.parent_name, 'phone', s.parent_phone, 'age_band', s.age_band,
             'base', d.base, 'amount', d.amount, 'pct', d.discount_pct, 'off', d.discount_off, 'reason', d.discount_reason,
             'sessions', d.sessions, 'status', d.status, 'method', d.paid_method, 'parent_said_at', d.parent_said_at,
             'marked_at', d.marked_at, 'left', e.status = 'left')
             || private.pause_json(d.enrollment_id, d.period, d.base, d.discount_pct, d.discount_off)
           order by d.parent_said_at is null, d.period desc, x.start_time, x.name, s.child_first_name nulls last, s.parent_name nulls last)
      from public.due d
      join public.enrollment e on e.id = d.enrollment_id
      join public.batch x on x.id = e.batch_id
      join public.student s on s.id = e.student_id
     where d.business_id = b.id and d.status = 'due' and d.amount > 0 and s.purged_at is null
       and d.period < m and d.period >= (m - interval '12 months')::date
       and (d.parent_said_at is not null or (d.created_at at time zone 'Asia/Kolkata')::date < (d.period + interval '1 month')::date)), '[]'::jsonb);
end $$;

-- ── Paid orders, tiffin months and jobs ───────────────────────────────────────────────────────────────────────────────

create function public.payments_paid(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business := private.my_business(p_business);
  t date := private.india_today();
  m date := date_trunc('month', private.india_today())::date;
begin
  return jsonb_build_object(
    'orders', case when b.type = 'food' then coalesce((
        select jsonb_agg(private.food_order_json(o) order by o.paid_at desc)
          from public.food_order o where o.business_id = b.id and o.paid_at is not null and o.pickup_on >= t - 30), '[]'::jsonb)
      else coalesce((
        select jsonb_agg(private.catalog_job_json(j) order by j.paid_at desc)
          from public.catalog_job j where j.business_id = b.id and j.paid_at is not null and j.job_on >= t - 30), '[]'::jsonb) end,
    'dues', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'month', d.month, 'amount', d.amount_paise, 'name', s.first_name, 'tower', w.code,
                                          'plan', p.name, 'paid_method', d.paid_method) order by d.paid_at desc)
        from public.tiffin_due d
        join public.tiffin_subscriber s on s.id = d.subscriber_id
        join public.tiffin_plan p on p.id = s.plan_id
        left join public.tower w on w.id = s.tower_id
       where d.business_id = b.id and d.paid_at is not null and d.month >= (m - interval '1 month')::date), '[]'::jsonb));
end $$;

-- Every tiffin month still kept, paid or not, for the seller's own orders file. The orders file itself writes the audit line.
create function public.tiffin_export(p_business uuid)
returns table (month date, customer text, tower text, flat text, plan text, amount_paise integer, paid_method text, paid_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business := private.my_business(p_business);
begin
  return query
    select d.month, s.first_name, w.code, s.flat, p.name, d.amount_paise, d.paid_method, d.paid_at
      from public.tiffin_due d
      join public.tiffin_subscriber s on s.id = d.subscriber_id
      join public.tiffin_plan p on p.id = s.plan_id
      left join public.tower w on w.id = s.tower_id
     where d.business_id = b.id
     order by d.month desc, s.first_name, d.id;
end $$;

-- ── A trial has no fee, also when the child doesn't stay ──────────────────────────────────────────────────────────────

-- "Left" takes the place of "trial" in the row, so the fee rule could no longer see that it was one. The months of the
-- trial are written down as "no fee", with nobody's name on it (marked_by and marked_at stay empty). A child who comes
-- back loses exactly those rows again.
create function private.trial_left()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'trial' and new.status = 'left' then
    insert into public.due (business_id, enrollment_id, period, base, amount, discount_pct, discount_off, discount_reason, sessions, status)
    select x.business_id, new.id, z.p::date, f.base, f.amount, new.discount_pct, new.discount_off, new.discount_reason, f.sessions, 'waived'
      from public.batch x
     cross join generate_series(greatest(date_trunc('month', new.joined_on), date_trunc('month', new.left_on) - interval '12 months'), date_trunc('month', new.left_on), interval '1 month') as z(p)
     cross join lateral private.fee_for(new.id, z.p::date) f
     where x.id = new.batch_id
    on conflict (enrollment_id, period) do nothing;
  elsif old.status = 'left' and new.status <> 'left' then
    delete from public.due d where d.enrollment_id = new.id and d.status = 'waived' and d.marked_by is null and d.marked_at is null;
  end if;
  return null;
end $$;
revoke all on function private.trial_left() from public, anon, authenticated;
create trigger enrollment_trial_left after update of status on public.enrollment for each row execute function private.trial_left();

-- ── The student card ──────────────────────────────────────────────────────────────────────────────────────────────────

create function public.student_month(p_enrollment uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id join public.student s on s.id = e.student_id
                  where e.id = p_enrollment and private.owns_business(x.business_id) and s.purged_at is null) then
    raise exception 'not yours' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('date', a.session_date, 'status', a.status, 'makeup', a.is_makeup) order by a.session_date, a.start_time nulls first)
                     from private.attendance_all a
                    where a.enrollment_id = p_enrollment
                      and a.session_date between date_trunc('month', private.india_today())::date and private.india_today()), '[]'::jsonb);
end $$;

-- Added today and nothing happened yet: she picked the wrong batch, and a move only puts that right.
create function private.move_fresh(e public.enrollment)
returns boolean language sql stable security definer set search_path = '' as $$
  select e.joined_on = private.india_today()
     and not exists (select 1 from private.attendance_all a where a.enrollment_id = e.id)
     and not exists (select 1 from public.attendance_notice n where n.enrollment_id = e.id)
     and not exists (select 1 from public.host_message_to h where h.enrollment_id = e.id)
     and not exists (select 1 from public.fee_pause z where z.enrollment_id = e.id)
     and not exists (select 1 from public.progress_consent c where c.enrollment_id = e.id)
     and not exists (select 1 from public.extra_slot_student p where p.enrollment_id = e.id)
     and not exists (select 1 from public.due d where d.enrollment_id = e.id and (d.status = 'paid' or d.parent_said_at is not null))
$$;

-- What the move does to money, in one word (Aditya, 25 Dec 2026: this month stays with the old batch, the new fee starts on
-- the 1st of next month, nobody pays twice):
--   none   on trial, or the new batch is free        class  the new batch is paid per class
--   back   was in that batch this month already: its fee stands as it was
--   now    this month's fee is the new batch's: added today by mistake, or a one-time fee that nobody asked for yet
--   same   both have a one-time fee: nothing new     next   the new monthly fee starts next month
create function private.move_fee(e public.enrollment, o public.batch, x public.batch)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when e.status = 'trial' or (x.fee_amount = 0 and x.fee_by_days is null) then 'none'
    when exists (select 1 from public.enrollment k where k.batch_id = x.id and k.student_id = e.student_id and k.status = 'left'
                    and k.left_on >= date_trunc('month', private.india_today())::date) then 'back'
    when x.fee_cycle = 'per_session' then 'class'
    when private.move_fresh(e) and not exists (select 1 from public.due d where d.enrollment_id = e.id and d.status = 'waived') then 'now'
    when x.fee_cycle = 'one_time' then case when o.fee_cycle = 'one_time' then 'same' else 'now' end
    else 'next' end
$$;

create function public.student_move_to(p_enrollment uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  o public.batch;
begin
  if e.status = 'left' then raise exception 'left' using errcode = '55000'; end if;
  select * into o from public.batch where id = e.batch_id;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'days', x.days, 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
                                        'live', private.busiest_day(x.id), 'capacity', x.capacity, 'fee', private.move_fee(e, o, x),
                                        'discount_goes', coalesce(e.discount_off > x.fee_amount, false))
                     order by x.start_time, x.name)
      from public.batch x
     where x.business_id = o.business_id and x.active and x.id <> o.id
       and not exists (select 1 from public.enrollment k where k.batch_id = x.id and k.student_id = e.student_id and k.status <> 'left')), '[]'::jsonb);
end $$;

create function public.student_move(p_enrollment uuid, p_batch uuid, p_allow_over boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  o public.batch;
  x public.batch;
  t date := private.india_today();
  m date := date_trunc('month', private.india_today())::date;
  how text;
  fresh boolean;
  there uuid;
  back uuid;
  cur smallint[];
  nd smallint[];
  worst int;
  f record;
begin
  select * into o from public.batch where id = e.batch_id;
  x := private.my_batch(p_batch, true);
  if x.business_id <> o.business_id then raise exception 'another page' using errcode = '22023'; end if;
  -- A second tap, or an answer that got lost on the way: it is done already.
  select k.id into there from public.enrollment k where k.batch_id = x.id and k.student_id = e.student_id and k.status <> 'left';
  if there is not null and (there = e.id or e.status = 'left') then return jsonb_build_object('ok', true, 'again', true, 'enrollment', there); end if;
  if there is not null then return jsonb_build_object('ok', false, 'problem', 'there'); end if;
  if e.status = 'left' then raise exception 'left' using errcode = '55000'; end if;
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;

  how := private.move_fee(e, o, x);
  fresh := private.move_fresh(e);
  cur := private.days_on(e.id, t);
  select k.id into back from public.enrollment k
   where k.batch_id = x.id and k.student_id = e.student_id and k.status = 'left' and k.left_on >= m order by k.left_on desc, k.created_at desc limit 1;

  begin
    if back is not null then
      -- Back to where the child was this month: that place wakes up with its days, marks and fee. The other one ends.
      if fresh then delete from public.enrollment where id = e.id;
      else update public.enrollment set status = 'left', left_on = t where id = e.id; end if;
      update public.enrollment set status = e.status, left_on = null where id = back;
      there := back;
      nd := private.days_on(back, t);
    else
      -- The same days where the new batch has them; a child who came on every day comes on every day.
      select array_agg(v order by v) into nd from unnest(cur) v where v = any(x.days);
      if nd is null or o.days <@ cur::int[] then nd := x.days::smallint[]; end if;
      if fresh then
        delete from public.enrollment_days where enrollment_id = e.id;
        update public.enrollment set batch_id = x.id, discount_off = case when discount_off > x.fee_amount then null else discount_off end,
               discount_reason = case when discount_off > x.fee_amount then null else discount_reason end where id = e.id;
        there := e.id;
      else
        update public.enrollment set status = 'left', left_on = t where id = e.id;
        insert into public.enrollment (batch_id, student_id, status, joined_on, discount_pct, discount_off, discount_reason)
        values (x.id, e.student_id, e.status, t, e.discount_pct, case when e.discount_off > x.fee_amount then null else e.discount_off end,
                case when e.discount_off > x.fee_amount then null else e.discount_reason end)
        returning id into there;
        -- Days away that the parent told her about still hold.
        insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason, created_by, seen_at)
        select n.business_id, x.id, there, n.student_id, n.kind, greatest(n.date_from, t), n.date_to, n.reason, n.created_by, n.seen_at
          from public.attendance_notice n
         where n.enrollment_id = e.id and n.kind = 'leave' and n.cancelled_at is null and n.date_to >= t
        on conflict do nothing;
      end if;
      perform private.set_days_today(there, nd);
      if how in ('next', 'same') then
        -- "No fee this month" in the new batch, exactly as if she had tapped it.
        select * into f from private.fee_for(there, m);
        if f.base is not null then
          insert into public.due (business_id, enrollment_id, period, base, amount, discount_pct, discount_off, discount_reason, sessions, status, marked_by, marked_at)
          select x.business_id, k.id, m, f.base, f.amount, k.discount_pct, k.discount_off, k.discount_reason, f.sessions, 'waived', (select auth.uid()), now()
            from public.enrollment k where k.id = there
          on conflict (enrollment_id, period) do nothing;
        end if;
      end if;
    end if;
    select max(c.n) into worst from private.day_counts(x.id) c where c.d = any(nd);
    if coalesce(worst, 0) > x.capacity and p_allow_over is not true then raise exception 'over' using errcode = 'P0004'; end if;
  exception when sqlstate 'P0004' then
    return jsonb_build_object('ok', false, 'problem', 'over', 'live', worst, 'capacity', x.capacity);
  end;
  return jsonb_build_object('ok', true, 'enrollment', there, 'fee', how);
end $$;

-- ── Who may call them ─────────────────────────────────────────────────────────────────────────────────────────────────

revoke all on function private.move_fresh(public.enrollment) from public, anon, authenticated;
revoke all on function private.move_fee(public.enrollment, public.batch, public.batch) from public, anon, authenticated;
revoke all on function public.pay_mark(text, uuid, text, integer) from public, anon;
revoke all on function public.pay_undo(text, uuid, text) from public, anon;
revoke all on function public.fees_earlier(uuid) from public, anon;
revoke all on function public.payments_paid(uuid) from public, anon;
revoke all on function public.tiffin_export(uuid) from public, anon;
revoke all on function public.student_month(uuid) from public, anon;
revoke all on function public.student_move_to(uuid) from public, anon;
revoke all on function public.student_move(uuid, uuid, boolean) from public, anon;
grant execute on function public.pay_mark(text, uuid, text, integer) to authenticated;
grant execute on function public.pay_undo(text, uuid, text) to authenticated;
grant execute on function public.fees_earlier(uuid) to authenticated;
grant execute on function public.payments_paid(uuid) to authenticated;
grant execute on function public.tiffin_export(uuid) to authenticated;
grant execute on function public.student_month(uuid) to authenticated;
grant execute on function public.student_move_to(uuid) to authenticated;
grant execute on function public.student_move(uuid, uuid, boolean) to authenticated;
