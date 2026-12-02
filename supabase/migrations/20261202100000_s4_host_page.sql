-- S4 · Host page, photos, publish, admin listing controls. ARCHITECTURE.md §3 / §4.
-- Rules:
--   * Every page has a short permanent code (6 characters, no look-alikes). Share links and QR codes
--     use /p/<code>; the readable name part after it may change (the app redirects old names).
--   * Photos: 2–6 per page, space only. A new photo is uploaded into the PRIVATE `photo-review` bucket.
--     In 'pre' review mode (default) it stays hidden until an admin approves it; in 'post' mode it goes
--     live at once and appears in the admin's "New photos" list. Only the server with the secret key
--     moves a photo into the PUBLIC `space-photos` bucket, and only after this database said so.
--     A rejected or removed photo's files are deleted (server, secret key), then the row records it.
--   * Publish is decided HERE (business_checklist / business_publish), never by the app alone:
--     ≥ 2 live photos, a bio, a "When" line, host states answered, a confirmed flat, a confirmed mobile.
--     Food pages stay draft until S11 (FSSAI + declaration).
--   * The public page is read through public_page(code): never a flat number, a phone or a full name.
--     The host's WhatsApp number comes only from page_contact(code): signed-in callers, live pages,
--     40 a day per account, counted.
--   * Admin pause / resume / unpublish carry a reason code; the host sees it. Every admin action and
--     every publish / hide writes audit_log.

-- ---------------------------------------------------------------------------
-- 0. App settings (admin switch for photo review)
-- ---------------------------------------------------------------------------
create table private.app_setting (
  key text primary key check (key ~ '^[a-z_]{1,40}$'),
  value text not null check (char_length(value) between 1 and 40),
  updated_at timestamptz not null default now()
);
alter table private.app_setting enable row level security;
revoke all on private.app_setting from public, anon, authenticated, service_role;
insert into private.app_setting (key, value) values ('photo_review', 'pre');

create or replace function private.photo_review_mode()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select value from private.app_setting where key = 'photo_review'), 'pre');
$$;
revoke execute on function private.photo_review_mode() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. business: page code, host states, publish / admin status
-- ---------------------------------------------------------------------------
alter table public.business
  add column page_code text unique check (page_code ~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$'),
  add column host_states text[] check (host_states <@ array['first_aid', 'pets', 'smoke_free', 'separate_area', 'parents_watch']::text[]),
  add column host_states_at timestamptz,
  add column published_at timestamptz,
  -- Set by an admin pause / unpublish; shown to the host; cleared on resume or the next publish.
  add column status_reason text check (status_reason in ('photos', 'wrong_details', 'food_rules', 'child_safety', 'complaint', 'host_asked', 'other')),
  add column status_note text check (char_length(btrim(status_note)) between 1 and 300),
  add column status_at timestamptz,
  add constraint paused_has_reason check (status <> 'paused' or status_reason is not null),
  add constraint host_states_answered check ((host_states is null) = (host_states_at is null)),
  -- A live page always keeps its basics (the app checks first; this is the backstop).
  add constraint live_has_basics check (
    status <> 'live' or (
      type <> 'food' and owner_id is not null and host_states_at is not null
      and timings_note is not null and char_length(btrim(coalesce(bio, ''))) >= 20
    )
  );

create or replace function private.new_page_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := '23456789abcdefghjkmnpqrstuvwxyz';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 31), 1);
    end loop;
    exit when not exists (select 1 from public.business b where b.page_code = code);
  end loop;
  return code;
end;
$$;
revoke execute on function private.new_page_code() from public, anon, authenticated, service_role;

create or replace function private.business_set_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.page_code is null then new.page_code := private.new_page_code(); end if;
  return new;
end;
$$;
revoke execute on function private.business_set_code() from public, anon, authenticated, service_role;
create trigger business_code before insert on public.business
  for each row execute function private.business_set_code();

-- The code never changes once given.
create or replace function private.business_code_is_permanent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.page_code is not null and new.page_code is distinct from old.page_code then
    raise exception 'page_code is permanent' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger business_code_permanent before update of page_code on public.business
  for each row execute function private.business_code_is_permanent();

