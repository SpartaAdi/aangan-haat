-- S3b · Concierge tools: noticeboard import, create-on-behalf drafts + claim links, requests inbox,
-- grievance inbox, admin dashboard counts. ARCHITECTURE.md §3 / §4.
-- Rules:
--   * A draft the admin creates has NO owner. Only the admin sees it (every business policy is
--     owner_id = auth.uid(); admin reads go through the functions below). It stays a draft when claimed.
--   * The noticeboard contact (phone, first name, timings, language, date seen, admin note) lives in
--     public.draft_contact: no grants to any API role, no policies → only these functions read it.
--     So a host can never read admin_note. No flat number, fee, child or photo column exists here.
--   * Claim links: only the SHA-256 of the token is stored. Single use, 14 days, one live link per
--     draft (a new link kills the old one). Direct claim only when the caller's CONFIRMED mobile
--     equals the draft's phone; anyone else can ask the admin to confirm (requests inbox).
--   * On claim the contact phone + first name are deleted (her account has a verified mobile).
--   * Unclaimed drafts are deleted after 60 days, phone included (daily job, audit row + count).
--   * Opening a contact phone is an audited action with a reason (contact.phone_opened).
--   * Counts only, in private.auth_event_count (no ids).

-- ---------------------------------------------------------------------------
-- 0. audit_log learns a third actor kind: 'user' (a host claiming / refusing a draft).
-- ---------------------------------------------------------------------------
alter table public.audit_log drop constraint audit_log_actor_kind_check;
alter table public.audit_log add constraint audit_log_actor_kind_check check (actor_kind in ('admin', 'system', 'user'));

create or replace function private.audit_user(p_actor uuid, p_action text, p_target text, p_reason text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, actor_kind, action, target, reason)
  values (p_actor, 'user', p_action, p_target, p_reason);
