-- S11a · Food bridge (Parts A, B, D). Additive only: new tables + new functions; private.checklist is redefined
-- (same keys as S6b plus the food rows). The one non-additive step (live_has_basics) is its own migration
-- (20261223110000_s11a_live_food.sql, Aditya's OK on Q1, 16 Dec 2026).
-- Locked rule 9: Aangan lists and directs. Orders are placed on WhatsApp; the order log below is the seller's own
-- record, never public, never shown to another resident.

-- ---------------------------------------------------------------------------
-- 1. Food exclusions: no meat, fish or infant food in V1. One word list, the same as the S3b import
--    (src/lib/concierge/parse.ts FOOD_BLOCKED; src/lib/food/blocked.test.ts fails if the two differ).
-- ---------------------------------------------------------------------------
create or replace function private.food_blocked(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p, '') ~* '\y(chicken|mutton|meat|keema|fish|prawns?|shrimp|crab|non[[:space:]-]?veg|nonveg|pork|beef|lamb|seafood|baby food|infant|cerelac|weaning)\y';
$$;
revoke execute on function private.food_blocked(text) from public, anon, authenticated;

-- A food page's name and its "Other" category are checked on every save, whichever way it is saved.
create or replace function private.business_food_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type = 'food' and (private.food_blocked(new.name) or private.food_blocked(new.category_other)) then
    raise exception 'food not allowed in V1' using errcode = '23514', hint = 'food_rules';
  end if;
  return new;
end;
$$;
revoke execute on function private.business_food_guard() from public, anon, authenticated;
create trigger business_food_guard before insert or update of type, name, category_other on public.business
  for each row execute function private.business_food_guard();

-- ---------------------------------------------------------------------------
-- 2. menu_item: one standing menu per food page (Q3). Veg / contains-egg mark and allergens are required.
-- ---------------------------------------------------------------------------
create table public.menu_item (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  price_paise int not null check (price_paise between 0 and 10000000),
  unit text check (char_length(btrim(unit)) between 1 and 20),
  veg_mark text not null check (veg_mark in ('veg', 'egg')),
  -- "none" = the seller ticked "None of these"; it stands alone.
  allergens text[] not null check (
    cardinality(allergens) >= 1
    and allergens <@ array['milk', 'egg', 'gluten', 'peanuts', 'tree_nuts', 'soy', 'sesame', 'mustard', 'none']::text[]
    and (not ('none' = any (allergens)) or cardinality(allergens) = 1)
  ),
  -- null = "Made fresh"; otherwise the seller's shelf-life note ("Keeps 3 days in the fridge").
  shelf_note text check (char_length(btrim(shelf_note)) between 1 and 60),
  max_per_day smallint check (max_per_day between 1 and 500),
  is_on boolean not null default true,
  sort smallint not null default 0,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- An egg item lists egg; a veg item can't (in India "veg" means no egg).
  constraint egg_mark_lists_egg check ((veg_mark = 'egg') = ('egg' = any (allergens)))
);
create index menu_item_business on public.menu_item (business_id, sort, created_at);
create trigger menu_item_touch before update on public.menu_item for each row execute function public.touch_updated_at();

create or replace function private.menu_item_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.food_blocked(new.name) then
    raise exception 'food not allowed in V1' using errcode = '23514', hint = 'food_rules';
  end if;
  if not exists (select 1 from public.business b where b.id = new.business_id and b.type = 'food') then
    raise exception 'menu items are for food pages' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.menu_item_guard() from public, anon, authenticated;
create trigger menu_item_guard before insert or update on public.menu_item
  for each row execute function private.menu_item_guard();

alter table public.menu_item enable row level security;
revoke all on public.menu_item from anon, authenticated;
grant select on public.menu_item to anon, authenticated;
-- Anyone: items that are on, on live pages. The owner: all of hers. Writes only through the functions below.
-- (Logged-out visitors can't read business; this answers only "is that page live?", which the page itself shows.)
create or replace function public.business_is_live(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.business b where b.id = p_business and b.status = 'live') $$;
revoke execute on function public.business_is_live(uuid) from public;
grant execute on function public.business_is_live(uuid) to anon, authenticated;
create policy "public reads on items of live pages" on public.menu_item
  for select to anon, authenticated
  using (is_on and public.business_is_live(business_id));
create policy "owner reads own items" on public.menu_item
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- 3. The seller's order log (Part D, Q4): typed first name + tower, flat optional and seen only by her.
--    Kept 180 days from the pickup date (Host Agreement §7.7), then deleted by the nightly job.
-- ---------------------------------------------------------------------------
create table public.food_order (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 40),
  tower_id smallint not null references public.tower (id),
  customer_flat text check (customer_flat ~ '^[0-9]{2,4}$'),
  pickup_on date not null,
  pickup_note text check (char_length(btrim(pickup_note)) between 1 and 40),
  status text not null default 'open' check (status in ('open', 'ready', 'collected')),
  paid_method text check (paid_method in ('upi', 'cash', 'other')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paid_together check ((paid_method is null) = (paid_at is null))
);
create index food_order_day on public.food_order (business_id, pickup_on);
create trigger food_order_touch before update on public.food_order for each row execute function public.touch_updated_at();

create table public.food_order_line (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.food_order (id) on delete cascade,
  menu_item_id uuid references public.menu_item (id) on delete set null,
  -- Copied when logged, so the record stays right if the menu changes later.
  item_name text not null check (char_length(btrim(item_name)) between 1 and 60),
  price_paise int not null check (price_paise between 0 and 10000000),
  qty smallint not null check (qty between 1 and 99),
  sort smallint not null default 0
);
create index food_order_line_order on public.food_order_line (order_id);
create index food_order_line_item on public.food_order_line (menu_item_id);

alter table public.food_order enable row level security;
alter table public.food_order_line enable row level security;
revoke all on public.food_order, public.food_order_line from anon, authenticated;
grant select on public.food_order, public.food_order_line to authenticated;
create policy "seller reads own orders" on public.food_order
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "seller reads own order lines" on public.food_order_line
  for select to authenticated
  using (exists (select 1 from public.food_order o join public.business b on b.id = o.business_id
                  where o.id = order_id and b.owner_id = (select auth.uid())));

-- How many of an item are already logged for a date (any status). "Left" = max per day − this.
create or replace function private.food_logged(p_item uuid, p_on date)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(l.qty), 0)::int
    from public.food_order_line l join public.food_order o on o.id = l.order_id
   where l.menu_item_id = p_item and o.pickup_on = p_on;
$$;
revoke execute on function private.food_logged(uuid, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. FSSAI check (Part B, Q6a): business.fssai_status is the truth; this is the append-only log of every
--    submission and decision. Nobody reads it directly: the host through food_status(), the admin through
--    admin_fssai_list().
-- ---------------------------------------------------------------------------
create table public.fssai_check (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  fssai_no text not null check (fssai_no ~ '^[0-9]{14}$'),
  decision text not null check (decision in ('submitted', 'checked', 'rejected')),
  reason text check (reason in ('not_found', 'name_mismatch', 'expired', 'other')),
  reason_note text check (char_length(btrim(reason_note)) between 1 and 300),
  actor_id uuid,
  at timestamptz not null default now(),
  constraint reason_only_on_reject check ((decision = 'rejected') = (reason is not null)),
  constraint note_only_for_other check (reason_note is null or reason = 'other')
);
create index fssai_check_business on public.fssai_check (business_id, at desc);
alter table public.fssai_check enable row level security;
revoke all on public.fssai_check from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Food Seller Declaration (Host Agreement §7A, Legal Pack 1 v0.2): every line ticked, logged with the wording
--    version and time. Append-only. A new wording version (food-2 …) asks again before the next publish.
-- ---------------------------------------------------------------------------
create table public.food_declaration (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  text_version text not null check (text_version ~ '^food-[0-9]{1,3}$'),
  accepted_at timestamptz not null default now(),
  accepted_by uuid not null references public.profile (id) on delete cascade
);
create index food_declaration_business on public.food_declaration (business_id, text_version);
alter table public.food_declaration enable row level security;
revoke all on public.food_declaration from anon, authenticated;
grant select on public.food_declaration to authenticated;
create policy "owner reads own declarations" on public.food_declaration
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));

