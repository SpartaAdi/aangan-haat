-- S-AUDIT 2a · Page status rules. Additive: 3 nullable columns, new functions, replaced functions (same arguments).
-- A pause by Aangan stays with the page until an admin lifts it, whatever else happens to the page or the account.

-- ---------- 1. What the page remembers ----------
alter table public.business
  add column stop_reason text check (stop_reason in ('photos', 'wrong_details', 'food_rules', 'child_safety', 'complaint', 'host_asked', 'other')),
  add column stop_note text check (char_length(btrim(stop_note)) between 1 and 300),
  add column stop_at timestamptz;
alter table public.business add constraint stop_has_date check ((stop_reason is null) = (stop_at is null) and (stop_note is null or stop_reason is not null));
alter table public.business add constraint live_has_no_stop check (status <> 'live' or stop_reason is null);
comment on column public.business.stop_reason is 'S-AUDIT 2a: a pause by Aangan that outlives the page being closed or unpublished. Set = the host can''t publish; only admin_page_status(resume) clears it.';
grant select (stop_reason) on public.business to authenticated; -- RLS: her own pages only

-- One change of a host's pages or account at a time (publish, open again, delete my account).
create function private.host_status_lock(p_host uuid) returns void
language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('host_status:' || p_host::text, 0));
$$;
revoke execute on function private.host_status_lock(uuid) from public, anon, authenticated, service_role;

-- Why this host can't publish or open a page now: 'leaving' (account waiting to be deleted), 'stopped' (child safety), or null.
create function private.host_blocked(p_host uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.account_deletion d where d.profile_id = p_host and d.cancelled_at is null) then 'leaving'
    when exists (select 1 from public.business b where b.owner_id = p_host
                   and (b.stop_reason = 'child_safety' or (b.status = 'paused' and b.status_reason = 'child_safety'))) then 'stopped'
  end;
$$;
revoke execute on function private.host_blocked(uuid) from public, anon, authenticated, service_role;

