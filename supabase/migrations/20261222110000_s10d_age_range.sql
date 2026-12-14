-- S10d Part F · age range per batch ("Ages 5–10"), the ready design from docs/plans/S10c-fixes.md › Part F. 14 Dec 2026.
-- Shared database (Production + previews): additive only. One nullable column with a check; one new helper; five
-- functions re-created with the SAME arguments and return shape, each only ADDING a key (or, for batch_save_v2,
-- also saving the new optional key). No drop, rename, NOT NULL or row rewrite: every existing batch keeps
-- age_band_to = null and reads exactly as before.
-- Trials (Aditya, 14 Dec): a child outside the range is still allowed ("Book anyway?"); the host sees the child's age
-- group next to the class range and decides. s10_trials pgTAP stays valid.

alter table public.batch add column if not exists age_band_to text;
alter table public.batch add constraint batch_age_band_to_order check (
  age_band_to is null
  or (age_band <> 'adults'
      and age_band_to in ('2-4', '5-7', '8-10', '11-13')
      and array_position(array['2-4', '5-7', '8-10', '11-13'], age_band_to) > array_position(array['2-4', '5-7', '8-10', '11-13'], age_band))
);

-- The upper end to store: null unless it is a child band strictly above the start band.
create or replace function private.band_to(p_from text, p_to text)
returns text language sql immutable set search_path = '' as $$
  select case when p_to in ('2-4', '5-7', '8-10', '11-13') and p_from in ('2-4', '5-7', '8-10', '11-13')
               and array_position(array['2-4', '5-7', '8-10', '11-13'], p_to) > array_position(array['2-4', '5-7', '8-10', '11-13'], p_from)
              then p_to end
$$;
revoke execute on function private.band_to(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Save: as S6a, plus 'age_band_to'.
-- ---------------------------------------------------------------------------
create or replace function public.batch_save_v2(p_business uuid, p_id uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.business := private.my_class_business(p_business);
  d int[];
  nm text := btrim(coalesce(p ->> 'name', ''));
  new_id uuid;
  old public.batch;
  reset int := 0;
  worst int;
  e record;
  band_to text;
begin
  if jsonb_typeof(p -> 'days') <> 'array' then raise exception 'bad days' using errcode = '22023'; end if;
  select array_agg(distinct v::int order by v::int) into d from jsonb_array_elements_text(p -> 'days') v;
  if not private.name_ok(nm, 60) then raise exception 'bad name' using errcode = '22023'; end if;
  if p_id is null then
    if (select count(*) from public.batch x where x.business_id = b.id and x.active) >= 30 then
      raise exception 'too many batches' using errcode = '54000';
    end if;
    -- S10d: optional upper end of the age range (equal / below / adults → none).
    insert into public.batch (business_id, name, days, start_time, end_time, age_band, age_band_to, capacity, fee_amount, fee_cycle)
    values (b.id, nm, d, p ->> 'start', p ->> 'end', p ->> 'age_band', private.band_to(p ->> 'age_band', p ->> 'age_band_to'),
            (p ->> 'capacity')::int, (p ->> 'fee')::int, p ->> 'cycle')
    returning batch.id into new_id;
    return jsonb_build_object('ok', true, 'id', new_id, 'reset', 0);
  end if;

  select x.* into old from public.batch x where x.id = p_id and x.business_id = b.id and x.active for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  -- S10d: an older app sends no 'age_band_to': keep what was saved (dropped if it no longer fits the new start).
  band_to := private.band_to(p ->> 'age_band', case when p ? 'age_band_to' then p ->> 'age_band_to' else old.age_band_to end);
  begin
    update public.batch x
       set name = nm, days = d, start_time = p ->> 'start', end_time = p ->> 'end', age_band = p ->> 'age_band', age_band_to = band_to,
           capacity = (p ->> 'capacity')::int, fee_amount = (p ->> 'fee')::int, fee_cycle = p ->> 'cycle'
     where x.id = old.id;
    if d is distinct from old.days then
      for e in select en.id from public.enrollment en join public.student s on s.id = en.student_id
                where en.batch_id = old.id and en.status in ('trial', 'active') and s.purged_at is null loop
        if private.fit_days(e.id, old.days, d) then reset := reset + 1; end if;
      end loop;
      -- Ask first only when a newly added day goes over capacity (Aditya, 5 Dec: like S5).
      select max(c.n) into worst from private.day_counts(old.id) c where not (c.d = any(old.days));
      if coalesce(worst, 0) > (p ->> 'capacity')::int and not coalesce((p ->> 'allow_over')::boolean, false) then
        raise exception 'over' using errcode = 'P0004';
      end if;
    end if;
  exception when sqlstate 'P0004' then
    return jsonb_build_object('ok', false, 'problem', 'over', 'live', worst, 'capacity', (p ->> 'capacity')::int);
  end;
  return jsonb_build_object('ok', true, 'id', old.id, 'reset', reset);
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Public class page: as S6d, plus 'age_band_to' on each batch.
-- ---------------------------------------------------------------------------
create or replace function public.public_page(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
  answers jsonb;
begin
  if p_code is null or p_code !~ '^[23456789abcdefghjkmnpqrstuvwxyz]{6}$' then
    return jsonb_build_object('state', 'gone');
  end if;
  select * into b from public.business x where x.page_code = p_code and x.owner_id is not null;
  if not found or b.status = 'draft' then return jsonb_build_object('state', 'gone'); end if;
  if b.status = 'paused' then return jsonb_build_object('state', 'paused', 'name', b.name, 'code', b.page_code); end if;
  if b.host_answers is not null then
    select coalesce(jsonb_agg(jsonb_build_object('key', k, 'yes', (b.host_answers ->> k)::boolean) order by ord), '[]'::jsonb)
      into answers
      from unnest(private.host_state_keys(b.type)) with ordinality as u(k, ord)
     where b.host_answers ? k;
  else
    select coalesce(jsonb_agg(jsonb_build_object('key', k, 'yes', true)), '[]'::jsonb)
      into answers from unnest(coalesce(b.host_states, '{}')) k;
  end if;
  return jsonb_build_object(
    'state', 'live',
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'bio', b.bio,
    'when', b.timings_note,
    'timings', b.timings,
    'audience', to_jsonb(b.audience),
    'host_answers', answers,
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'w', ph.width, 'h', ph.height) order by ph.sort, ph.created_at)
                          from public.business_photo ph
                         where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null), '[]'::jsonb),
    -- S6a: seats left = capacity − the busiest day's trial + active count, never below 0. No student data.
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', x.name, 'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
               'age_band', x.age_band, 'age_band_to', x.age_band_to, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end,
    'updated_at', b.updated_at
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Feed card: as S10, plus 'age_band_to' on each batch (the feed's age filter = any overlap, in the app).
-- ---------------------------------------------------------------------------
create or replace function private.live_card(p_business uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id,
    'code', b.page_code,
    'name', b.name,
    'type', b.type,
    'category', b.category,
    'category_other', b.category_other,
    'location_kind', b.location_kind,
    'tower', (select t.code from public.tower t where t.id = b.tower_id),
    'host_first_name', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = b.owner_id),
    'audience', to_jsonb(b.audience),
    'photo', (select ph.id from public.business_photo ph
               where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null
               order by ph.sort, ph.created_at limit 1),
    'photo_count', (select count(*)::int from public.business_photo ph
                     where ph.business_id = b.id and ph.status = 'live' and ph.moved_at is not null),
    'published_at', b.published_at,
    'batches', case when b.type <> 'class' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
               'days', to_jsonb(x.days), 'start', x.start_time, 'end', x.end_time, 'day_times', x.day_times,
               'age_band', x.age_band, 'age_band_to', x.age_band_to, 'fee', x.fee_amount, 'cycle', x.fee_cycle,
               'seats_left', greatest(x.capacity - c.n, 0), 'full', c.n >= x.capacity)
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end
  )
  from public.business b
  where b.id = p_business and b.owner_id is not null and b.status = 'live'
