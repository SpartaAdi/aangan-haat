-- S7c round 1 · Item A: deleting a draft page (Aditya, GO 11 Dec 2026).
--   1. Security: a signed-in owner could DELETE their own draft row straight through the REST API (s2_core grant +
--      policy "owner deletes own draft"). That skipped business_delete_draft's checks: after "Hide my page" (live ->
--      draft) it would cascade-delete students, attendance and dues, write no audit_log, and orphan photo files.
--      No app code deletes business rows with a user client; every delete goes through a security-definer function
--      (business_delete_draft, admin_draft_delete, system_expire_drafts). So the grant and the policy go.
--   2. A never-published draft with no students can now be deleted even when it has photos (pending, rejected,
--      uploading or live). Photo files are never orphaned: just before ANY business row is deleted, the storage
--      paths of its photos are copied into private.photo_file_purge; the photo job (system_photo_work) lists them
--      as 'purge', deletes the files from both buckets, and system_photo_purged() drops the queue row only once
--      storage shows them gone. This also covers admin_draft_delete and system_expire_drafts.

-- ---------------------------------------------------------------------------
-- 1. No direct deletes of business rows by users.
-- ---------------------------------------------------------------------------
drop policy if exists "owner deletes own draft" on public.business;
revoke delete on public.business from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Files of photos whose page was deleted.
-- ---------------------------------------------------------------------------
create table private.photo_file_purge (
  photo_id uuid primary key,
  large_path text not null check (char_length(large_path) between 1 and 200),
  small_path text not null check (char_length(small_path) between 1 and 200),
  queued_at timestamptz not null default now()
);
alter table private.photo_file_purge enable row level security;
revoke all on private.photo_file_purge from public, anon, authenticated, service_role;

-- Before the page row goes (and its photo rows with it, by cascade), remember every photo file that may still be
-- in storage. A rejected photo whose files were already deleted (file_deleted_at set) has nothing left.
create or replace function private.business_queue_photo_files()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.photo_file_purge (photo_id, large_path, small_path)
  select ph.id, (private.photo_paths(ph))[1], (private.photo_paths(ph))[2]
    from public.business_photo ph
   where ph.business_id = old.id
     and not (ph.status = 'rejected' and ph.file_deleted_at is not null)
  on conflict (photo_id) do nothing;
  return old;
end;
$$;
revoke execute on function private.business_queue_photo_files() from public, anon, authenticated, service_role;

create trigger business_queue_photo_files before delete on public.business
  for each row execute function private.business_queue_photo_files();

-- The photo job's work list, now with 'purge' (files of a deleted page's photos; nightly run only).
create or replace function public.system_photo_work(p_photo uuid default null)
returns table (photo_id uuid, action text, large_path text, small_path text)
language sql
security definer
set search_path = ''
as $$
  select ph.id,
         case when ph.status = 'live' then 'move' else 'delete' end,
         (private.photo_paths(ph))[1], (private.photo_paths(ph))[2]
    from public.business_photo ph
   where (p_photo is null or ph.id = p_photo)
     and ((ph.status = 'live' and ph.moved_at is null)
       or (ph.status in ('rejected', 'removed') and ph.file_deleted_at is null)
       or (p_photo is null and ph.status = 'uploading' and ph.created_at < now() - interval '1 day'))
  union all
  select q.photo_id, 'purge', q.large_path, q.small_path
    from private.photo_file_purge q
   where p_photo is null
  union all
  select null::uuid, 'orphan', o.name, null
    from storage.objects o
   where p_photo is null
     and o.bucket_id = 'photo-review'
     and o.created_at < now() - interval '1 day'
     and not exists (select 1 from public.business_photo ph where o.name = any (private.photo_paths(ph)))
     and not exists (select 1 from private.photo_file_purge q where o.name in (q.large_path, q.small_path))
   limit 500;
$$;
revoke execute on function public.system_photo_work(uuid) from public, anon, authenticated;
grant execute on function public.system_photo_work(uuid) to service_role;

-- Files of a purged photo are gone from BOTH buckets → forget it. Refused while storage still has either file.
create or replace function public.system_photo_purged(p_photo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  q private.photo_file_purge;
begin
  select * into q from private.photo_file_purge x where x.photo_id = p_photo for update;
  if not found then return; end if;
  if exists (select 1 from storage.objects o where o.bucket_id in ('photo-review', 'space-photos') and o.name in (q.large_path, q.small_path)) then
    raise exception 'files still in storage' using errcode = '55000';
  end if;
  delete from private.photo_file_purge where photo_id = q.photo_id;
  perform private.audit(null, 'photo.file_deleted', 'business_photo:' || q.photo_id::text);
end;
$$;
revoke execute on function public.system_photo_purged(uuid) from public, anon, authenticated;
grant execute on function public.system_photo_purged(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Deleting a draft: photos no longer block it. Still: draft, never published, no students, owner only, audited.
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
           and not exists (select 1 from public.student s where s.business_id = b.id),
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
  -- Photo files are queued for deletion by the business_queue_photo_files trigger before the rows cascade away.
  delete from public.business where id = b.id;
  perform private.audit_user(uid, 'page.draft_deleted', 'business:' || b.id::text);
end;
$$;
revoke execute on function public.business_delete_draft(uuid) from public, anon;
grant execute on function public.business_delete_draft(uuid) to authenticated;
