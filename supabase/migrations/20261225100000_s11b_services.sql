-- S11b · Services + made-at-home (Aditya, 17 Dec 2026: brief Q1–Q4 + "Defaults go" for Qa–Qg).
-- Additive only: new tables, two new nullable business columns, new functions; private.checklist and
-- business_set_upi are redefined with the same signatures (as S11a did). No constraint is dropped or changed.
-- Locked rules 3 and 5: residents request on WhatsApp (nothing stored); the job log is the host's own record, never
-- public; "paid" is her own note, Aangan never touches money.

-- ---------------------------------------------------------------------------
-- 1. Word lists, refused by the server (Qf, Qg). Whole words only ("aromatherapy" passes, "therapy" doesn't).
--    Same lists as src/lib/catalog/rules.ts; rules.test.ts fails if they differ.
--    service_blocked: PRD "Still out of scope" (daycare, medical / clinical / therapy, medicines, alcohol, financial,
--    renting a flat, second-hand selling). Service + made-at-home pages: name, bio, "Other" category, item names.
--    made_food: food goes on a food page (FSSAI gate, locked rule 9). Made-at-home pages: name, "Other", item names.
-- ---------------------------------------------------------------------------
create or replace function private.service_blocked(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p, '') ~* '\y(day ?care|creche|crèche|pre-?school|play ?school|medical|clinic|clinical|physio|physiotherapy|physiotherapist|therapy|therapist|medicines?|supplements?|alcohol|liquor|investments?|mutual funds?|loans?|insurance|to-?let|flat for rent|room for rent|second-?hand|pre-?owned)\y';
$$;
revoke execute on function private.service_blocked(text) from public, anon, authenticated;

create or replace function private.made_food(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p, '') ~* '\y(food|foods|pickles?|achaar|achar|chutneys?|jams?|cakes?|cupcakes?|cookies?|biscuits?|brownies?|muffins?|bread|chocolates?|sweets?|mithai|ladoo|laddoo|laddu|barfi|halwa|chikki|namkeen|snacks?|mathri|khakhra|papad|masala|spices?|ghee|honey|tiffin|meals?)\y';
$$;
revoke execute on function private.made_food(text) from public, anon, authenticated;

-- Checked on every save of the page's name / bio / "Other" (Qg: existing pages are not swept; the next save checks).
create or replace function private.business_catalog_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type in ('service', 'made')
     and (private.service_blocked(new.name) or private.service_blocked(new.bio) or private.service_blocked(new.category_other)) then
    raise exception 'not allowed on Aangan' using errcode = '23514', hint = 'nogo';
  end if;
  if new.type = 'made' and (private.made_food(new.name) or private.made_food(new.category_other)) then
    raise exception 'food goes on a food page' using errcode = '23514', hint = 'made_food';
  end if;
  return new;
end;
$$;
revoke execute on function private.business_catalog_guard() from public, anon, authenticated;
create trigger business_catalog_guard before insert or update of type, name, bio, category_other on public.business
  for each row execute function private.business_catalog_guard();

-- ---------------------------------------------------------------------------
-- 2. Where (services) and Away until (services + made). Both nullable; nothing set = nothing shown.
--    serves_at: 'home' = "At my home (Tower B2)", 'visit' = "I come to your home". The tower is business.tower_id
--    (from the confirmed flat, S10c); the flat is never public.
--    away_until: the request button is off up to and including that date; read-time check, no job switches it off.
-- ---------------------------------------------------------------------------
alter table public.business add column serves_at text[] check (
  serves_at is null or (cardinality(serves_at) between 1 and 2 and serves_at <@ array['home', 'visit']::text[])
);
alter table public.business add column away_until date;

create or replace function public.business_set_where(p_business uuid, p_home boolean, p_visit boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  v text[] := array_remove(array[case when p_home then 'home' end, case when p_visit then 'visit' end], null);
begin
  if b.type <> 'service' then raise exception 'service pages only' using errcode = '22023'; end if;
  update public.business set serves_at = case when cardinality(v) = 0 then null else v end where id = b.id;
end;
$$;
revoke execute on function public.business_set_where(uuid, boolean, boolean) from public, anon;
grant execute on function public.business_set_where(uuid, boolean, boolean) to authenticated;

create or replace function public.business_set_away(p_business uuid, p_until date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  if b.type not in ('service', 'made') then raise exception 'service or made-at-home pages only' using errcode = '22023'; end if;
  if p_until is not null and (p_until < private.india_today() or p_until > private.india_today() + 90) then
    raise exception 'away date out of range' using errcode = '22023', hint = 'away_range';
  end if;
  update public.business set away_until = p_until where id = b.id;
end;
$$;
revoke execute on function public.business_set_away(uuid, date) from public, anon;
grant execute on function public.business_set_away(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. catalog_item (Qa/Qb): one table for services and made-at-home items; kind = the page's type.
--    Service: name, price, unit or duration, note. Made: + "N in stock" XOR "Made to order · ready in N days",
--    + optional photo = one of the page's own photos, shown only while that photo is approved (Qa).
-- ---------------------------------------------------------------------------
create table public.catalog_item (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  kind text not null check (kind in ('service', 'made')),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  price_paise int not null check (price_paise between 0 and 10000000),
  unit text check (char_length(btrim(unit)) between 1 and 20),
  note text check (char_length(btrim(note)) between 1 and 80),
  stock smallint check (stock between 0 and 999),
  lead_days smallint check (lead_days between 1 and 60),
  photo_id uuid references public.business_photo (id) on delete set null,
  is_on boolean not null default true,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint made_has_one_mode check (
    (kind = 'service' and stock is null and lead_days is null and photo_id is null)
    or (kind = 'made' and (stock is null) <> (lead_days is null))
  )
);
create index catalog_item_business on public.catalog_item (business_id, sort, created_at);
create trigger catalog_item_touch before update on public.catalog_item for each row execute function public.touch_updated_at();

create or replace function private.catalog_item_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.business b where b.id = new.business_id and b.type = new.kind) then
    raise exception 'items are for service or made-at-home pages' using errcode = '23514';
  end if;
  if private.service_blocked(new.name) or private.service_blocked(new.note) then
    raise exception 'not allowed on Aangan' using errcode = '23514', hint = 'nogo';
  end if;
  if new.kind = 'made' and private.made_food(new.name) then
    raise exception 'food goes on a food page' using errcode = '23514', hint = 'made_food';
  end if;
  if new.photo_id is not null
     and not exists (select 1 from public.business_photo ph where ph.id = new.photo_id and ph.business_id = new.business_id) then
    raise exception 'not your photo' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function private.catalog_item_guard() from public, anon, authenticated;
create trigger catalog_item_guard before insert or update on public.catalog_item
  for each row execute function private.catalog_item_guard();

alter table public.catalog_item enable row level security;
revoke all on public.catalog_item from anon, authenticated;
grant select on public.catalog_item to anon, authenticated;
create policy "public reads on items of live pages" on public.catalog_item
  for select to anon, authenticated
  using (is_on and public.business_is_live(business_id));
create policy "owner reads own items" on public.catalog_item
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- 4. The host's job / order log (Qb): one log for services + made, separate from food_order. Typed first name +
--    tower, flat optional and seen only by her. Open → Done, Paid (UPI / cash / other) is her own note.
--    Deleted 180 days after the job's date (nightly).
-- ---------------------------------------------------------------------------
create table public.catalog_job (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 40),
  tower_id smallint not null references public.tower (id),
  customer_flat text check (customer_flat ~ '^[0-9]{2,4}$'),
  job_on date not null,
  note text check (char_length(btrim(note)) between 1 and 80),
  status text not null default 'open' check (status in ('open', 'done')),
  paid_method text check (paid_method in ('upi', 'cash', 'other')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paid_together check ((paid_method is null) = (paid_at is null))
);
create index catalog_job_day on public.catalog_job (business_id, job_on);
create trigger catalog_job_touch before update on public.catalog_job for each row execute function public.touch_updated_at();

create table public.catalog_job_line (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.catalog_job (id) on delete cascade,
  item_id uuid references public.catalog_item (id) on delete set null,
  -- Copied when logged, so the record stays right if the catalogue changes later.
  item_name text not null check (char_length(btrim(item_name)) between 1 and 60),
  price_paise int not null check (price_paise between 0 and 10000000),
  qty smallint not null check (qty between 1 and 99),
  -- How many came out of stock (made, "N in stock"); put back if the job is deleted (Qc).
  from_stock smallint not null default 0 check (from_stock between 0 and 99),
  sort smallint not null default 0
);
create index catalog_job_line_job on public.catalog_job_line (job_id);
create index catalog_job_line_item on public.catalog_job_line (item_id);

alter table public.catalog_job enable row level security;
alter table public.catalog_job_line enable row level security;
revoke all on public.catalog_job, public.catalog_job_line from anon, authenticated;
grant select on public.catalog_job, public.catalog_job_line to authenticated;
create policy "host reads own jobs" on public.catalog_job
  for select to authenticated
  using (exists (select 1 from public.business b where b.id = business_id and b.owner_id = (select auth.uid())));
create policy "host reads own job lines" on public.catalog_job_line
  for select to authenticated
  using (exists (select 1 from public.catalog_job j join public.business b on b.id = j.business_id
                  where j.id = job_id and b.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- 5. Publish gate (Part 2): a service or made-at-home page needs at least one item switched on to go live.
--    Same body as S11a Part F's private.checklist, plus 'catalog_on' / 'items' and the condition in can_publish.
--    Pages already live are untouched (only publishing checks this; Qd).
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
  if b.type in ('service', 'made') then
    res := res || jsonb_build_object(
      'catalog_on', (select count(*) from public.catalog_item c where c.business_id = b.id and c.is_on));
    res := res || jsonb_build_object('items', (res ->> 'catalog_on')::int >= 1);
  end if;
  return res || jsonb_build_object('can_publish',
    b.status = 'draft' and b.owner_id is not null
    and (b.type <> 'food' or ((res ->> 'fssai')::boolean and (res ->> 'declaration')::boolean and (res ->> 'menu')::boolean))
    and (b.type not in ('service', 'made') or (res ->> 'items')::boolean)
    and (res ->> 'photos')::boolean and (res ->> 'bio')::boolean and (res ->> 'when')::boolean
    and (res ->> 'host_states')::boolean and (res ->> 'flat')::boolean and (res ->> 'mobile')::boolean);
end;
$$;
revoke execute on function private.checklist(public.business) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Catalogue: host save / on-off / delete / list, and the public catalogue.
-- ---------------------------------------------------------------------------
create or replace function public.catalog_item_save(
  p_business uuid, p_item uuid, p_name text, p_price_paise int, p_unit text, p_note text,
  p_stock int, p_lead_days int, p_photo uuid, p_is_on boolean default true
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
  if b.type not in ('service', 'made') then raise exception 'service or made-at-home pages only' using errcode = '22023'; end if;
  if p_item is null then
    if (select count(*) from public.catalog_item c where c.business_id = b.id) >= 60 then
      raise exception 'catalogue is full' using errcode = '54000';
    end if;
    insert into public.catalog_item (business_id, kind, name, price_paise, unit, note, stock, lead_days, photo_id, is_on, sort)
    values (b.id, b.type, btrim(p_name), p_price_paise, nullif(btrim(p_unit), ''), nullif(btrim(p_note), ''),
            p_stock, p_lead_days, p_photo, coalesce(p_is_on, true),
            coalesce((select max(c.sort) + 1 from public.catalog_item c where c.business_id = b.id), 0))
    returning id into id_;
  else
    update public.catalog_item c
       set name = btrim(p_name), price_paise = p_price_paise, unit = nullif(btrim(p_unit), ''),
           note = nullif(btrim(p_note), ''), stock = p_stock, lead_days = p_lead_days, photo_id = p_photo,
           is_on = coalesce(p_is_on, c.is_on)
     where c.id = p_item and c.business_id = b.id
    returning c.id into id_;
    if id_ is null then raise exception 'not your item' using errcode = '42501'; end if;
  end if;
  return id_;
end;
$$;
revoke execute on function public.catalog_item_save(uuid, uuid, text, int, text, text, int, int, uuid, boolean) from public, anon;
grant execute on function public.catalog_item_save(uuid, uuid, text, int, text, text, int, int, uuid, boolean) to authenticated;

create or replace function public.catalog_item_set_on(p_item uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.catalog_item c set is_on = p_on
   where c.id = p_item
     and exists (select 1 from public.business b where b.id = c.business_id and b.owner_id = (select auth.uid()));
  if not found then raise exception 'not your item' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.catalog_item_set_on(uuid, boolean) from public, anon;
grant execute on function public.catalog_item_set_on(uuid, boolean) to authenticated;

create or replace function public.catalog_item_delete(p_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Logged jobs keep their copied name and price (item_id goes null).
  delete from public.catalog_item c
   where c.id = p_item
     and exists (select 1 from public.business b where b.id = c.business_id and b.owner_id = (select auth.uid()));
  if not found then raise exception 'not your item' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.catalog_item_delete(uuid) from public, anon;
grant execute on function public.catalog_item_delete(uuid) to authenticated;

-- 'photo' = the photo id only while that photo is live (approved and moved to the public bucket), else null.
create or replace function private.catalog_json(p_business uuid, p_all boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'kind', c.kind, 'name', c.name, 'price', c.price_paise, 'unit', c.unit, 'note', c.note,
           'stock', c.stock, 'lead', c.lead_days, 'on', c.is_on,
           'photo', (select ph.id from public.business_photo ph
                      where ph.id = c.photo_id and ph.status = 'live' and ph.moved_at is not null),
           'photo_set', c.photo_id)
         order by c.sort, c.created_at), '[]'::jsonb)
    from public.catalog_item c
   where c.business_id = p_business and (p_all or c.is_on);
$$;
revoke execute on function private.catalog_json(uuid, boolean) from public, anon, authenticated;

-- The host: every item (photo_set shows her choice even while the photo waits for review) + where / away.
create or replace function public.catalog_mine(p_business uuid)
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
    'items', private.catalog_json(b.id, true),
    'serves_at', to_jsonb(b.serves_at),
    'away_until', case when b.away_until >= private.india_today() then b.away_until end,
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', ph.id, 'live', ph.status = 'live' and ph.moved_at is not null)
                                         order by ph.sort, ph.created_at), '[]'::jsonb)
                 from public.business_photo ph where ph.business_id = b.id and ph.status in ('live', 'pending'))
  );
end;
$$;
revoke execute on function public.catalog_mine(uuid) from public, anon;
grant execute on function public.catalog_mine(uuid) to authenticated;

-- The public page: items that are on, where (services), away_until while it hasn't passed. Live pages only.
-- The tower is already on the public page (S4); nothing here names a flat.
create or replace function public.public_catalog(p_code text)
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
  select * into b from public.business x where x.page_code = p_code and x.status = 'live' and x.type in ('service', 'made');
  if not found then return null; end if;
  return jsonb_build_object(
    'items', (select coalesce(jsonb_agg(i - 'photo_set'), '[]'::jsonb) from jsonb_array_elements(private.catalog_json(b.id, false)) i),
    'serves_at', case when b.type = 'service' then to_jsonb(b.serves_at) end,
    'away_until', case when b.away_until >= private.india_today() then b.away_until end
  );
end;
$$;
revoke execute on function public.public_catalog(text) from public;
grant execute on function public.public_catalog(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Job / order log: add, status, paid, delete, list (today + upcoming + last 7 days), unpaid (30 days), export.
-- ---------------------------------------------------------------------------
create or replace function public.catalog_job_add(
  p_business uuid, p_name text, p_tower text, p_flat text, p_on date, p_note text, p_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
  tid smallint;
  jid uuid;
  ln jsonb;
  it public.catalog_item;
  q int;
  i int := 0;
begin
  if b.type not in ('service', 'made') then raise exception 'service or made-at-home pages only' using errcode = '22023'; end if;
  select t.id into tid from public.tower t where t.code = upper(btrim(coalesce(p_tower, '')));
  if tid is null then raise exception 'pick a tower' using errcode = '22023'; end if;
  if p_on is null or p_on < private.india_today() - 7 or p_on > private.india_today() + 90 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 30 then
    raise exception 'add at least one item' using errcode = '22023';
  end if;
  if (select count(*) from public.catalog_job j where j.business_id = b.id and j.created_at > now() - interval '1 day') >= 300 then
    raise exception 'too many today' using errcode = '54000';
  end if;
  insert into public.catalog_job (business_id, customer_name, tower_id, customer_flat, job_on, note)
  values (b.id, btrim(p_name), tid, nullif(btrim(p_flat), ''), p_on, nullif(btrim(p_note), ''))
  returning id into jid;
  for ln in select * from jsonb_array_elements(p_lines) loop
    -- Locked so two saves at once can't both take the last one.
    select * into it from public.catalog_item c where c.id = (ln ->> 'item')::uuid and c.business_id = b.id for update;
    if not found then raise exception 'not your item' using errcode = '42501'; end if;
    q := (ln ->> 'qty')::int;
    if q is null or q < 1 or q > 99 then raise exception 'bad quantity' using errcode = '22023'; end if;
    if it.stock is not null then
      -- Qc: stock goes down only here, when the host logs. More than she has is refused, with the number left.
      if q > it.stock then
        raise exception 'only % in stock', it.stock using errcode = '23514', hint = 'stock', detail = it.name;
      end if;
      update public.catalog_item set stock = stock - q where id = it.id;
    end if;
    insert into public.catalog_job_line (job_id, item_id, item_name, price_paise, qty, from_stock, sort)
    values (jid, it.id, it.name, it.price_paise, q, case when it.stock is not null then q else 0 end, i);
    i := i + 1;
  end loop;
  return jid;
end;
$$;
revoke execute on function public.catalog_job_add(uuid, text, text, text, date, text, jsonb) from public, anon;
grant execute on function public.catalog_job_add(uuid, text, text, text, date, text, jsonb) to authenticated;

create or replace function private.my_catalog_job(p_job uuid)
returns public.catalog_job
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  j public.catalog_job;
begin
  select x.* into j from public.catalog_job x join public.business b on b.id = x.business_id
   where x.id = p_job and b.owner_id = (select auth.uid());
  if not found then raise exception 'not your job' using errcode = '42501'; end if;
  return j;
end;
$$;
revoke execute on function private.my_catalog_job(uuid) from public, anon, authenticated, service_role;

create or replace function public.catalog_job_set_status(p_job uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.catalog_job := private.my_catalog_job(p_job);
begin
  if p_status not in ('open', 'done') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.catalog_job set status = p_status where id = j.id;
end;
$$;
revoke execute on function public.catalog_job_set_status(uuid, text) from public, anon;
grant execute on function public.catalog_job_set_status(uuid, text) to authenticated;

-- "Paid" is the host's own record (UPI / cash / other), never Aangan's confirmation. null = not paid (undo).
create or replace function public.catalog_job_set_paid(p_job uuid, p_method text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.catalog_job := private.my_catalog_job(p_job);
begin
  if p_method is not null and p_method not in ('upi', 'cash', 'other') then raise exception 'bad method' using errcode = '22023'; end if;
  update public.catalog_job
     set paid_method = p_method, paid_at = case when p_method is null then null else coalesce(paid_at, now()) end
   where id = j.id;
end;
$$;
revoke execute on function public.catalog_job_set_paid(uuid, text) from public, anon;
grant execute on function public.catalog_job_set_paid(uuid, text) to authenticated;

-- Deleting a job puts its stock back (Qc) on items that still exist and still count stock.
create or replace function public.catalog_job_delete(p_job uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.catalog_job := private.my_catalog_job(p_job);
begin
  update public.catalog_item c
     set stock = least(c.stock + x.n, 999)
    from (select l.item_id, sum(l.from_stock)::int as n from public.catalog_job_line l
           where l.job_id = j.id and l.item_id is not null and l.from_stock > 0 group by l.item_id) x
   where c.id = x.item_id and c.stock is not null;
  delete from public.catalog_job where id = j.id;
end;
$$;
revoke execute on function public.catalog_job_delete(uuid) from public, anon;
grant execute on function public.catalog_job_delete(uuid) to authenticated;

create or replace function private.catalog_job_json(j public.catalog_job)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', j.id, 'name', j.customer_name, 'tower', (select t.code from public.tower t where t.id = j.tower_id),
    'flat', j.customer_flat, 'on', j.job_on, 'note', j.note, 'status', j.status,
    'paid_method', j.paid_method, 'paid_at', j.paid_at,
    'total', (select coalesce(sum(l.qty * l.price_paise), 0) from public.catalog_job_line l where l.job_id = j.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('name', l.item_name, 'qty', l.qty, 'price', l.price_paise) order by l.sort), '[]'::jsonb)
                from public.catalog_job_line l where l.job_id = j.id)
  );
$$;
revoke execute on function private.catalog_job_json(public.catalog_job) from public, anon, authenticated;

-- The log screen: every job from 7 days ago onwards (today, upcoming, and the last week to tick off).
create or replace function public.catalog_jobs(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return (select coalesce(jsonb_agg(private.catalog_job_json(j) order by j.job_on, j.created_at), '[]'::jsonb)
            from public.catalog_job j
           where j.business_id = b.id and j.job_on >= private.india_today() - 7);
end;
$$;
revoke execute on function public.catalog_jobs(uuid) from public, anon;
grant execute on function public.catalog_jobs(uuid) to authenticated;

create or replace function public.catalog_unpaid(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  return (select coalesce(jsonb_agg(private.catalog_job_json(j) order by j.job_on desc, j.created_at desc), '[]'::jsonb)
            from public.catalog_job j
           where j.business_id = b.id and j.paid_at is null and j.job_on >= private.india_today() - 30);
end;
$$;
revoke execute on function public.catalog_unpaid(uuid) from public, anon;
grant execute on function public.catalog_unpaid(uuid) to authenticated;

-- Excel export: every job still kept (180 days), one row per line. Count only in the audit.
create or replace function public.catalog_export(p_business uuid)
returns table (job_on date, customer text, tower text, flat text, item text, qty int, price_paise int,
               status text, paid_method text, paid_at timestamptz, note text, logged_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_business(p_business);
begin
  perform private.audit_count((select auth.uid()), 'catalog.exported', 'business:' || b.id::text,
    (select count(*)::int from public.catalog_job j where j.business_id = b.id));
  return query
    select j.job_on, j.customer_name, t.code, j.customer_flat, l.item_name, l.qty::int, l.price_paise,
           j.status, j.paid_method, j.paid_at, j.note, j.created_at
      from public.catalog_job j
      join public.tower t on t.id = j.tower_id
      join public.catalog_job_line l on l.job_id = j.id
     where j.business_id = b.id
     order by j.job_on desc, j.created_at, l.sort;
end;
$$;
revoke execute on function public.catalog_export(uuid) from public, anon;
grant execute on function public.catalog_export(uuid) to authenticated;

-- Nightly (cron, same family as the food order purge): jobs go 180 days after their date. Counts only.
create or replace function public.system_purge_catalog_jobs()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from public.catalog_job j where j.job_on < private.india_today() - 180;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'catalog_job.purged', null, n); end if;
  return n;
end;
$$;
revoke execute on function public.system_purge_catalog_jobs() from public, anon, authenticated;
grant execute on function public.system_purge_catalog_jobs() to service_role;

-- ---------------------------------------------------------------------------
-- 8. UPI ID on service and made-at-home pages too (Payments asks on WhatsApp with her own UPI ID). Same body as
--    S11a's business_set_upi with service + made added. Signature unchanged. Read with food_upi (owner only, any type).
-- ---------------------------------------------------------------------------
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
  if b.type not in ('class', 'food', 'service', 'made') then raise exception 'not on this page type' using errcode = '22023'; end if;
  if v is not null and (char_length(v) > 320 or v !~ '^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,63}$') then
    raise exception 'bad upi' using errcode = '22023';
  end if;
  update public.business set upi_id = v where id = b.id;
end;
$$;
revoke execute on function public.business_set_upi(uuid, text) from public, anon;
grant execute on function public.business_set_upi(uuid, text) to authenticated;
