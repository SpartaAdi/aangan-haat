-- S12b · Launch hardening, run 2 of 2 (21 Dec 2026). Additive only (Segment rule 2): new tables, new functions,
-- business_publish replaced in place (same signature), and two REVOKEs. No DROP, rename or NOT NULL on an
-- existing column.
--
-- 1. Host Agreement (`launch-1`): a host ticks it once before their first publish (Q3: its own table, not a new
--    consent purpose, so consent_purpose_check stays untouched). business_publish() refuses without it (errcode
--    P0H01). Pages already live or paused are NOT touched: their hosts are asked on host screens (app side).
-- 2. Re-accept: legal_accept(version) logs adult_declaration + terms_privacy at the new wording in one step.
-- 3. CSP reports (Q2, Report-Only): per-day counts by directive + blocked host. No URLs with query strings,
--    no user ids. Written only by the server route (service_role); read by the admin.
-- 4. Old aliases: phone_event_bump (S2b alias) and the 1-argument photo_start(uuid) (S4) are unused since S5 /
--    S2b; REVOKE only (drop after launch).

-- ---------------------------------------------------------------------------------------------------------------
-- 1 · Host Agreement
-- ---------------------------------------------------------------------------------------------------------------
-- The version the app shows today. A new wording = replace this function (one line) in a later migration.
create or replace function private.host_agreement_version()
returns text
language sql
immutable
set search_path = ''
as $$ select 'launch-1'::text $$;
revoke execute on function private.host_agreement_version() from public, anon, authenticated, service_role;

-- Same for Terms + Privacy (LEGAL_VERSION in src/lib/legal/config.ts). legal_accept logs only this version.
create or replace function private.legal_version()
returns text
language sql
immutable
set search_path = ''
as $$ select 'launch-1'::text $$;
revoke execute on function private.legal_version() from public, anon, authenticated, service_role;

create table public.host_agreement_acceptance (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profile (id) on delete cascade,
  version text not null check (version ~ '^[a-z0-9.-]{1,40}$'),
  locale text not null check (locale in ('en', 'hi')),
  accepted_at timestamptz not null default now(),
  unique (profile_id, version)
);
comment on table public.host_agreement_acceptance is
  'S12b: a host ticked the Host Agreement (this wording) before publishing. Owner reads own; written only by host_agreement_accept().';

alter table public.host_agreement_acceptance enable row level security;
revoke all on public.host_agreement_acceptance from public, anon, authenticated;
grant select on public.host_agreement_acceptance to authenticated;
create policy "owner reads own host agreement" on public.host_agreement_acceptance
  for select to authenticated using (profile_id = (select auth.uid()));

create or replace function public.host_agreement_accept(p_version text, p_locale text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_version is distinct from private.host_agreement_version() then
    raise exception 'not the current Host Agreement' using errcode = '22023';
  end if;
  if p_locale not in ('en', 'hi') then raise exception 'bad locale' using errcode = '22023'; end if;
  insert into public.host_agreement_acceptance (profile_id, version, locale)
  values (uid, p_version, p_locale)
  on conflict (profile_id, version) do nothing;
  -- Logged once per version: a second tap changes nothing and writes nothing.
  if found then perform private.audit_user(uid, 'host_agreement.accepted', 'profile:' || uid::text); end if;
end;
$$;
revoke execute on function public.host_agreement_accept(text, text) from public, anon;
grant execute on function public.host_agreement_accept(text, text) to authenticated;

-- Has the signed-in person ticked the current Host Agreement?
create or replace function public.host_agreement_done()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.host_agreement_acceptance a
     where a.profile_id = (select auth.uid()) and a.version = private.host_agreement_version()
  );
$$;
revoke execute on function public.host_agreement_done() from public, anon;
grant execute on function public.host_agreement_done() to authenticated;

-- When this migration ran. Every page published after it went through business_publish's tick check, so only
-- pages published before it can belong to a host who never ticked.
create table private.host_agreement_since (at timestamptz not null default now(), one boolean primary key default true check (one));
insert into private.host_agreement_since default values;
alter table private.host_agreement_since enable row level security;
revoke all on private.host_agreement_since from public, anon, authenticated;

-- Host screens ask once per request: does this person run a live or paused page from before the tick existed, and
-- still owe the current tick?
create or replace function public.host_agreement_needed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business b
     where b.owner_id = (select auth.uid()) and b.status in ('live', 'paused') and b.closed_at is null
       and b.published_at < (select h.at from private.host_agreement_since h)
  ) and not exists (
    select 1 from public.host_agreement_acceptance a
     where a.profile_id = (select auth.uid()) and a.version = private.host_agreement_version()
  );
$$;
revoke execute on function public.host_agreement_needed() from public, anon;
grant execute on function public.host_agreement_needed() to authenticated;

