-- Redesign R2b (part 2) · Message, Change time, Extra class. Additive only: two empty columns in existing tables
-- (Aditya's yes, 25 Dec 2026), new functions, and new versions of six that show a class time. No new table, no changed
-- data. The app of before this run keeps working on this database: every function it calls keeps its name, its input
-- and everything it gave back.
--   · batch.times_before       "Every week" starts next Monday. This week's old times stay here until then, so no class of
--                              this week moves, and no parent reads "Time changed" about a class that didn't.
--   · host_message.own_to_all  true = the host's own words, sent to the whole batch. Only such a message may be offered
--                              again ("Last time"). Older messages stay empty: nobody can tell what they were.
--   · class_tell               one step: change the class and tell its parents. Both happen, or neither does. A second tap
--                              or a lost connection never saves or sends twice.
--   · message_sent             what one message of the host's own reached, for the screen after sending.
--   · message_last             ★8: the host's last own message to each batch of one page.
--   · my_times_from            for a parent: from which Monday the weekly time on "My classes" holds.

alter table public.batch add column if not exists times_before jsonb;
alter table public.host_message add column if not exists own_to_all boolean;
comment on column public.batch.times_before is 'R2b: {"until": Monday, "days": {"2": ["17:00","18:00"]}} · the old time of each weekday that moved, for dates before that Monday. null = nothing is waiting.';
comment on column public.host_message.own_to_all is 'R2b: true = the host''s own words to the whole batch (or to all batches of the page). null = sent before this was kept.';

-- ── The time of one date ─────────────────────────────────────────────────────────────────────────────────────────────
create or replace function private.usual_start(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(case when p_date < (x.times_before ->> 'until')::date then x.times_before -> 'days' -> (extract(isodow from p_date)::int)::text ->> 0 end,
                  x.day_times -> (extract(isodow from p_date)::int)::text ->> 0, x.start_time) from public.batch x where x.id = p_batch
$$;
create or replace function private.usual_end(p_batch uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(case when p_date < (x.times_before ->> 'until')::date then x.times_before -> 'days' -> (extract(isodow from p_date)::int)::text ->> 1 end,
                  x.day_times -> (extract(isodow from p_date)::int)::text ->> 1, x.end_time) from public.batch x where x.id = p_batch
$$;

-- The Monday a waiting weekly time starts on; null once it has started, or when nothing waits.
create function private.times_from(p_before jsonb)
returns date language sql stable set search_path = '' as $$
  select case when (p_before ->> 'until')::date > private.india_today() then (p_before ->> 'until')::date end
$$;
revoke all on function private.times_from(jsonb) from public, anon, authenticated;

-- "Edit batch" changes the time at once, this week too: a weekday whose time it changes has no old time waiting any more.
-- The other weekdays keep theirs.
create function private.batch_times_before_keep()
returns trigger language plpgsql set search_path = '' as $$
declare
  keep jsonb;
begin
  if new.times_before is null or new.times_before is distinct from old.times_before then return new; end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into keep
    from jsonb_each(new.times_before -> 'days') e
   where e.key::int = any(new.days)
     and coalesce(new.day_times -> e.key, jsonb_build_array(new.start_time, new.end_time))
       = coalesce(old.day_times -> e.key, jsonb_build_array(old.start_time, old.end_time));
  new.times_before := case when keep = '{}'::jsonb then null else jsonb_set(new.times_before, '{days}', keep) end;
  return new;
end;
$$;
revoke all on function private.batch_times_before_keep() from public, anon, authenticated;
create trigger batch_times_before_keep before update of start_time, end_time, day_times, days on public.batch
  for each row execute function private.batch_times_before_keep();

-- ── Every week ───────────────────────────────────────────────────────────────────────────────────────────────────────
-- From next Monday. p_day null = every class day gets this time; 1–7 = only that weekday (a batch with different times).
-- One-day changes that are already set stay; those that now say the usual time go away.
create function public.batch_time_weekly(p_batch uuid, p_day integer, p_start text, p_end text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  today date := private.india_today();
  mon date := private.india_today() + (8 - extract(isodow from private.india_today())::int);
  was jsonb;   -- this week, per weekday, as it stands now
  soon jsonb;  -- from Monday, as it stands now
  want jsonb;
  base jsonb;
  own jsonb;
  waits jsonb;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if coalesce(p_start, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(p_end, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if p_day is not null and not (p_day = any(x.days)) then raise exception 'not a class day' using errcode = '22023'; end if;

  select jsonb_object_agg(d::text, jsonb_build_array(private.usual_start(x.id, mon - 8 + d), private.usual_end(x.id, mon - 8 + d))),
         jsonb_object_agg(d::text, jsonb_build_array(private.usual_start(x.id, mon - 1 + d), private.usual_end(x.id, mon - 1 + d))),
         jsonb_object_agg(d::text, case when p_day is null or d = p_day then jsonb_build_array(p_start, p_end)
                                        else jsonb_build_array(private.usual_start(x.id, mon - 1 + d), private.usual_end(x.id, mon - 1 + d)) end)
    into was, soon, want from unnest(x.days) d;
  if want = soon then return jsonb_build_object('ok', false, 'problem', 'same'); end if;

  select want -> (min(d)::text) into base from unnest(x.days) d;
  select jsonb_object_agg(e.key, e.value) into own from jsonb_each(want) e where e.value <> base;
  select jsonb_object_agg(e.key, e.value) into waits from jsonb_each(was) e where e.value <> want -> e.key;
  update public.batch set start_time = base ->> 0, end_time = base ->> 1, day_times = own where id = x.id;
  update public.batch set times_before = case when waits is null then null else jsonb_build_object('until', mon, 'days', waits) end where id = x.id;

  delete from public.batch_time_change t
   where t.batch_id = x.id and t.session_date >= mon
     and t.start_time = private.usual_start(x.id, t.session_date) and t.end_time = private.usual_end(x.id, t.session_date);
  perform private.audit_count((select auth.uid()), 'batch.time_weekly', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'from', mon, 'start', p_start, 'end', p_end,
    -- Dates that keep a time of their own: the screen names them.
    'kept', coalesce((select jsonb_agg(jsonb_build_object('date', t.session_date, 'start', t.start_time, 'end', t.end_time) order by t.session_date)
                        from public.batch_time_change t
                       where t.batch_id = x.id and t.session_date >= today
                         and (p_day is null or extract(isodow from t.session_date)::int = p_day)), '[]'::jsonb));
end;
$$;
revoke all on function public.batch_time_weekly(uuid, integer, text, text) from public, anon;
grant execute on function public.batch_time_weekly(uuid, integer, text, text) to authenticated;

-- ── What a message reached ───────────────────────────────────────────────────────────────────────────────────────────
-- Only the host who sent it, only for a page that is still theirs, for 90 days (as the WhatsApp links).
create function public.message_sent(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  m public.host_message;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select h.* into m from public.host_message h join public.business b on b.id = h.business_id
   where h.id = p_id and h.created_by = uid and b.owner_id = uid and h.created_at > now() - interval '90 days';
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'id', m.id, 'page', m.business_id, 'batch', m.batch_id, 'kind', m.kind, 'body', m.body, 'at', m.created_at,
    'app', (select count(distinct t.parent_profile_id)::int from public.host_message_to t where t.message_id = m.id),
    'whatsapp', coalesce((select jsonb_agg(q.w order by q.w ->> 'parent', q.w ->> 'child') from (
       select distinct on (s.parent_phone)
              jsonb_build_object('e', t.enrollment_id, 'parent', nullif(split_part(btrim(coalesce(s.parent_name, '')), ' ', 1), ''),
                                 'child', s.child_first_name, 'tail', right(s.parent_phone, 4),
                                 'tapped', exists (select 1 from public.host_message_to t2
                                                     join public.enrollment e2 on e2.id = t2.enrollment_id
                                                     join public.student s2 on s2.id = e2.student_id
                                                    where t2.message_id = m.id and s2.parent_phone = s.parent_phone and t2.whatsapp_tapped_at is not null)) as w
         from public.host_message_to t
         join public.enrollment e on e.id = t.enrollment_id
         join public.student s on s.id = e.student_id and s.purged_at is null
        where t.message_id = m.id and t.parent_profile_id is null and s.parent_phone is not null
          and not exists (select 1 from public.host_message_to o
                            join public.enrollment oe on oe.id = o.enrollment_id
                            join public.student os on os.id = oe.student_id
                           where o.message_id = m.id and o.parent_profile_id is not null and os.parent_phone = s.parent_phone)
        order by s.parent_phone, s.child_first_name, t.enrollment_id) q), '[]'::jsonb));
end;
$$;
revoke all on function public.message_sent(uuid) from public, anon;
grant execute on function public.message_sent(uuid) to authenticated;

-- ★8 "Last time": the newest message in the host's own words to a whole batch, per batch of this page (batch null = all
-- batches of the page). Never a note to one parent, never another host's, never another page's.
create function public.message_last(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  b public.business := private.my_class_business(p_business);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('batch', q.batch_id, 'body', q.body, 'at', q.created_at)) from (
      select distinct on (m.batch_id) m.batch_id, m.body, m.created_at
        from public.host_message m
       where m.business_id = b.id and m.created_by = (select auth.uid()) and m.own_to_all is true
         and m.created_at > now() - interval '90 days'
       order by m.batch_id, m.created_at desc) q), '[]'::jsonb);
end;
$$;
revoke all on function public.message_last(uuid) from public, anon;
grant execute on function public.message_last(uuid) to authenticated;

-- ── Change the class and tell its parents, in one step ───────────────────────────────────────────────────────────────
-- p_key    made once per opened screen. The message gets it as its id: the same key again gives the same answer back.
-- p_do     null = only a message. Else one of
--          {"op":"cancel","date"} {"op":"on","date"} {"op":"time","date","start","end"} {"op":"back","date"}
--          {"op":"weekly","day"?,"start","end"} {"op":"holiday","from","to"} {"op":"extra","date","start","end","slot"?}
--          {"op":"extra_off","id"} {"op":"slot_off","id"}
-- p_who    null = the whole batch (p_batch null = all batches of this page). For a second class it is also who comes.
-- p_own    the host's own words (only then may "Last time" offer it again).
-- Saved but not told: 'nobody' (no students) or 'busy' (20 messages today). Then no parent got an alert.
create function public.class_tell(p_key uuid, p_business uuid, p_batch uuid, p_who uuid[], p_kind text, p_body text, p_do jsonb default null, p_own boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b public.business := private.my_class_business(p_business);
  uid uuid := (select auth.uid());
  words text := btrim(coalesce(p_body, ''));
  op text := p_do ->> 'op';
  did jsonb := '{}'::jsonb;
  who uuid[] := p_who;
  nall int;
begin
  if p_key is null then raise exception 'no key' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('class_tell:' || p_key::text, 0));
  if exists (select 1 from public.host_message m where m.id = p_key) then
    if not exists (select 1 from public.host_message m where m.id = p_key and m.created_by = uid and m.business_id = b.id) then
      raise exception 'not yours' using errcode = '42501';
    end if;
    return jsonb_build_object('ok', true, 'sent', true, 'again', true, 'id', p_key);
  end if;

  if b.closed_at is not null then raise exception 'page closed' using errcode = '55000'; end if;
  if p_kind is null or p_kind not in ('cancel', 'time', 'holiday', 'custom') then raise exception 'bad kind' using errcode = '22023'; end if;
  if length(words) < 1 or length(words) > 500 then raise exception 'bad text' using errcode = '22023'; end if;
  if p_batch is null and (who is not null or (op is not null and op <> 'holiday')) then raise exception 'pick a class' using errcode = '22023'; end if;
  if who is not null and (cardinality(who) = 0 or cardinality(who) > 200) then raise exception 'pick who' using errcode = '22023'; end if;
  -- The batch must be one of THIS page, also when the host has another page.
  if p_batch is not null and not exists (select 1 from public.batch x where x.id = p_batch and x.business_id = b.id and x.active) then
    raise exception 'not yours' using errcode = '42501';
  end if;

  if op is null then null;
  elsif op = 'cancel' then did := public.batch_cancel_set(p_batch, (p_do ->> 'date')::date);
  elsif op = 'on' then perform public.batch_cancel_remove(p_batch, (p_do ->> 'date')::date);
  elsif op = 'time' then did := public.batch_time_change_set(p_batch, (p_do ->> 'date')::date, p_do ->> 'start', p_do ->> 'end');
  elsif op = 'back' then perform public.batch_time_change_remove(p_batch, (p_do ->> 'date')::date);
  elsif op = 'weekly' then
    did := public.batch_time_weekly(p_batch, (p_do ->> 'day')::int, p_do ->> 'start', p_do ->> 'end');
    if not (did ->> 'ok')::boolean then return did; end if;
  elsif op = 'holiday' then did := public.batch_holiday_set(b.id, p_batch, (p_do ->> 'from')::date, (p_do ->> 'to')::date);
  elsif op = 'extra' and coalesce((p_do ->> 'slot')::boolean, false) then
    did := public.host_extra_slot_create(p_batch, (p_do ->> 'date')::date, p_do ->> 'start', p_do ->> 'end', who);
  elsif op = 'extra' then
    if who is not null then raise exception 'whole batch only' using errcode = '22023'; end if;
    did := public.host_extra_session_create(p_batch, (p_do ->> 'date')::date, p_do ->> 'start', p_do ->> 'end');
  elsif op = 'extra_off' then
    if not exists (select 1 from public.batch_extra_session s where s.id = (p_do ->> 'id')::uuid and s.batch_id = p_batch) then
      raise exception 'not yours' using errcode = '42501';
    end if;
    did := public.host_extra_session_remove((p_do ->> 'id')::uuid);
  elsif op = 'slot_off' then
    if not exists (select 1 from public.batch_extra_slot s where s.id = (p_do ->> 'id')::uuid and s.batch_id = p_batch) then
      raise exception 'not yours' using errcode = '42501';
    end if;
    did := public.host_extra_slot_remove((p_do ->> 'id')::uuid);
    -- A class for chosen students: only their parents hear that it is off.
    if jsonb_typeof(did -> 'to') = 'array' then
      select coalesce(array_agg(v::uuid), '{}') into who from jsonb_array_elements_text(did -> 'to') v;
    end if;
  else raise exception 'bad step' using errcode = '22023';
  end if;
  did := did - 'id';

  create temp table tell_to (enrollment_id uuid, parent uuid) on commit drop;
  insert into tell_to
  select e.id, case when s.parent_profile_id is not null and s.consent_state = 'parent_confirmed' then s.parent_profile_id end
    from public.batch x
    join public.enrollment e on e.batch_id = x.id and e.status in ('trial', 'active')
    join public.student s on s.id = e.student_id and s.purged_at is null
   where x.business_id = b.id and x.active
     and (p_batch is null or x.id = p_batch)
     and (who is null or e.id = any(who));
  get diagnostics nall = row_count;
  if nall = 0 then
    drop table tell_to;
    if op is null then raise exception 'nobody to send to' using errcode = '22023'; end if;
    return did || jsonb_build_object('ok', true, 'sent', false, 'why', 'nobody');
  end if;
  if not public.rate_limit_hit('message_send', md5(uid::text), 20, 86400) then
    drop table tell_to;
    if op is null then raise exception 'too many today' using errcode = '54000'; end if;
    return did || jsonb_build_object('ok', true, 'sent', false, 'why', 'busy');
  end if;

  insert into public.host_message (id, business_id, batch_id, kind, body, created_by, own_to_all)
  values (p_key, b.id, p_batch, p_kind, words, uid, op is null and p_kind = 'custom' and p_who is null and coalesce(p_own, false));
  insert into public.host_message_to (message_id, enrollment_id, parent_profile_id)
  select p_key, t.enrollment_id, t.parent from tell_to t;
  drop table tell_to;
  perform private.audit_count(uid, 'message.sent', 'business:' || b.id::text, nall);
  perform private.count_event('message_sent');
  return did || jsonb_build_object('ok', true, 'sent', true, 'again', false, 'id', p_key);
end;
$$;
revoke all on function public.class_tell(uuid, uuid, uuid, uuid[], text, text, jsonb, boolean) from public, anon;
grant execute on function public.class_tell(uuid, uuid, uuid, uuid[], text, text, jsonb, boolean) to authenticated;

-- ── "From Mon, 28 Dec" beside a weekly time that hasn't started yet ──────────────────────────────────────────────────
-- For a parent's own classes: {enrollment: Monday}. my_classes itself can't get a column (its answer would change shape).
create function public.my_times_from()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.id, private.times_from(x.times_before)), '{}'::jsonb)
    from public.student s
    join public.enrollment e on e.student_id = s.id and e.status <> 'left'
    join public.batch x on x.id = e.batch_id
   where s.parent_profile_id = (select auth.uid()) and s.purged_at is null and private.times_from(x.times_before) is not null
$$;
revoke all on function public.my_times_from() from public, anon;
grant execute on function public.my_times_from() to authenticated;

-- The four below are the versions in use until now with one more key: new_from.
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
               'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times, 'new_from', private.times_from(x.times_before),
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

CREATE OR REPLACE FUNCTION public.waitlist_info(p_batch uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('code', b.page_code, 'page', b.name, 'batch', x.name, 'age_band', x.age_band, 'age_band_to', x.age_band_to,
           'days', x.days, 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times, 'new_from', private.times_from(x.times_before),
           'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
           'own', b.owner_id = (select auth.uid()),
           'state', case when not private.scheduling_on(b.owner_id) then 'off' when private.batch_full(x.id) then 'open' else 'seat' end)
    from public.batch x join public.business b on b.id = x.business_id
   where x.id = p_batch and x.active and b.status = 'live' and b.type = 'class' and b.owner_id is not null
$function$;

CREATE OR REPLACE FUNCTION public.my_attendance(p_enrollment uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c record;
  x public.batch;
  b public.business;
  today date := private.india_today();
begin
  select * into c from private.my_child(p_enrollment);
  select * into x from public.batch bt where bt.id = c.batch_id;
  select * into b from public.business bz where bz.id = c.business_id;
  return jsonb_build_object(
    'batch', jsonb_build_object('name', x.name, 'days', to_jsonb(x.days),
                               'start', private.batch_start_on(x.id, today), 'end', private.batch_end_on(x.id, today),
                               'base_start', x.start_time, 'base_end', x.end_time, 'day_times', x.day_times, 'new_from', private.times_from(x.times_before)),
    -- S6d: one-date time changes from today for two weeks (the parent's class screen lists them).
    'changes', coalesce((select jsonb_agg(jsonb_build_object('date', t.session_date, 'start', t.start_time, 'end', t.end_time,
                                                             'usual_start', private.usual_start(x.id, t.session_date),
                                                             'usual_end', private.usual_end(x.id, t.session_date))
                                          order by t.session_date)
                           from public.batch_time_change t
                          where t.batch_id = x.id and t.session_date between today and today + 14), '[]'::jsonb),
    -- S8: cancelled dates from today for two weeks ("Cancelled · Sat 12 Dec"), and whether today is one.
    'cancels', coalesce((select jsonb_agg(k.session_date order by k.session_date)
                           from public.batch_cancel k
                          where k.batch_id = x.id and k.session_date between today and today + 14), '[]'::jsonb),
    'cancelled_today', private.is_cancelled(x.id, today),
    -- S10b: one-off extra classes from today for two weeks ("Extra class · Sat 14 Dec, 5–6 PM"), and whether today is one.
    'extras', coalesce((select jsonb_agg(jsonb_build_object('date', xs.session_date, 'start', xs.start_time, 'end', xs.end_time)
                                         order by xs.session_date)
                          from public.batch_extra_session xs
                         where xs.batch_id = x.id and xs.session_date between today and today + 14), '[]'::jsonb),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('date', k.session_date, 'start', k.start_time, 'end', k.end_time,
                                                           'n', private.slot_nth(k.id, c.enrollment_id)) order by k.session_date, k.start_time)
                         from public.batch_extra_slot k
                        where k.batch_id = x.id and k.session_date between today and today + 14
                          and private.in_slot(k.id, c.enrollment_id)), '[]'::jsonb),
    'extra_today', private.is_extra(x.id, today),
    'business', b.name,
    'page_code', case when b.status = 'live' then b.page_code end,
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'parent_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = (select auth.uid())),
    'child', (select s.child_first_name from public.student s where s.id = c.student_id),
    'days', to_jsonb(private.days_on(c.enrollment_id, today)),
    'joined_on', c.joined_on,
    'today', today,
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'from', n.date_from, 'to', n.date_to,
                                          'reason', n.reason, 'seen', n.seen_at is not null)
             order by n.date_from, n.kind)
        from public.attendance_notice n
       where n.enrollment_id = c.enrollment_id and n.cancelled_at is null and n.date_to >= today), '[]'::jsonb),
    'rows', coalesce((
      select jsonb_agg(r.j order by r.day desc, r.start desc nulls last) from (
        select d.day, null::text as start,
               jsonb_build_object('date', d.day, 'id', a.id, 'status', a.status, 'reason', a.absent_reason,
                                  'reason_by', a.reason_by, 'makeup', coalesce(a.is_makeup, false), 'leave', lv.on_leave)
               || case when tw.two then jsonb_build_object('start', private.batch_start_on(x.id, d.day), 'end', private.batch_end_on(x.id, d.day)) else '{}'::jsonb end as j
          from generate_series(today - 89, today, interval '1 day') g(dt)
         cross join lateral (select g.dt::date as day) d
         cross join lateral (select exists (select 1 from public.attendance_notice n
                                             where n.enrollment_id = c.enrollment_id and n.kind = 'leave'
                                               and n.cancelled_at is null and d.day between n.date_from and n.date_to) as on_leave) lv
         -- Two classes that day for this child: both lines carry their time.
         cross join lateral (select exists (select 1 from public.batch_extra_slot k where k.batch_id = x.id and k.session_date = d.day
                                               and private.in_slot(k.id, c.enrollment_id)) as two) tw
          left join public.attendance a on a.enrollment_id = c.enrollment_id and a.session_date = d.day
         where (a.is_makeup is true) or private.on_their_day(c.enrollment_id, d.day)
        union all
        select k.session_date, k.start_time,
               jsonb_build_object('date', k.session_date, 'id', a.id, 'status', a.status, 'reason', a.absent_reason,
                                  'reason_by', a.reason_by, 'makeup', false, 'start', k.start_time, 'end', k.end_time, 'slot', k.id,
                                  'n', private.slot_nth(k.id, c.enrollment_id),
                                  'leave', exists (select 1 from public.attendance_notice n
                                                    where n.enrollment_id = c.enrollment_id and n.kind = 'leave'
                                                      and n.cancelled_at is null and k.session_date between n.date_from and n.date_to))
          from public.batch_extra_slot k
          left join public.attendance_extra a on a.slot_id = k.id and a.enrollment_id = c.enrollment_id
         where k.batch_id = x.id and k.session_date between today - 89 and today
           and (a.id is not null or private.in_slot(k.id, c.enrollment_id))) r), '[]'::jsonb),
    'makeups_month', (select count(*)::int from public.attendance a
                       where a.enrollment_id = c.enrollment_id and a.is_makeup
                         and a.session_date >= date_trunc('month', today)::date and a.session_date <= today));
