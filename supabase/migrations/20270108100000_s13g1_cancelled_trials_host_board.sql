-- S13g1 · A cancelled class no longer costs the child her free trial, the parent hears about it, and /admin/hosts.
-- ADDITIVE ONLY: 2 new functions, 10 replaced with the same arguments and return type (keys added, none removed).
-- No new table, column, setting or switch. Production's S13f code keeps working on this database until the merge.
--
--   * "Is this day off?" is decided in ONE place: private.trial_day(). Everything below asks it.
--   * An off trial (still 'requested' / 'accepted') doesn't block a new request and doesn't count towards the 3 open
--     ones. Asking again closes it as 'cancelled' in the same transaction; otherwise the nightly job does.
--   * system_push_trial_changes(): server only. Tells the person who asked, once per change, never a child's name, a
--     flat or a number.
--   * admin_host_board(): counts and dates per page, only for a fresh admin session. Never who.

-- ---------------------------------------------------------------------------
-- 1. The day of a trial
-- ---------------------------------------------------------------------------
-- As in S13f, except: a class ended for good is off only for trials that hadn't started by then. Before, ending a class
-- turned every past trial into a cancelled one (and would now have given the child a second free class).
create or replace function private.trial_day(r public.trial_request)
returns table (starts text, ends text, off boolean)
language sql stable security definer set search_path = '' as $$
  select h.starts, h.ends,
         coalesce(x.archived_at < private.class_at(r.slot_date, h.starts), false)
         or (private.is_cancelled(x.id, r.slot_date) and not private.is_extra(x.id, r.slot_date))
    from public.batch x
   cross join lateral (select extract(isodow from r.slot_date)::int = any (x.days) or private.is_extra(x.id, r.slot_date) as meets) k
   cross join lateral (select case when k.meets then private.batch_start_on(x.id, r.slot_date) else r.slot_start end as starts,
                              case when k.meets then private.batch_end_on(x.id, r.slot_date) else r.slot_end end as ends) h
   where x.id = r.batch_id
$$;
revoke execute on function private.trial_day(public.trial_request) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. The person who asked
-- ---------------------------------------------------------------------------
-- As in S13f, plus: a request still waiting follows the class too (off, and the day's own time); no address, note or
-- "Cancel request" on a cancelled day; 'again' = "Ask for another day" can work (the page is live and offers trials).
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
             'state', case when o.off then r.status else private.trial_state(r) end,
             'page', b.name,
             'code', b.page_code,
             'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
             'batch', x.name,
             'date', r.slot_date,
             'start', case when o.open then d.starts else r.slot_start end,
             'end', case when o.open then d.ends else r.slot_end end,
             'off', o.off,
             'again', o.off and b.status = 'live' and b.offers_trial,
             'for_self', r.for_self,
             'child', coalesce(r.child_first_name, (select s.child_first_name from public.student s where s.id = r.child_student_id)),
             'age_band', r.age_band,
             'can_cancel', not o.off and private.trial_state(r) in ('requested', 'accepted') and private.clock() < private.class_at(r.slot_date, r.slot_start),
             'flat', case when private.trial_reveal(r) and not o.off then (select p.flat_no from public.profile p where p.id = b.owner_id) end,
             'note', case when private.trial_reveal(r) and not o.off then b.trial_note end,
             'sort', to_char(r.slot_date, 'YYYY-MM-DD') || r.slot_start || r.created_at::text) as row
      from public.trial_request r
      join public.business b on b.id = r.business_id
      join public.batch x on x.id = r.batch_id
      join lateral private.trial_day(r) d on true
     cross join lateral (select r.status in ('requested', 'accepted') as open, r.status in ('requested', 'accepted') and d.off as off) o
     where (select auth.uid()) is not null and r.requester_id = (select auth.uid())
       and r.slot_date >= private.trial_today() - 30
  ) t
$$;
revoke execute on function public.my_trials() from public, anon;
grant execute on function public.my_trials() to authenticated;

