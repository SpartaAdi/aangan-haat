-- S11a Part F · Food extras: empty-menu publish block, follow a kitchen, festive / weekly drops, tiffin roster.
-- 16 Dec 2026 (Aditya: "Defaults go", Q1–Q7). Shared database (Production + previews): ADDITIVE ONLY.
--   New tables: kitchen_follow, menu_drop, tiffin_plan, tiffin_subscriber, tiffin_due, tiffin_notice.
--   New nullable column: menu_item.drop_id.
--   create or replace (same arguments, same return type, keys only added): private.checklist, private.menu_json,
--   public.public_menu, public.food_day.
--   Follow alerts reuse private.push_log (keys 'follow:<page>:<person>:<date>', kept 3 days by the nightly job):
--   that is the per-day send log, no second table.
-- No drop, rename or NOT NULL on an existing column; no row rewritten.

-- ---------------------------------------------------------------------------
-- 1. Part 1 · a food page needs at least one menu item switched on before it can go live (server + checklist).
--    Same body as S11a's private.checklist, plus 'menu' and the menu condition in can_publish.
--    A live page whose last item is switched off stays live ("Menu coming soon", Q4): only publishing checks this.
-- ---------------------------------------------------------------------------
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
    'when', b.timings_note is not null
            or (b.type = 'class' and exists (select 1 from public.batch x where x.business_id = b.id and x.active)),
    'host_states', private.host_answers_complete(b.type, b.host_answers),
    'flat', coalesce(flat, false),
    'mobile', coalesce(mobile, false),
    'food', b.type = 'food',
    'status', b.status
  );
  if b.type = 'food' then
    res := res || jsonb_build_object(
      'fssai', b.fssai_status = 'checked',
      'fssai_status', b.fssai_status,
      'declaration', private.food_declared(b.id),
      'menu_on', (select count(*) from public.menu_item m where m.business_id = b.id and m.is_on)
    );
    res := res || jsonb_build_object('menu', (res ->> 'menu_on')::int >= 1);
  end if;
  return res || jsonb_build_object('can_publish',
    b.status = 'draft' and b.owner_id is not null
    and (b.type <> 'food' or ((res ->> 'fssai')::boolean and (res ->> 'declaration')::boolean and (res ->> 'menu')::boolean))
    and (res ->> 'photos')::boolean and (res ->> 'bio')::boolean and (res ->> 'when')::boolean
    and (res ->> 'host_states')::boolean and (res ->> 'flat')::boolean and (res ->> 'mobile')::boolean);
end;
$$;
revoke execute on function private.checklist(public.business) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Part 4 · festive / weekly drops (Q3): a name + "order by" + "drop ends" on existing menu items.
--    Draft: the seller tags items (they stay off, so nobody sees them). Publish: the tagged items switch on, the
--    page shows "Christmas menu · order by 22 Dec", followers get the Part 3 alert. After "order by": the resident's
--    Order on WhatsApp says "Orders closed" for those items. After "drop ends" (nightly): items off, untagged, drop ended.
-- ---------------------------------------------------------------------------
create table public.menu_drop (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  order_by timestamptz not null,
  ends_on date not null,
  published_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  -- "drop ends" is on or after the "order by" day (India time).
  constraint ends_after_order_by check (ends_on >= (order_by at time zone 'Asia/Kolkata')::date)
);
create index menu_drop_business on public.menu_drop (business_id, created_at desc);
-- One running drop per page at a time (keeps the page and the alert simple).
create unique index menu_drop_one_open on public.menu_drop (business_id) where ended_at is null;
alter table public.menu_drop enable row level security;
revoke all on public.menu_drop from anon, authenticated;
grant select on public.menu_drop to anon, authenticated;
create policy "public reads published drops of live pages" on public.menu_drop
  for select to anon, authenticated
  using (published_at is not null and ended_at is null and public.business_is_live(business_id));
create policy "owner reads own drops" on public.menu_drop
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));

alter table public.menu_item add column drop_id uuid references public.menu_drop (id) on delete set null;
create index menu_item_drop on public.menu_item (drop_id) where drop_id is not null;

