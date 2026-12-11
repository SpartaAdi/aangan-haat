-- S7d · Item 1: "Close this page" (Aditya, before M2, 11 Dec 2026).
--   A host can take a page off Aangan for good, even a live one with students, in one step:
--     * business_close(): the page goes back to draft (published_at kept) and gets closed_at; every active batch is
--       archived exactly like batch_archive (trial / active enrolments -> left today, batch inactive); unused
--       invite links are revoked; audit_log gets counts only. Refused while paused by Aangan (same rule as Hide)
--       and when already closed. Parents are NOT messaged by the app (no notification system): the host gets a
--       ready-to-copy WhatsApp note on the confirm screen instead (Locked rule 3).
--     * business_reopen(): clears closed_at only. Batches stay archived; the host makes new ones. Refused when the
--       person already has 3 open pages.
--     * A closed page does not count toward the 3-pages limit, cannot be published (reopen first) and cannot get
--       new batches.
--     * Children's records go through the existing 90-day leaver purge. The nightly job then deletes a closed page
--       for good once it has been closed 90 days and has no student left whose details are still kept
--       (system_delete_closed_pages). Photo files are queued by the S7c business_queue_photo_files trigger; dues,
--       enrolments and the purged stubs cascade with the page.
--   Hosts still cannot DELETE business rows directly (S7c): everything goes through these functions.

alter table public.business add column closed_at timestamptz;
alter table public.business add constraint closed_is_draft check (closed_at is null or status = 'draft');
create index business_closed on public.business (closed_at) where closed_at is not null;

-- ---------------------------------------------------------------------------
-- 1. Three OPEN pages per person. A closed page frees its slot.
-- ---------------------------------------------------------------------------
create or replace function private.page_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.owner_id = (select auth.uid())
     and (select count(*) from public.business b where b.owner_id = new.owner_id and b.closed_at is null) >= 3 then
    raise exception 'page limit' using errcode = 'P0005';
  end if;
  return new;
end;
$$;
revoke execute on function private.page_limit() from public, anon, service_role;

-- ---------------------------------------------------------------------------
-- 2. A closed page gets no new batches (its old ones are archived; roster_add already refuses archived batches).
-- ---------------------------------------------------------------------------
create or replace function private.batch_page_open()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.business b where b.id = new.business_id and b.closed_at is not null) then
    raise exception 'page closed' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke execute on function private.batch_page_open() from public, anon, authenticated, service_role;

create trigger batch_page_open before insert on public.batch
  for each row execute function private.batch_page_open();