end;
$function$;

CREATE OR REPLACE FUNCTION public.attendance_batches(p_business uuid, p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b public.business := private.my_class_business(p_business);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', x.id, 'name', x.name, 'days', to_jsonb(x.days), 'start', private.batch_start_on(x.id, p_date), 'end', private.batch_end_on(x.id, p_date),
             'changed', exists (select 1 from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date), 'day_times', x.day_times, 'base_start', x.start_time, 'base_end', x.end_time, 'new_from', private.times_from(x.times_before),
             'on_day', extract(isodow from p_date)::int = any(x.days) or private.is_extra(x.id, p_date),
             'cancelled', private.is_cancelled(x.id, p_date),
             'extra', private.is_extra(x.id, p_date),
             'slots', coalesce((
               select jsonb_agg(jsonb_build_object('id', k.id, 'start', k.start_time, 'end', k.end_time, 'n', private.slot_nth(k.id), 'picked', k.picked_only,
                                                   'expected', q.expected, 'present', q.present, 'absent', q.absent) order by k.start_time)
                 from public.batch_extra_slot k
                cross join lateral (
                  select count(*)::int as expected,
                         count(*) filter (where ax.status = 'present')::int as present,
                         count(*) filter (where ax.status = 'absent')::int as absent
                    from private.slot_students(k.id) ss
                    left join public.attendance_extra ax on ax.slot_id = k.id and ax.enrollment_id = ss.enrollment_id) q
                where k.batch_id = x.id and k.session_date = p_date), '[]'::jsonb),
             'expected', c.expected, 'present', c.present, 'absent', c.absent)
           order by private.batch_start_on(x.id, p_date), x.name)
      from public.batch x
     cross join lateral (
       select count(*)::int as expected,
              count(*) filter (where a.status = 'present')::int as present,
              count(*) filter (where a.status = 'absent')::int as absent
         from private.day_students(x.id, p_date) ds
         left join public.attendance a on a.enrollment_id = ds.enrollment_id and a.session_date = p_date) c
     where x.business_id = b.id and x.active), '[]'::jsonb);
end;
$function$;