$$;
revoke execute on function private.audit_user(uuid, text, text, text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. business: admin drafts have no owner until claimed
-- ---------------------------------------------------------------------------
alter table public.business alter column owner_id drop not null;
alter table public.business
  add column source text not null default 'host' check (source in ('host', 'noticeboard', 'concierge')),
  add column timings_note text check (char_length(btrim(timings_note)) between 1 and 200),
  add column flagged_not_mine_at timestamptz,
  add constraint unowned_only_admin_draft check (
    owner_id is not null or (created_by_admin and claimed_at is null and status = 'draft')
  ),
  add constraint admin_draft_has_source check (not created_by_admin or source in ('noticeboard', 'concierge'));
create index business_unclaimed on public.business (created_at) where owner_id is null;

-- A claimed draft makes its owner a host, like saving a first draft does.
create trigger business_claim_grants_host after update of owner_id on public.business
  for each row when (new.owner_id is not null and old.owner_id is distinct from new.owner_id)
  execute function public.grant_host_role();

-- ---------------------------------------------------------------------------
-- 2. import_batch + draft_contact (admin-only, function access only)
-- ---------------------------------------------------------------------------
create table public.import_batch (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references public.profile (id),
  file_name text not null check (char_length(file_name) between 1 and 120),
  rows_ok int not null check (rows_ok >= 0),
  rows_failed int not null check (rows_failed >= 0),
  rows_skipped int not null default 0 check (rows_skipped >= 0),
  created_at timestamptz not null default now()
);
alter table public.import_batch enable row level security;
revoke all on public.import_batch from anon, authenticated, service_role;

create table public.draft_contact (
  business_id uuid primary key references public.business (id) on delete cascade,
  import_batch_id uuid references public.import_batch (id),
  -- 91XXXXXXXXXX. Deleted (null) once the draft is claimed.
  contact_phone text check (contact_phone ~ '^91[6-9][0-9]{9}$'),
  -- First name only, to greet her in the claim message. Deleted on claim.
  contact_name text check (char_length(btrim(contact_name)) between 1 and 30 and contact_name !~ '\s'),
  claim_language text not null default 'en' check (claim_language in ('en', 'hi')),
  seen_on date not null check (seen_on between date '2020-01-01' and date '2100-01-01'),  -- not in the future: checked in draft_write
  admin_note text check (char_length(btrim(admin_note)) between 1 and 500),
  -- 60 days after creation; null once claimed.
  expires_at timestamptz,
  created_by uuid not null references public.profile (id),
  created_at timestamptz not null default now()
);
create index draft_contact_phone on public.draft_contact (contact_phone) where contact_phone is not null;
alter table public.draft_contact enable row level security;
revoke all on public.draft_contact from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. claim_token — only the hash is kept
-- ---------------------------------------------------------------------------
create table public.claim_token (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  token_hash bytea not null unique,
  created_by uuid not null references public.profile (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references public.profile (id) on delete set null,
  revoked_at timestamptz
);
create unique index claim_token_one_live on public.claim_token (business_id) where used_at is null and revoked_at is null;
alter table public.claim_token enable row level security;
revoke all on public.claim_token from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. help_request — "Ask Aangan for help" + "Ask Aangan to confirm" (claim)
-- ---------------------------------------------------------------------------
create table public.help_request (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profile (id) on delete cascade,
  business_id uuid references public.business (id) on delete set null,
  kind text not null check (kind in ('make_page', 'fix_details', 'other', 'claim_confirm')),
  note text check (char_length(btrim(note)) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'done', 'approved', 'refused')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references public.profile (id) on delete set null,
  constraint closed_has_time check ((status = 'open') = (closed_at is null)),
  constraint outcome_fits_kind check (status in ('open', 'done') or kind = 'claim_confirm')
);
create index help_request_open on public.help_request (created_at) where status = 'open';
create unique index help_request_one_claim on public.help_request (business_id) where kind = 'claim_confirm' and status = 'open';
alter table public.help_request enable row level security;
revoke all on public.help_request from anon, authenticated, service_role;
grant select (id, business_id, kind, note, status, created_at, closed_at) on public.help_request to authenticated;
create policy "owner reads own requests" on public.help_request
  for select to authenticated using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 5. grievance — 24 h acknowledge / 15 day resolve
-- ---------------------------------------------------------------------------
create table public.grievance (
  id uuid primary key default gen_random_uuid(),
  ref int generated always as identity unique,
  profile_id uuid not null references public.profile (id) on delete cascade,
  category text check (category in ('listing', 'payment', 'safety', 'privacy', 'app', 'other')),
  body text not null check (char_length(btrim(body)) between 5 and 1000),
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now(),
  ack_due_at timestamptz not null default now() + interval '24 hours',
  resolve_due_at timestamptz not null default now() + interval '15 days',
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  reply_note text check (char_length(btrim(reply_note)) between 1 and 1000),
  handled_by uuid references public.profile (id) on delete set null,
  constraint ack_time check ((status = 'open') = (acknowledged_at is null)),
  constraint resolve_time check ((status = 'resolved') = (resolved_at is not null))
);
create index grievance_open on public.grievance (ack_due_at) where status <> 'resolved';
alter table public.grievance enable row level security;
revoke all on public.grievance from anon, authenticated, service_role;
grant select (id, ref, category, body, status, created_at, ack_due_at, resolve_due_at, acknowledged_at, resolved_at, reply_note)
  on public.grievance to authenticated;
create policy "owner reads own complaints" on public.grievance
  for select to authenticated using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 6. Helpers
-- ---------------------------------------------------------------------------
create or replace function private.name_key(p text)
returns text
language sql
immutable
set search_path = ''
as $$ select lower(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g')) $$;

create or replace function private.token_hash(p_token text)
returns bytea
language sql
immutable
set search_path = ''
as $$ select extensions.digest(convert_to(coalesce(p_token, ''), 'UTF8'), 'sha256') $$;

-- The caller's CONFIRMED mobile (91XXXXXXXXXX) or null.
create or replace function private.my_confirmed_phone()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(u.phone, '') from auth.users u
   where u.id = (select auth.uid()) and u.phone_confirmed_at is not null
$$;
revoke execute on function private.my_confirmed_phone() from public, anon, authenticated, service_role;

-- Is (phone, name) already a draft or a business whose owner has that mobile?
create or replace function private.is_duplicate(p_phone text, p_name text, p_except uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.draft_contact c join public.business b on b.id = c.business_id
     where c.contact_phone = p_phone and private.name_key(b.name) = private.name_key(p_name)
       and b.id is distinct from p_except
  ) or exists (
    select 1 from public.business b join public.profile p on p.id = b.owner_id
     where p.phone = p_phone and private.name_key(b.name) = private.name_key(p_name)
       and b.id is distinct from p_except
  )
$$;
revoke execute on function private.is_duplicate(text, text, uuid) from public, anon, authenticated, service_role;

-- Write one draft (insert when p_id is null, else update an UNCLAIMED draft). Constraints validate.
create or replace function private.draft_write(p_id uuid, p jsonb, p_source text, p_batch uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  tid smallint;
  bid uuid := p_id;
  cat text := nullif(btrim(p ->> 'category'), '');
begin
  select t.id into tid from public.tower t where t.code = upper(btrim(p ->> 'tower'));
  if tid is null then raise exception 'unknown tower' using errcode = '22023'; end if;
  if cat is null then raise exception 'category needed' using errcode = '22023'; end if;
  if (p ->> 'seen_on')::date > current_date + 1 then raise exception 'seen_on in the future' using errcode = '22023'; end if;
  if bid is null then
    insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id,
                                 created_by_admin, source, timings_note)
    values (null, p ->> 'type', cat, nullif(btrim(p ->> 'category_other'), ''), btrim(p ->> 'business_name'),
            'tower', tid, true, p_source, nullif(btrim(p ->> 'timings_note'), ''))
    returning id into bid;
    insert into public.draft_contact (business_id, import_batch_id, contact_phone, contact_name, claim_language,
                                      seen_on, admin_note, expires_at, created_by)
    values (bid, p_batch, p ->> 'contact_phone', nullif(btrim(p ->> 'contact_name'), ''),
            coalesce(nullif(p ->> 'claim_language', ''), 'en'), (p ->> 'seen_on')::date,
            nullif(btrim(p ->> 'admin_note'), ''), now() + interval '60 days', uid);
  else
    update public.business
       set type = p ->> 'type', category = cat, category_other = nullif(btrim(p ->> 'category_other'), ''),
           name = btrim(p ->> 'business_name'), tower_id = tid, timings_note = nullif(btrim(p ->> 'timings_note'), '')
     where id = bid and owner_id is null and created_by_admin;
    if not found then raise exception 'not an unclaimed draft' using errcode = 'P0002'; end if;
    update public.draft_contact
       -- No phone in the edit form = keep the one we have (the admin never sees it in full).
       set contact_phone = coalesce(nullif(p ->> 'contact_phone', ''), contact_phone), contact_name = nullif(btrim(p ->> 'contact_name'), ''),
           claim_language = coalesce(nullif(p ->> 'claim_language', ''), 'en'), seen_on = (p ->> 'seen_on')::date,
           admin_note = nullif(btrim(p ->> 'admin_note'), '')
     where business_id = bid;
  end if;
  return bid;
end;
$$;
revoke execute on function private.draft_write(uuid, jsonb, text, uuid) from public, anon, authenticated, service_role;

-- Hand a draft to its owner (direct claim or admin-approved).
create or replace function private.claim_apply(p_business uuid, p_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.business set owner_id = p_owner, claimed_at = now(), flagged_not_mine_at = null
   where id = p_business and owner_id is null;
  if not found then raise exception 'already claimed' using errcode = 'P0002'; end if;
  update public.draft_contact set contact_phone = null, contact_name = null, expires_at = null where business_id = p_business;
  update public.claim_token set revoked_at = now() where business_id = p_business and used_at is null and revoked_at is null;
  update public.profile set last_mode = 'host' where id = p_owner;
end;
$$;
revoke execute on function private.claim_apply(uuid, uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Admin: import
-- ---------------------------------------------------------------------------
-- Preview helper: which of these (phone, name) pairs already exist? Returns their positions (0-based).
create or replace function public.admin_import_duplicates(p_keys jsonb)
returns setof int
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select (k.ord - 1)::int
      from jsonb_array_elements(coalesce(p_keys, '[]'::jsonb)) with ordinality as k(v, ord)
     where k.ord <= 2000 and private.is_duplicate(k.v ->> 'phone', k.v ->> 'name');
end;
$$;
revoke execute on function public.admin_import_duplicates(jsonb) from public, anon;
grant execute on function public.admin_import_duplicates(jsonb) to authenticated;

-- Confirm: ONE transaction. Any bad row or a duplicate that appeared since the preview → nothing is saved.
create or replace function public.admin_import_drafts(p_file_name text, p_rows jsonb, p_failed int, p_skipped int)
returns table (batch_id uuid, created int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b uuid;
  r jsonb;
  d uuid;
  n int := 0;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 1000 then
    raise exception 'no rows' using errcode = '22023';
  end if;
  insert into public.import_batch (uploaded_by, file_name, rows_ok, rows_failed, rows_skipped)
  values (uid, left(btrim(p_file_name), 120), jsonb_array_length(p_rows), greatest(p_failed, 0), greatest(p_skipped, 0))
  returning id into b;
  for r in select * from jsonb_array_elements(p_rows) loop
    if private.is_duplicate(r ->> 'contact_phone', r ->> 'business_name') then
      raise exception 'duplicate since preview' using errcode = '23505';
    end if;
    d := private.draft_write(null, r, 'noticeboard', b);
    perform private.audit(uid, 'draft.created', 'business:' || d::text, 'import');
    n := n + 1;
  end loop;
  perform private.audit(uid, 'import.batch_created', 'import_batch:' || b::text);
  insert into private.auth_event_count (event, n) values ('import_rows_ok', n), ('draft_created', n)
  on conflict (day, event) do update set n = private.auth_event_count.n + excluded.n;
  if p_failed > 0 then
    insert into private.auth_event_count (event, n) values ('import_rows_failed', p_failed)
    on conflict (day, event) do update set n = private.auth_event_count.n + excluded.n;
  end if;
  return query select b, n;
end;
$$;
revoke execute on function public.admin_import_drafts(text, jsonb, int, int) from public, anon;
grant execute on function public.admin_import_drafts(text, jsonb, int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Admin: drafts (create / edit / delete / list / one)
-- ---------------------------------------------------------------------------
create or replace function public.admin_draft_save(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d uuid;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if private.is_duplicate(
       coalesce(nullif(p ->> 'contact_phone', ''), (select c.contact_phone from public.draft_contact c where c.business_id = p_id)),
       p ->> 'business_name', p_id) then
    raise exception 'duplicate' using errcode = '23505';
  end if;
  d := private.draft_write(p_id, p, 'concierge', null);
  if p_id is null then
    perform private.audit(uid, 'draft.created', 'business:' || d::text, 'by_hand');
    perform private.count_event('draft_created');
  else
    perform private.audit(uid, 'draft.edited', 'business:' || d::text);
  end if;
  return d;
end;
$$;
revoke execute on function public.admin_draft_save(uuid, jsonb) from public, anon;
grant execute on function public.admin_draft_save(uuid, jsonb) to authenticated;

create or replace function public.admin_draft_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  delete from public.business where id = p_id and owner_id is null and created_by_admin;
  if not found then raise exception 'not an unclaimed draft' using errcode = 'P0002'; end if;
  perform private.audit((select auth.uid()), 'draft.deleted', 'business:' || p_id::text);
end;
$$;
revoke execute on function public.admin_draft_delete(uuid) from public, anon;
grant execute on function public.admin_draft_delete(uuid) to authenticated;

-- Phone is never listed in full: last 4 digits only (opening it is admin_contact_phone, audited).
create or replace function public.admin_draft_list()
returns table (
  id uuid, name text, type text, category text, category_other text, tower text, source text,
  created_at timestamptz, expires_at timestamptz, claimed_at timestamptz, owner_name text,
  phone_last4 text, contact_name text, claim_language text, seen_on date, timings_note text, admin_note text,
  link_state text, link_expires_at timestamptz, flagged_not_mine_at timestamptz, claim_asked boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select b.id, b.name, b.type, b.category, b.category_other, t.code, b.source,
           b.created_at, c.expires_at, b.claimed_at, o.full_name,
           right(c.contact_phone, 4), c.contact_name, c.claim_language, c.seen_on, b.timings_note, c.admin_note,
           case when b.owner_id is not null then 'claimed'
                when lt.id is null then 'none'
                when lt.used_at is not null then 'used'
                when lt.revoked_at is not null then 'revoked'
                when lt.expires_at < now() then 'expired'
                else 'live' end,
           lt.expires_at, b.flagged_not_mine_at,
           exists (select 1 from public.help_request h where h.business_id = b.id and h.kind = 'claim_confirm' and h.status = 'open')
      from public.business b
      join public.draft_contact c on c.business_id = b.id
      left join public.tower t on t.id = b.tower_id
      left join public.profile o on o.id = b.owner_id
      left join lateral (
        select k.* from public.claim_token k where k.business_id = b.id order by k.created_at desc limit 1
      ) lt on true
     where b.created_by_admin
     order by (b.owner_id is null) desc, b.flagged_not_mine_at desc nulls last, b.created_at desc
     limit 500;
end;
$$;
revoke execute on function public.admin_draft_list() from public, anon;
grant execute on function public.admin_draft_list() to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Admin: claim link + opening a phone (both audited)
-- ---------------------------------------------------------------------------
create or replace function public.admin_claim_link_new(p_business uuid)
returns table (token text, phone text, contact_name text, claim_language text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  c public.draft_contact;
  tok text := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  exp timestamptz := now() + interval '14 days';
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select dc.* into c from public.draft_contact dc join public.business b on b.id = dc.business_id
   where dc.business_id = p_business and b.owner_id is null
   for update of dc;
  if not found or c.contact_phone is null then raise exception 'not an unclaimed draft' using errcode = 'P0002'; end if;
  update public.claim_token k set revoked_at = now() where k.business_id = p_business and k.used_at is null and k.revoked_at is null;
  insert into public.claim_token (business_id, token_hash, created_by, expires_at)
  values (p_business, private.token_hash(tok), uid, exp);
  update public.business set flagged_not_mine_at = null where id = p_business;
  perform private.audit(uid, 'claim.link_created', 'business:' || p_business::text);
  perform private.audit(uid, 'contact.phone_opened', 'business:' || p_business::text, 'claim_link');
  perform private.count_event('claim_sent');
  return query select tok, c.contact_phone, c.contact_name, c.claim_language, exp;
end;
$$;
revoke execute on function public.admin_claim_link_new(uuid) from public, anon;
grant execute on function public.admin_claim_link_new(uuid) to authenticated;

-- The phone of a draft contact, a requester or a complainant, with a logged reason.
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
  if p_reason not in ('claim_link', 'reply_request', 'reply_grievance', 'confirm_claim', 'other') then
    raise exception 'reason needed' using errcode = '22023';
  end if;
  if p_kind = 'business' then
    return query select c.contact_phone, c.contact_name, c.claim_language from public.draft_contact c where c.business_id = p_id and c.contact_phone is not null;
  elsif p_kind = 'help_request' then
    return query select p.phone, split_part(p.full_name, ' ', 1), p.locale from public.help_request h join public.profile p on p.id = h.profile_id where h.id = p_id and p.phone is not null;
  elsif p_kind = 'grievance' then
    return query select p.phone, split_part(p.full_name, ' ', 1), p.locale from public.grievance g join public.profile p on p.id = g.profile_id where g.id = p_id and p.phone is not null;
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

-- ---------------------------------------------------------------------------
-- 10. Host: claim (signed in). States: invalid | revoked | used | expired | claimed | ok
-- ---------------------------------------------------------------------------
create or replace function private.claim_state(k public.claim_token)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when k.id is null then 'invalid'
    when exists (select 1 from public.business b where b.id = k.business_id and b.owner_id is not null) then
      case when k.used_at is not null then 'used' else 'claimed' end
    when k.used_at is not null then 'used'
    when k.revoked_at is not null then 'revoked'
    when k.expires_at < now() then 'expired'
    else 'ok' end
$$;

create or replace function public.claim_preview(p_token text)
returns table (
  state text, is_mine boolean, name text, type text, category text, category_other text, tower text,
  timings_note text, contact_name text, has_phone boolean, phone_matches boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  k public.claim_token;
  st text;
  me text := private.my_confirmed_phone();
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into k from public.claim_token t where t.token_hash = private.token_hash(p_token);
  st := private.claim_state(k);
  if st <> 'ok' then
    return query select st, exists (select 1 from public.business b where b.id = k.business_id and b.owner_id = uid),
      null::text, null::text, null::text, null::text, null::text, null::text, null::text, me is not null, false;
    return;
  end if;
  return query
    select 'ok', false, b.name, b.type, b.category, b.category_other, t.code, b.timings_note, c.contact_name,
           me is not null, me is not null and me = c.contact_phone
      from public.business b
      join public.draft_contact c on c.business_id = b.id
      left join public.tower t on t.id = b.tower_id
     where b.id = k.business_id;
end;
$$;
revoke execute on function public.claim_preview(text) from public, anon;
grant execute on function public.claim_preview(text) to authenticated;

-- "Yes, it's mine". Returns claimed | mismatch | no_phone | <a non-ok state>.
create or replace function public.claim_accept(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  k public.claim_token;
  st text;
  me text := private.my_confirmed_phone();
  ph text;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into k from public.claim_token t where t.token_hash = private.token_hash(p_token) for update;
  st := private.claim_state(k);
  if st <> 'ok' then return st; end if;
  select c.contact_phone into ph from public.draft_contact c where c.business_id = k.business_id for update;
  if me is null then return 'no_phone'; end if;
  if ph is distinct from me then
    perform private.count_event('claim_mismatch');
    return 'mismatch';
  end if;
  update public.claim_token set used_at = now(), used_by = uid where id = k.id;
  perform private.claim_apply(k.business_id, uid);
  perform private.audit_user(uid, 'claim.accepted', 'business:' || k.business_id::text);
  perform private.count_event('claim_ok');
  return 'claimed';
end;
$$;
revoke execute on function public.claim_accept(text) from public, anon;
grant execute on function public.claim_accept(text) to authenticated;

-- "Ask Aangan to confirm": the link is spent; the admin decides in the requests inbox.
create or replace function public.claim_ask_confirm(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  k public.claim_token;
  st text;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into k from public.claim_token t where t.token_hash = private.token_hash(p_token) for update;
  st := private.claim_state(k);
  if st <> 'ok' then return st; end if;
  update public.claim_token set used_at = now(), used_by = uid where id = k.id;
  insert into public.help_request (profile_id, business_id, kind) values (uid, k.business_id, 'claim_confirm');
  perform private.audit_user(uid, 'claim.confirm_asked', 'business:' || k.business_id::text);
  perform private.count_event('request_opened');
  return 'asked';
end;
$$;
revoke execute on function public.claim_ask_confirm(text) from public, anon;
grant execute on function public.claim_ask_confirm(text) to authenticated;

-- "Not mine": the link dies and the draft is flagged for the admin.
create or replace function public.claim_reject(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  k public.claim_token;
  st text;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into k from public.claim_token t where t.token_hash = private.token_hash(p_token) for update;
  st := private.claim_state(k);
  if st <> 'ok' then return st; end if;
  update public.claim_token set revoked_at = now() where id = k.id;
  update public.business set flagged_not_mine_at = now() where id = k.business_id;
  perform private.audit_user(uid, 'claim.rejected', 'business:' || k.business_id::text);
  perform private.count_event('claim_rejected');
  return 'rejected';
end;
$$;
revoke execute on function public.claim_reject(text) from public, anon;
grant execute on function public.claim_reject(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Host / resident: ask for help, raise a complaint
-- ---------------------------------------------------------------------------
create or replace function public.help_request_open(p_kind text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  rid uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_kind not in ('make_page', 'fix_details', 'other') then raise exception 'bad kind' using errcode = '22023'; end if;
  if (select count(*) from public.help_request h where h.profile_id = uid and h.status = 'open') >= 5 then
    raise exception 'too many open requests' using errcode = '54000';
  end if;
  insert into public.help_request (profile_id, business_id, kind, note)
  values (uid,
          (select b.id from public.business b where b.owner_id = uid order by b.claimed_at desc nulls last, b.created_at desc limit 1),
          p_kind, nullif(btrim(p_note), ''))
  returning help_request.id into rid;
  perform private.count_event('request_opened');
  return rid;
end;
$$;
revoke execute on function public.help_request_open(text, text) from public, anon;
grant execute on function public.help_request_open(text, text) to authenticated;

create or replace function public.grievance_open(p_category text, p_body text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r int;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.grievance g where g.profile_id = uid and g.created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many today' using errcode = '54000';
  end if;
  insert into public.grievance (profile_id, category, body)
  values (uid, nullif(p_category, ''), btrim(p_body))
  returning ref into r;
  perform private.count_event('grievance_opened');
  return r;
end;
$$;
revoke execute on function public.grievance_open(text, text) from public, anon;
grant execute on function public.grievance_open(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 12. Admin: requests inbox
-- ---------------------------------------------------------------------------
create or replace function public.admin_request_list(p_open boolean)
returns table (
  id uuid, kind text, note text, status text, created_at timestamptz, closed_at timestamptz,
  person_name text, has_phone boolean, phone_matches boolean, business_id uuid, business_name text, closed_by_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select h.id, h.kind, h.note, h.status, h.created_at, h.closed_at,
           p.full_name, p.phone is not null,
           -- For "Ask Aangan to confirm": does the person's mobile match the draft's? (never the number)
           (h.kind = 'claim_confirm' and c.contact_phone is not null and c.contact_phone = p.phone),
           h.business_id, b.name, cb.full_name
      from public.help_request h
      join public.profile p on p.id = h.profile_id
      left join public.business b on b.id = h.business_id
      left join public.draft_contact c on c.business_id = h.business_id
      left join public.profile cb on cb.id = h.closed_by
     where (h.status = 'open') = p_open
     order by case when p_open then h.created_at end asc, case when not p_open then h.closed_at end desc
     limit 200;
end;
$$;
revoke execute on function public.admin_request_list(boolean) from public, anon;
grant execute on function public.admin_request_list(boolean) to authenticated;

-- Outcome: 'done' (help) · 'approved' / 'refused' (claim confirm).
create or replace function public.admin_request_close(p_id uuid, p_outcome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  h public.help_request;
  target text := 'help_request:' || p_id::text;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into h from public.help_request r where r.id = p_id for update;
  if not found or h.status <> 'open' then raise exception 'not open' using errcode = 'P0002'; end if;
  if h.kind = 'claim_confirm' then
    if p_outcome not in ('approved', 'refused') then raise exception 'bad outcome' using errcode = '22023'; end if;
    if p_outcome = 'approved' then
      if h.business_id is null then raise exception 'draft gone' using errcode = 'P0002'; end if;
      perform private.claim_apply(h.business_id, h.profile_id);
      perform private.audit(uid, 'claim.approved', 'business:' || h.business_id::text);
      perform private.count_event('claim_ok');
    else
      perform private.audit(uid, 'claim.refused', case when h.business_id is null then target else 'business:' || h.business_id::text end);
    end if;
  elsif p_outcome <> 'done' then
    raise exception 'bad outcome' using errcode = '22023';
  end if;
  update public.help_request set status = p_outcome, closed_at = now(), closed_by = uid where id = p_id;
  perform private.audit(uid, 'request.closed', target, p_outcome);
end;
$$;
revoke execute on function public.admin_request_close(uuid, text) from public, anon;
grant execute on function public.admin_request_close(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 13. Admin: grievance inbox
-- ---------------------------------------------------------------------------
create or replace function public.admin_grievance_list()
returns table (
  id uuid, ref int, category text, body text, status text, created_at timestamptz, ack_due_at timestamptz,
  resolve_due_at timestamptz, acknowledged_at timestamptz, resolved_at timestamptz, reply_note text,
  person_name text, has_phone boolean, handled_by_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select g.id, g.ref, g.category, g.body, g.status, g.created_at, g.ack_due_at, g.resolve_due_at,
           g.acknowledged_at, g.resolved_at, g.reply_note, p.full_name, p.phone is not null, hb.full_name
      from public.grievance g
      join public.profile p on p.id = g.profile_id
      left join public.profile hb on hb.id = g.handled_by
     order by (g.status = 'resolved'), case when g.status = 'open' then g.ack_due_at else g.resolve_due_at end asc,
              g.resolved_at desc nulls last
     limit 300;
end;
$$;
revoke execute on function public.admin_grievance_list() from public, anon;
grant execute on function public.admin_grievance_list() to authenticated;

-- open → acknowledged → resolved (open → resolved also acknowledges). A reply note is shown to the person.
create or replace function public.admin_grievance_update(p_id uuid, p_status text, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g public.grievance;
  target text := 'grievance:' || p_id::text;
  reply text := nullif(btrim(p_reply), '');
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_status not in ('acknowledged', 'resolved') then raise exception 'bad status' using errcode = '22023'; end if;
  select * into g from public.grievance x where x.id = p_id for update;
  if not found or g.status = 'resolved' then raise exception 'not open' using errcode = 'P0002'; end if;
  -- Acknowledged again = only a new reply note (refused without one).
  if p_status = 'acknowledged' and g.status <> 'open' and reply is null then raise exception 'already acknowledged' using errcode = 'P0002'; end if;
  update public.grievance
     set status = p_status,
         acknowledged_at = coalesce(acknowledged_at, now()),
         resolved_at = case when p_status = 'resolved' then now() end,
         reply_note = coalesce(reply, reply_note),
         handled_by = uid
   where id = p_id;
  if not (p_status = 'acknowledged' and g.status = 'acknowledged') then
    perform private.audit(uid, 'grievance.' || p_status, target);
  end if;
  if reply is not null then perform private.audit(uid, 'grievance.replied', target); end if;
end;
$$;
revoke execute on function public.admin_grievance_update(uuid, text, text) from public, anon;
grant execute on function public.admin_grievance_update(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 14. Admin: dashboard (counts only)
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
-- 15. Retention: unclaimed drafts are deleted after 60 days (daily job, secret key only)
-- ---------------------------------------------------------------------------
create or replace function public.system_expire_drafts()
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
    select b.id from public.business b join public.draft_contact c on c.business_id = b.id
     where b.owner_id is null and b.created_by_admin and c.expires_at < now()
     for update of b skip locked
     limit 500
  loop
    delete from public.business where id = d;  -- contact (phone) + claim links go with it (cascade)
    perform private.audit(null, 'draft.expired', 'business:' || d::text);
    perform private.count_event('draft_expired');
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.system_expire_drafts() from public, anon, authenticated;
grant execute on function public.system_expire_drafts() to service_role;
