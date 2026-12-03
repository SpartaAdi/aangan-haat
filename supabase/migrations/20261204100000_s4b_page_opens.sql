-- S4b · Poster QR + share-link open counts. ARCHITECTURE.md §3 / §9.
-- Rules:
--   * One number per page, per day (India time), per source: 'qr' (poster scan) or 'wa' (a shared link).
--     No visitor data at all: no IP, no device, no account, no time of day.
--   * Counted only for live pages, never when the host opens her own page, at most 500 a day per page and
--     source (bounds a flood). The once-per-phone-per-day rule lives on the phone (localStorage), not here.
--   * Nothing ranks, badges or unlocks on these numbers: they are only shown to the page's owner, so a
--     faked count earns nothing (Aditya, 3 Dec 2026).
--   * Readable only by the owner (RLS + page_opens_week); written only through page_open().

create table public.page_open_count (
  business_id uuid not null references public.business (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  source text not null check (source in ('qr', 'wa')),
  n integer not null default 1 check (n between 0 and 500),
  primary key (business_id, day, source)
);
alter table public.page_open_count enable row level security;
revoke all on public.page_open_count from public, anon, authenticated;
grant select on public.page_open_count to authenticated;

create policy "owner reads own page opens" on public.page_open_count
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));

-- Called by the public page after it loads with ?s=qr / ?s=wa. Silent: never tells the caller anything.
create or replace function public.page_open(p_code text, p_source text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  if p_source is null or p_source not in ('qr', 'wa') then return; end if;
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then return; end if;
  select * into b from public.business x where x.page_code = p_code and x.status = 'live' and x.owner_id is not null;
  if not found then return; end if;
  if b.owner_id = (select auth.uid()) then return; end if;
  insert into public.page_open_count (business_id, source) values (b.id, p_source)
  on conflict (business_id, day, source) do update
    set n = public.page_open_count.n + 1
    where public.page_open_count.n < 500;
end;
$$;
revoke execute on function public.page_open(text, text) from public;
grant execute on function public.page_open(text, text) to anon, authenticated;

-- "Opens in the last 7 days" for Your page: today and the 6 days before it (India time). Owner only.
create or replace function public.page_opens_week(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  since date := (now() at time zone 'Asia/Kolkata')::date - 6;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not exists (select 1 from public.business b where b.id = p_business and b.owner_id = uid) then
    raise exception 'not your page' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'qr', coalesce((select sum(c.n) from public.page_open_count c where c.business_id = p_business and c.source = 'qr' and c.day >= since), 0),
    'wa', coalesce((select sum(c.n) from public.page_open_count c where c.business_id = p_business and c.source = 'wa' and c.day >= since), 0)
  );
end;
$$;
revoke execute on function public.page_opens_week(uuid) from public, anon;
grant execute on function public.page_opens_week(uuid) to authenticated;