-- Same as S7d, plus: the current Host Agreement must be ticked (P0H01). Re-publishing a live page stays a no-op.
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
revoke execute on function public.business_publish(uuid) from public, anon;
grant execute on function public.business_publish(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2 · Re-accept the Terms + Privacy at a new wording
-- ---------------------------------------------------------------------------------------------------------------
-- Logs both required purposes at p_version in one transaction. The app passes LEGAL_VERSION; the format check here
-- matches consent.text_version. Optional consents are not touched (their wording did not change in launch-1).
create or replace function public.legal_accept(p_version text, p_locale text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_version is distinct from private.legal_version() then raise exception 'not the current wording' using errcode = '22023'; end if;
  if p_locale is null or p_locale not in ('en', 'hi') then raise exception 'bad locale' using errcode = '22023'; end if;
  insert into public.consent (profile_id, purpose, granted, text_version, locale)
  values (uid, 'adult_declaration', true, p_version, p_locale),
         (uid, 'terms_privacy', true, p_version, p_locale);
end;
$$;
revoke execute on function public.legal_accept(text, text) from public, anon;
grant execute on function public.legal_accept(text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2b · Security review F2/F3: the Send SMS hook keeps a code only when this server asked for it
-- ---------------------------------------------------------------------------------------------------------------
-- bridgePhone (after checking the Firebase token) writes a 30-second "expected" row, then asks Supabase for a code.
-- The hook takes the row (single use). A code someone asked Supabase for directly finds no row: nothing is kept,
-- the hook answers with an error, and there is nothing for the server to finish a sign-in with.
create table private.sms_expect (
  phone text primary key check (phone ~ '^91[6-9][0-9]{9}$'),
  kind text not null check (kind in ('sms', 'phone_change')),
  expires_at timestamptz not null default now() + interval '30 seconds'
);
comment on table private.sms_expect is 'S12b: phone codes this server asked for in the last 30 s. No codes stored.';
alter table private.sms_expect enable row level security;
revoke all on private.sms_expect from public, anon, authenticated;

create or replace function public.sms_expect_put(p_phone text, p_kind text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.sms_expect where expires_at < now();
  insert into private.sms_expect (phone, kind) values (p_phone, p_kind)
  on conflict (phone) do update set kind = excluded.kind, expires_at = now() + interval '30 seconds';
$$;

create or replace function public.sms_expect_take(p_phone text, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.sms_expect e where e.phone = p_phone and e.kind = p_kind and e.expires_at >= now();
  return found;
end;
$$;
revoke execute on function public.sms_expect_put(text, text) from public, anon, authenticated;
revoke execute on function public.sms_expect_take(text, text) from public, anon, authenticated;
grant execute on function public.sms_expect_put(text, text) to service_role;
grant execute on function public.sms_expect_take(text, text) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 3 · CSP violation counts (Report-Only)
-- ---------------------------------------------------------------------------------------------------------------
create table private.csp_report_count (
  day date not null default ((now() at time zone 'Asia/Kolkata')::date),
  directive text not null check (directive ~ '^[a-z-]{1,40}$'),
  blocked_host text not null check (char_length(blocked_host) between 1 and 120),
  n int not null default 1 check (n >= 1),
  primary key (day, directive, blocked_host)
);
comment on table private.csp_report_count is
  'S12b: Content-Security-Policy (Report-Only) violations per day, directive and blocked host. No personal data. Kept 90 days.';
alter table private.csp_report_count enable row level security;
revoke all on private.csp_report_count from public, anon, authenticated;

-- Called only by /api/csp-report (service_role). The route reduces each report to directive + host first.
create or replace function public.csp_report_bump(p_directive text, p_host text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d text := lower(left(coalesce(p_directive, ''), 40));
  h text := lower(left(coalesce(p_host, ''), 120));
begin
  if d !~ '^[a-z-]{1,40}$' or h = '' then return; end if;
  -- A stranger can post junk: at most 500 different (directive, host) rows a day; existing rows still count up.
  if not exists (select 1 from private.csp_report_count c where c.day = (now() at time zone 'Asia/Kolkata')::date and c.directive = d and c.blocked_host = h)
     and (select count(*) from private.csp_report_count c where c.day = (now() at time zone 'Asia/Kolkata')::date) >= 500 then
    return;
  end if;
  insert into private.csp_report_count (directive, blocked_host) values (d, h)
  on conflict (day, directive, blocked_host) do update set n = least(private.csp_report_count.n + 1, 1000000000);
end;
$$;
revoke execute on function public.csp_report_bump(text, text) from public, anon, authenticated;
grant execute on function public.csp_report_bump(text, text) to service_role;

-- Admin (aal2): the last 7 days, biggest first.
create or replace function public.admin_csp_reports()
returns table (directive text, blocked_host text, n bigint, last_day date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select c.directive, c.blocked_host, sum(c.n)::bigint, max(c.day)
      from private.csp_report_count c
     where c.day > (now() at time zone 'Asia/Kolkata')::date - 7
     group by c.directive, c.blocked_host
     order by 3 desc
     limit 50;
end;
$$;
revoke execute on function public.admin_csp_reports() from public, anon;
grant execute on function public.admin_csp_reports() to authenticated;

-- Keep 90 days (runs with the other nightly sweeps).
select cron.schedule('aangan-csp-report-sweep', '23 3 * * *', $$
  delete from private.csp_report_count where day < (now() at time zone 'Asia/Kolkata')::date - 90;
$$);

-- ---------------------------------------------------------------------------------------------------------------
-- 4 · Old aliases: REVOKE, never DROP (Segment rule 2)
-- ---------------------------------------------------------------------------------------------------------------
revoke execute on function public.phone_event_bump(text) from public, anon, authenticated, service_role;
comment on function public.phone_event_bump(text) is 'Unused since S12b (S2b alias of auth_event_bump). Drop after launch.';
revoke execute on function public.photo_start(uuid) from public, anon, authenticated, service_role;
comment on function public.photo_start(uuid) is 'Unused since S12b (S4 one-argument version; the app calls photo_start(uuid, text)). Drop after launch.';