-- As in S10, plus 'off': an accepted trial whose class is cancelled (no address); an accepted one has the day's own
-- time. A request that ran out on a cancelled day isn't listed: "didn't answer in time" would be unfair to the host.
create or replace function public.my_trial_updates()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id,
           'state', private.trial_state(r),
           'off', o.off,
           'at', case when private.trial_state(r) = 'expired' then private.class_at(r.slot_date, r.slot_start) else r.decided_at end,
           'child', case when r.for_self then null else r.child_first_name end,
           'for_self', r.for_self,
           'batch', x.name,
           'page', b.name,
           'code', b.page_code,
           'host', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
           'date', r.slot_date,
           'start', case when r.status = 'accepted' then d.starts else r.slot_start end,
           'end', case when r.status = 'accepted' then d.ends else r.slot_end end,
           'flat', case when private.trial_reveal(r) and not o.off then (select p.flat_no from public.profile p where p.id = b.owner_id) end)
         order by coalesce(r.decided_at, r.created_at) desc), '[]'::jsonb)
    from public.trial_request r
    join public.business b on b.id = r.business_id
    join public.batch x on x.id = r.batch_id
    join lateral private.trial_day(r) d on true
   cross join lateral (select r.status = 'accepted' and d.off as off) o
   where (select auth.uid()) is not null and r.requester_id = (select auth.uid())
     and private.trial_state(r) in ('accepted', 'declined', 'expired')
     and not (r.status = 'requested' and d.off)
     and coalesce(r.decided_at, r.created_at) >= now() - interval '90 days'
$$;
revoke execute on function public.my_trial_updates() from public, anon;
grant execute on function public.my_trial_updates() to authenticated;

-- As in S10, except that a request whose class is off neither blocks this one nor counts as open. It is closed here, in
-- the same transaction, and stays closed even if the host puts that class back on. ('ended' is in the list for a host
-- who tapped "Not this time" on an old screen about a class that never took place.)
create or replace function public.trial_request_create(p_batch uuid, p_date date, p_for_self boolean, p_child text,
                                                       p_band text, p_version text, p_locale text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  x public.batch;
  b public.business;
  slot jsonb;
  cn text := nullif(btrim(coalesce(p_child, '')), '');
  self boolean;
  band text;
  ck text;
  rid uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if private.my_confirmed_phone() is null then return jsonb_build_object('ok', false, 'problem', 'no_phone'); end if;
  select * into x from public.batch where id = p_batch and active;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  select * into b from public.business z
   where z.id = x.business_id and z.status = 'live' and z.owner_id is not null and z.type = 'class' and z.offers_trial;
  if not found then return jsonb_build_object('ok', false, 'problem', 'gone'); end if;
  if b.owner_id = uid then return jsonb_build_object('ok', false, 'problem', 'own'); end if;

  select s into slot from jsonb_array_elements(private.trial_slot_list(x.id)) s where (s ->> 'date')::date = p_date;
  if slot is null then return jsonb_build_object('ok', false, 'problem', 'slot'); end if;

  self := x.age_band = 'adults' or coalesce(p_for_self, false);
  if self then
    cn := null;
    band := 'adults';
    ck := 'self';
  else
    if cn is null or not private.name_ok(cn, 30) or cn ~ '\d' then return jsonb_build_object('ok', false, 'problem', 'child'); end if;
    band := coalesce(p_band, x.age_band);
    if band not in ('2-4', '5-7', '8-10', '11-13') then return jsonb_build_object('ok', false, 'problem', 'band'); end if;
    if not private.child_consent_version_ok(p_version) or coalesce(p_locale, '') not in ('en', 'hi') then
      return jsonb_build_object('ok', false, 'problem', 'consent');
    end if;
    ck := md5(uid::text || ':' || b.id::text || ':' || lower(cn));
  end if;

  perform 1 from public.profile where id = uid for update;  -- one request at a time per person
  if (select count(*) from public.trial_request r
       where r.requester_id = uid and private.trial_state(r) in ('requested', 'accepted')
         and private.clock() < private.class_at(r.slot_date, r.slot_end)
         and not (select d.off from private.trial_day(r) d)) >= 3 then
    return jsonb_build_object('ok', false, 'problem', 'max_open');
  end if;
  if exists (select 1 from public.trial_request r where r.requester_id = uid and r.business_id = b.id and r.child_key = ck
              and (r.status = 'enrolled'
                   or (r.status in ('requested', 'accepted', 'ended') and not (select d.off from private.trial_day(r) d)))) then
    return jsonb_build_object('ok', false, 'problem', 'already');
  end if;
  if exists (select 1 from public.trial_request r where r.requester_id = uid and r.business_id = b.id and r.child_key = ck
              and r.status = 'declined' and r.decided_at > private.clock() - interval '30 days') then
    return jsonb_build_object('ok', false, 'problem', 'declined');
  end if;
  if not public.rate_limit_hit('trial_request', md5(uid::text), 10, 86400) then
    return jsonb_build_object('ok', false, 'problem', 'daily');
  end if;

  update public.trial_request r set status = 'cancelled', decided_at = now(), child_first_name = null
   where r.requester_id = uid and r.business_id = b.id and r.child_key = ck and r.status in ('requested', 'accepted')
     and (select d.off from private.trial_day(r) d);
  insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self,
                                    child_first_name, age_band, child_key)
  values (b.id, x.id, p_date, slot ->> 'start', slot ->> 'end', uid, self, cn, band, ck)
  returning id into rid;
  if not self then perform private.consent_child_log(uid, rid, true, p_version, p_locale); end if;
  perform private.audit_count(uid, 'trial.requested', 'business:' || b.id::text, 1);
  perform private.count_event('trial_requested');
  return jsonb_build_object('ok', true, 'id', rid);