-- The menu JSON (S11a) plus the item's drop: name, order_by, closed (past "order by"), live (published).
create or replace function private.menu_json(p_business uuid, p_all boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', m.id, 'name', m.name, 'price', m.price_paise, 'unit', m.unit, 'veg', m.veg_mark,
           'allergens', to_jsonb(m.allergens), 'shelf', m.shelf_note, 'max', m.max_per_day, 'on', m.is_on,
           'left', case when m.max_per_day is null then null
                        else greatest(m.max_per_day - private.food_logged(m.id, private.india_today()), 0) end,
           'drop', m.drop_id,
           'closed', coalesce(d.published_at is not null and now() > d.order_by, false))
         order by (m.drop_id is null), m.sort, m.created_at), '[]'::jsonb)
    from public.menu_item m
    left join public.menu_drop d on d.id = m.drop_id
   where m.business_id = p_business and (p_all or m.is_on);
$$;
revoke execute on function private.menu_json(uuid, boolean) from public, anon, authenticated;

create or replace function private.drop_json(d public.menu_drop)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when d.id is null then null else jsonb_build_object(
    'id', d.id, 'name', d.name, 'order_by', d.order_by, 'ends_on', d.ends_on,
    'published', d.published_at is not null, 'closed', now() > d.order_by,
    'items', (select count(*) from public.menu_item m where m.drop_id = d.id)) end
$$;
revoke execute on function private.drop_json(public.menu_drop) from public, anon, authenticated, service_role;

