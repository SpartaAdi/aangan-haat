-- Redesign R3a (part 1) · a new weekly time is true on every card too.
--
-- R2b lets a host change the weekly time from next Monday; this week still runs at the old one (`batch.times_before`).
-- The host's page already says "From Mon, 28 Dec". The card on Home, in Search and in Saved didn't know: it named the
-- next class at the new time while it was still held at the old one. The card's batches get two more keys while a new
-- time waits, and none once it has started:
--   · new_from   the Monday the new weekly time starts on
--   · before     this week's old times of the weekdays that move, {"2": ["17:00","18:00"]}
-- Same function, same arguments, same rights; no table, no data change. The old code ignores both keys.

CREATE OR REPLACE FUNCTION private.live_card(p_business uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
               || case when private.times_from(x.times_before) is null then '{}'::jsonb -- R3a: a new weekly time still waits
                       else jsonb_build_object('new_from', private.times_from(x.times_before), 'before', x.times_before -> 'days') end
             order by x.start_time, x.name)
        from public.batch x
        cross join lateral (select private.busiest_day(x.id) as n) c
       where x.business_id = b.id and x.active), '[]'::jsonb) end
  ) || case when st.j is null then '{}'::jsonb else jsonb_build_object('stars', st.j) end -- S13e: only from 5 ratings
  from public.business b
  cross join lateral (select case when b.type = 'class' then private.page_stars(b.id) end as j) st
  where b.id = p_business and b.owner_id is not null and b.status = 'live'
$function$;