end;
$$;
revoke execute on function public.trial_request_create(uuid, date, boolean, text, text, text, text) from public, anon;
grant execute on function public.trial_request_create(uuid, date, boolean, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. The host
-- ---------------------------------------------------------------------------
-- As in S10d, plus: 'off'; the day's own time; "Enrol?" only for a class that took place, and not before a later start
-- time that day has passed (host_trial_enrol still checks the agreed time). A cancelled one leaves the list the next day.
create or replace function public.host_trial_requests()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(row order by row ->> 'sort'), '[]'::jsonb) from (
    select jsonb_build_object(
             'id', r.id,
             'state', private.trial_state(r),
             'off', d.off,
             'decide', not d.off and private.trial_state(r) = 'accepted' and private.clock() >= private.class_at(r.slot_date, greatest(r.slot_start, d.starts)),
             'page', b.name,
             'batch', x.name,
             'batch_id', x.id,
             'batch_band', x.age_band,
             'batch_band_to', x.age_band_to,
             'date', r.slot_date, 'start', d.starts, 'end', d.ends,
             'for_self', r.for_self,
             'child', r.child_first_name,
             'age_band', r.age_band,
             'parent', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = r.requester_id),
             'sort', (case private.trial_state(r) when 'requested' then '0' else '1' end) || to_char(r.slot_date, 'YYYY-MM-DD') || r.slot_start) as row
      from public.trial_request r
      join public.business b on b.id = r.business_id and b.owner_id = (select auth.uid())
      join public.batch x on x.id = r.batch_id
      join lateral private.trial_day(r) d on true
     where (select auth.uid()) is not null and private.trial_state(r) in ('requested', 'accepted')
       and not (d.off and r.slot_date < private.trial_today())
  ) t
$$;
revoke execute on function public.host_trial_requests() from public, anon;
grant execute on function public.host_trial_requests() to authenticated;

-- As in S10, without the trials of a cancelled day: nothing to answer there.
create or replace function public.host_trial_waiting()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.trial_request r
    join public.business b on b.id = r.business_id and b.owner_id = (select auth.uid())
    join lateral private.trial_day(r) d on true
   where (select auth.uid()) is not null and not d.off
     and (private.trial_state(r) = 'requested'
          or (private.trial_state(r) = 'accepted' and private.clock() >= private.class_at(r.slot_date, greatest(r.slot_start, d.starts))))