-- ---------------------------------------------------------------------------
-- 3. Publishing: refused while closed (reopen first). Otherwise unchanged from S4.
-- ---------------------------------------------------------------------------
create or replace function public.business_publish(p_business uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
begin
  select * into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.status = 'live' then return; end if;
  if b.status = 'paused' then raise exception 'paused by Aangan' using errcode = '55000'; end if;
  if b.closed_at is not null then raise exception 'closed' using errcode = '55000'; end if;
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
revoke execute on function public.business_publish(uuid) from public, anon;
grant execute on function public.business_publish(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Close / reopen.
-- ---------------------------------------------------------------------------
-- Returns {batches, students, invites}: how many batches ended, students were marked left, invite links stopped.
create or replace function public.business_close(p_business uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  nb int;
  ns int;
  ni int;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select x.* into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if b.status = 'paused' then raise exception 'paused by Aangan' using errcode = '55000'; end if;
  if b.closed_at is not null then raise exception 'already closed' using errcode = '55000'; end if;

  -- The batch_archive logic for every active batch: students who were still in it are marked left today.
  select count(distinct e.student_id) into ns
    from public.enrollment e join public.batch bt on bt.id = e.batch_id
   where bt.business_id = b.id and bt.active and e.status <> 'left';
  update public.enrollment e set status = 'left', left_on = private.india_today()
    from public.batch bt
   where bt.id = e.batch_id and bt.business_id = b.id and bt.active and e.status <> 'left';
  update public.batch set active = false, archived_at = now() where business_id = b.id and active;
  get diagnostics nb = row_count;

  update public.roster_invite k set revoked_at = now()
    from public.student s
   where s.id = k.student_id and s.business_id = b.id and k.used_at is null and k.revoked_at is null;
  get diagnostics ni = row_count;

  update public.business set status = 'draft', status_at = now(), closed_at = now() where id = b.id;

  -- Counts only: never a name, a phone or a flat.
  insert into public.audit_log (actor_id, actor_kind, action, target, n) values (uid, 'user', 'page.closed', 'business:' || b.id::text, ns);
  if nb > 0 then perform private.audit_count(uid, 'page.closed_batches', 'business:' || b.id::text, nb); end if;
  if ni > 0 then perform private.audit_count(uid, 'page.closed_invites', 'business:' || b.id::text, ni); end if;
  perform private.count_event('page_closed');
  return jsonb_build_object('batches', nb, 'students', ns, 'invites', ni);
end;
$$;
revoke execute on function public.business_close(uuid) from public, anon;
grant execute on function public.business_close(uuid) to authenticated;

-- Open a closed page again: closed_at only. It stays a draft (publish again from Your page); batches stay archived.
create or replace function public.business_reopen(p_business uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  select x.* into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if b.closed_at is null then raise exception 'not closed' using errcode = '55000'; end if;
  if (select count(*) from public.business x where x.owner_id = uid and x.closed_at is null) >= 3 then
    raise exception 'page limit' using errcode = 'P0005';
  end if;
  update public.business set closed_at = null where id = b.id;
  perform private.audit_user(uid, 'page.reopened', 'business:' || b.id::text);
end;
$$;
revoke execute on function public.business_reopen(uuid) from public, anon;
grant execute on function public.business_reopen(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Your pages: open pages first (published, then newest), closed ones last. Adds when it was closed and the
--    counts the Close screen shows (active batches; students still in one of them).
-- ---------------------------------------------------------------------------
drop function public.host_pages();
create function public.host_pages()
returns table (id uuid, name text, type text, status text, page_code text, published boolean, can_delete boolean, created_at timestamptz,
               closed_at timestamptz, open_batches int, open_students int)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.name, b.type, b.status, b.page_code, b.published_at is not null,
         b.status = 'draft' and b.published_at is null and b.closed_at is null
           and not exists (select 1 from public.student s where s.business_id = b.id),
         b.created_at,
         b.closed_at,
         (select count(*)::int from public.batch bt where bt.business_id = b.id and bt.active),
         (select count(distinct e.student_id)::int from public.enrollment e join public.batch bt on bt.id = e.batch_id
           where bt.business_id = b.id and bt.active and e.status <> 'left')
    from public.business b
   where b.owner_id = (select auth.uid())
   order by (b.closed_at is not null), (b.status in ('live', 'paused')) desc, b.created_at desc
   limit 20
$$;
revoke execute on function public.host_pages() from public, anon;
grant execute on function public.host_pages() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Nightly (secret key only): a page closed 90+ days ago (India date) whose students have all been purged (or
--    that never had any) is deleted for good. Photo files are queued by the S7c trigger before the rows go.
-- ---------------------------------------------------------------------------
create or replace function public.system_delete_closed_pages()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  d uuid;
  n int := 0;
begin
  for d in
    select b.id from public.business b
     where b.closed_at is not null
       and (b.closed_at at time zone 'Asia/Kolkata')::date <= private.india_today() - 90
       and not exists (select 1 from public.student s where s.business_id = b.id and s.purged_at is null)
     order by b.closed_at
     for update of b skip locked
     limit 500
  loop
    delete from public.business where id = d;
    perform private.audit(null, 'page.closed_deleted', 'business:' || d::text);
    perform private.count_event('page_closed_deleted');
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.system_delete_closed_pages() from public, anon, authenticated;
grant execute on function public.system_delete_closed_pages() to service_role;
