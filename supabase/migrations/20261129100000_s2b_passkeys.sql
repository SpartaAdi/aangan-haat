-- S2b (29 Nov 2026): passkeys. No new personal data: Supabase Auth keeps the passkeys themselves
-- (auth.webauthn_credentials). Here only the DAILY COUNTS grow, so the count table becomes generic:
--   private.phone_event_count → private.auth_event_count (same columns: day, event, n — no IDs, no IPs)
--   public.auth_event_bump(event)  new name the app calls
--   public.phone_event_bump(event) kept as a thin alias so the code already on production keeps
--                                  counting until this branch is merged (drop in S12).
-- Passkey events: pk_offer_shown, pk_offer_accepted, pk_offer_dismissed, pk_registered,
-- pk_register_failed, pk_signin_ok, pk_signin_cancelled, pk_signin_failed, pk_removed.
-- Per-IP limits on the passkey start calls reuse private.rate_hit (buckets pk_signin_ip, pk_register_ip).

alter table private.phone_event_count rename to auth_event_count;
alter table private.auth_event_count rename constraint phone_event_count_pkey to auth_event_count_pkey;

create or replace function public.auth_event_bump(p_event text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.auth_event_count (event, n) values (p_event, 1)
  on conflict (day, event) do update set n = private.auth_event_count.n + 1;
$$;

create or replace function public.phone_event_bump(p_event text)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.auth_event_bump(p_event);
$$;

revoke execute on function public.auth_event_bump(text) from public, anon, authenticated;
revoke execute on function public.phone_event_bump(text) from public, anon, authenticated;
grant execute on function public.auth_event_bump(text) to service_role;
grant execute on function public.phone_event_bump(text) to service_role;

-- Same sweep, new table name.
select cron.unschedule('aangan-phone-auth-sweep');
select cron.schedule('aangan-auth-sweep', '7 * * * *', $$
  delete from private.rate_hit where window_start < now() - interval '1 day';
  delete from private.used_phone_token where used_at < now() - interval '2 hours';
  delete from private.auth_event_count where day < current_date - 180;
$$);