$$;
revoke execute on function public.host_trial_waiting() from public, anon;
grant execute on function public.host_trial_waiting() to authenticated;

-- As in S10, plus: nothing to answer on a cancelled day ('gone'). Decline too: it would make the child wait 30 days
-- for a class the host herself cancelled. Accept keeps the day's time as it is now, so the "accepted" alert and any
-- later "new time" alert start from the same time.
create or replace function public.host_trial_decide(p_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request := private.my_trial(p_id);
  d record;
  cap int;
begin
  select y.* into d from private.trial_day(r) y;
  if private.trial_state(r) <> 'requested' or d.off then
    return jsonb_build_object('ok', false, 'problem', 'gone');
  end if;
  if p_accept then
    select capacity into cap from public.batch where id = r.batch_id;
    if private.slot_taken(r.batch_id, r.slot_date) >= cap then return jsonb_build_object('ok', false, 'problem', 'full'); end if;
    update public.trial_request set status = 'accepted', decided_at = now(), slot_start = d.starts, slot_end = d.ends where id = r.id;
  else
    update public.trial_request set status = 'declined', decided_at = now(), child_first_name = null where id = r.id;
  end if;
  perform private.audit_count((select auth.uid()), case when p_accept then 'trial.accepted' else 'trial.declined' end,
                              'business:' || r.business_id::text, 1);
  return jsonb_build_object('ok', true, 'state', case when p_accept then 'accepted' else 'declined' end);
end;
$$;
revoke execute on function public.host_trial_decide(uuid, boolean) from public, anon;
grant execute on function public.host_trial_decide(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. The alert: a trial's day changed (cancelled, holiday, class ended, new time, back on)
-- ---------------------------------------------------------------------------
-- The server calls this a few seconds after the host changed something (the Undo window), and it looks at the day as it
-- is NOW, for every accepted trial still to come on this host's pages. It compares that with what the person was last
-- told, so Undo sends nothing, the same change is never sent twice, and cancel → back on → cancel sends all three.
--   What they were last told = one private.push_log row per trial, 'trialday:<trial>:off' or 'trialday:<trial>:16:30'
--   (none yet = the time the host said yes to). The nightly job deletes rows 3 days old; trials are booked up to 14
--   days ahead, so the row is dated the end of the class day.
-- kind: off · time · back. Never a child's name, a flat, a number or a host's name.
create function public.system_push_trial_changes(p_actor uuid)
returns table (profile_id uuid, trial uuid, kind text, class text, slot_date date, slot_start text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.trial_request;
  d record;
  pre text;
  told text;
  is_now text;
begin
  if p_actor is null then return; end if;
  for r in
    select t.* from public.trial_request t join public.business z on z.id = t.business_id
     where z.owner_id = p_actor and t.status = 'accepted' and t.slot_date >= private.trial_today()
     order by t.id for update of t
  loop
    select y.* into d from private.trial_day(r) y;
    continue when private.clock() >= private.class_at(r.slot_date, greatest(r.slot_end, d.ends));
    -- S13f: a class moved to other weekdays keeps the agreed trial time. Never announce a "new time" on such a day.
    continue when not d.off and not exists (
      select 1 from public.batch x where x.id = r.batch_id
         and (extract(isodow from r.slot_date)::int = any (x.days) or private.is_extra(x.id, r.slot_date)));
    is_now := case when d.off then 'off' else d.starts end;
    pre := 'trialday:' || r.id || ':';
    select substr(l.key, char_length(pre) + 1) into told from private.push_log l where starts_with(l.key, pre) limit 1;
    told := coalesce(told, r.slot_start);
    continue when told = is_now;
    delete from private.push_log l where starts_with(l.key, pre);
    insert into private.push_log (key, created_at) values (pre || is_now, private.class_at(r.slot_date, '23:59'));
    profile_id := r.requester_id;
    trial := r.id;
    kind := case when d.off then 'off' when told = 'off' then 'back' else 'time' end;
    select x.name into class from public.batch x where x.id = r.batch_id;
    slot_date := r.slot_date;
    slot_start := d.starts;
    return next;
  end loop;
end;
$$;
revoke execute on function public.system_push_trial_changes(uuid) from public, anon, authenticated;
grant execute on function public.system_push_trial_changes(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Nightly: as in S10, plus: a trial whose class was off is settled as 'cancelled', not 'expired' / 'ended', so the
--    child can still have a free class. (Cancelled dates are kept 30 days; this settles after 7.)
-- ---------------------------------------------------------------------------
create or replace function public.system_purge_trials()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_off int;
  n_exp int;
  n_end int;
  n_wipe int;
  n_key int;
  n_del int;
begin
  update public.trial_request r set status = 'cancelled', decided_at = now(), child_first_name = null
   where ((r.status = 'requested' and private.clock() >= private.class_at(r.slot_date, r.slot_start))
          or (r.status = 'accepted' and private.trial_today() > r.slot_date + 7))
     and (select d.off from private.trial_day(r) d);
  get diagnostics n_off = row_count;
  update public.trial_request r set status = 'expired', decided_at = private.class_at(r.slot_date, r.slot_start), child_first_name = null
   where r.status = 'requested' and private.clock() >= private.class_at(r.slot_date, r.slot_start);
  get diagnostics n_exp = row_count;
  update public.trial_request r set status = 'ended', decided_at = now(), child_first_name = null
   where r.status = 'accepted' and private.trial_today() > r.slot_date + 7;
  get diagnostics n_end = row_count;
  update public.trial_request r set child_first_name = null
   where r.child_first_name is not null and r.status not in ('requested', 'accepted');
  get diagnostics n_wipe = row_count;
  update public.trial_request r set child_key = null
   where r.child_key is not null and coalesce(r.decided_at, r.created_at) < now() - interval '365 days';
  get diagnostics n_key = row_count;
  delete from public.trial_request r
   where r.status not in ('requested', 'accepted') and r.created_at < now() - interval '400 days';
  get diagnostics n_del = row_count;
  if n_off > 0 then perform private.audit_count(null, 'trial.class_off', null, n_off); end if;
  if n_exp > 0 then perform private.audit_count(null, 'trial.expired', null, n_exp); end if;
  if n_end > 0 then perform private.audit_count(null, 'trial.ended', null, n_end); end if;
  if n_wipe > 0 then perform private.audit_count(null, 'trial.wiped', null, n_wipe); end if;
  return jsonb_build_object('class_off', n_off, 'expired', n_exp, 'ended', n_end, 'wiped', n_wipe, 'keys', n_key, 'deleted', n_del);
end;
$$;
revoke execute on function public.system_purge_trials() from public, anon, authenticated;
grant execute on function public.system_purge_trials() to service_role;

-- ---------------------------------------------------------------------------
-- 6. /admin/hosts
-- ---------------------------------------------------------------------------
-- One row per page that has an owner, isn't closed and whose owner isn't leaving. Counts and dates only: never a child's
-- or parent's name, a number, a flat or a fee. Three flags say who may need a call; the rest are plain facts.
--   trial      = a request she can still answer has waited more than 48 hours, or its class is within 24 hours
--   draft      = started (or claimed) 3 or more days ago and still a draft; not while a food page waits for Aangan's own
--                FSSAI check
--   attendance = a live class page with active students, all of 14 days or more, and nothing marked for 14 days
create function public.admin_host_board()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  at_now timestamptz := private.clock();
  today date := private.trial_today();
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', q.id, 'name', q.name, 'type', q.type, 'tower', q.tower, 'host', q.host, 'status', q.status,
             'students', q.students, 'waiting', q.waiting, 'oldest', q.oldest, 'last_class', q.last_class,
             'has_phone', q.has_phone, 'flags', to_jsonb(q.flags))
           order by cardinality(q.flags) = 0, lower(q.name), q.id), '[]'::jsonb)
      from (
        select b.id, b.name, b.type, w.code as tower, nullif(split_part(btrim(p.full_name), ' ', 1), '') as host, b.status,
               s.n as students, r.n as waiting, r.oldest, c.last_class, p.phone is not null as has_phone,
               array_remove(array[
                 case when r.urgent then 'trial' end,
                 case when b.status = 'draft' and coalesce(b.claimed_at, b.created_at) <= at_now - interval '3 days'
                           and not (b.type = 'food' and b.fssai_status = 'pending') then 'draft' end,
                 case when b.status = 'live' and b.type = 'class' and s.since <= today - 14
                           and coalesce(c.last_class, '-infinity'::date) <= today - 14 then 'attendance' end], null) as flags
          from public.business b
          join public.profile p on p.id = b.owner_id
          left join public.tower w on w.id = b.tower_id
         cross join lateral (
           select count(distinct e.student_id)::int as n,
                  min(greatest(e.joined_on, (e.created_at at time zone 'Asia/Kolkata')::date)) as since
             from public.enrollment e
             join public.batch x on x.id = e.batch_id and x.business_id = b.id and x.active
             join public.student st on st.id = e.student_id and st.purged_at is null
            where e.status = 'active') s
         cross join lateral (
           select count(*)::int as n, min(t.created_at) as oldest,
                  coalesce(bool_or(t.created_at < at_now - interval '48 hours'
                                   or private.class_at(t.slot_date, t.slot_start) <= at_now + interval '24 hours'), false) as urgent
             from public.trial_request t
             join lateral private.trial_day(t) d on true
            where t.business_id = b.id and private.trial_state(t) = 'requested' and not d.off) r
         cross join lateral (select max(k.session_date) as last_class from public.class_day k where k.business_id = b.id) c
         where b.closed_at is null
           and not exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null)
      ) q
  );
