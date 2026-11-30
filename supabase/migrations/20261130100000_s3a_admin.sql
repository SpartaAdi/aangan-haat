-- S3a · Admin access + flat verification
-- ARCHITECTURE.md §3 / §4 / §7. Rules:
--   * admin = profile.roles has 'admin' AND the session's JWT is aal2 AND its TOTP step is < 12 h old.
--     RLS and every admin function check all three (public.is_admin()).
--   * audit_log is append-only: no INSERT/UPDATE/DELETE grants to any API role, and a trigger refuses
--     UPDATE / DELETE / TRUNCATE for everyone. Rows are written only by the functions below.
--   * verification files live in the private `verification` bucket. Owner: insert-only, once, into the
--     path the server reserved. Admin: read (short signed links) + delete. Nobody else: nothing.
--   * A decision is saved only if the file is already gone from storage (checked here, in SQL).
--     Only status, method, decided_at, decided_by (+ the reason for a refusal) are kept.

-- ---------------------------------------------------------------------------
-- 1. Who is an admin, for THIS request
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1
         from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a
        where a ->> 'method' = 'totp'
          and (a ->> 'timestamp') ~ '^[0-9]+$'
          and (a ->> 'timestamp')::bigint > extract(epoch from now())::bigint - 12 * 3600
     )
     and exists (select 1 from public.profile p where p.id = (select auth.uid()) and 'admin' = any (p.roles));
