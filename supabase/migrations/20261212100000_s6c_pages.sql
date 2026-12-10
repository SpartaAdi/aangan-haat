-- S6c · Several pages per login (Aditya, 10 Dec 2026).
--   * A person may make up to 3 pages themselves (checked when a page is made; a concierge claim is not blocked).
--   * host_pages(): the signed-in person's pages for the page switcher, with whether each may be deleted.
--   * business_delete_draft(): a never-published draft with no students and no photos can be deleted (frees a slot).
--   * Joining date: roster_add_joined() adds students who joined on an earlier day (back to 60 days);
--     enrollment_set_joined() changes it later. Moving it later than a saved attendance mark is refused
--     (Aditya: block — saved marks are never hidden or lost).
-- Backward compatible: Production code keeps calling roster_add as before.

-- ---------------------------------------------------------------------------
-- 1. Three pages per person (made by the person; admin / system inserts are not counted against anyone).
-- ---------------------------------------------------------------------------
-- Runs as the caller (not security definer): a page made through the app is inserted by `authenticated`, so the
-- role check keeps seeds, tests and concierge writes (database owner / service role) out of it. The count goes
-- through RLS, which shows a person all of their own pages.
create or replace function private.page_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.owner_id = (select auth.uid())
     and (select count(*) from public.business b where b.owner_id = new.owner_id) >= 3 then
    raise exception 'page limit' using errcode = 'P0005';
  end if;
  return new;
end;
$$;
revoke execute on function private.page_limit() from public, anon, service_role;

create trigger business_page_limit before insert on public.business
  for each row execute function private.page_limit();

-- ---------------------------------------------------------------------------
-- 2. The person's pages (switcher). Published ones first, then newest.
-- ---------------------------------------------------------------------------
create or replace function public.host_pages()
returns table (id uuid, name text, type text, status text, page_code text, published boolean, can_delete boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.name, b.type, b.status, b.page_code, b.published_at is not null,
         b.status = 'draft' and b.published_at is null
           and not exists (select 1 from public.student s where s.business_id = b.id)
           and not exists (select 1 from public.business_photo p where p.business_id = b.id and p.status <> 'removed'),
         b.created_at
    from public.business b
   where b.owner_id = (select auth.uid())
   order by (b.status in ('live', 'paused')) desc, b.created_at desc
   limit 20
$$;
revoke execute on function public.host_pages() from public, anon;
grant execute on function public.host_pages() to authenticated;

create or replace function public.business_delete_draft(p_business uuid)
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
  if b.status <> 'draft' or b.published_at is not null then raise exception 'published' using errcode = '55000'; end if;
  if exists (select 1 from public.student s where s.business_id = b.id) then raise exception 'has students' using errcode = '55000'; end if;
  if exists (select 1 from public.business_photo p where p.business_id = b.id and p.status <> 'removed') then
    raise exception 'has photos' using errcode = '55000';
  end if;
  delete from public.business where id = b.id;
  perform private.audit_user(uid, 'page.draft_deleted', 'business:' || b.id::text);
end;
$$;
revoke execute on function public.business_delete_draft(uuid) from public, anon;
grant execute on function public.business_delete_draft(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Joining date.
-- ---------------------------------------------------------------------------
-- Move the child's first days row so it starts on (or before) the joining date.
create or replace function private.joined_fit(p_enrollment uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  first_row public.enrollment_days;
begin
  select d.* into first_row from public.enrollment_days d where d.enrollment_id = p_enrollment order by d.effective_from limit 1;
  if found and first_row.effective_from > p_date then
    update public.enrollment_days set effective_from = p_date where id = first_row.id;
  end if;
end;
$$;
revoke execute on function private.joined_fit(uuid, date) from public, anon, authenticated, service_role;

-- Add students who joined on p_joined_on (today − 60 … today). Same checks and answers as roster_add; the
-- enrolments it makes start on that date. Children already in the batch keep their own date.
create or replace function public.roster_add_joined(p_batch uuid, p_rows jsonb, p_allow_over boolean default false, p_joined_on date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.india_today();
  res jsonb;
  e record;
begin
  if p_joined_on is not null and (p_joined_on > today or p_joined_on < today - 60) then
    raise exception 'joined_on out of range' using errcode = '22023';
  end if;
  res := public.roster_add(p_batch, p_rows, p_allow_over);
  if p_joined_on is null or p_joined_on = today or not coalesce((res ->> 'ok')::boolean, false) then
    return res;
  end if;
  -- Enrolments made by this call (same transaction: created_at = now()).
  for e in select en.id from public.enrollment en
            where en.batch_id = p_batch and en.created_at = now() and en.joined_on = today loop
    update public.enrollment set joined_on = p_joined_on where id = e.id;
    perform private.joined_fit(e.id, p_joined_on);
  end loop;
  return res;
end;
$$;
revoke execute on function public.roster_add_joined(uuid, jsonb, boolean, date) from public, anon;
grant execute on function public.roster_add_joined(uuid, jsonb, boolean, date) to authenticated;

-- Change a child's joining date. Earlier (≥ today − 60): earlier classes can be marked. Later: refused when a mark
-- (present / absent / make-up) is saved before the new date — answers {ok:false, problem:'marks', first}.
create or replace function public.enrollment_set_joined(p_enrollment uuid, p_date date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  today date := private.india_today();
  first_mark date;
begin
  if p_date is null or p_date > today or p_date < least(today - 60, e.joined_on) then
    raise exception 'joined_on out of range' using errcode = '22023';
  end if;
  if e.status = 'left' and e.left_on <= p_date then raise exception 'after leaving' using errcode = '22023'; end if;
  if p_date = e.joined_on then return jsonb_build_object('ok', true); end if;
  if p_date > e.joined_on then
    select min(a.session_date) into first_mark from public.attendance a where a.enrollment_id = e.id and a.session_date < p_date;
    if first_mark is not null then
      return jsonb_build_object('ok', false, 'problem', 'marks', 'first', first_mark);
    end if;
  end if;
  update public.enrollment set joined_on = p_date where id = e.id;
  perform private.joined_fit(e.id, p_date);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.enrollment_set_joined(uuid, date) from public, anon;
grant execute on function public.enrollment_set_joined(uuid, date) to authenticated;