end;
$$;
revoke execute on function public.admin_host_board() from public, anon;
grant execute on function public.admin_host_board() to authenticated;

-- As in S3b, plus kind 'host' with its own reason 'host_help': the owner of a page on the board.
create or replace function public.admin_contact_phone(p_kind text, p_id uuid, p_reason text)
returns table (phone text, first_name text, locale text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_reason not in ('claim_link', 'reply_request', 'reply_grievance', 'confirm_claim', 'host_help', 'other')
     or (p_kind = 'host') is distinct from (p_reason = 'host_help') then
    raise exception 'reason needed' using errcode = '22023';
  end if;
  if p_kind = 'business' then
    return query select c.contact_phone, c.contact_name, c.claim_language from public.draft_contact c where c.business_id = p_id and c.contact_phone is not null;
  elsif p_kind = 'help_request' then
    return query select p.phone, split_part(p.full_name, ' ', 1), p.locale from public.help_request h join public.profile p on p.id = h.profile_id where h.id = p_id and p.phone is not null;
  elsif p_kind = 'grievance' then
    return query select p.phone, split_part(p.full_name, ' ', 1), p.locale from public.grievance g join public.profile p on p.id = g.profile_id where g.id = p_id and p.phone is not null;
  elsif p_kind = 'host' then
    return query select p.phone, split_part(btrim(p.full_name), ' ', 1), p.locale from public.business b join public.profile p on p.id = b.owner_id
                  where b.id = p_id and b.closed_at is null and p.phone is not null
                    and not exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null);
  else
    raise exception 'bad kind' using errcode = '22023';
  end if;
  if found then
    perform private.audit(uid, 'contact.phone_opened', p_kind || ':' || p_id::text, p_reason);
  end if;
end;
$$;
revoke execute on function public.admin_contact_phone(text, uuid, text) from public, anon;
grant execute on function public.admin_contact_phone(text, uuid, text) to authenticated;