-- Public food page: + the running published drop (or null). Same argument and return type as S11a.
create or replace function public.public_menu(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
  d public.menu_drop;
begin
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then return null; end if;
  select * into b from public.business x where x.page_code = p_code and x.status = 'live' and x.type = 'food';
  if not found then return null; end if;
  select * into d from public.menu_drop x where x.business_id = b.id and x.published_at is not null and x.ended_at is null;
  return jsonb_build_object(
    'fssai_no', case when b.fssai_status = 'checked' then b.fssai_no end,
    'items', private.menu_json(b.id, false),
    'drop', private.drop_json(d)
  );
end;
$$;
revoke execute on function public.public_menu(text) from public;
grant execute on function public.public_menu(text) to anon, authenticated;

-- Seller: her running drop (draft or published) or null.
create or replace function public.drop_mine(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  d public.menu_drop;
begin
  select * into d from public.menu_drop x where x.business_id = b.id and x.ended_at is null;
  return private.drop_json(d);
end;
$$;
revoke execute on function public.drop_mine(uuid) from public, anon;
grant execute on function public.drop_mine(uuid) to authenticated;

-- Seller: create or change the running drop and choose its items. A draft's items are kept off; a published drop's
-- chosen items are on, items taken out go back to the standing menu (switched off). Dates are checked here too.
create or replace function public.drop_save(p_business uuid, p_name text, p_order_by timestamptz, p_ends_on date, p_items uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  d public.menu_drop;
  items uuid[] := coalesce(p_items, '{}');
begin
  if b.type <> 'food' then raise exception 'food pages only' using errcode = '22023'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 40 then raise exception 'name' using errcode = '22023'; end if;
  if p_order_by is null or p_ends_on is null then raise exception 'dates' using errcode = '22023'; end if;
  if p_ends_on < private.india_today() or p_ends_on > private.india_today() + 60
     or p_ends_on < (p_order_by at time zone 'Asia/Kolkata')::date then
    raise exception 'dates' using errcode = '22023';
  end if;
  if cardinality(items) < 1 then raise exception 'pick at least one item' using errcode = '22023'; end if;
  if exists (select 1 from unnest(items) u where not exists (select 1 from public.menu_item m where m.id = u and m.business_id = b.id)) then
    raise exception 'not your item' using errcode = '42501';
  end if;
  select * into d from public.menu_drop x where x.business_id = b.id and x.ended_at is null for update;
  if not found then
    insert into public.menu_drop (business_id, name, order_by, ends_on) values (b.id, btrim(p_name), p_order_by, p_ends_on)
    returning * into d;
  else
    update public.menu_drop set name = btrim(p_name), order_by = p_order_by, ends_on = p_ends_on where id = d.id returning * into d;
  end if;
  -- Items taken out of the drop: back to the standing menu, off (she switches them on if she wants).
  update public.menu_item m set drop_id = null, is_on = false where m.drop_id = d.id and not (m.id = any (items));
  update public.menu_item m set drop_id = d.id, is_on = (d.published_at is not null) where m.id = any (items);
  return d.id;
end;
$$;
revoke execute on function public.drop_save(uuid, text, timestamptz, date, uuid[]) from public, anon;
grant execute on function public.drop_save(uuid, text, timestamptz, date, uuid[]) to authenticated;

-- Seller: publish the running draft drop (items on). Returns the drop id; the app then sends the follow alert.
create or replace function public.drop_publish(p_business uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  d public.menu_drop;
begin
  if b.status <> 'live' then raise exception 'page not live' using errcode = '55000'; end if;
  select * into d from public.menu_drop x where x.business_id = b.id and x.ended_at is null for update;
  if not found then raise exception 'no drop' using errcode = 'P0002'; end if;
  if d.published_at is null then
    if d.ends_on < private.india_today() then raise exception 'dates' using errcode = '22023'; end if;
    update public.menu_drop set published_at = now() where id = d.id;
    update public.menu_item set is_on = true where drop_id = d.id;
  end if;
  return d.id;
end;
$$;
revoke execute on function public.drop_publish(uuid) from public, anon;
grant execute on function public.drop_publish(uuid) to authenticated;

-- Seller: end it now (same as the nightly job does after "drop ends").
create or replace function private.drop_end(p_drop uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.menu_item set is_on = false, drop_id = null where drop_id = p_drop;
  update public.menu_drop set ended_at = now() where id = p_drop and ended_at is null;
$$;
revoke execute on function private.drop_end(uuid) from public, anon, authenticated, service_role;

create or replace function public.drop_end_now(p_business uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  id_ uuid;
begin
  select x.id into id_ from public.menu_drop x where x.business_id = b.id and x.ended_at is null;
  if id_ is not null then perform private.drop_end(id_); end if;
end;
$$;
revoke execute on function public.drop_end_now(uuid) from public, anon;
grant execute on function public.drop_end_now(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Part 3 · Follow a kitchen. Who follows whom is seen by the follower only; the seller gets a number.
-- ---------------------------------------------------------------------------
create table public.kitchen_follow (
  profile_id uuid not null references public.profile (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, business_id)
);
create index kitchen_follow_business on public.kitchen_follow (business_id);
alter table public.kitchen_follow enable row level security;
revoke all on public.kitchen_follow from anon, authenticated;
grant select on public.kitchen_follow to authenticated;
create policy "follower reads own follows" on public.kitchen_follow
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- Follow / unfollow a live food page (not your own). Returns the new state.
create or replace function public.follow_set(p_business uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if coalesce(p_on, false) then
    if not exists (select 1 from public.business b where b.id = p_business and b.type = 'food' and b.status = 'live'
                    and b.owner_id is distinct from uid) then
      raise exception 'not a kitchen you can follow' using errcode = '22023';
    end if;
    if not public.rate_limit_hit('kitchen_follow', md5(uid::text), 60, 86400) then
      raise exception 'too many today' using errcode = '54000';
    end if;
    insert into public.kitchen_follow (profile_id, business_id) values (uid, p_business) on conflict do nothing;
    return true;
  end if;
  delete from public.kitchen_follow f where f.profile_id = uid and f.business_id = p_business;
  return false;
end;
$$;
revoke execute on function public.follow_set(uuid, boolean) from public, anon;
grant execute on function public.follow_set(uuid, boolean) to authenticated;

-- Profile › Kitchens you follow: name + page code (live pages only; a closed one disappears).
create or replace function public.follow_mine()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'code', b.page_code) order by f.created_at desc), '[]'::jsonb)
    from public.kitchen_follow f join public.business b on b.id = f.business_id
   where f.profile_id = (select auth.uid()) and b.status = 'live';
$$;
revoke execute on function public.follow_mine() from public, anon;
grant execute on function public.follow_mine() to authenticated;

-- Seller: a number only ("12 neighbours follow"), never who.
create or replace function public.follow_count(p_business uuid)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return (select count(*)::int from public.kitchen_follow f where f.business_id = b.id);
end;
$$;
revoke execute on function public.follow_count(uuid) from public, anon;
grant execute on function public.follow_count(uuid) to authenticated;

-- The alert: followers of this page who can get an alert (alerts choice on + a phone) and haven't had one from this
-- kitchen today. The day's key is spent only for a reachable follower (S10c lesson), so the cap is "≤ 1 delivered
-- try per kitchen per follower per day". The caller must own the page; drop = null for "Tell followers".
create or replace function public.system_push_follow(p_actor uuid, p_business uuid, p_drop uuid)
returns table (profile_id uuid, kitchen text, code text, drop_name text, order_by timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business;
  d public.menu_drop;
  r record;
  n int;
begin
  if p_actor is null then return; end if;
  select * into b from public.business x where x.id = p_business and x.owner_id = p_actor and x.type = 'food' and x.status = 'live';
  if not found then return; end if;
  if p_drop is not null then
    select * into d from public.menu_drop x where x.id = p_drop and x.business_id = b.id and x.published_at is not null and x.ended_at is null;
    if not found then return; end if;
  end if;
  for r in select f.profile_id as pid from public.kitchen_follow f where f.business_id = b.id and f.profile_id <> p_actor loop
    if not private.push_reachable(r.pid) then continue; end if;
    insert into private.push_log (key) values ('follow:' || b.id || ':' || r.pid || ':' || private.india_today()) on conflict do nothing;
    get diagnostics n = row_count;
    if n = 1 then
      profile_id := r.pid; kitchen := b.name; code := b.page_code; drop_name := d.name; order_by := d.order_by;
      return next;
    end if;
  end loop;
end;
$$;
revoke execute on function public.system_push_follow(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.system_push_follow(uuid, uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Part 2 · Tiffin roster. A subscriber is the adult who pays: typed first name + tower, flat optional and seen
--    only by the seller (same as the order log). A linked resident (invite link) sees their own plan and notices
--    and can send a skip / pause. A notice is never an order.
-- ---------------------------------------------------------------------------
create table public.tiffin_plan (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  meals_per_day smallint not null default 1 check (meals_per_day between 1 and 3),
  days smallint[] not null check (cardinality(days) between 1 and 7 and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  price_paise int not null check (price_paise between 0 and 10000000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index tiffin_plan_business on public.tiffin_plan (business_id, created_at);

create table public.tiffin_subscriber (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.tiffin_plan (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 40),
  tower_id smallint not null references public.tower (id),
  flat text check (flat ~ '^[0-9]{2,4}$'),
  start_on date not null,
  ends_on date,
  linked_profile_id uuid references public.profile (id) on delete set null,
  -- Invite link (S5 pattern): only the hash is kept; single use; 30 days.
  invite_hash bytea unique,
  invite_expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ends_after_start check (ends_on is null or ends_on >= start_on)
);
create index tiffin_subscriber_business on public.tiffin_subscriber (business_id, plan_id);
create index tiffin_subscriber_linked on public.tiffin_subscriber (linked_profile_id) where linked_profile_id is not null;

create table public.tiffin_due (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references public.tiffin_subscriber (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount_paise int not null check (amount_paise between 0 and 10000000),
  paid_method text check (paid_method in ('upi', 'cash', 'other')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (subscriber_id, month),
  constraint paid_together check ((paid_method is null) = (paid_at is null))
);
create index tiffin_due_business on public.tiffin_due (business_id, month);

create table public.tiffin_notice (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references public.tiffin_subscriber (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  kind text not null check (kind in ('skip', 'pause')),
  from_on date not null,
  to_on date not null,
  created_by uuid references public.profile (id) on delete set null,
  by_seller boolean not null default false,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  constraint range_ok check (to_on >= from_on and to_on <= from_on + 90),
  constraint skip_one_day check (kind <> 'skip' or to_on = from_on)
);
create index tiffin_notice_business on public.tiffin_notice (business_id, from_on);
create index tiffin_notice_subscriber on public.tiffin_notice (subscriber_id, from_on);

alter table public.tiffin_plan enable row level security;
alter table public.tiffin_subscriber enable row level security;
alter table public.tiffin_due enable row level security;
alter table public.tiffin_notice enable row level security;
revoke all on public.tiffin_plan, public.tiffin_subscriber, public.tiffin_due, public.tiffin_notice from anon, authenticated;
-- Reads: the seller (owner of the page) sees hers; a linked resident sees only their own row, plan and notices.
-- Dues are the seller's record only. Writes only through the functions below. Logged-out: nothing.
grant select on public.tiffin_plan, public.tiffin_subscriber, public.tiffin_due, public.tiffin_notice to authenticated;
-- Used only inside the SECURITY DEFINER functions below (never by a policy: the private schema stays closed).
create or replace function private.owns_business(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.business b where b.id = p_business and b.owner_id = (select auth.uid()))
$$;
revoke execute on function private.owns_business(uuid) from public, anon, authenticated, service_role;
create policy "owner reads plans" on public.tiffin_plan for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "subscriber reads own plan" on public.tiffin_plan for select to authenticated
  using (exists (select 1 from public.tiffin_subscriber s where s.plan_id = tiffin_plan.id and s.linked_profile_id = (select auth.uid())));
create policy "owner reads subscribers" on public.tiffin_subscriber for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "subscriber reads own row" on public.tiffin_subscriber for select to authenticated using (linked_profile_id = (select auth.uid()));
create policy "owner reads dues" on public.tiffin_due for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "owner reads notices" on public.tiffin_notice for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "subscriber reads own notices" on public.tiffin_notice for select to authenticated
  using (exists (select 1 from public.tiffin_subscriber s where s.id = subscriber_id and s.linked_profile_id = (select auth.uid())));

-- Is this subscriber getting a tiffin on that date? (plan day, started, not ended, no live notice covering it)
create or replace function private.tiffin_on(s public.tiffin_subscriber, p public.tiffin_plan, p_on date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p.active and s.start_on <= p_on and (s.ends_on is null or s.ends_on >= p_on)
     and extract(isodow from p_on)::smallint = any (p.days)
     and not exists (select 1 from public.tiffin_notice n where n.subscriber_id = s.id and n.cancelled_at is null
                      and p_on between n.from_on and n.to_on)
$$;
revoke execute on function private.tiffin_on(public.tiffin_subscriber, public.tiffin_plan, date) from public, anon, authenticated, service_role;

-- Prep list (S11a) plus 'tiffin': one row per active plan with tiffins that day: [{plan, meals, count, off}]
-- (off = subscribers who would have had one but sent a skip / pause). Same argument and return type.
create or replace function public.food_day(p_business uuid, p_on date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return jsonb_build_object(
    'orders', (select coalesce(jsonb_agg(private.food_order_json(o) order by o.created_at), '[]'::jsonb)
                 from public.food_order o where o.business_id = b.id and o.pickup_on = p_on),
    'prep', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'qty', x.qty) order by x.first_sort, x.name), '[]'::jsonb)
               from (select l.item_name as name, sum(l.qty)::int as qty,
                            min(coalesce((select m.sort from public.menu_item m where m.id = l.menu_item_id), 32767)) as first_sort
                       from public.food_order_line l join public.food_order o on o.id = l.order_id
                      where o.business_id = b.id and o.pickup_on = p_on
                      group by l.item_name) x),
    'tiffin', (select coalesce(jsonb_agg(jsonb_build_object('plan', y.name, 'meals', y.meals, 'count', y.n, 'off', y.off)
                                         order by y.created_at), '[]'::jsonb)
                 from (select p.name, p.meals_per_day as meals, p.created_at,
                              count(*) filter (where private.tiffin_on(s, p, p_on))::int as n,
                              count(*) filter (where not private.tiffin_on(s, p, p_on)
                                                 and p.active and s.start_on <= p_on and (s.ends_on is null or s.ends_on >= p_on)
                                                 and extract(isodow from p_on)::smallint = any (p.days))::int as off
                         from public.tiffin_plan p join public.tiffin_subscriber s on s.plan_id = p.id
                        where p.business_id = b.id and p.active
                        group by p.id, p.name, p.meals_per_day, p.created_at) y
                where y.n > 0 or y.off > 0)
  );
end;
$$;
revoke execute on function public.food_day(uuid, date) from public, anon;
grant execute on function public.food_day(uuid, date) to authenticated;

-- Seller: plans.
create or replace function public.tiffin_plan_save(p_business uuid, p_plan uuid, p_name text, p_meals int, p_days int[], p_price_paise int, p_active boolean default true)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  id_ uuid;
begin
  if b.type <> 'food' then raise exception 'food pages only' using errcode = '22023'; end if;
  if p_plan is null then
    if (select count(*) from public.tiffin_plan x where x.business_id = b.id) >= 10 then raise exception 'too many plans' using errcode = '54000'; end if;
    insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise, active)
    values (b.id, btrim(p_name), p_meals, p_days::smallint[], p_price_paise, coalesce(p_active, true)) returning id into id_;
  else
    update public.tiffin_plan x set name = btrim(p_name), meals_per_day = p_meals, days = p_days::smallint[],
           price_paise = p_price_paise, active = coalesce(p_active, x.active)
     where x.id = p_plan and x.business_id = b.id returning x.id into id_;
    if id_ is null then raise exception 'not your plan' using errcode = '42501'; end if;
  end if;
  return id_;
end;
$$;
revoke execute on function public.tiffin_plan_save(uuid, uuid, text, int, int[], int, boolean) from public, anon;
grant execute on function public.tiffin_plan_save(uuid, uuid, text, int, int[], int, boolean) to authenticated;

-- Seller: add / change a subscriber; end ("last tiffin on") with p_ends_on.
create or replace function public.tiffin_sub_save(p_business uuid, p_sub uuid, p_plan uuid, p_first text, p_tower text, p_flat text, p_start_on date, p_ends_on date default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  tid smallint;
  id_ uuid;
begin
  if not exists (select 1 from public.tiffin_plan x where x.id = p_plan and x.business_id = b.id) then
    raise exception 'not your plan' using errcode = '42501';
  end if;
  select t.id into tid from public.tower t where t.code = upper(btrim(p_tower));
  if tid is null then raise exception 'tower' using errcode = '22023'; end if;
  if p_start_on is null then raise exception 'start' using errcode = '22023'; end if;
  if p_sub is null then
    if (select count(*) from public.tiffin_subscriber x where x.business_id = b.id) >= 200 then raise exception 'too many' using errcode = '54000'; end if;
    insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, flat, start_on, ends_on)
    values (p_plan, b.id, btrim(p_first), tid, nullif(btrim(p_flat), ''), p_start_on, p_ends_on) returning id into id_;
  else
    update public.tiffin_subscriber x set plan_id = p_plan, first_name = btrim(p_first), tower_id = tid, flat = nullif(btrim(p_flat), ''),
           start_on = p_start_on, ends_on = p_ends_on
     where x.id = p_sub and x.business_id = b.id returning x.id into id_;
    if id_ is null then raise exception 'not yours' using errcode = '42501'; end if;
  end if;
  return id_;
end;
$$;
revoke execute on function public.tiffin_sub_save(uuid, uuid, uuid, text, text, text, date, date) from public, anon;
grant execute on function public.tiffin_sub_save(uuid, uuid, uuid, text, text, text, date, date) to authenticated;

-- Seller: an invite link for one subscriber (kills the previous one). Raw token returned once; hash kept.
create or replace function public.tiffin_invite_create(p_sub uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.tiffin_subscriber;
  tok text := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
begin
  select x.* into s from public.tiffin_subscriber x join public.business b on b.id = x.business_id
   where x.id = p_sub and b.owner_id = uid for update of x;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if s.linked_profile_id is not null then raise exception 'already linked' using errcode = '55000'; end if;
  if not public.rate_limit_hit('tiffin_invite', md5(uid::text), 100, 86400) then raise exception 'too many today' using errcode = '54000'; end if;
  update public.tiffin_subscriber set invite_hash = private.token_hash(tok), invite_expires_at = now() + interval '30 days' where id = s.id;
  perform private.count_event('tiffin_invite_sent');
  return tok;
end;
$$;
revoke execute on function public.tiffin_invite_create(uuid) from public, anon;
grant execute on function public.tiffin_invite_create(uuid) to authenticated;

-- Resident: open the link. invalid | expired | own (the seller herself) | busy | linked.
-- The link is the seller's choice of whom to send it to (she sends it on WhatsApp); it works once.
create or replace function public.tiffin_invite_accept(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.tiffin_subscriber;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.rate_limit_hit('tiffin_accept', md5(uid::text), 10, 3600) then return 'busy'; end if;
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{32}$' then return 'invalid'; end if;
  select * into s from public.tiffin_subscriber x where x.invite_hash = private.token_hash(p_token) for update;
  if not found then return 'invalid'; end if;
  if s.invite_expires_at < now() then return 'expired'; end if;
  if exists (select 1 from public.business b where b.id = s.business_id and b.owner_id = uid) then return 'own'; end if;
  update public.tiffin_subscriber set linked_profile_id = uid, invite_hash = null, invite_expires_at = null where id = s.id;
  perform private.count_event('tiffin_invite_ok');
  return 'linked';
end;
$$;
revoke execute on function public.tiffin_invite_accept(text) from public, anon;
grant execute on function public.tiffin_invite_accept(text) to authenticated;

-- Seller or the linked resident: a skip (one date) or a pause (from–to). Today or later, ≤ 90 days long.
create or replace function public.tiffin_notice_add(p_sub uuid, p_kind text, p_from date, p_to date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.tiffin_subscriber;
  seller boolean;
  id_ uuid;
  to_ date := case when p_kind = 'skip' then p_from else p_to end;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into s from public.tiffin_subscriber x where x.id = p_sub;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  seller := exists (select 1 from public.business b where b.id = s.business_id and b.owner_id = uid);
  if not seller and s.linked_profile_id is distinct from uid then raise exception 'not yours' using errcode = '42501'; end if;
  if p_kind not in ('skip', 'pause') or p_from is null or to_ is null then raise exception 'bad notice' using errcode = '22023'; end if;
  if p_from < private.india_today() or to_ < p_from or to_ > p_from + 90 or p_from > private.india_today() + 90 then
    raise exception 'dates' using errcode = '22023';
  end if;
  if not public.rate_limit_hit('tiffin_notice', md5(uid::text), 30, 86400) then raise exception 'too many today' using errcode = '54000'; end if;
  insert into public.tiffin_notice (subscriber_id, business_id, kind, from_on, to_on, created_by, by_seller)
  values (s.id, s.business_id, p_kind, p_from, to_, uid, seller) returning id into id_;
  return id_;
end;
$$;
revoke execute on function public.tiffin_notice_add(uuid, text, date, date) from public, anon;
grant execute on function public.tiffin_notice_add(uuid, text, date, date) to authenticated;

create or replace function public.tiffin_notice_cancel(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  update public.tiffin_notice n set cancelled_at = now()
   where n.id = p_id and n.cancelled_at is null
     and (exists (select 1 from public.business b where b.id = n.business_id and b.owner_id = uid)
          or exists (select 1 from public.tiffin_subscriber s where s.id = n.subscriber_id and s.linked_profile_id = uid));
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.tiffin_notice_cancel(uuid) from public, anon;
grant execute on function public.tiffin_notice_cancel(uuid) to authenticated;

-- Seller: the whole roster (plans, subscribers with flat + linked flag, notices from today on).
create or replace function public.tiffin_roster(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'meals', p.meals_per_day, 'days', to_jsonb(p.days),
                                                          'price', p.price_paise, 'active', p.active) order by p.created_at), '[]'::jsonb)
                from public.tiffin_plan p where p.business_id = b.id),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'plan', s.plan_id, 'name', s.first_name, 'tower', t.code, 'flat', s.flat,
                                                         'start_on', s.start_on, 'ends_on', s.ends_on, 'linked', s.linked_profile_id is not null,
                                                         'invited', s.invite_hash is not null and s.invite_expires_at > now())
                                      order by (s.ends_on is not null and s.ends_on < private.india_today()), s.first_name), '[]'::jsonb)
               from public.tiffin_subscriber s join public.tower t on t.id = s.tower_id where s.business_id = b.id),
    'notices', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'sub', n.subscriber_id, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on,
                                                            'by_seller', n.by_seller) order by n.from_on, n.created_at), '[]'::jsonb)
                  from public.tiffin_notice n where n.business_id = b.id and n.cancelled_at is null and n.to_on >= private.india_today())
  );
end;
$$;
revoke execute on function public.tiffin_roster(uuid) from public, anon;
grant execute on function public.tiffin_roster(uuid) to authenticated;

-- Resident: my tiffins (the kitchen's name + page code for WhatsApp, the plan, my upcoming notices). Never the flat.
create or replace function public.tiffin_mine()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id, 'kitchen', b.name, 'code', b.page_code, 'plan', p.name, 'meals', p.meals_per_day, 'days', to_jsonb(p.days),
           'price', p.price_paise, 'start_on', s.start_on, 'ends_on', s.ends_on,
           'notices', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on)
                                                 order by n.from_on), '[]'::jsonb)
                         from public.tiffin_notice n where n.subscriber_id = s.id and n.cancelled_at is null and n.to_on >= private.india_today()))
         order by s.created_at), '[]'::jsonb)
    from public.tiffin_subscriber s
    join public.tiffin_plan p on p.id = s.plan_id
    join public.business b on b.id = s.business_id
   where s.linked_profile_id = (select auth.uid()) and b.status = 'live'
     and (s.ends_on is null or s.ends_on >= private.india_today());