update public.business set page_code = private.new_page_code() where page_code is null;
alter table public.business alter column page_code set not null;

-- Hosts edit their "When" line directly (bio was already editable). Status and host states only via functions.
grant update (timings_note) on public.business to authenticated;

-- ---------------------------------------------------------------------------
-- 2. business_photo
-- ---------------------------------------------------------------------------
create table public.business_photo (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  -- uploading: paths reserved · pending: under review (hidden) · live: shown (once moved_at is set) ·
  -- rejected: by an admin, reason shown to the host · removed: by the host. Files of rejected / removed
  -- photos are deleted; file_deleted_at records it (removed rows are then deleted).
  status text not null default 'uploading' check (status in ('uploading', 'pending', 'live', 'rejected', 'removed')),
  sort smallint not null default 0,
  width smallint check (width between 1 and 4000),
  height smallint check (height between 1 and 4000),
  review_mode text check (review_mode in ('pre', 'post')),
  reason text check (reason in ('children', 'not_the_space', 'unclear', 'personal_info', 'other')),
  reason_note text check (char_length(btrim(reason_note)) between 1 and 300),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid,
  -- post mode: when an admin looked at a photo that went live straight away.
  reviewed_at timestamptz,
  moved_at timestamptz,
  file_deleted_at timestamptz,
  constraint reason_only_on_reject check ((status = 'rejected') = (reason is not null)),
  constraint note_only_for_other check (reason_note is null or reason = 'other'),
  constraint moved_only_when_live check (moved_at is null or status in ('live', 'rejected', 'removed'))
);
create index business_photo_business on public.business_photo (business_id, sort);
create index business_photo_queue on public.business_photo (submitted_at) where status = 'pending';

alter table public.business_photo enable row level security;
revoke all on public.business_photo from anon, authenticated;
grant select (id, business_id, status, sort, width, height, reason, reason_note, created_at, submitted_at, decided_at, moved_at)
  on public.business_photo to authenticated;
create policy "owner reads own photos" on public.business_photo
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));

-- Paths: <business id>/<photo id>.jpg (large, ≤ 1600 px) and <business id>/<photo id>_s.jpg (small, ≤ 480 px).
create or replace function private.photo_paths(p_photo public.business_photo)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[p_photo.business_id::text || '/' || p_photo.id::text || '.jpg',
               p_photo.business_id::text || '/' || p_photo.id::text || '_s.jpg'];
$$;
revoke execute on function private.photo_paths(public.business_photo) from public, anon, authenticated, service_role;

-- Storage policy helpers
create or replace function public.photo_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business_photo ph join public.business b on b.id = ph.business_id
     where ph.status = 'uploading' and b.owner_id = (select auth.uid())
       and p_name = any (private.photo_paths(ph))
  );
$$;
revoke execute on function public.photo_upload_allowed(text) from public, anon;
grant execute on function public.photo_upload_allowed(text) to authenticated;

create or replace function public.photo_owner_can_read(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business b
     where b.owner_id = (select auth.uid()) and b.id::text = split_part(p_name, '/', 1)
  );