$$;
-- Safe to expose: it only answers "am I an admin right now?" for the caller.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Has the 'admin' role at all (any aal). Lets /admin say "set up / enter your code" instead of 404.
create or replace function public.has_admin_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profile p where p.id = (select auth.uid()) and 'admin' = any (p.roles));
$$;
revoke execute on function public.has_admin_role() from public, anon;
grant execute on function public.has_admin_role() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. audit_log — append-only
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  -- null actor = the system (Grant admin workflow, retention job). No FK: the log outlives accounts.
  actor_id uuid,
  actor_kind text not null check (actor_kind in ('admin', 'system')),
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  -- "<table>:<id>". Never a phone number, flat number or name.
  target text check (target ~ '^[a-z_]+:[0-9a-f-]{1,64}$'),
  reason text check (reason ~ '^[a-z_]{1,40}$'),
  constraint admin_actor_named check (actor_kind = 'system' or actor_id is not null)
);
create index audit_log_at on public.audit_log (at desc);
create index audit_log_action_at on public.audit_log (action, at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated, service_role;
grant select on public.audit_log to authenticated;
create policy "admin reads the audit log" on public.audit_log
  for select to authenticated using ((select public.is_admin()));

create or replace function private.audit_log_is_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;
create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function private.audit_log_is_append_only();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function private.audit_log_is_append_only();

create or replace function private.audit(p_actor uuid, p_action text, p_target text, p_reason text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, actor_kind, action, target, reason)
  values (p_actor, case when p_actor is null then 'system' else 'admin' end, p_action, p_target, p_reason);
$$;
revoke execute on function private.audit(uuid, text, text, text) from public, anon, authenticated, service_role;

-- Daily counts (same table as sign-in counts; counts only, no IDs).
create or replace function private.count_event(p_event text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.auth_event_count (event, n) values (p_event, 1)
  on conflict (day, event) do update set n = private.auth_event_count.n + 1;
$$;
revoke execute on function private.count_event(text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. First admin — called ONLY by the manual "Grant admin" GitHub Action (connects as postgres).
--    The number comes from a repo secret; it is never stored here or in the log.
-- ---------------------------------------------------------------------------
create or replace function private.grant_admin_by_phone(p_phone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  matches uuid[];
  uid uuid;
begin
  if digits !~ '^91[6-9][0-9]{9}$' then
    raise exception 'FIRST_ADMIN_PHONE must be 91 followed by a 10-digit Indian mobile number';
  end if;
  select array_agg(u.id) into matches
    from auth.users u
   where regexp_replace(coalesce(u.phone, ''), '[^0-9]', '', 'g') = digits
     and u.deleted_at is null;
  if coalesce(cardinality(matches), 0) <> 1 then
    raise exception 'Expected exactly one account with that number, found %', coalesce(cardinality(matches), 0);
  end if;
  uid := matches[1];
  if exists (select 1 from public.profile p where p.id = uid and 'admin' = any (p.roles)) then
    raise notice 'Already an admin: %', uid;
    return uid;
  end if;
  update public.profile set roles = array_append(roles, 'admin') where id = uid;
  if not found then
    raise exception 'That account has no profile yet: sign in to the app once, then run this again';
  end if;
  perform private.audit(null, 'admin.granted', 'profile:' || uid::text);
  return uid;
end;
$$;
revoke execute on function private.grant_admin_by_phone(text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. verification_request — one row per upload. File deleted on decision (or after 30 days).
-- ---------------------------------------------------------------------------
create table public.verification_request (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profile (id) on delete cascade,
  -- Only 'flat' has screens in V1 (S3a). The others are reserved for later segments.
  kind text not null default 'flat' check (kind in ('flat', 'rwa_permission', 'fssai')),
  flat_no text check (flat_no ~ '^[AB][0-9]{1,2}-[0-9]{2,4}$'),
  method text not null check (method in ('mygate', 'rent_agreement', 'maintenance_bill')),
  file_kind text not null check (file_kind in ('image', 'pdf')),
  -- "<owner uid>/<request id>.<ext>"; null once the file is deleted.
  file_path text,
  -- uploading: path reserved, file not confirmed yet · pending: under review ·
  -- approved / rejected: decided · expired: 30 days without a decision · abandoned: upload never finished
  status text not null default 'uploading' check (status in ('uploading', 'pending', 'approved', 'rejected', 'expired', 'abandoned')),
  reason text check (reason in ('unclear', 'mismatch', 'wrong_document', 'other')),
  reason_note text check (char_length(reason_note) between 1 and 300),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid,
  file_deleted_at timestamptz,
  constraint flat_kind_has_flat check (kind <> 'flat' or flat_no is not null),
  constraint reason_only_on_reject check ((status = 'rejected') = (reason is not null)),
  constraint note_only_for_other check (reason_note is null or reason = 'other'),
  constraint decided_has_no_file check (status not in ('approved', 'rejected', 'expired', 'abandoned') or file_path is null)
);
-- One open request per person and kind.
create unique index verification_one_open on public.verification_request (profile_id, kind)
  where status in ('uploading', 'pending');
create index verification_queue on public.verification_request (submitted_at) where status = 'pending';

alter table public.verification_request enable row level security;
revoke all on public.verification_request from anon, authenticated;
-- The owner sees their own status (never the file path or who decided).
grant select (id, kind, flat_no, method, file_kind, status, reason, reason_note, created_at, submitted_at, decided_at)
  on public.verification_request to authenticated;
create policy "owner reads own requests" on public.verification_request
  for select to authenticated using (profile_id = (select auth.uid()));
-- Admins read the queue only through public.admin_verification_list() (aal2 + fresh TOTP).

-- Storage policy helper: is this the path reserved for the caller's upload in progress?
create or replace function public.verification_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.verification_request r
     where r.file_path = p_name and r.profile_id = (select auth.uid()) and r.status = 'uploading'
  );
$$;
revoke execute on function public.verification_upload_allowed(text) from public, anon;
grant execute on function public.verification_upload_allowed(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Resident: reserve an upload, then confirm it arrived
-- ---------------------------------------------------------------------------
create or replace function public.verify_flat_start(p_flat_no text, p_method text, p_file_kind text)
returns table (request_id uuid, file_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  rid uuid := gen_random_uuid();
  path text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_flat_no !~ '^[AB][0-9]{1,2}-[0-9]{2,4}$'
     or not exists (select 1 from public.tower t where t.code = split_part(p_flat_no, '-', 1)) then
    raise exception 'bad flat' using errcode = '22023';
  end if;
  if exists (select 1 from public.verification_request r where r.profile_id = uid and r.kind = 'flat' and r.status = 'pending') then
    raise exception 'already under review' using errcode = '23505';
  end if;
  if exists (select 1 from public.profile p where p.id = uid and p.flat_status = 'verified') then
    raise exception 'already confirmed' using errcode = '23505';
  end if;
  -- A reserved upload that never finished is replaced. Its file, if one arrived, is now an orphan
  -- and the daily job deletes it.
  update public.verification_request r set status = 'abandoned', file_path = null
   where r.profile_id = uid and r.kind = 'flat' and r.status = 'uploading';
  path := uid::text || '/' || rid::text || case p_file_kind when 'pdf' then '.pdf' else '.jpg' end;
  insert into public.verification_request (id, profile_id, kind, flat_no, method, file_kind, file_path)
  values (rid, uid, 'flat', p_flat_no, p_method, p_file_kind, path);
  return query select rid, path;
end;
$$;
revoke execute on function public.verify_flat_start(text, text, text) from public, anon;
grant execute on function public.verify_flat_start(text, text, text) to authenticated;

create or replace function public.verify_flat_submit(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r public.verification_request;
begin
  select * into r from public.verification_request v where v.id = p_request and v.profile_id = uid for update;
  if not found or r.status <> 'uploading' then raise exception 'no upload waiting' using errcode = 'P0002'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'verification' and o.name = r.file_path) then
    raise exception 'file missing' using errcode = 'P0002';
  end if;
  update public.verification_request set status = 'pending', submitted_at = now() where id = r.id;
  update public.profile set flat_status = 'pending' where id = uid;
  perform private.count_event('verify_submitted');
end;
$$;
revoke execute on function public.verify_flat_submit(uuid) from public, anon;
grant execute on function public.verify_flat_submit(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Admin: decide. The server action deletes the file through Storage FIRST; this refuses
--    unless the file is already gone, so "decision saved" always means "file deleted".
-- ---------------------------------------------------------------------------
create or replace function public.admin_decide_verification(p_request uuid, p_decision text, p_reason text default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r public.verification_request;
  target text := 'verification_request:' || p_request::text;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'bad decision' using errcode = '22023'; end if;
  if p_decision = 'rejected' and p_reason is null then raise exception 'reason needed' using errcode = '22023'; end if;
  select * into r from public.verification_request v where v.id = p_request for update;
  if not found or r.status <> 'pending' then raise exception 'not pending' using errcode = 'P0002'; end if;
  if exists (select 1 from storage.objects o where o.bucket_id = 'verification' and o.name = r.file_path) then
    raise exception 'file still in storage' using errcode = '55000';
  end if;

  update public.verification_request
     set status = p_decision,
         reason = case when p_decision = 'rejected' then p_reason end,
         reason_note = case when p_decision = 'rejected' and p_reason = 'other' then nullif(btrim(p_note), '') end,
         decided_at = now(), decided_by = uid, file_path = null, file_deleted_at = now()
   where id = r.id;

  if p_decision = 'approved' then
    update public.profile
       set flat_no = r.flat_no, flat_status = 'verified',
           tower_id = (select t.id from public.tower t where t.code = split_part(r.flat_no, '-', 1))
     where id = r.profile_id;
  else
    update public.profile set flat_status = 'unverified' where id = r.profile_id and flat_status <> 'verified';
  end if;

  perform private.audit(uid, 'verification.file_deleted', target);
  perform private.audit(uid, 'verification.' || p_decision, target, case when p_decision = 'rejected' then p_reason end);
  perform private.count_event(case when p_decision = 'approved' then 'verify_approved' else 'verify_rejected' end);
end;
$$;
revoke execute on function public.admin_decide_verification(uuid, text, text, text) from public, anon;
grant execute on function public.admin_decide_verification(uuid, text, text, text) to authenticated;

-- The admin queue: pending oldest first, or the latest decisions newest first.
-- The only place a flat number + name + phone come together, and only for an admin.
create or replace function public.admin_verification_list(p_open boolean)
returns table (
  request_id uuid, status text, flat_no text, method text, file_kind text, file_path text,
  submitted_at timestamptz, decided_at timestamptz, reason text, reason_note text, file_deleted_at timestamptz,
  full_name text, phone text, locale text, decided_by_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.status, r.flat_no, r.method, r.file_kind, r.file_path,
           r.submitted_at, r.decided_at, r.reason, r.reason_note, r.file_deleted_at,
           p.full_name, p.phone, p.locale, d.full_name
      from public.verification_request r
      join public.profile p on p.id = r.profile_id
      left join public.profile d on d.id = r.decided_by
     where case when p_open then r.status = 'pending' else r.status in ('approved', 'rejected', 'expired') end
     order by case when p_open then r.submitted_at end asc,
              case when not p_open then coalesce(r.decided_at, r.file_deleted_at) end desc
     limit 200;
end;
$$;
revoke execute on function public.admin_verification_list(boolean) from public, anon;
grant execute on function public.admin_verification_list(boolean) to authenticated;

-- Audit a signed-link open (who looked at which file, never the link itself).
create or replace function public.admin_note_file_opened(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  perform private.audit((select auth.uid()), 'verification.file_opened', 'verification_request:' || p_request::text);
end;
$$;
revoke execute on function public.admin_note_file_opened(uuid) from public, anon;
grant execute on function public.admin_note_file_opened(uuid) to authenticated;

-- Admin TOTP enrolment / step-up events (written by the server after Supabase confirms).
create or replace function public.admin_note_mfa(p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action not in ('mfa.enrolled') then raise exception 'bad action' using errcode = '22023'; end if;
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  perform private.audit((select auth.uid()), p_action, 'profile:' || (select auth.uid())::text);
end;
$$;
revoke execute on function public.admin_note_mfa(text) from public, anon;
grant execute on function public.admin_note_mfa(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Retention job (daily, server with the secret key): which files to delete, then close each one.
-- ---------------------------------------------------------------------------
create or replace function public.system_verification_due()
returns table (request_id uuid, file_path text, status text)
language sql
security definer
set search_path = ''
as $$
  select r.id, r.file_path, r.status
    from public.verification_request r
   where (r.status = 'pending' and r.submitted_at < now() - interval '30 days')
      or (r.status = 'uploading' and r.created_at < now() - interval '1 day')
  union all
  -- Files whose request was already closed (e.g. an upload replaced before it was submitted).
  select null::uuid, o.name, 'orphan'
    from storage.objects o
   where o.bucket_id = 'verification'
     and o.created_at < now() - interval '1 day'
     and not exists (select 1 from public.verification_request r where r.file_path = o.name)
   limit 500;
$$;
revoke execute on function public.system_verification_due() from public, anon, authenticated;
grant execute on function public.system_verification_due() to service_role;

create or replace function public.system_close_verification(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.verification_request;
  target text := 'verification_request:' || p_request::text;
begin
  select * into r from public.verification_request v where v.id = p_request for update;
  if not found or r.status not in ('pending', 'uploading') then return; end if;
  if r.file_path is not null and exists (select 1 from storage.objects o where o.bucket_id = 'verification' and o.name = r.file_path) then
    raise exception 'file still in storage' using errcode = '55000';
  end if;
  if r.status = 'pending' then
    update public.verification_request set status = 'expired', file_path = null, file_deleted_at = now() where id = r.id;
    update public.profile set flat_status = 'unverified' where id = r.profile_id and flat_status = 'pending';
    perform private.audit(null, 'verification.file_deleted', target, 'expired');
    perform private.audit(null, 'verification.expired', target);
    perform private.count_event('verify_expired');
  else
    update public.verification_request set status = 'abandoned', file_path = null, file_deleted_at = now() where id = r.id;
  end if;
end;
$$;
revoke execute on function public.system_close_verification(uuid) from public, anon, authenticated;
grant execute on function public.system_close_verification(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 9. Storage: private `verification` bucket. 5 MB, images + PDF only.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification', 'verification', false, 5242880, array['image/jpeg', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Owner: insert only, only into the one path the server reserved for an upload in progress.
-- No select / update / delete policy for owners: they can't read, list, overwrite or remove.
create policy "verification: owner uploads into the reserved path" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'verification'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.verification_upload_allowed(name)
  );
-- Admin (aal2 + fresh TOTP): read (signed links) and delete.
create policy "verification: admin reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'verification' and (select public.is_admin()));
create policy "verification: admin deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'verification' and (select public.is_admin()));

-- ---------------------------------------------------------------------------
-- 10. Audit viewer: names for the actor ids on screen (admins only).
-- ---------------------------------------------------------------------------
create or replace function public.admin_names(p_ids uuid[])
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query select p.id, p.full_name from public.profile p where p.id = any (p_ids[1:200]);
end;
$$;
revoke execute on function public.admin_names(uuid[]) from public, anon;
grant execute on function public.admin_names(uuid[]) to authenticated;
