-- S2 follow-up (28 Nov 2026): Firebase phone sign-in. Three small PRIVATE tables, server-only:
--   rate_hit          per-IP / per-number throttling on our sign-in routes (keys are HMAC hashes, never raw IPs or numbers)
--   used_phone_token  each Firebase ID token completes at most ONE sign-in (SHA-256 of the token, kept 2 hours)
--   phone_event_count blocked / failed sends as DAILY COUNTS ONLY (no numbers, no IPs) to tune reCAPTCHA
-- Same pattern as sms_challenge: private schema, RLS on, no grants; only service_role may call the functions.

create table private.rate_hit (
  bucket text not null check (bucket ~ '^[a-z_]{1,32}$'),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{32,64}$'),
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, key_hash, window_start)
);
alter table private.rate_hit enable row level security;
revoke all on private.rate_hit from public, anon, authenticated;

create table private.used_phone_token (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  used_at timestamptz not null default now()
);
alter table private.used_phone_token enable row level security;
revoke all on private.used_phone_token from public, anon, authenticated;

create table private.phone_event_count (
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  event text not null check (event ~ '^[a-z_]{1,32}$'),
  n integer not null default 0,
  primary key (day, event)
);
alter table private.phone_event_count enable row level security;
revoke all on private.phone_event_count from public, anon, authenticated;

-- true = allowed (and counted); false = over the limit for this window.
create or replace function public.rate_limit_hit(p_bucket text, p_key_hash text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into private.rate_hit (bucket, key_hash, window_start, hits)
  values (p_bucket, p_key_hash, w, 1)
  on conflict (bucket, key_hash, window_start) do update set hits = private.rate_hit.hits + 1
  returning hits into n;
  return n <= p_limit;
end;
$$;

-- true = first use of this token; false = already used.
create or replace function public.phone_token_claim(p_token_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.used_phone_token (token_hash) values (p_token_hash);
  return true;
exception when unique_violation then
  return false;
end;
$$;

create or replace function public.phone_event_bump(p_event text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.phone_event_count (event, n) values (p_event, 1)
  on conflict (day, event) do update set n = private.phone_event_count.n + 1;
$$;

revoke execute on function public.rate_limit_hit(text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.phone_token_claim(text) from public, anon, authenticated;
revoke execute on function public.phone_event_bump(text) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, integer, integer) to service_role;
grant execute on function public.phone_token_claim(text) to service_role;
grant execute on function public.phone_event_bump(text) to service_role;

-- Sweeps: throttle windows after a day, used tokens after 2 hours (tokens live 1 hour), counts after 180 days.
select cron.schedule('aangan-phone-auth-sweep', '7 * * * *', $$
  delete from private.rate_hit where window_start < now() - interval '1 day';
  delete from private.used_phone_token where used_at < now() - interval '2 hours';
  delete from private.phone_event_count where day < current_date - 180;
$$);