-- ---------- 2. The host's own actions ----------
create or replace function private.page_close_for_delete(p_business uuid, p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.enrollment e set status = 'left', left_on = private.india_today()
    from public.batch bt
   where bt.id = e.batch_id and bt.business_id = p_business and bt.active and e.status <> 'left';
  update public.batch set active = false, archived_at = now() where business_id = p_business and active;
  update public.roster_invite k set revoked_at = now()
    from public.student s
   where s.id = k.student_id and s.business_id = p_business and k.used_at is null and k.revoked_at is null;
  update public.business
     set status = 'draft', status_at = now(), closed_at = coalesce(closed_at, now()),
         -- A paused page keeps its pause.
         stop_reason = case when status = 'paused' then status_reason else stop_reason end,
         stop_note = case when status = 'paused' then status_note else stop_note end,
         stop_at = case when status = 'paused' then coalesce(status_at, now()) else stop_at end
   where id = p_business;
  perform private.audit_count(p_actor, 'page.closed_for_delete', 'business:' || p_business::text, 1);
end;
$$;

create or replace function public.business_reopen(p_business uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  perform private.host_status_lock(uid);
  select x.* into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if b.closed_at is null then raise exception 'not closed' using errcode = '55000'; end if;
  if private.host_blocked(uid) = 'leaving' then raise exception 'account is waiting to be deleted' using errcode = '55000', hint = 'leaving'; end if;
  if (select count(*) from public.business x where x.owner_id = uid and x.closed_at is null) >= 3 then
    raise exception 'page limit' using errcode = 'P0005';
  end if;
  -- With a stop it comes back paused, for the same reason; else a draft, as before.
  update public.business
     set closed_at = null,
         status = case when stop_reason is not null then 'paused' else status end,
         status_reason = coalesce(stop_reason, status_reason),
         status_note = case when stop_reason is not null then stop_note else status_note end,
         status_at = case when stop_reason is not null then now() else status_at end
   where id = b.id;
  perform private.audit_user(uid, 'page.reopened', 'business:' || b.id::text);
end;
$$;

create or replace function public.business_publish(p_business uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  why text;
begin
  if uid is null then raise exception 'not your page' using errcode = '42501'; end if;
  perform private.host_status_lock(uid);
  select * into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.status = 'live' then return; end if;
  if b.status = 'paused' then raise exception 'paused by Aangan' using errcode = '55000'; end if;
  if b.closed_at is not null then raise exception 'closed' using errcode = '55000'; end if;
  why := coalesce(private.host_blocked(uid), case when b.stop_reason is not null then 'stopped' end);
  if why is not null then raise exception 'not now' using errcode = '55000', hint = why; end if;
  if not exists (
    select 1 from public.host_agreement_acceptance a
     where a.profile_id = uid and a.version = private.host_agreement_version()
  ) then
    raise exception 'Host Agreement not accepted' using errcode = 'P0H01';
  end if;
  if not (private.checklist(b) ->> 'can_publish')::boolean then
    raise exception 'checklist not done' using errcode = '23514';
  end if;
  update public.business
     set status = 'live', published_at = now(), status_reason = null, status_note = null, status_at = now()
   where id = b.id;
  perform private.audit_user(uid, 'page.published', 'business:' || b.id::text);
  perform private.count_event('page_published');
end;
$$;

create or replace function public.account_delete_request() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  due timestamptz := now() + interval '7 days';
  b record;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  -- An admin account owns concierge imports and drafts (no ON DELETE on those links): another admin removes the
  -- admin role first.
  if exists (select 1 from public.profile p where p.id = uid and 'admin' = any (p.roles)) then
    raise exception 'admin account' using errcode = '55000';
  end if;
  perform private.host_status_lock(uid);
  insert into public.account_deletion (profile_id, requested_at, due_at) values (uid, now(), due)
    on conflict (profile_id) do update set requested_at = now(), due_at = excluded.due_at, cancelled_at = null where public.account_deletion.started_at is null;
  for b in select x.id from public.business x where x.owner_id = uid and (x.closed_at is null or x.status <> 'draft') loop
    perform private.page_close_for_delete(b.id, uid);
  end loop;
  -- S13d1: their answers go at once and free the seats; a host's events go with everyone's answers to them.
  delete from public.event_rsvp r where r.profile_id = uid;
  delete from public.event e using public.business x where x.id = e.business_id and x.owner_id = uid;
  perform private.audit_user(uid, 'account.delete_requested', 'profile:' || uid::text);
  perform private.count_event('account_delete_requested');
  return due;
end;
$$;

-- Events (S13d1, S13d2): the same function, one line more.
create or replace function public.host_event_save(p_business uuid, p_event uuid, p jsonb)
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
  -- S-AUDIT 2a: while Aangan checks a page of this host for child safety, their events stay as they are (Cancel still works).
  if private.host_blocked(uid) = 'stopped' then return jsonb_build_object('ok', false, 'problem', 'held'); end if;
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
$function$
;

-- ---------- 3. The admin's actions ----------
create or replace function public.admin_page_status(p_business uuid, p_action text, p_reason text default null, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  target text := 'business:' || p_business::text;
  note text := nullif(btrim(coalesce(p_note, '')), '');
  child boolean;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_action not in ('pause', 'resume', 'unpublish') then raise exception 'bad action' using errcode = '22023'; end if;
  if p_action <> 'resume' and p_reason is null then raise exception 'reason needed' using errcode = '22023'; end if;
  select * into b from public.business x where x.id = p_business for update;
  if not found or b.owner_id is null then raise exception 'no such page' using errcode = 'P0002'; end if;
  if p_action = 'pause' then
    if b.status <> 'live' then raise exception 'not live' using errcode = 'P0002'; end if;
    update public.business set status = 'paused', status_reason = p_reason, status_note = note, status_at = now() where id = b.id;
    perform private.audit(uid, 'page.paused', target, p_reason);
    perform private.count_event('page_paused');
  elsif p_action = 'resume' then
    if b.status <> 'paused' and b.stop_reason is null then raise exception 'not paused' using errcode = 'P0002'; end if;
    -- A page that was closed or unpublished in between goes back to draft: the host publishes it again (the checklist
    -- applies). live_has_basics still applies to the rest: a page that lost its basics can't be resumed, only unpublished.
    update public.business
       set status = case when stop_reason is null then 'live' else 'draft' end,
           status_reason = null, status_note = null, status_at = now(), stop_reason = null, stop_note = null, stop_at = null
     where id = b.id;
    perform private.audit(uid, 'page.resumed', target);
  else
    if b.status not in ('live', 'paused') then raise exception 'not published' using errcode = 'P0002'; end if;
    -- Child safety: it stays off until an admin lifts it, whatever reason is picked here.
    child := p_reason = 'child_safety' or b.stop_reason = 'child_safety' or (b.status = 'paused' and b.status_reason = 'child_safety');
    update public.business
       set status = 'draft', status_reason = p_reason, status_note = note, status_at = now(),
           stop_reason = case when child then 'child_safety' end, stop_note = case when child then note end, stop_at = case when child then now() end
     where id = b.id;
    perform private.audit(uid, 'page.unpublished', target, p_reason);
    perform private.count_event('page_unpublished');
  end if;
end;
$$;

-- "Keep paused" on a page its host has hidden or closed keeps it off too.
create or replace function public.admin_page_report_decide(p_report uuid, p_action text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  r public.page_report;
  st text;
  why text;
  n int;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if coalesce(p_action, '') not in ('resume', 'keep', 'unpublish', 'no_action') then raise exception 'bad action' using errcode = '22023'; end if;
  select * into r from public.page_report x where x.id = p_report and x.status = 'open' for update;
  if not found then raise exception 'no open report' using errcode = 'P0002'; end if;
  select b.status into st from public.business b where b.id = r.business_id for update;
  why := case r.reason when 'child_safety' then 'child_safety' when 'food_safety' then 'food_rules' when 'misleading' then 'wrong_details' else 'other' end;
  if p_action = 'resume' then
    if st is distinct from 'paused' then raise exception 'not paused' using errcode = 'P0002'; end if;
    perform public.admin_page_status(r.business_id, 'resume');
  elsif p_action = 'keep' then
    if st = 'live' then
      perform public.admin_page_status(r.business_id, 'pause', why);
    elsif st = 'draft' then
      update public.business x set stop_reason = why, stop_note = null, stop_at = now(), status_reason = why, status_note = null
       where x.id = r.business_id and x.stop_reason is distinct from 'child_safety';
      perform private.audit(uid, 'page.paused', 'business:' || r.business_id::text, why);
    elsif st = 'paused' and why = 'child_safety' then
      -- Paused for something else already: the weightier reason takes over.
      update public.business x set status_reason = why, status_note = null, status_at = now()
       where x.id = r.business_id and x.status_reason is distinct from why;
      if found then perform private.audit(uid, 'page.paused', 'business:' || r.business_id::text, why); end if;
    end if;
  elsif p_action = 'unpublish' then
    if st in ('live', 'paused') then perform public.admin_page_status(r.business_id, 'unpublish', why);
    elsif st = 'draft' and why = 'child_safety' then
      update public.business x set stop_reason = why, stop_note = null, stop_at = now(), status_reason = why, status_note = null
       where x.id = r.business_id and x.stop_reason is distinct from why;
      if found then perform private.audit(uid, 'page.unpublished', 'business:' || r.business_id::text, why); end if;
    end if;
  end if;
  update public.page_report x
     set status = 'closed', closed_at = now(), closed_by = uid,
         outcome = case p_action when 'resume' then 'resumed' when 'keep' then 'kept_paused' when 'unpublish' then 'unpublished' else 'no_action' end
   where x.status = 'open' and (x.id = r.id or (r.business_id is not null and x.business_id = r.business_id));
  get diagnostics n = row_count;
  perform private.audit(uid, 'page_report.closed', 'page_report:' || r.id::text, p_action);
  return n;
end;
$$;

-- Admin → Pages: which pages carry a stop, are closed, or belong to an account waiting to be deleted.
create function public.admin_page_flags()
returns table (business_id uuid, stop_reason text, stop_note text, closed_at timestamptz, leaving_on timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select b.id, b.stop_reason, b.stop_note, b.closed_at, d.due_at
      from public.business b
      left join public.account_deletion d on d.profile_id = b.owner_id and d.cancelled_at is null
     where b.owner_id is not null and (b.stop_reason is not null or b.closed_at is not null or d.profile_id is not null);
end;
$$;
revoke execute on function public.admin_page_flags() from public, anon;
grant execute on function public.admin_page_flags() to authenticated;

-- ---------- 4. The nightly clean-up ----------
-- Everything that hangs on a page is about the page itself, or about other people. A new table goes in one of these.
create function private.page_own_tables() returns text[]
language sql immutable set search_path = '' as $$
  select array['batch', 'business_photo', 'catalog_item', 'claim_token', 'class_day', 'draft_contact', 'event', 'food_declaration', 'fssai_check',
               'help_request', 'menu_drop', 'menu_item', 'page_open_count', 'page_report', 'page_stars_hidden', 'tiffin_plan'];
$$;
create function private.page_people_tables() returns text[]
language sql immutable set search_path = '' as $$
  select array['attendance_notice', 'due', 'host_message', 'trial_request', 'waitlist_entry', 'food_order', 'catalog_job', 'tiffin_due', 'tiffin_notice',
               'tiffin_subscriber', 'kitchen_follow', 'saved_listing', 'page_rating', 'page_recommendation', 'student'];
$$;
revoke execute on function private.page_own_tables(), private.page_people_tables() from public, anon, authenticated, service_role;

create or replace function public.system_delete_closed_pages() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  d record;
  tbl text;
  n int := 0;
begin
  for d in
    select b.id, b.stop_reason from public.business b
     where b.closed_at is not null
       and (b.closed_at at time zone 'Asia/Kolkata')::date < private.india_today() - 90
       and not exists (select 1 from public.student s where s.business_id = b.id and s.purged_at is null)
     order by (b.stop_reason is not null), b.closed_at
     for update of b skip locked
     limit 500
  loop
    if d.stop_reason is not null then
      -- The page itself stays until an admin lifts the stop or the account is deleted; other people's records go now.
      foreach tbl in array private.page_people_tables() loop
        execute format('delete from public.%I where business_id = $1', tbl) using d.id;
      end loop;
      continue;
    end if;
    delete from public.business where id = d.id;
    perform private.audit(null, 'page.closed_deleted', 'business:' || d.id::text);
    perform private.count_event('page_closed_deleted');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------- 5. Admin → Hosts ----------
create or replace function public.admin_host_board()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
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
           -- S-AUDIT 2a: a page that is live or paused is always listed
           and not (b.status = 'draft' and exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null))
      ) q
  );
end;
$$;

-- The Publish screen says why before she taps: null = nothing in the way.
create function public.host_publish_block() returns text
language sql stable security definer set search_path = '' as $$
  select private.host_blocked((select auth.uid()));
$$;
revoke execute on function public.host_publish_block() from public, anon;
grant execute on function public.host_publish_block() to authenticated;