$$;

-- ---------------------------------------------------------------------------
-- 4. Trial slots: as S10, plus 'age_band_to' (the sheet warns only outside the range).
-- ---------------------------------------------------------------------------
create or replace function public.trial_slots(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
begin
  select * into b from public.business z
   where z.page_code = p_code and z.status = 'live' and z.owner_id is not null and z.type = 'class' and z.offers_trial;
  if not found then return jsonb_build_object('offers', false, 'batches', '[]'::jsonb); end if;
  return jsonb_build_object('offers', true, 'batches', coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'age_band', x.age_band, 'age_band_to', x.age_band_to, 'slots', sl.list)
                     order by sl.list -> 0 ->> 'date', sl.list -> 0 ->> 'start', x.name)
      from public.batch x
      cross join lateral (select private.trial_slot_list(x.id) as list) sl
     where x.business_id = b.id and x.active and jsonb_array_length(sl.list) > 0), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Host's trial requests: as S10, plus the class's range ('batch_band', 'batch_band_to') beside the child's age group.
-- ---------------------------------------------------------------------------
create or replace function public.host_trial_requests()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(row order by row ->> 'sort'), '[]'::jsonb) from (
    select jsonb_build_object(
             'id', r.id,
             'state', private.trial_state(r),
             'decide', private.trial_state(r) = 'accepted' and private.clock() >= private.class_at(r.slot_date, r.slot_start),
             'page', b.name,
             'batch', x.name,
             'batch_id', x.id,
             'batch_band', x.age_band,
             'batch_band_to', x.age_band_to,
             'date', r.slot_date, 'start', r.slot_start, 'end', r.slot_end,
             'for_self', r.for_self,
             'child', r.child_first_name,
             'age_band', r.age_band,
             'parent', (select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = r.requester_id),
             'sort', (case private.trial_state(r) when 'requested' then '0' else '1' end) || to_char(r.slot_date, 'YYYY-MM-DD') || r.slot_start) as row
      from public.trial_request r
      join public.business b on b.id = r.business_id and b.owner_id = (select auth.uid())
      join public.batch x on x.id = r.batch_id
     where (select auth.uid()) is not null and private.trial_state(r) in ('requested', 'accepted')
  ) t
$$;