$$;
revoke execute on function public.photo_owner_can_read(text) from public, anon;
grant execute on function public.photo_owner_can_read(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Host: photos
-- ---------------------------------------------------------------------------
create or replace function private.my_business(p_business uuid)
returns public.business
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  select * into b from public.business x where x.id = p_business and x.owner_id = (select auth.uid());
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  return b;
end;
$$;
revoke execute on function private.my_business(uuid) from public, anon, authenticated, service_role;

create or replace function public.photo_start(p_business uuid)
returns table (photo_id uuid, large_path text, small_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  ph public.business_photo;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  b := private.my_business(p_business);
  if b.status = 'paused' then raise exception 'paused' using errcode = '55000'; end if;
  -- An upload that never finished is replaced (its files, if any, are cleaned up by the nightly job).
  update public.business_photo set status = 'removed' where business_id = b.id and status = 'uploading';
  if (select count(*) from public.business_photo x where x.business_id = b.id and x.status in ('pending', 'live')) >= 6 then
    raise exception 'six photos already' using errcode = '23514';
  end if;
  if not public.rate_limit_hit('photo_upload', md5(uid::text), 30, 86400) then
    raise exception 'too many uploads today' using errcode = '54000';
  end if;
  insert into public.business_photo (business_id, sort)
  values (b.id, coalesce((select max(x.sort) + 1 from public.business_photo x where x.business_id = b.id), 0))
  returning * into ph;
  return query select ph.id, (private.photo_paths(ph))[1], (private.photo_paths(ph))[2];
end;
$$;
revoke execute on function public.photo_start(uuid) from public, anon;
grant execute on function public.photo_start(uuid) to authenticated;

-- Both files must be in the review bucket. Returns the new status: 'pending' (pre) or 'live' (post).
create or replace function public.photo_submit(p_photo uuid, p_width int, p_height int)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  ph public.business_photo;
  mode text := private.photo_review_mode();
begin
  select x.* into ph from public.business_photo x join public.business b on b.id = x.business_id
   where x.id = p_photo and b.owner_id = (select auth.uid()) for update of x;
  if not found or ph.status <> 'uploading' then raise exception 'no upload waiting' using errcode = 'P0002'; end if;
  if (select count(*) from storage.objects o where o.bucket_id = 'photo-review' and o.name = any (private.photo_paths(ph))) <> 2 then
    raise exception 'file missing' using errcode = 'P0002';
  end if;
  update public.business_photo
     set status = case when mode = 'post' then 'live' else 'pending' end,
         review_mode = mode, submitted_at = now(),
         width = least(greatest(p_width, 1), 4000), height = least(greatest(p_height, 1), 4000)
   where id = ph.id;
  perform private.count_event('photo_submitted');
  return case when mode = 'post' then 'live' else 'pending' end;
end;
$$;
revoke execute on function public.photo_submit(uuid, int, int) from public, anon;
grant execute on function public.photo_submit(uuid, int, int) to authenticated;

-- Host removes a photo (or dismisses a rejected one). A live page keeps at least 2 live photos.
create or replace function public.photo_remove(p_photo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ph public.business_photo;
  b public.business;
begin
  select x.* into ph from public.business_photo x join public.business y on y.id = x.business_id
   where x.id = p_photo and y.owner_id = (select auth.uid()) for update of x;
  if not found then raise exception 'not your photo' using errcode = '42501'; end if;
  select * into b from public.business where id = ph.business_id;
  if ph.status = 'live' and b.status = 'live'
     and (select count(*) from public.business_photo x where x.business_id = b.id and x.status = 'live' and x.moved_at is not null) <= 2 then
    raise exception 'keep two photos' using errcode = '23514';
  end if;
  if ph.status = 'rejected' and ph.file_deleted_at is not null then
    delete from public.business_photo where id = ph.id;
  elsif ph.status = 'rejected' then
    return; -- files still being deleted; the row goes once they are
  else
    update public.business_photo set status = 'removed' where id = ph.id;
  end if;
end;
$$;
revoke execute on function public.photo_remove(uuid) from public, anon;
grant execute on function public.photo_remove(uuid) to authenticated;

create or replace function public.photo_reorder(p_business uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  i int;
begin
  for i in 1..coalesce(cardinality(p_ids), 0) loop
    update public.business_photo set sort = i where id = p_ids[i] and business_id = b.id;
  end loop;
end;
$$;
revoke execute on function public.photo_reorder(uuid, uuid[]) from public, anon;
grant execute on function public.photo_reorder(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Host: host states, checklist, publish, hide
-- ---------------------------------------------------------------------------
create or replace function private.host_state_keys(p_type text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case when p_type in ('class', 'event')
              then array['first_aid', 'pets', 'smoke_free', 'separate_area', 'parents_watch']
              else array['pets', 'smoke_free'] end;
$$;
revoke execute on function private.host_state_keys(text) from public, anon, authenticated, service_role;

-- An empty array = "None of these".
create or replace function public.host_states_save(p_business uuid, p_keys text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  keys text[] := coalesce((select array_agg(distinct k order by k) from unnest(coalesce(p_keys, '{}')) k), '{}');
begin
  if not keys <@ private.host_state_keys(b.type) then raise exception 'bad item' using errcode = '22023'; end if;
  update public.business set host_states = keys, host_states_at = now() where id = b.id;
end;
$$;
revoke execute on function public.host_states_save(uuid, text[]) from public, anon;
grant execute on function public.host_states_save(uuid, text[]) to authenticated;

create or replace function private.checklist(b public.business)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  live int;
  pending int;
  rejected int;
  flat boolean;
  mobile boolean;
  res jsonb;
begin
  select count(*) filter (where status = 'live' and moved_at is not null),
         count(*) filter (where status = 'pending' or (status = 'live' and moved_at is null)),
         count(*) filter (where status = 'rejected')
    into live, pending, rejected
    from public.business_photo where business_id = b.id;
  select coalesce(p.flat_status = 'verified', false) into flat from public.profile p where p.id = b.owner_id;
  select (u.phone is not null and u.phone <> '' and u.phone_confirmed_at is not null) into mobile
    from auth.users u where u.id = b.owner_id;
  res := jsonb_build_object(
    'photos_live', live, 'photos_pending', pending, 'photos_rejected', rejected,
    'photos', live >= 2,
    'bio', char_length(btrim(coalesce(b.bio, ''))) >= 20,
    'when', b.timings_note is not null,
    'host_states', b.host_states_at is not null,
    'flat', coalesce(flat, false),
    'mobile', coalesce(mobile, false),
    'food', b.type = 'food',
    'status', b.status
  );
  return res || jsonb_build_object('can_publish',
    b.status = 'draft' and b.owner_id is not null and b.type <> 'food'
    and (res ->> 'photos')::boolean and (res ->> 'bio')::boolean and (res ->> 'when')::boolean
    and (res ->> 'host_states')::boolean and (res ->> 'flat')::boolean and (res ->> 'mobile')::boolean);
end;
$$;
revoke execute on function private.checklist(public.business) from public, anon, authenticated, service_role;

create or replace function public.business_checklist(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return private.checklist(private.my_business(p_business));
end;
$$;
revoke execute on function public.business_checklist(uuid) from public, anon;
grant execute on function public.business_checklist(uuid) to authenticated;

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

-- Host takes her own page down (back to draft). Not allowed while paused by Aangan.
create or replace function public.business_hide(p_business uuid)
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
  if b.status <> 'live' then return; end if;
  update public.business set status = 'draft', status_at = now() where id = b.id;
  perform private.audit_user(uid, 'page.hidden', 'business:' || b.id::text);
end;
$$;
revoke execute on function public.business_hide(uuid) from public, anon;
grant execute on function public.business_hide(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Public page + WhatsApp contact
-- ---------------------------------------------------------------------------
create or replace function public.public_page(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then
    return jsonb_build_object('state', 'gone');
  end if;
  select * into b from public.business x where x.page_code = p_code and x.owner_id is not null;
  if not found or b.status = 'draft' then return jsonb_build_object('state', 'gone'); end if;
  if b.status = 'paused' then return jsonb_build_object('state', 'paused', 'name', b.name, 'code', b.page_code); end if;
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
    'audience', to_jsonb(b.audience),
    'host_states', to_jsonb(coalesce(b.host_states, '{}')),
    -- First name only. Never the flat, the phone or the surname.
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'w', ph.width, 'h', ph.height) order by ph.sort, ph.created_at)
                          from public.business_photo ph
                         where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null), '[]'::jsonb),
    'updated_at', b.updated_at
  );
end;
$$;
revoke execute on function public.public_page(text) from public;
grant execute on function public.public_page(text) to anon, authenticated;

-- The host's mobile, for "WhatsApp <name>". Signed in only, live pages only, 40 a day per account.
create or replace function public.page_contact(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  phone text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not public.rate_limit_hit('page_contact', md5(uid::text), 40, 86400) then
    raise exception 'too many today' using errcode = '54000';
  end if;
  select nullif(u.phone, '') into phone
    from public.business b join auth.users u on u.id = b.owner_id
   where b.page_code = p_code and b.status = 'live' and u.phone_confirmed_at is not null;
  if phone is null then raise exception 'not available' using errcode = 'P0002'; end if;
  perform private.count_event('page_whatsapp');
  return phone;
end;
$$;
revoke execute on function public.page_contact(text) from public, anon;
grant execute on function public.page_contact(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Admin: photo review, pages, switch
-- ---------------------------------------------------------------------------
create or replace function public.admin_photo_queue()
returns table (
  photo_id uuid, business_id uuid, business_name text, page_code text, business_status text,
  status text, review_mode text, submitted_at timestamptz, large_path text, small_path text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select ph.id, b.id, b.name, b.page_code, b.status, ph.status, ph.review_mode, ph.submitted_at,
           (private.photo_paths(ph))[1], (private.photo_paths(ph))[2]
      from public.business_photo ph join public.business b on b.id = ph.business_id
     where ph.status = 'pending'
        or (ph.status = 'live' and ph.review_mode = 'post' and ph.reviewed_at is null)
     order by ph.status = 'pending' desc, ph.submitted_at asc
     limit 200;
end;
$$;
revoke execute on function public.admin_photo_queue() from public, anon;
grant execute on function public.admin_photo_queue() to authenticated;

-- approve (pre: pending → live) · ok (post: live, looked at) · reject (pending or live → rejected, files deleted next)
create or replace function public.admin_photo_decide(p_photo uuid, p_decision text, p_reason text default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ph public.business_photo;
  target text := 'business_photo:' || p_photo::text;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_decision not in ('approve', 'ok', 'reject') then raise exception 'bad decision' using errcode = '22023'; end if;
  if p_decision = 'reject' and p_reason is null then raise exception 'reason needed' using errcode = '22023'; end if;
  select * into ph from public.business_photo x where x.id = p_photo for update;
  if not found then raise exception 'no such photo' using errcode = 'P0002'; end if;
  if p_decision = 'approve' then
    if ph.status <> 'pending' then raise exception 'not pending' using errcode = 'P0002'; end if;
    update public.business_photo set status = 'live', decided_at = now(), decided_by = uid, reviewed_at = now() where id = ph.id;
    perform private.audit(uid, 'photo.approved', target);
    perform private.count_event('photo_approved');
  elsif p_decision = 'ok' then
    if ph.status <> 'live' then raise exception 'not live' using errcode = 'P0002'; end if;
    update public.business_photo set reviewed_at = now(), decided_at = coalesce(decided_at, now()), decided_by = coalesce(decided_by, uid) where id = ph.id;
    perform private.audit(uid, 'photo.reviewed', target);
  else
    if ph.status not in ('pending', 'live') then raise exception 'not reviewable' using errcode = 'P0002'; end if;
    update public.business_photo
       set status = 'rejected', reason = p_reason,
           reason_note = case when p_reason = 'other' then nullif(btrim(p_note), '') end,
           decided_at = now(), decided_by = uid, reviewed_at = now()
     where id = ph.id;
    perform private.audit(uid, 'photo.rejected', target, p_reason);
    perform private.count_event('photo_rejected');
  end if;
end;
$$;
revoke execute on function public.admin_photo_decide(uuid, text, text, text) from public, anon;
grant execute on function public.admin_photo_decide(uuid, text, text, text) to authenticated;

create or replace function public.admin_photo_review_mode()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return private.photo_review_mode();
end;
$$;
revoke execute on function public.admin_photo_review_mode() from public, anon;
grant execute on function public.admin_photo_review_mode() to authenticated;

create or replace function public.admin_set_photo_review(p_mode text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_mode not in ('pre', 'post') then raise exception 'bad mode' using errcode = '22023'; end if;
  update private.app_setting set value = p_mode, updated_at = now() where key = 'photo_review';
  perform private.audit((select auth.uid()), 'settings.photo_review', null, p_mode);
end;
$$;
revoke execute on function public.admin_set_photo_review(text) from public, anon;
grant execute on function public.admin_set_photo_review(text) to authenticated;

-- Pages that belong to a host (claimed or her own). Counts only, no phone, no flat.
create or replace function public.admin_page_list()
returns table (
  business_id uuid, name text, type text, tower text, status text, page_code text,
  status_reason text, status_note text, published_at timestamptz, owner_name text,
  photos_live int, photos_pending int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select b.id, b.name, b.type, t.code, b.status, b.page_code, b.status_reason, b.status_note, b.published_at, p.full_name,
           (select count(*)::int from public.business_photo x where x.business_id = b.id and x.status = 'live' and x.moved_at is not null),
           (select count(*)::int from public.business_photo x where x.business_id = b.id and x.status = 'pending')
      from public.business b
      left join public.tower t on t.id = b.tower_id
      left join public.profile p on p.id = b.owner_id
     where b.owner_id is not null
     order by case b.status when 'live' then 0 when 'paused' then 1 else 2 end, b.updated_at desc
     limit 300;
end;
$$;
revoke execute on function public.admin_page_list() from public, anon;
grant execute on function public.admin_page_list() to authenticated;

-- pause (live → paused) · resume (paused → live) · unpublish (live / paused → draft)
create or replace function public.admin_page_status(p_business uuid, p_action text, p_reason text default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  target text := 'business:' || p_business::text;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_action not in ('pause', 'resume', 'unpublish') then raise exception 'bad action' using errcode = '22023'; end if;
  if p_action <> 'resume' and p_reason is null then raise exception 'reason needed' using errcode = '22023'; end if;
  select * into b from public.business x where x.id = p_business for update;
  if not found or b.owner_id is null then raise exception 'no such page' using errcode = 'P0002'; end if;
  if p_action = 'pause' then
    if b.status <> 'live' then raise exception 'not live' using errcode = 'P0002'; end if;
    update public.business set status = 'paused', status_reason = p_reason,
           status_note = nullif(btrim(coalesce(p_note, '')), ''), status_at = now() where id = b.id;
    perform private.audit(uid, 'page.paused', target, p_reason);
    perform private.count_event('page_paused');
  elsif p_action = 'resume' then
    if b.status <> 'paused' then raise exception 'not paused' using errcode = 'P0002'; end if;
    -- live_has_basics still applies: a page that lost its basics can't be resumed, only unpublished.
    update public.business set status = 'live', status_reason = null, status_note = null, status_at = now() where id = b.id;
    perform private.audit(uid, 'page.resumed', target);
  else
    if b.status not in ('live', 'paused') then raise exception 'not published' using errcode = 'P0002'; end if;
    update public.business set status = 'draft', status_reason = p_reason,
           status_note = nullif(btrim(coalesce(p_note, '')), ''), status_at = now() where id = b.id;
    perform private.audit(uid, 'page.unpublished', target, p_reason);
    perform private.count_event('page_unpublished');
  end if;
end;
$$;
revoke execute on function public.admin_page_status(uuid, text, text, text) from public, anon;
grant execute on function public.admin_page_status(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Server (secret key): file moves and deletions the database asked for
-- ---------------------------------------------------------------------------
-- What needs doing: 'move' (live, not yet in the public bucket) · 'delete' (rejected / removed /
-- abandoned upload, files still there) · 'orphan' (a review file with no photo row, > 1 day old).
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
  select null::uuid, 'orphan', o.name, null
    from storage.objects o
   where p_photo is null
     and o.bucket_id = 'photo-review'
     and o.created_at < now() - interval '1 day'
     and not exists (select 1 from public.business_photo ph where o.name = any (private.photo_paths(ph)))
   limit 500;
$$;
revoke execute on function public.system_photo_work(uuid) from public, anon, authenticated;
grant execute on function public.system_photo_work(uuid) to service_role;

create or replace function public.system_photo_moved(p_photo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ph public.business_photo;
begin
  select * into ph from public.business_photo x where x.id = p_photo for update;
  if not found or ph.status <> 'live' or ph.moved_at is not null then return; end if;
  if (select count(*) from storage.objects o where o.bucket_id = 'space-photos' and o.name = any (private.photo_paths(ph))) <> 2 then
    raise exception 'not in the public bucket' using errcode = '55000';
  end if;
  update public.business_photo set moved_at = now() where id = ph.id;
end;
$$;
revoke execute on function public.system_photo_moved(uuid) from public, anon, authenticated;
grant execute on function public.system_photo_moved(uuid) to service_role;

-- Files gone from BOTH buckets → rejected: keep the row (the host sees the reason); removed / stale
-- upload: delete the row.
create or replace function public.system_photo_files_gone(p_photo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ph public.business_photo;
begin
  select * into ph from public.business_photo x where x.id = p_photo for update;
  if not found or ph.status = 'live' or ph.file_deleted_at is not null then return; end if;
  if exists (select 1 from storage.objects o where o.bucket_id in ('photo-review', 'space-photos') and o.name = any (private.photo_paths(ph))) then
    raise exception 'files still in storage' using errcode = '55000';
  end if;
  if ph.status = 'rejected' then
    update public.business_photo set file_deleted_at = now(), moved_at = null where id = ph.id;
    perform private.audit(null, 'photo.file_deleted', 'business_photo:' || ph.id::text);
  else
    delete from public.business_photo where id = ph.id;
  end if;
end;
$$;
revoke execute on function public.system_photo_files_gone(uuid) from public, anon, authenticated;
grant execute on function public.system_photo_files_gone(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Dashboard counts (adds photos + pages)
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from public.profile),
    'hosts', (select count(*) from public.profile where 'host' = any (roles)),
    'drafts_imported', (select count(*) from public.business where created_by_admin and owner_id is null and source = 'noticeboard'),
    'drafts_created', (select count(*) from public.business where created_by_admin and owner_id is null and source = 'concierge'),
    'drafts_claimed', (select count(*) from public.business where created_by_admin and owner_id is not null),
    'drafts_expired', (select coalesce(sum(n), 0) from private.auth_event_count where event = 'draft_expired'),
    'drafts_flagged', (select count(*) from public.business where owner_id is null and flagged_not_mine_at is not null),
    'flat_checks_pending', (select count(*) from public.verification_request where status = 'pending'),
    'requests_open', (select count(*) from public.help_request where status = 'open'),
    'grievances_open', (select count(*) from public.grievance where status <> 'resolved'),
    'grievances_overdue', (select count(*) from public.grievance
                            where (status = 'open' and ack_due_at < now()) or (status <> 'resolved' and resolve_due_at < now())),
    'photos_waiting', (select count(*) from public.business_photo where status = 'pending'),
    'photos_waiting_overdue', (select count(*) from public.business_photo where status = 'pending' and submitted_at < now() - interval '24 hours'),
    'photos_new_post', (select count(*) from public.business_photo where status = 'live' and review_mode = 'post' and reviewed_at is null),
    'pages_live', (select count(*) from public.business where status = 'live'),
    'pages_paused', (select count(*) from public.business where status = 'paused'),
    'signins_week', (select coalesce(jsonb_object_agg(event, total), '{}'::jsonb) from (
                       select event, sum(n) as total from private.auth_event_count
                        where day > current_date - 7 and event in ('signin_phone', 'signin_email', 'signin_google', 'pk_signin_ok')
                        group by event) s)
  );
end;
$$;
revoke execute on function public.admin_dashboard() from public, anon;
grant execute on function public.admin_dashboard() to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Storage buckets
-- ---------------------------------------------------------------------------
-- Private review bucket: the host uploads into the two reserved paths; the host and the admin can
-- read (short signed links); nobody writes or deletes through the API except the server's secret key.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photo-review', 'photo-review', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Public bucket: anyone can fetch a file by its address; nobody but the secret key writes or deletes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('space-photos', 'space-photos', true, 3145728, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "photo-review: owner uploads into the reserved paths" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photo-review' and public.photo_upload_allowed(name));
create policy "photo-review: owner reads own" on storage.objects
  for select to authenticated
  using (bucket_id = 'photo-review' and public.photo_owner_can_read(name));
create policy "photo-review: admin reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'photo-review' and (select public.is_admin()));