$$;
revoke execute on function public.tiffin_mine() from public, anon;
grant execute on function public.tiffin_mine() to authenticated;

-- Seller › Payments: this month's due row for every subscriber with a tiffin this month (made on first look, at the
-- plan's price, Q2), then every unpaid due of this month and the last. No reminders.
create or replace function public.tiffin_dues(p_business uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  m date := date_trunc('month', private.india_today())::date;
begin
  insert into public.tiffin_due (subscriber_id, business_id, month, amount_paise)
  select s.id, b.id, m, p.price_paise
    from public.tiffin_subscriber s join public.tiffin_plan p on p.id = s.plan_id
   where s.business_id = b.id and s.start_on < (m + interval '1 month')::date and (s.ends_on is null or s.ends_on >= m)
  on conflict (subscriber_id, month) do nothing;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'month', d.month, 'amount', d.amount_paise, 'name', s.first_name,
                                                       'tower', t.code, 'plan', p.name, 'paid_method', d.paid_method)
                                    order by d.month desc, s.first_name), '[]'::jsonb)
            from public.tiffin_due d
            join public.tiffin_subscriber s on s.id = d.subscriber_id
            join public.tiffin_plan p on p.id = s.plan_id
            join public.tower t on t.id = s.tower_id
           where d.business_id = b.id and d.paid_at is null and d.month >= (m - interval '1 month')::date);