-- Rows are never changed; they go only with their page (closed pages are deleted after 90 days, S7d).
create or replace function private.food_declaration_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' or exists (select 1 from public.business b where b.id = old.business_id) then
    raise exception 'food_declaration is append-only' using errcode = '42501';
  end if;
  return old;
end;
$$;
revoke execute on function private.food_declaration_append_only() from public, anon, authenticated;
create trigger food_declaration_append_only before update or delete on public.food_declaration
  for each row execute function private.food_declaration_append_only();

-- The wording in force. Bump only with a new text in messages/*.json (foodDeclaration.v) and Legal Pack.
create or replace function private.food_declaration_version()
returns text
language sql
immutable
set search_path = ''
as $$ select 'food-1' $$;
revoke execute on function private.food_declaration_version() from public, anon, authenticated;

create or replace function private.food_declared(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.food_declaration d
                  where d.business_id = p_business and d.text_version = private.food_declaration_version());
$$;
revoke execute on function private.food_declared(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. The draft checklist (S6b keys unchanged) + food rows. A food page can publish once its number is checked
--    and the current declaration is logged, plus the usual basics. The menu is a nudge, never a blocker (S4/S5).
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
  end if;
  return res || jsonb_build_object('can_publish',
    b.status = 'draft' and b.owner_id is not null
    and (b.type <> 'food' or ((res ->> 'fssai')::boolean and (res ->> 'declaration')::boolean))
    and (res ->> 'photos')::boolean and (res ->> 'bio')::boolean and (res ->> 'when')::boolean
    and (res ->> 'host_states')::boolean and (res ->> 'flat')::boolean and (res ->> 'mobile')::boolean);
end;
$$;
revoke execute on function private.checklist(public.business) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Host functions: FSSAI number, declaration, status.
-- ---------------------------------------------------------------------------
create or replace function public.fssai_submit(p_business uuid, p_no text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  n text := regexp_replace(coalesce(p_no, ''), '[[:space:]]', '', 'g');
begin
  select * into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.type <> 'food' then raise exception 'food pages only' using errcode = '22023'; end if;
  if n !~ '^[0-9]{14}$' then raise exception 'fssai number is 14 digits' using errcode = '22023'; end if;
  -- A live page keeps its checked number; changing it goes through Aangan (Need help).
  if b.status <> 'draft' then raise exception 'page is live' using errcode = '55000'; end if;
  if b.fssai_no = n and b.fssai_status in ('pending', 'checked') then return; end if;
  update public.business set fssai_no = n, fssai_status = 'pending' where id = b.id;
  insert into public.fssai_check (business_id, fssai_no, decision, actor_id) values (b.id, n, 'submitted', uid);
  perform private.audit_user(uid, 'fssai.submitted', 'business:' || b.id::text);
  perform private.count_event('fssai_submitted');
end;
$$;
revoke execute on function public.fssai_submit(uuid, text) from public, anon;
grant execute on function public.fssai_submit(uuid, text) to authenticated;

create or replace function public.food_declaration_accept(p_business uuid, p_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
begin
  select * into b from public.business x where x.id = p_business and x.owner_id = uid;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.type <> 'food' then raise exception 'food pages only' using errcode = '22023'; end if;
  -- The screen sends the version it showed: an old screen can't log a newer wording as read.
  if p_version is distinct from private.food_declaration_version() then
    raise exception 'old wording' using errcode = '22023';
  end if;
  if private.food_declared(b.id) then return; end if;
  insert into public.food_declaration (business_id, text_version, accepted_by) values (b.id, p_version, uid);
  perform private.audit_user(uid, 'food.declared', 'business:' || b.id::text);
end;
$$;
revoke execute on function public.food_declaration_accept(uuid, text) from public, anon;
grant execute on function public.food_declaration_accept(uuid, text) to authenticated;

-- What the host sees: the number, its state, the last rejection reason, and the declaration.
create or replace function public.food_status(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  last public.fssai_check;
  dec public.food_declaration;
begin
  select * into last from public.fssai_check c where c.business_id = b.id order by c.at desc limit 1;
  select * into dec from public.food_declaration d
   where d.business_id = b.id and d.text_version = private.food_declaration_version() order by d.accepted_at desc limit 1;
  return jsonb_build_object(
    'fssai_no', b.fssai_no,
    'fssai_status', b.fssai_status,
    'reason', case when b.fssai_status = 'rejected' then last.reason end,
    'reason_note', case when b.fssai_status = 'rejected' then last.reason_note end,
    'decided_at', case when b.fssai_status in ('checked', 'rejected') then last.at end,
    'version', private.food_declaration_version(),
    'declared_at', dec.accepted_at
  );
end;
$$;
revoke execute on function public.food_status(uuid) from public, anon;
grant execute on function public.food_status(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Admin: FSSAI queue + decision (checked by hand on FoSCoS). Audit-logged; reason code only.
-- ---------------------------------------------------------------------------
create or replace function public.admin_fssai_list(p_open boolean)
returns table (
  business_id uuid, business_name text, page_code text, business_status text, fssai_no text, fssai_status text,
  owner_name text, owner_phone text, submitted_at timestamptz, decided_at timestamptz, reason text, reason_note text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    with q as (
      select b.id, b.name, b.page_code, b.status, b.fssai_no, b.fssai_status,
             p.full_name, u.phone::text as phone,
             (select max(c.at) from public.fssai_check c where c.business_id = b.id and c.decision = 'submitted') as sub_at,
             d.at as dec_at, d.reason, d.reason_note
        from public.business b
        join public.profile p on p.id = b.owner_id
        left join auth.users u on u.id = b.owner_id
        left join lateral (select c.at, c.reason, c.reason_note from public.fssai_check c
                            where c.business_id = b.id and c.decision <> 'submitted' order by c.at desc limit 1) d on true
       where b.type = 'food'
         and (case when p_open then b.fssai_status = 'pending' else b.fssai_status in ('checked', 'rejected') end)
    )
    select * from q
     order by case when p_open then q.sub_at end asc, q.dec_at desc nulls last
     limit 200;
end;
$$;
revoke execute on function public.admin_fssai_list(boolean) from public, anon;
grant execute on function public.admin_fssai_list(boolean) to authenticated;

create or replace function public.admin_fssai_decide(p_business uuid, p_decision text, p_reason text default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_decision not in ('checked', 'rejected') then raise exception 'bad decision' using errcode = '22023'; end if;
  if p_decision = 'rejected' and p_reason is null then raise exception 'reason needed' using errcode = '22023'; end if;
  select * into b from public.business x where x.id = p_business and x.type = 'food' for update;
  if not found or b.fssai_status <> 'pending' then raise exception 'not pending' using errcode = 'P0002'; end if;
  update public.business set fssai_status = p_decision where id = b.id;
  insert into public.fssai_check (business_id, fssai_no, decision, reason, reason_note, actor_id)
  values (b.id, b.fssai_no, p_decision,
          case when p_decision = 'rejected' then p_reason end,
          case when p_decision = 'rejected' and p_reason = 'other' then nullif(btrim(p_note), '') end,
          uid);
  perform private.audit(uid, 'fssai.' || p_decision, 'business:' || b.id::text, case when p_decision = 'rejected' then p_reason end);
  perform private.count_event('fssai_' || p_decision);
end;
$$;
revoke execute on function public.admin_fssai_decide(uuid, text, text, text) from public, anon;
grant execute on function public.admin_fssai_decide(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Menu: host save / on-off / delete / list, and the public menu.
-- ---------------------------------------------------------------------------
create or replace function public.menu_item_save(
  p_business uuid, p_item uuid, p_name text, p_price_paise int, p_unit text, p_veg_mark text, p_allergens text[],
  p_shelf_note text, p_max_per_day int, p_is_on boolean default true
)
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
  if p_item is null then
    if (select count(*) from public.menu_item m where m.business_id = b.id) >= 60 then
      raise exception 'menu is full' using errcode = '54000';
    end if;
    insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens, shelf_note, max_per_day, is_on, sort)
    values (b.id, btrim(p_name), p_price_paise, nullif(btrim(p_unit), ''), p_veg_mark, p_allergens,
            nullif(btrim(p_shelf_note), ''), p_max_per_day, coalesce(p_is_on, true),
            coalesce((select max(m.sort) + 1 from public.menu_item m where m.business_id = b.id), 0))
    returning id into id_;
  else
    update public.menu_item m
       set name = btrim(p_name), price_paise = p_price_paise, unit = nullif(btrim(p_unit), ''), veg_mark = p_veg_mark,
           allergens = p_allergens, shelf_note = nullif(btrim(p_shelf_note), ''), max_per_day = p_max_per_day,
           is_on = coalesce(p_is_on, m.is_on)
     where m.id = p_item and m.business_id = b.id
    returning m.id into id_;
    if id_ is null then raise exception 'not your item' using errcode = '42501'; end if;
  end if;
  return id_;
end;
$$;
revoke execute on function public.menu_item_save(uuid, uuid, text, int, text, text, text[], text, int, boolean) from public, anon;
grant execute on function public.menu_item_save(uuid, uuid, text, int, text, text, text[], text, int, boolean) to authenticated;

create or replace function public.menu_item_set_on(p_item uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.menu_item m set is_on = p_on
   where m.id = p_item
     and exists (select 1 from public.business b where b.id = m.business_id and b.owner_id = (select auth.uid()));
  if not found then raise exception 'not your item' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.menu_item_set_on(uuid, boolean) from public, anon;
grant execute on function public.menu_item_set_on(uuid, boolean) to authenticated;

create or replace function public.menu_item_delete(p_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Logged orders keep their copied name and price (menu_item_id goes null).
  delete from public.menu_item m
   where m.id = p_item
     and exists (select 1 from public.business b where b.id = m.business_id and b.owner_id = (select auth.uid()));
  if not found then raise exception 'not your item' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.menu_item_delete(uuid) from public, anon;
grant execute on function public.menu_item_delete(uuid) to authenticated;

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
                        else greatest(m.max_per_day - private.food_logged(m.id, private.india_today()), 0) end)
         order by m.sort, m.created_at), '[]'::jsonb)
    from public.menu_item m
   where m.business_id = p_business and (p_all or m.is_on);
$$;
revoke execute on function private.menu_json(uuid, boolean) from public, anon, authenticated;

create or replace function public.menu_mine(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return private.menu_json(b.id, true);
end;
$$;
revoke execute on function public.menu_mine(uuid) from public, anon;
grant execute on function public.menu_mine(uuid) to authenticated;

-- The public food page: items that are on, "left today" from the seller's logged orders (a count only), and the
-- FSSAI number once checked (sellers print it on labels anyway). Live food pages only.
create or replace function public.public_menu(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then return null; end if;
  select * into b from public.business x where x.page_code = p_code and x.status = 'live' and x.type = 'food';
  if not found then return null; end if;
  return jsonb_build_object(
    'fssai_no', case when b.fssai_status = 'checked' then b.fssai_no end,
    'items', private.menu_json(b.id, false)
  );
end;
$$;
revoke execute on function public.public_menu(text) from public;
grant execute on function public.public_menu(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 10. Order log: add, status, paid, delete, a day (orders + prep list), unpaid (30 days), export.
-- ---------------------------------------------------------------------------
create or replace function public.food_order_add(
  p_business uuid, p_name text, p_tower text, p_flat text, p_pickup_on date, p_pickup_note text, p_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  tid smallint;
  oid_ uuid;
  ln jsonb;
  it public.menu_item;
  q int;
  i int := 0;
begin
  if b.type <> 'food' then raise exception 'food pages only' using errcode = '22023'; end if;
  select t.id into tid from public.tower t where t.code = upper(btrim(coalesce(p_tower, '')));
  if tid is null then raise exception 'pick a tower' using errcode = '22023'; end if;
  if p_pickup_on is null or p_pickup_on < private.india_today() - 7 or p_pickup_on > private.india_today() + 60 then
    raise exception 'pickup date out of range' using errcode = '22023';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 30 then
    raise exception 'add at least one item' using errcode = '22023';
  end if;
  if (select count(*) from public.food_order o where o.business_id = b.id and o.created_at > now() - interval '1 day') >= 300 then
    raise exception 'too many today' using errcode = '54000';
  end if;
  insert into public.food_order (business_id, customer_name, tower_id, customer_flat, pickup_on, pickup_note)
  values (b.id, btrim(p_name), tid, nullif(btrim(p_flat), ''), p_pickup_on, nullif(btrim(p_pickup_note), ''))
  returning id into oid_;
  for ln in select * from jsonb_array_elements(p_lines) loop
    select * into it from public.menu_item m where m.id = (ln ->> 'item')::uuid and m.business_id = b.id;
    if not found then raise exception 'not your item' using errcode = '42501'; end if;
    q := (ln ->> 'qty')::int;
    insert into public.food_order_line (order_id, menu_item_id, item_name, price_paise, qty, sort)
    values (oid_, it.id, it.name, it.price_paise, q, i);
    i := i + 1;
  end loop;
  return oid_;
end;
$$;
revoke execute on function public.food_order_add(uuid, text, text, text, date, text, jsonb) from public, anon;
grant execute on function public.food_order_add(uuid, text, text, text, date, text, jsonb) to authenticated;

create or replace function private.my_food_order(p_order uuid)
returns public.food_order
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  o public.food_order;
begin
  select x.* into o from public.food_order x join public.business b on b.id = x.business_id
   where x.id = p_order and b.owner_id = (select auth.uid());
  if not found then raise exception 'not your order' using errcode = '42501'; end if;
  return o;
end;
$$;
revoke execute on function private.my_food_order(uuid) from public, anon, authenticated, service_role;

create or replace function public.food_order_set_status(p_order uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.food_order := private.my_food_order(p_order);
begin
  if p_status not in ('open', 'ready', 'collected') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.food_order set status = p_status where id = o.id;
end;
$$;
revoke execute on function public.food_order_set_status(uuid, text) from public, anon;
grant execute on function public.food_order_set_status(uuid, text) to authenticated;

-- "Paid" is the seller's own record (UPI / cash / other), never Aangan's confirmation. null = not paid (undo).
create or replace function public.food_order_set_paid(p_order uuid, p_method text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.food_order := private.my_food_order(p_order);
begin
  if p_method is not null and p_method not in ('upi', 'cash', 'other') then raise exception 'bad method' using errcode = '22023'; end if;
  update public.food_order
     set paid_method = p_method, paid_at = case when p_method is null then null else coalesce(paid_at, now()) end
   where id = o.id;
end;
$$;
revoke execute on function public.food_order_set_paid(uuid, text) from public, anon;
grant execute on function public.food_order_set_paid(uuid, text) to authenticated;

create or replace function public.food_order_delete(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.food_order := private.my_food_order(p_order);
begin
  delete from public.food_order where id = o.id;
end;
$$;
revoke execute on function public.food_order_delete(uuid) from public, anon;
grant execute on function public.food_order_delete(uuid) to authenticated;

create or replace function private.food_order_json(o public.food_order)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id, 'name', o.customer_name, 'tower', (select t.code from public.tower t where t.id = o.tower_id),
    'flat', o.customer_flat, 'pickup_on', o.pickup_on, 'pickup_note', o.pickup_note, 'status', o.status,
    'paid_method', o.paid_method, 'paid_at', o.paid_at,
    'total', (select coalesce(sum(l.qty * l.price_paise), 0) from public.food_order_line l where l.order_id = o.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('name', l.item_name, 'qty', l.qty, 'price', l.price_paise) order by l.sort), '[]'::jsonb)
                from public.food_order_line l where l.order_id = o.id)
  );
$$;
revoke execute on function private.food_order_json(public.food_order) from public, anon, authenticated;

-- One day: the orders and the prep list (each item summed across that day's orders).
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
                      group by l.item_name) x)
  );
end;
$$;
revoke execute on function public.food_day(uuid, date) from public, anon;
grant execute on function public.food_day(uuid, date) to authenticated;

create or replace function public.food_unpaid(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return (select coalesce(jsonb_agg(private.food_order_json(o) order by o.pickup_on desc, o.created_at desc), '[]'::jsonb)
            from public.food_order o
           where o.business_id = b.id and o.paid_at is null and o.pickup_on >= private.india_today() - 30);
end;
$$;
revoke execute on function public.food_unpaid(uuid) from public, anon;
grant execute on function public.food_unpaid(uuid) to authenticated;

-- Excel export: every order still kept (180 days), one row per line. Logged like the fees export (count only).
create or replace function public.food_export(p_business uuid)
returns table (pickup_on date, customer text, tower text, flat text, item text, qty int, price_paise int,
               status text, paid_method text, paid_at timestamptz, logged_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  perform private.audit_count((select auth.uid()), 'food.exported', 'business:' || b.id::text,
    (select count(*)::int from public.food_order o where o.business_id = b.id));
  return query
    select o.pickup_on, o.customer_name, t.code, o.customer_flat, l.item_name, l.qty::int, l.price_paise,
           o.status, o.paid_method, o.paid_at, o.created_at
      from public.food_order o
      join public.tower t on t.id = o.tower_id
      join public.food_order_line l on l.order_id = o.id
     where o.business_id = b.id
     order by o.pickup_on desc, o.created_at, l.sort;
end;
$$;
revoke execute on function public.food_export(uuid) from public, anon;
grant execute on function public.food_export(uuid) to authenticated;

-- Nightly (cron): orders go 180 days after their pickup date. Counts only in the audit.
create or replace function public.system_purge_food_orders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from public.food_order o where o.pickup_on < private.india_today() - 180;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'food_order.purged', null, n); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_food_orders() from public, anon, authenticated;
grant execute on function public.system_purge_food_orders() to service_role;

-- 12. UPI ID on a food page too (Payments asks for money on WhatsApp with her own UPI ID; platform never touches money).
--     Same body as S7's business_set_upi, with "class or food" in place of "class only". Signature unchanged.
create or replace function public.business_set_upi(p_business uuid, p_upi text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  v text := nullif(btrim(coalesce(p_upi, '')), '');
begin
  if b.type not in ('class', 'food') then raise exception 'class or food pages only' using errcode = '22023'; end if;
  if v is not null and (char_length(v) > 320 or v !~ '^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,63}$') then
    raise exception 'bad upi' using errcode = '22023';
  end if;
  update public.business set upi_id = v where id = b.id;
end;
$$;
revoke execute on function public.business_set_upi(uuid, text) from public, anon;
grant execute on function public.business_set_upi(uuid, text) to authenticated;

-- Her UPI ID for the Payments screen (owner only).
create or replace function public.food_upi(p_business uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$ select b.upi_id from public.business b where b.id = (private.my_business(p_business)).id $$;
revoke execute on function public.food_upi(uuid) from public, anon;
grant execute on function public.food_upi(uuid) to authenticated;
