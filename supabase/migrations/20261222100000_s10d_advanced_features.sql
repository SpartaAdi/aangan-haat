-- S10d Part E · "Advanced features": a per-person switch that keeps three expert host tools out of a basic host's
-- way (Aditya, 14 Dec, Q3): Discounts, the per-class / one-time fee types, and the Poster. 14 Dec 2026.
-- Shared database (Production + previews): additive only. One new table, two new functions; nothing dropped,
-- renamed or rewritten. Turning a tool Off never deletes data (discounts, fee types and poster counts stay).
--
-- Effective state of a tool = the person's own saved choice if there is one; otherwise ON if they have already used
-- it (a discount on any of their students; a batch with a non-monthly fee; a poster QR scan on any of their pages),
-- else OFF. Computed on every read, so nobody loses a tool they use, whenever they started using it (no backfill).
-- 'nudge' is not a tool: enabled = true means the host dismissed the one-time "Want more tools?" card on Today.

create table public.profile_feature (
  profile_id uuid not null references public.profile (id) on delete cascade,
  feature text not null check (feature in ('discounts', 'fee_types', 'poster', 'nudge')),
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (profile_id, feature)
);
alter table public.profile_feature enable row level security;
-- Owner reads her own switches; nobody else, never logged-out. Writes only through feature_set (below).
create policy "owner reads own switches" on public.profile_feature for select to authenticated
  using (profile_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.profile_feature from anon, authenticated;
revoke all on public.profile_feature from anon;
grant select on public.profile_feature to authenticated;

-- ---------------------------------------------------------------------------
-- features_mine(): the signed-in person's effective switches + whether to show the Today nudge.
-- {discounts, fee_types, poster, nudge}. Logged out → refused.
-- Nudge: not dismissed, not every tool on already, first class page 28+ days old, attendance marked on 8+ days.
-- ---------------------------------------------------------------------------
create or replace function public.features_mine()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  d boolean; f boolean; p boolean; dismissed boolean;
  since timestamptz;
  days int;
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  d := coalesce((select x.enabled from public.profile_feature x where x.profile_id = me and x.feature = 'discounts'),
                exists (select 1 from public.enrollment e join public.batch b on b.id = e.batch_id
                          join public.business z on z.id = b.business_id
                         where z.owner_id = me and (e.discount_pct is not null or e.discount_off is not null)));
  f := coalesce((select x.enabled from public.profile_feature x where x.profile_id = me and x.feature = 'fee_types'),
                exists (select 1 from public.batch b join public.business z on z.id = b.business_id
                         where z.owner_id = me and b.fee_cycle <> 'monthly'));
  p := coalesce((select x.enabled from public.profile_feature x where x.profile_id = me and x.feature = 'poster'),
                exists (select 1 from public.page_open_count o join public.business z on z.id = o.business_id
                         where z.owner_id = me and o.source = 'qr' and o.n > 0));
  dismissed := coalesce((select x.enabled from public.profile_feature x where x.profile_id = me and x.feature = 'nudge'), false);
  if dismissed or (d and f and p) then
    return jsonb_build_object('discounts', d, 'fee_types', f, 'poster', p, 'nudge', false);
  end if;
  select min(z.created_at) into since from public.business z where z.owner_id = me and z.type = 'class';
  if since is null or since > now() - interval '28 days' then
    return jsonb_build_object('discounts', d, 'fee_types', f, 'poster', p, 'nudge', false);
  end if;
  select count(distinct a.session_date)::int into days
    from public.attendance a join public.batch b on b.id = a.batch_id join public.business z on z.id = b.business_id
   where z.owner_id = me;
  return jsonb_build_object('discounts', d, 'fee_types', f, 'poster', p, 'nudge', days >= 8);
end $$;
revoke execute on function public.features_mine() from public, anon;
grant execute on function public.features_mine() to authenticated;

-- ---------------------------------------------------------------------------
-- feature_set(feature, on): the signed-in person saves one switch (or dismisses the nudge). Own row only.
-- ---------------------------------------------------------------------------
create or replace function public.feature_set(p_feature text, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_feature is null or p_feature not in ('discounts', 'fee_types', 'poster', 'nudge') or p_on is null then
    raise exception 'bad feature' using errcode = '22023';
  end if;
  insert into public.profile_feature (profile_id, feature, enabled) values (me, p_feature, p_on)
  on conflict (profile_id, feature) do update set enabled = excluded.enabled, updated_at = now();
end $$;
revoke execute on function public.feature_set(text, boolean) from public, anon;
grant execute on function public.feature_set(text, boolean) to authenticated;
