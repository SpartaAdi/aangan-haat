-- S2 · Onboarding + sign-in + consent
-- Tables: society, tower, profile, resident_prefs, consent, business (drafts), sms_challenge.
-- ARCHITECTURE.md §3 / §4. Rule: RLS on every table, deny by default, explicit column grants.

-- ---------------------------------------------------------------------------
-- 0. Restrictive defaults: nothing new in `public` is reachable by the API roles
--    unless a migration grants it explicitly.
-- ---------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

-- updated_at helper
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. society + tower (public facts: the tower list is printed on the gate)
-- ---------------------------------------------------------------------------
create table public.society (
  id smallint generated always as identity primary key,
  name text not null unique check (char_length(name) between 1 and 120)
);

create table public.tower (
  id smallint generated always as identity primary key,
  society_id smallint not null references public.society (id) on delete restrict,
  block text not null check (block in ('A', 'B')),
  number smallint not null check (number between 1 and 99),
  code text generated always as (block || number::text) stored,
  sort smallint not null,
  unique (society_id, block, number),
  unique (code)
);

alter table public.society enable row level security;
alter table public.tower enable row level security;
revoke all on public.society, public.tower from anon, authenticated;
grant select on public.society, public.tower to anon, authenticated;
create policy "society is public" on public.society for select to anon, authenticated using (true);
create policy "tower list is public" on public.tower for select to anon, authenticated using (true);

-- Seed: Tulip Violet, A1–A6 and B1–B24 (30 towers). Editable later in admin (S3).
insert into public.society (name) values ('Tulip Violet, Sector 69, Gurugram');
insert into public.tower (society_id, block, number, sort)
select s.id, 'A', n, n from public.society s, generate_series(1, 6) n
union all
select s.id, 'B', n, 100 + n from public.society s, generate_series(1, 24) n;

-- ---------------------------------------------------------------------------
-- 2. profile — one row per auth user, created by trigger at first sign-in.
--    Users may edit only harmless columns. roles / flat_status / is_adult_declared
--    are set by triggers or (later) admin functions, never directly.
-- ---------------------------------------------------------------------------
create table public.profile (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text,
  full_name text check (char_length(btrim(full_name)) between 1 and 80),
  tower_id smallint references public.tower (id),
  flat_no text check (flat_no ~ '^[AB][0-9]{1,2}-[0-9]{2,4}$'),
  flat_status text not null default 'unverified' check (flat_status in ('unverified', 'pending', 'verified')),
  is_adult_declared boolean not null default false,
  roles text[] not null default '{resident}' check (roles <@ array['resident', 'host', 'admin']::text[] and cardinality(roles) >= 1),
  last_mode text not null default 'resident' check (last_mode in ('resident', 'host')),
  locale text not null default 'en' check (locale in ('en', 'hi')),
  text_size text not null default 'normal' check (text_size in ('normal', 'large')),
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Host view only once the person actually has a host page.
  constraint host_mode_needs_host_role check (last_mode = 'resident' or 'host' = any (roles))
);
create trigger profile_touch before update on public.profile for each row execute function public.touch_updated_at();

alter table public.profile enable row level security;
revoke all on public.profile from anon, authenticated;
grant select on public.profile to authenticated;
grant update (full_name, tower_id, last_mode, locale, text_size) on public.profile to authenticated;

create policy "owner reads own profile" on public.profile
  for select to authenticated using (id = (select auth.uid()));
create policy "owner updates own profile" on public.profile
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Mirror auth.users into profile (phone + last sign-in), security definer so the
-- auth schema never needs grants for the API roles.
create or replace function public.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.profile (id, phone, last_sign_in_at)
    values (new.id, nullif(new.phone, ''), new.last_sign_in_at)
    on conflict (id) do nothing;
  else
    update public.profile
       set phone = nullif(new.phone, ''),
           last_sign_in_at = new.last_sign_in_at
     where id = new.id
       and (phone is distinct from nullif(new.phone, '') or last_sign_in_at is distinct from new.last_sign_in_at);
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_auth_user();
create trigger on_auth_user_updated after update of phone, last_sign_in_at on auth.users
  for each row execute function public.handle_auth_user();

-- ---------------------------------------------------------------------------
-- 3. resident_prefs — filter preferences only. No child rows, no names (DESIGN.md §5.3).
-- ---------------------------------------------------------------------------
create table public.resident_prefs (
  profile_id uuid primary key default auth.uid() references public.profile (id) on delete cascade,
  interests text[] not null default '{}' check (interests <@ array['learn', 'food', 'services', 'made', 'events']::text[]),
  kid_age_bands text[] not null default '{}' check (kid_age_bands <@ array['2-4', '5-7', '8-10', '11-13']::text[]),
  no_kids boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint no_kids_means_no_bands check (not no_kids or cardinality(kid_age_bands) = 0)
);
create trigger resident_prefs_touch before update on public.resident_prefs for each row execute function public.touch_updated_at();