end;
$$;
revoke execute on function public.tiffin_dues(uuid) from public, anon;
grant execute on function public.tiffin_dues(uuid) to authenticated;

create or replace function public.tiffin_due_set(p_due uuid, p_method text, p_amount_paise int default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_method is not null and p_method not in ('upi', 'cash', 'other') then raise exception 'bad method' using errcode = '22023'; end if;
  update public.tiffin_due d
     set paid_method = p_method,
         paid_at = case when p_method is null then null else coalesce(d.paid_at, now()) end,
         amount_paise = coalesce(p_amount_paise, d.amount_paise)
   where d.id = p_due and private.owns_business(d.business_id);
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.tiffin_due_set(uuid, text, int) from public, anon;
grant execute on function public.tiffin_due_set(uuid, text, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Nightly (same job as the 180-day food order purge): drops past "drop ends" switch off; tiffin notices that
--    ended more than 180 days ago and dues older than 13 months are deleted. Counts only in the audit.
-- ---------------------------------------------------------------------------
create or replace function public.system_food_extras_nightly()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  ended int := 0;
  notices int;
  dues int;
begin
  for r in select d.id from public.menu_drop d where d.ended_at is null and d.ends_on < private.india_today() loop
    perform private.drop_end(r.id);
    ended := ended + 1;
  end loop;
  delete from public.tiffin_notice n where n.to_on < private.india_today() - 180;
  get diagnostics notices = row_count;
  delete from public.tiffin_due d where d.month < (date_trunc('month', private.india_today()) - interval '13 months')::date;
  get diagnostics dues = row_count;
  if ended > 0 then perform private.audit_count(null, 'menu_drop.ended', null, ended); end if;
  if notices + dues > 0 then perform private.audit_count(null, 'tiffin.purged', null, notices + dues); end if;
  return jsonb_build_object('drops_ended', ended, 'notices', notices, 'dues', dues);
end;
$$;
revoke execute on function public.system_food_extras_nightly() from public, anon, authenticated;
grant execute on function public.system_food_extras_nightly() to service_role;
