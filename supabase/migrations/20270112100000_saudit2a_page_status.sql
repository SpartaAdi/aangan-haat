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
    on conflict (profile_id) do update set requested_at = now(), due_at = excluded.due_at, cancelled_at = null;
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
    end if;
  elsif p_action = 'unpublish' then
    if st in ('live', 'paused') then perform public.admin_page_status(r.business_id, 'unpublish', why); end if;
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