alter table public.resident_prefs enable row level security;
revoke all on public.resident_prefs from anon, authenticated;
grant select, delete on public.resident_prefs to authenticated;
grant insert (profile_id, interests, kid_age_bands, no_kids) on public.resident_prefs to authenticated;
grant update (interests, kid_age_bands, no_kids) on public.resident_prefs to authenticated;

create policy "owner reads own prefs" on public.resident_prefs
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "owner inserts own prefs" on public.resident_prefs
  for insert to authenticated with check (profile_id = (select auth.uid()));
create policy "owner updates own prefs" on public.resident_prefs
  for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy "owner deletes own prefs" on public.resident_prefs
  for delete to authenticated using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. consent — append-only log. One row per decision: purpose, yes/no, when, which wording.
--    The current state of a purpose = its latest row (see consent_current).
--    decided_at is set by the database; users cannot back-date or edit rows.
-- ---------------------------------------------------------------------------
create table public.consent (
  id bigint generated always as identity primary key,
  profile_id uuid not null default auth.uid() references public.profile (id) on delete cascade,
  -- Sign-up asks only account-level purposes: adult_declaration + terms_privacy (required), alerts (optional).
  -- class_photos / batchmate_visibility are asked per child on the add-a-child screens (S10, Legal Pack D/E).
  purpose text not null check (purpose in ('adult_declaration', 'terms_privacy', 'alerts', 'class_photos', 'batchmate_visibility')),
  granted boolean not null,
  decided_at timestamptz not null default now(),
  text_version text not null check (text_version ~ '^[a-z0-9.-]{1,40}$'),
  locale text not null check (locale in ('en', 'hi'))
);
create index consent_profile_purpose on public.consent (profile_id, purpose, decided_at desc, id desc);

alter table public.consent enable row level security;
revoke all on public.consent from anon, authenticated;
grant select on public.consent to authenticated;
grant insert (purpose, granted, text_version, locale) on public.consent to authenticated;

create policy "owner reads own consent log" on public.consent
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "owner adds to own consent log" on public.consent
  for insert to authenticated with check (profile_id = (select auth.uid()));

-- Latest decision per purpose. security_invoker so the table's RLS applies.
create view public.consent_current
with (security_invoker = true) as
select distinct on (profile_id, purpose) profile_id, purpose, granted, decided_at, text_version, locale
from public.consent
order by profile_id, purpose, decided_at desc, id desc;
revoke all on public.consent_current from anon, authenticated;
grant select on public.consent_current to authenticated;

-- The adult declaration also flips profile.is_adult_declared (users can't set it directly).
create or replace function public.sync_adult_declaration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.purpose = 'adult_declaration' then
    update public.profile set is_adult_declared = new.granted where id = new.profile_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_adult_declaration() from public, anon, authenticated;
create trigger consent_adult after insert on public.consent
  for each row execute function public.sync_adult_declaration();

-- ---------------------------------------------------------------------------
-- 5. business — S2 stores host drafts only. Publishing, FSSAI, UPI and admin fields
--    are not writable by users (later segments add audited functions).
-- ---------------------------------------------------------------------------
create table public.business (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profile (id) on delete cascade,
  type text not null check (type in ('class', 'food', 'service', 'made', 'event')),
  category text not null check (category ~ '^[a-z_]{2,30}$'),
  category_other text check (char_length(btrim(category_other)) between 1 and 40),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  bio text check (char_length(bio) <= 500),
  location_kind text not null default 'tower' check (location_kind in ('tower', 'clubhouse')),
  tower_id smallint references public.tower (id),
  audience text[] not null default '{everyone}' check (
    cardinality(audience) >= 1
    and audience <@ array['2-4', '5-7', '8-10', '11-13', 'adults', 'everyone']::text[]
    and (not ('everyone' = any (audience)) or cardinality(audience) = 1)
  ),
  status text not null default 'draft' check (status in ('draft', 'live', 'paused')),
  upi_id text,
  fssai_no text check (fssai_no ~ '^[0-9]{14}$'),
  fssai_status text not null default 'none' check (fssai_status in ('none', 'pending', 'checked', 'rejected')),
  rwa_permission_on_file_date date,
  created_by_admin boolean not null default false,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint other_needs_text check (category <> 'other' or category_other is not null),
  constraint tower_needs_tower check (location_kind = 'clubhouse' or tower_id is not null)
);
create index business_owner on public.business (owner_id);
create trigger business_touch before update on public.business for each row execute function public.touch_updated_at();

alter table public.business enable row level security;
revoke all on public.business from anon, authenticated;
grant select on public.business to authenticated;
grant insert (id, type, category, category_other, name, bio, location_kind, tower_id, audience) on public.business to authenticated;
grant update (type, category, category_other, name, bio, location_kind, tower_id, audience) on public.business to authenticated;
grant delete on public.business to authenticated;

create policy "owner reads own businesses" on public.business
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner creates own draft" on public.business
  for insert to authenticated with check (owner_id = (select auth.uid()) and status = 'draft');
create policy "owner edits own business" on public.business
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner deletes own draft" on public.business
  for delete to authenticated using (owner_id = (select auth.uid()) and status = 'draft');

-- Saving a first draft makes the person a host (so "Switch to host view" appears).
create or replace function public.grant_host_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profile
     set roles = array_append(roles, 'host')
   where id = new.owner_id and not ('host' = any (roles));
  return new;
end;
$$;
revoke execute on function public.grant_host_role() from public, anon, authenticated;
create trigger business_grants_host after insert on public.business
  for each row execute function public.grant_host_role();

-- ---------------------------------------------------------------------------
-- 6. sms_challenge — the bridge between Supabase's code and VerifyNow's (src/lib/auth/sms-bridge.ts).
--    Lives in a PRIVATE schema the API never exposes. Only four server functions touch it, and only
--    the server's secret key (service_role) may call them. Supabase's code is stored AES-GCM encrypted
--    by the app (key from env), the row is deleted the moment it's used, after 5 wrong codes, or after
--    10 minutes (checked on every read, plus a once-a-minute sweep), whichever comes first.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.sms_challenge (
  phone text primary key check (phone ~ '^91[6-9][0-9]{9}$'),
  kind text not null check (kind in ('sms', 'phone_change')),
  otp_cipher text not null,
  provider_ref text not null,
  wrong_attempts smallint not null default 0 check (wrong_attempts between 0 and 5),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table private.sms_challenge enable row level security;
revoke all on private.sms_challenge from public, anon, authenticated;

create or replace function public.sms_challenge_put(p_phone text, p_kind text, p_cipher text, p_ref text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.sms_challenge where expires_at < now();
  insert into private.sms_challenge (phone, kind, otp_cipher, provider_ref)
  values (p_phone, p_kind, p_cipher, p_ref)
  on conflict (phone) do update
    set kind = excluded.kind, otp_cipher = excluded.otp_cipher, provider_ref = excluded.provider_ref,
        wrong_attempts = 0, created_at = now(), expires_at = now() + interval '10 minutes';
$$;

-- Returns the live challenge (or nothing). Expired rows are deleted first.
create or replace function public.sms_challenge_get(p_phone text, p_kind text)
returns table (otp_cipher text, provider_ref text, wrong_attempts smallint)
language sql
security definer
set search_path = ''
as $$
  delete from private.sms_challenge where expires_at < now();
  select c.otp_cipher, c.provider_ref, c.wrong_attempts
    from private.sms_challenge c
   where c.phone = p_phone and c.kind = p_kind and c.wrong_attempts < 5;
$$;

-- Counts a wrong code; the 5th wrong code deletes the challenge. Returns attempts left (0 = gone).
create or replace function public.sms_challenge_wrong(p_phone text)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  n smallint;
begin
  update private.sms_challenge set wrong_attempts = wrong_attempts + 1
   where phone = p_phone returning wrong_attempts into n;
  if n is null then return 0; end if;
  if n >= 5 then
    delete from private.sms_challenge where phone = p_phone;
    return 0;
  end if;
  return 5 - n;
end;
$$;

create or replace function public.sms_challenge_clear(p_phone text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.sms_challenge where phone = p_phone;
$$;

revoke execute on function public.sms_challenge_put(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.sms_challenge_get(text, text) from public, anon, authenticated;
revoke execute on function public.sms_challenge_wrong(text) from public, anon, authenticated;
revoke execute on function public.sms_challenge_clear(text) from public, anon, authenticated;
grant execute on function public.sms_challenge_put(text, text, text, text) to service_role;
grant execute on function public.sms_challenge_get(text, text) to service_role;
grant execute on function public.sms_challenge_wrong(text) to service_role;
grant execute on function public.sms_challenge_clear(text) to service_role;

-- Once-a-minute sweep so nothing outlives 10 minutes even if nobody reads it again.
create extension if not exists pg_cron;
select cron.schedule('aangan-sms-challenge-expiry', '* * * * *', $$delete from private.sms_challenge where expires_at < now()$$);
