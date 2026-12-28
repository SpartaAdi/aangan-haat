-- R4a · Becoming a host. Additive only: two nullable columns, new functions, five functions with added lines.
-- 1. A page is SENT by its host and gets Aditya's yes to the page itself ("Page is fine"). A page that was never live
--    can't go live without that yes. A page that is live, or was live before, is not affected.
-- 2. What the phone kept while a host set up a page is saved in one go, once, however often it is sent.
-- 3. Download my data: the rows that were missing (A.14). Customers' flats and notes stay out.
-- 4. Half-finished sign-ups are deleted after 7 days (A.17, Aditya's rule of 27 Dec 2026).

alter table public.business add column if not exists sent_at timestamptz;
alter table public.business add column if not exists page_ok_at timestamptz;
comment on column public.business.sent_at is 'R4a: when the host tapped "Send for checking". Written by business_send only.';
comment on column public.business.page_ok_at is 'R4a: when an admin tapped "Page is fine". Written by admin_page_ok only.';
-- The owner reads them (row rule: own pages only). Nobody writes them directly: no update grant.
grant select (sent_at, page_ok_at) on public.business to authenticated;

-- ---------- what a page still needs ----------
-- The account's yes: latest decision, current wording, both required purposes.
create or replace function private.account_agreed(p_person uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 2 from (
    select distinct on (c.purpose) c.purpose, c.granted, c.text_version
      from public.consent c
     where c.profile_id = p_person and c.purpose in ('adult_declaration', 'terms_privacy')
     order by c.purpose, c.decided_at desc, c.id desc) x
   where x.granted and x.text_version = private.legal_version()
$$;

-- left = what only the host can do; checking = what waits for Aangan. Photos and papers already sent are never "left".
create or replace function private.setup_state(b public.business)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c jsonb := private.checklist(b);
  photos int := (c ->> 'photos_live')::int + (c ->> 'photos_pending')::int;
  flat_sent boolean := exists (select 1 from public.verification_request v where v.profile_id = b.owner_id and v.status = 'pending');
  agreed boolean := exists (select 1 from public.host_agreement_acceptance a where a.profile_id = b.owner_id and a.version = private.host_agreement_version());
  was_live boolean := b.published_at is not null;
  todo text[];
  waits text[];
begin
  todo := array_remove(array[
    case when b.type = 'food' and not (c ->> 'menu')::boolean then 'first'
         when b.type in ('service', 'made') and not (c ->> 'items')::boolean then 'first'
         when b.type = 'class' and not (c ->> 'when')::boolean then 'first' end,
    case when photos < 2 then 'photos' end,
    case when not (c ->> 'host_states')::boolean then 'states' end,
    case when not (c ->> 'mobile')::boolean then 'mobile' end,
    case when not (c ->> 'flat')::boolean and not flat_sent then 'flat' end,
    case when b.type = 'food' and b.fssai_status not in ('pending', 'checked') then 'fssai' end,
    case when b.type = 'food' and not (c ->> 'declaration')::boolean then 'declaration' end,
    case when not (c ->> 'bio')::boolean then 'bio' end,
    case when b.type <> 'class' and not (c ->> 'when')::boolean then 'when' end,
    case when not agreed then 'agreement' end,
    case when b.sent_at is null and not was_live then 'send' end], null);
  waits := array_remove(array[
    case when b.sent_at is not null and b.page_ok_at is null and not was_live then 'page' end,
    case when not (c ->> 'photos')::boolean and photos >= 2 then 'photos' end,
    case when not (c ->> 'flat')::boolean and flat_sent then 'flat' end,
    case when b.type = 'food' and b.fssai_status = 'pending' then 'fssai' end], null);
  return jsonb_build_object(
    'id', b.id, 'type', b.type, 'sent_at', b.sent_at, 'page_ok_at', b.page_ok_at, 'was_live', was_live,
    'photos', photos, 'photos_rejected', (c ->> 'photos_rejected')::int, 'fssai_status', b.fssai_status,
    'left', to_jsonb(todo), 'checking', to_jsonb(waits), 'block', coalesce(private.host_blocked(b.owner_id), case when b.stop_reason is not null then 'stopped' end),
    'ready', b.status = 'draft' and b.closed_at is null and b.stop_reason is null and private.host_blocked(b.owner_id) is null
             and (c ->> 'can_publish')::boolean and (was_live or (b.sent_at is not null and b.page_ok_at is not null)));
end $$;

-- A page Aditya has to look at: sent, never live, not looked at yet, still open.
create or replace function private.page_waits(b public.business)
returns boolean
language sql stable security definer set search_path = '' as $$
  select b.owner_id is not null and b.status = 'draft' and b.closed_at is null and b.published_at is null and b.sent_at is not null and b.page_ok_at is null
     and not exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null)
$$;

create or replace function private.page_only_waits(b public.business)
returns boolean
language sql stable security definer set search_path = '' as $$
  select case when b.status = 'draft' and b.sent_at is not null and b.published_at is null then
    (select s -> 'left' = '[]'::jsonb and s -> 'checking' <> '[]'::jsonb from (select private.setup_state(b) as s) q)
  else false end
$$;

-- The caller's own open pages that neighbours can't see yet. Never another host's.
create or replace function public.my_setup()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.setup_state(b) order by b.created_at), '[]'::jsonb)
    from public.business b
   where b.owner_id = (select auth.uid()) and b.status = 'draft' and b.closed_at is null
$$;

-- ---------- what the phone kept, saved in one go ----------
-- The page (id made on the phone) with its first batch or first item and the Host states lines. Runs as the person, so
-- every row rule, column grant and the limit of 3 pages hold. Sent twice = saved once: a batch or an item is added only
-- while the page has none, and a page that is already sent or live is left as it is.
create or replace function public.host_setup_save(p jsonb)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  pid uuid := (p ->> 'id')::uuid;
  kind text := p ->> 'type';
  first jsonb := p -> 'first';
  b public.business;
  who text[];
  made text := 'kept';
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('host_setup:' || uid::text, 0));
  who := case when jsonb_typeof(p -> 'audience') = 'array' then (select array_agg(v) from jsonb_array_elements_text(p -> 'audience') v) end;
  if not exists (select 1 from public.business x where x.id = pid) then
    insert into public.business (id, type, category, category_other, name, location_kind, tower_id, audience)
    values (pid, kind, p ->> 'category', nullif(btrim(p ->> 'category_other'), ''), btrim(p ->> 'name'), p ->> 'location_kind',
            (p ->> 'tower_id')::smallint, coalesce(who, '{everyone}'));
    made := 'new';
  elsif not coalesce((select x.status = 'draft' and x.published_at is null and x.sent_at is null and x.closed_at is null from public.business x where x.id = pid), false) then
    return jsonb_build_object('id', pid, 'page', 'left');
  else
    update public.business x
       set type = kind, category = p ->> 'category', category_other = nullif(btrim(p ->> 'category_other'), ''), name = btrim(p ->> 'name'),
           location_kind = p ->> 'location_kind', tower_id = (p ->> 'tower_id')::smallint, audience = coalesce(who, x.audience)
     where x.id = pid;
  end if;
  select x.id, x.type into b.id, b.type from public.business x where x.id = pid;
  if b.type is distinct from kind then raise exception 'not saved' using errcode = '42501'; end if;

  if jsonb_typeof(first) = 'object' then
    if kind = 'class' and not exists (select 1 from public.batch x where x.business_id = pid) then
      perform public.batch_save_v2(pid, null, first);
    elsif kind = 'food' and not exists (select 1 from public.menu_item x where x.business_id = pid) then
      perform public.menu_item_save(pid, null, first ->> 'name', (first ->> 'price_paise')::int, null, first ->> 'veg',
        (select coalesce(array_agg(v), '{}') from jsonb_array_elements_text(first -> 'allergens') v), null, null, true);
    elsif kind in ('service', 'made') and not exists (select 1 from public.catalog_item x where x.business_id = pid) then
      perform public.catalog_item_save(pid, null, first ->> 'name', (first ->> 'price_paise')::int, null, null, (first ->> 'stock')::int, (first ->> 'lead_days')::int, null, true);
    end if;
  end if;
  if jsonb_typeof(p -> 'answers') = 'object' then
    perform public.host_answers_save(pid, p -> 'answers');
  end if;
  return jsonb_build_object('id', pid, 'page', made);
end $$;

-- ---------- Send for checking ----------
-- One tick, one tap. The tick is stored with its wording and time (host_agreement_acceptance) only if the page is really
-- sent. A second tap changes nothing. If something is missing, nothing is stored and the names of what is missing come back.
create or replace function public.business_send(p_business uuid, p_agreement text, p_locale text)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  s jsonb;
  why text;
  bad text[];
  need text[];
begin
  if uid is null then raise exception 'not your page' using errcode = '42501'; end if;
  perform private.host_status_lock(uid);
  select * into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.sent_at is not null or b.published_at is not null then return coalesce(b.sent_at, b.published_at); end if;
  if b.status <> 'draft' or b.closed_at is not null then raise exception 'closed' using errcode = '55000'; end if;
  why := coalesce(private.host_blocked(uid), case when b.stop_reason is not null then 'stopped' end);
  if why is not null then raise exception 'not now' using errcode = '55000', hint = why; end if;
  -- Adults who said yes to the terms in force, nobody else (locked rule 7).
  if not private.account_agreed(uid) then raise exception 'terms not accepted' using errcode = 'P0H03'; end if;
  -- null = "ticked before", with an earlier page: true only if that tick was for the text in force. Nothing new is stored then.
  if p_agreement is not null or not exists (select 1 from public.host_agreement_acceptance a where a.profile_id = uid and a.version = private.host_agreement_version()) then
    if p_agreement is distinct from private.host_agreement_version() then
      raise exception 'the Host Agreement changed' using errcode = 'P0H01';
    end if;
    perform public.host_agreement_accept(p_agreement, p_locale);
  end if;
  s := private.setup_state(b);
  select array_agg(v) into need from jsonb_array_elements_text(s -> 'left') v where v <> 'send';
  if need is not null then
    raise exception 'something is missing' using errcode = '23514', hint = 'missing', detail = array_to_string(need, ',');
  end if;
  bad := private.page_content_problem(b);
  if bad is not null then perform private.content_refuse(bad); end if;
  update public.business set sent_at = now() where id = b.id returning * into b;
  perform private.audit_user(uid, 'page.sent', 'business:' || b.id::text);
  perform private.count_event('page_sent');
  return b.sent_at;
end $$;

-- ---------- Aditya's yes to the page ----------
create or replace function public.admin_page_ok(p_business uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select * into b from public.business x where x.id = p_business for update;
  if not found or b.owner_id is null or b.sent_at is null then raise exception 'not sent' using errcode = 'P0002'; end if;
  if b.page_ok_at is not null then return; end if;
  if b.status <> 'draft' or b.closed_at is not null then raise exception 'not waiting' using errcode = 'P0002'; end if;
  update public.business set page_ok_at = now() where id = b.id;
  perform private.audit(uid, 'page.accepted', 'business:' || b.id::text);
  perform private.count_event('page_accepted');
end $$;

-- Pages sent and not live yet, with the words neighbours will read. Never a flat, a phone number or an email.
create or replace function public.admin_page_checks()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', b.id, 'name', b.name, 'type', b.type, 'category', b.category, 'category_other', b.category_other,
             'host', nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'has_phone', p.phone is not null, 'tower', w.code, 'location', b.location_kind,
             'bio', b.bio, 'when', b.timings_note, 'answers', b.host_answers, 'sent_at', b.sent_at, 'page_ok_at', b.page_ok_at,
             'state', private.setup_state(b),
             'batches', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'days', x.days, 'start', x.start_time, 'end', x.end_time, 'age_band', x.age_band,
                                  'age_band_to', x.age_band_to, 'fee', x.fee_amount, 'cycle', x.fee_cycle, 'places', x.capacity) order by x.created_at), '[]'::jsonb)
                           from public.batch x where x.business_id = b.id and x.active),
             'items', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'price', q.price_paise / 100.0, 'unit', q.unit, 'note', q.note, 'veg', q.veg, 'allergens', q.allergens) order by q.sort), '[]'::jsonb)
                         from (select m.name, m.price_paise, m.unit, m.shelf_note as note, m.veg_mark as veg, m.allergens, m.sort from public.menu_item m where m.business_id = b.id and m.is_on and b.type = 'food'
                               union all select c.name, c.price_paise, c.unit, c.note, null, null, c.sort from public.catalog_item c where c.business_id = b.id and c.is_on and c.kind = b.type) q),
             -- When the "your page is ready" message was last opened for this host.
             'told_at', (select max(a.at) from public.audit_log a where a.action = 'contact.phone_opened' and a.target = 'host:' || b.id::text and a.reason = 'page_ready' and a.at >= b.sent_at))
           order by b.sent_at), '[]'::jsonb)
      from public.business b
      join public.profile p on p.id = b.owner_id
      left join public.tower w on w.id = b.tower_id
     where b.sent_at is not null and b.published_at is null and b.status = 'draft' and b.closed_at is null
       and not exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null)
  );
end $$;

-- ---------- Download my data: what was missing (A.14) ----------
-- Only the person's own rows. A customer shows with the first name that stands on the host's own screens; no flat, no note.
create or replace function private.my_data_more(p_person uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'host_agreement', (select jsonb_agg(jsonb_build_object('version', h.version, 'language', h.locale, 'agreed', h.accepted_at) order by h.accepted_at, h.id)
                         from public.host_agreement_acceptance h where h.profile_id = p_person),
    'food_declarations', (select jsonb_agg(jsonb_build_object('page', b.name, 'version', d.text_version, 'agreed', d.accepted_at) order by d.accepted_at)
                            from public.food_declaration d join public.business b on b.id = d.business_id where b.owner_id = p_person),
    'fssai_checks', (select jsonb_agg(jsonb_build_object('page', b.name, 'fssai', c.fssai_no, 'status', c.decision, 'reason', c.reason, 'text', c.reason_note, 'date', c.at) order by c.at)
                       from public.fssai_check c join public.business b on b.id = c.business_id where b.owner_id = p_person),
    -- Their own tiffin plan: breaks, and what was marked paid.
    'tiffin_breaks', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on, 'sent', n.created_at,
                        'cancelled', n.cancelled_at) order by n.created_at)
                        from public.tiffin_notice n join public.tiffin_subscriber ts on ts.id = n.subscriber_id join public.business b on b.id = ts.business_id
                       where ts.linked_profile_id = p_person),
    'tiffin_paid', (select jsonb_agg(jsonb_build_object('page', b.name, 'month', d.month, 'amount', d.amount_paise / 100.0, 'paid_by', d.paid_method,
                      'marked', d.paid_at) order by d.month)
                      from public.tiffin_due d join public.tiffin_subscriber ts on ts.id = d.subscriber_id join public.business b on b.id = ts.business_id
                     where ts.linked_profile_id = p_person),
    -- A kitchen's own tiffin list.
    'tiffin_notices', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on,
                         'sent', n.created_at, 'cancelled', n.cancelled_at) order by n.created_at)
                         from public.tiffin_notice n join public.tiffin_subscriber ts on ts.id = n.subscriber_id join public.business b on b.id = ts.business_id
                        where b.owner_id = p_person),
    'tiffin_money', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'month', d.month, 'amount', d.amount_paise / 100.0,
                       'paid_by', d.paid_method, 'marked', d.paid_at) order by d.month, ts.first_name)
                       from public.tiffin_due d join public.tiffin_subscriber ts on ts.id = d.subscriber_id join public.business b on b.id = ts.business_id
                      where b.owner_id = p_person))
$$;

-- ---------- half-finished sign-ups (A.17) ----------
-- Does anything hang on this account? Every table that points at a profile or a sign-in is asked, also one that a later
-- migration adds: a new table protects the account until somebody decides otherwise here.
create or replace function private.nothing_hangs_on(p_person uuid)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  hit boolean;
begin
  for r in
    select c.conrelid::regclass as tab, a.attname as col
      from pg_catalog.pg_constraint c
      join pg_catalog.pg_class k on k.oid = c.conrelid
      join pg_catalog.pg_namespace n on n.oid = k.relnamespace and n.nspname in ('public', 'private')
      join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.contype = 'f' and c.confrelid in ('public.profile'::regclass, 'auth.users'::regclass)
       -- The account itself, its own "no" to alerts, and when it last looked at Updates.
       and c.conrelid not in ('public.profile'::regclass, 'public.consent'::regclass, 'private.updates_seen'::regclass)
  loop
    execute format('select exists (select 1 from %s x where x.%I = $1)', r.tab, r.col) into hit using p_person;
    if hit then return false; end if;
  end loop;
  return true;
end $$;

-- All three must be true (Aditya, 27 Dec 2026): 7 days since the last try, never a yes to the terms or the 18+ tick, and
-- nothing hangs on the account. Admins never.
create or replace function private.stale_signup(p_person uuid)
returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.profile p on p.id = u.id
     where u.id = p_person
       and greatest(u.created_at, u.updated_at, u.last_sign_in_at, u.confirmation_sent_at, u.recovery_sent_at, u.phone_change_sent_at,
                    u.email_change_sent_at, u.reauthentication_sent_at, p.last_sign_in_at) <= private.clock() - interval '7 days'
       and not p.is_adult_declared and not ('admin' = any (p.roles))
       and not exists (select 1 from public.consent c where c.profile_id = u.id and c.granted and c.purpose in ('adult_declaration', 'terms_privacy')))
     and private.nothing_hangs_on(p_person)
$$;

-- Nightly. The account is locked first and the rule is asked again under that lock, so someone who finishes the sign-up
-- in the same moment is not touched. The delete takes the profile with it.
create or replace function public.system_delete_stale_signups()
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
begin
  for r in select u.id from auth.users u where u.created_at <= private.clock() - interval '7 days' and private.stale_signup(u.id) order by u.created_at limit 500 loop
    perform 1 from auth.users u where u.id = r.id for update skip locked;
    continue when not found;
    perform 1 from public.profile p where p.id = r.id for update;
    if private.stale_signup(r.id) then
      delete from auth.users u where u.id = r.id;
      n := n + 1;
    end if;
  end loop;
  if n > 0 then perform private.audit_count(null, 'signup.expired', null, n); end if;
  return n;
end $$;

-- ---------- changed functions (only the lines marked R4a are new) ----------
create or replace function public.business_publish(p_business uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  b public.business;
  why text;
  bad text[];
begin
  if uid is null then raise exception 'not your page' using errcode = '42501'; end if;
  perform private.host_status_lock(uid);
  select * into b from public.business x where x.id = p_business and x.owner_id = uid for update;
  if not found then raise exception 'not your page' using errcode = '42501'; end if;
  if b.status = 'live' then return; end if;
  if b.status = 'paused' then raise exception 'paused by Aangan' using errcode = '55000'; end if;
  if b.closed_at is not null then raise exception 'closed' using errcode = '55000'; end if;
  why := coalesce(private.host_blocked(uid), case when b.stop_reason is not null then 'stopped' end);
  if why is not null then raise exception 'not now' using errcode = '55000', hint = why; end if;
  if not exists (
    select 1 from public.host_agreement_acceptance a
     where a.profile_id = uid and a.version = private.host_agreement_version()
  ) then
    raise exception 'Host Agreement not accepted' using errcode = 'P0H01';
  end if;
  if not (private.checklist(b) ->> 'can_publish')::boolean then
    raise exception 'checklist not done' using errcode = '23514';
  end if;
  -- R4a: a page that was never live needs Aditya's yes to the page itself. One that was live before does not.
  if b.published_at is null and b.page_ok_at is null then
    raise exception 'page not looked at yet' using errcode = 'P0H02';
  end if;
  bad := private.page_content_problem(b);
  if bad is not null then perform private.content_refuse(bad); end if;
  update public.business
     set status = 'live', published_at = now(), status_reason = null, status_note = null, status_at = now()
   where id = b.id;
  perform private.audit_user(uid, 'page.published', 'business:' || b.id::text);
  perform private.count_event('page_published');
end;
$function$;

create or replace function public.admin_contact_phone(p_kind text, p_id uuid, p_reason text)
 RETURNS TABLE(phone text, first_name text, locale text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  -- Every kind has its own list of reasons; "other" only where it already was.
  if not coalesce(case p_kind
       when 'host' then p_reason in ('host_help', 'page_ready')
       when 'flat_check' then p_reason in ('document_unclear', 'details_differ', 'they_asked')
       when 'flat_decision' then p_reason = 'flat_decision'
       when 'fssai' then p_reason in ('number_not_found', 'details_differ', 'they_asked')
       else p_reason in ('claim_link', 'reply_request', 'reply_grievance', 'confirm_claim', 'other') end, false) then
    raise exception 'reason needed' using errcode = '22023';
  end if;
  if p_kind = 'business' then
    return query select c.contact_phone, c.contact_name, c.claim_language from public.draft_contact c where c.business_id = p_id and c.contact_phone is not null;
  elsif p_kind = 'help_request' then
    return query select p.phone, split_part(p.full_name, ' ', 1), p.locale from public.help_request h join public.profile p on p.id = h.profile_id where h.id = p_id and p.phone is not null;
  elsif p_kind = 'grievance' then
    return query select p.phone, split_part(p.full_name, ' ', 1), p.locale from public.grievance g join public.profile p on p.id = g.profile_id where g.id = p_id and p.phone is not null;
  elsif p_kind = 'host' then
    return query select p.phone, split_part(btrim(p.full_name), ' ', 1), p.locale from public.business b join public.profile p on p.id = b.owner_id
                  where b.id = p_id and b.closed_at is null and p.phone is not null
                    and not exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null);
  elsif p_kind = 'flat_check' then
    return query select p.phone, split_part(btrim(p.full_name), ' ', 1), p.locale from public.verification_request r join public.profile p on p.id = r.profile_id
                  where r.id = p_id and r.status = 'pending' and p.phone is not null;
  elsif p_kind = 'flat_decision' then -- the WhatsApp message right after a decision
    return query select p.phone, split_part(btrim(p.full_name), ' ', 1), p.locale from public.verification_request r join public.profile p on p.id = r.profile_id
                  where r.id = p_id and r.status in ('approved', 'rejected') and r.decided_at > now() - interval '1 day' and p.phone is not null;
  elsif p_kind = 'fssai' then
    return query select p.phone, split_part(btrim(p.full_name), ' ', 1), p.locale from public.business b join public.profile p on p.id = b.owner_id
                  where b.id = p_id and b.type = 'food' and b.fssai_status = 'pending' and p.phone is not null;
  else
    raise exception 'bad kind' using errcode = '22023';
  end if;
  if found then
    perform private.audit(uid, 'contact.phone_opened', p_kind || ':' || p_id::text, p_reason);
  end if;
end;
$function$;

create or replace function public.admin_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from public.profile),
    'hosts', (select count(*) from public.profile where 'host' = any (roles)),
    'drafts_imported', (select count(*) from public.business where created_by_admin and owner_id is null and source = 'noticeboard'),
    'drafts_created', (select count(*) from public.business where created_by_admin and owner_id is null and source = 'concierge'),
    'drafts_claimed', (select count(*) from public.business where created_by_admin and owner_id is not null),
    'drafts_expired', (select coalesce(sum(n), 0) from private.auth_event_count where event = 'draft_expired'),
    'drafts_flagged', (select count(*) from public.business where owner_id is null and flagged_not_mine_at is not null),
    'flat_checks_pending', (select count(*) from public.verification_request where status = 'pending'),
    'requests_open', (select count(*) from public.help_request where status = 'open'),
    'grievances_open', (select count(*) from public.grievance where status <> 'resolved'),
    'grievances_overdue', (select count(*) from public.grievance
                            where (status = 'open' and ack_due_at < now()) or (status <> 'resolved' and resolve_due_at < now())),
    'photos_waiting', (select count(*) from public.business_photo where status = 'pending'),
    'photos_waiting_overdue', (select count(*) from public.business_photo where status = 'pending' and submitted_at < now() - interval '24 hours'),
    'photos_new_post', (select count(*) from public.business_photo where status = 'live' and review_mode = 'post' and reviewed_at is null),
    -- R4a: pages a host has sent that wait for "Page is fine".
    'pages_sent', (select count(*) from public.business b where private.page_waits(b)),
    'pages_live', (select count(*) from public.business where status = 'live'),
    'pages_paused', (select count(*) from public.business where status = 'paused'),
    'signins_week', (select coalesce(jsonb_object_agg(event, total), '{}'::jsonb) from (
                       select event, sum(n) as total from private.auth_event_count
                        where day > current_date - 7 and event in ('signin_phone', 'signin_email', 'signin_google', 'pk_signin_ok')
                        group by event) s)
  );
end;
$function$;

create or replace function public.admin_host_board()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  at_now timestamptz := private.clock();
  today date := private.trial_today();
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', q.id, 'name', q.name, 'type', q.type, 'tower', q.tower, 'host', q.host, 'status', q.status,
             'students', q.students, 'waiting', q.waiting, 'oldest', q.oldest, 'last_class', q.last_class,
             'has_phone', q.has_phone, 'flags', to_jsonb(q.flags))
           order by cardinality(q.flags) = 0, lower(q.name), q.id), '[]'::jsonb)
      from (
        select b.id, b.name, b.type, w.code as tower, nullif(split_part(btrim(p.full_name), ' ', 1), '') as host, b.status,
               s.n as students, r.n as waiting, r.oldest, c.last_class, p.phone is not null as has_phone,
               array_remove(array[
                 case when r.urgent then 'trial' end,
                 case when b.status = 'draft' and coalesce(b.claimed_at, b.created_at) <= at_now - interval '3 days'
                           and not (b.type = 'food' and b.fssai_status = 'pending')
                           -- R4a: a page that only waits for Aangan is not the host's to finish.
                           and not private.page_only_waits(b) then 'draft' end,
                 case when b.status = 'live' and b.type = 'class' and s.since <= today - 14
                           and coalesce(c.last_class, '-infinity'::date) <= today - 14 then 'attendance' end], null) as flags
          from public.business b
          join public.profile p on p.id = b.owner_id
          left join public.tower w on w.id = b.tower_id
         cross join lateral (
           select count(distinct e.student_id)::int as n,
                  min(greatest(e.joined_on, (e.created_at at time zone 'Asia/Kolkata')::date)) as since
             from public.enrollment e
             join public.batch x on x.id = e.batch_id and x.business_id = b.id and x.active
             join public.student st on st.id = e.student_id and st.purged_at is null
            where e.status = 'active') s
         cross join lateral (
           select count(*)::int as n, min(t.created_at) as oldest,
                  coalesce(bool_or(t.created_at < at_now - interval '48 hours'
                                   or private.class_at(t.slot_date, t.slot_start) <= at_now + interval '24 hours'), false) as urgent
             from public.trial_request t
             join lateral private.trial_day(t) d on true
            where t.business_id = b.id and private.trial_state(t) = 'requested' and not d.off) r
         cross join lateral (select max(k.session_date) as last_class from public.class_day k where k.business_id = b.id) c
         where b.closed_at is null
           -- S-AUDIT 2a: a page that is live or paused is always listed
           and not (b.status = 'draft' and exists (select 1 from public.account_deletion z where z.profile_id = b.owner_id and z.cancelled_at is null))
      ) q
  );
end;
$function$;

create or replace function public.my_data_export()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  out jsonb;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if (select count(*) from public.audit_log a
       where a.action = 'data.exported' and a.actor_id = uid
         and (a.at at time zone 'Asia/Kolkata')::date = private.india_today()) >= 3 then
    raise exception 'limit' using errcode = '54000';
  end if;

  select jsonb_build_object(
    'profile', (select jsonb_agg(jsonb_build_object('name', p.full_name, 'phone', p.phone, 'tower', t.code, 'flat', p.flat_no,
                  'flat_status', p.flat_status, 'language', p.locale, 'text_size', p.text_size, 'roles', array_to_string(p.roles, ', '),
                  'created', p.created_at, 'last_sign_in', p.last_sign_in_at))
                  from public.profile p left join public.tower t on t.id = p.tower_id where p.id = uid),
    'consents', (select jsonb_agg(jsonb_build_object('purpose', c.purpose, 'granted', c.granted, 'version', c.text_version,
                   'language', c.locale, 'date', c.decided_at,
                   'child', (select s.child_first_name from public.student s where s.id = c.subject_ref and s.parent_profile_id = uid)) order by c.decided_at, c.id)
                   from public.consent c where c.profile_id = uid),
    'flat_checks', (select jsonb_agg(jsonb_build_object('flat', v.flat_no, 'document', v.method, 'status', v.status, 'reason', v.reason,
                      'sent', v.submitted_at, 'decided', v.decided_at, 'file_deleted', v.file_deleted_at) order by v.created_at)
                      from public.verification_request v where v.profile_id = uid),
    'preferences', (select jsonb_agg(jsonb_build_object('interests', array_to_string(r.interests, ', '),
                      'kid_ages', array_to_string(r.kid_age_bands, ', '), 'no_kids', r.no_kids, 'updated', r.updated_at))
                      from public.resident_prefs r where r.profile_id = uid),
    'saved', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', s.created_at) order by s.created_at)
                from public.saved_listing s join public.business b on b.id = s.business_id where s.profile_id = uid),
    'follows', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', f.created_at) order by f.created_at)
                  from public.kitchen_follow f join public.business b on b.id = f.business_id where f.profile_id = uid),
    'looking_for', (select jsonb_agg(jsonb_build_object('text', d.text, 'date', d.day) order by d.day)
                      from public.demand_request d where d.profile_id = uid),
    'help_requests', (select jsonb_agg(jsonb_build_object('kind', h.kind, 'text', h.note, 'status', h.status, 'date', h.created_at,
                        'closed', h.closed_at) order by h.created_at)
                        from public.help_request h where h.profile_id = uid),
    'complaints', (select jsonb_agg(jsonb_build_object('ref', g.ref, 'kind', g.category, 'text', g.body, 'status', g.status,
                     'date', g.created_at, 'reply', g.reply_note, 'closed', g.resolved_at,
                     'private_notes', (select count(*) from public.grievance_note n where n.grievance_id = g.id)) order by g.created_at)
                     from public.grievance g where g.profile_id = uid),
    'page_reports', (select jsonb_agg(jsonb_build_object('ref', r.ref, 'page', r.page_name, 'reason', r.reason, 'text', r.note,
                       'status', r.status, 'date', r.created_at) order by r.created_at)
                       from public.page_report r where r.reporter_id = uid),
    'trials', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'date', t.slot_date, 'time', t.slot_start,
                 'child', t.child_first_name, 'age_band', t.age_band, 'status', t.status, 'asked', t.created_at) order by t.created_at)
                 from public.trial_request t join public.business b on b.id = t.business_id join public.batch x on x.id = t.batch_id
                where t.requester_id = uid),
    -- S13c run 2: the caller's own waitlist entries, and (hosts) the ones on their classes. Never another adult's number.
    'waitlists', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'child', w.child_first_name, 'age_band', w.age_band,
                    'status', w.status, 'asked', w.created_at, 'offered', w.offered_at, 'closed', w.closed_at) order by w.created_at)
                    from public.waitlist_entry w join public.business b on b.id = w.business_id join public.batch x on x.id = w.batch_id
                   where w.profile_id = uid),
    -- S13e: what this person gave (also while a switch is Off).
    'my_ratings', (select jsonb_agg(jsonb_build_object('page', b.name, 'overall', r.overall, 'teaching', r.teaching, 'behaviour', r.behaviour,
                     'service', r.service, 'date', r.created_at, 'changed', r.updated_at) order by r.created_at)
                     from public.page_rating r join public.business b on b.id = r.business_id where r.profile_id = uid),
    'my_recommendations', (select jsonb_agg(jsonb_build_object('page', b.name, 'date', r.created_at) order by r.created_at)
                     from public.page_recommendation r join public.business b on b.id = r.business_id where r.profile_id = uid),
    -- S13d1: this person's own answers to events (also while a switch is Off).
    'my_events', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'date', e.start_date, 'time', e.start_time, 'answer', r.answer,
                    'adults', r.adults, 'children_n', r.children, 'cancelled', e.cancelled_at, 'said', r.created_at) order by e.start_date, r.created_at)
                    from public.event_rsvp r join public.event e on e.id = r.event_id join public.business b on b.id = e.business_id where r.profile_id = uid),
    -- S13d2: the children this person entered in a competition, and what was recorded.
    'my_entries', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'date', e.start_date, 'child', x.child_first_name, 'version', x.text_version,
                     'language', x.locale, 'agreed', x.agreed_at, 'result', private.result_words(x.result), 'recorded', x.result_on) order by e.start_date, x.agreed_at)
                     from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id join public.event e on e.id = r.event_id
                     join public.business b on b.id = e.business_id where r.profile_id = uid),
    -- S13b run 2: the tags hosts keep about this family (also while the tool is Off).
    'tags_about_me', (select jsonb_agg(jsonb_build_object('page', q.page, 'child', q.child, 'tag', private.family_tag_words(q.tag), 'date', q.created_at) order by q.created_at, q.page, q.child, q.tag)
                        from (select b.name as page, s.child_first_name as child, g.tag, g.created_at
                                from public.family_tag g join public.student s on s.id = g.student_id join public.business b on b.id = s.business_id
                               where s.parent_profile_id = uid and s.purged_at is null
                              union all
                              select b.name, r.child_first_name, g.tag, g.created_at
                                from public.family_tag g join public.trial_request r on r.id = g.trial_id join public.business b on b.id = r.business_id
                               where r.requester_id = uid
                              union all
                              select b.name, w.child_first_name, g.tag, g.created_at
                                from public.family_tag g join public.waitlist_entry w on w.id = g.waitlist_id join public.business b on b.id = w.business_id
                               where w.profile_id = uid) q),
    'children', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'age_band', s.age_band, 'page', b.name,
                   'class', x.name, 'status', e.status, 'joined', e.joined_on, 'left', e.left_on) order by s.created_at, e.joined_on)
                   from public.student s join public.business b on b.id = s.business_id
                   join public.enrollment e on e.student_id = s.id join public.batch x on x.id = e.batch_id
                  where s.parent_profile_id = uid and s.purged_at is null),
    'children_attendance', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'date', a.session_date,
                              'status', a.status, 'reason', a.absent_reason)
                              || case when a.slot_id is null then '{}'::jsonb else jsonb_build_object('class_time', a.start_time || '–' || a.end_time) end order by a.session_date, s.child_first_name, a.start_time nulls first)
                              from private.attendance_all a join public.student s on s.id = a.student_id join public.batch x on x.id = a.batch_id
                             where s.parent_profile_id = uid and s.purged_at is null),
    'children_notices', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'kind', n.kind, 'from', n.date_from,
                           'to', n.date_to, 'reason', n.reason, 'sent', n.created_at, 'cancelled', n.cancelled_at) order by n.created_at)
                           from public.attendance_notice n join public.student s on s.id = n.student_id
                          where s.parent_profile_id = uid and s.purged_at is null),
    'children_fees', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'month', d.period,
                        'amount', d.amount, 'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at)
                        || coalesce((select jsonb_build_object('paused', z.date_from::text || ' – ' || z.date_to::text) from public.fee_pause z
                                      where z.enrollment_id = d.enrollment_id and z.month = d.period), '{}'::jsonb) order by d.period)
                        from public.due d join public.enrollment e on e.id = d.enrollment_id join public.student s on s.id = e.student_id
                        join public.batch x on x.id = e.batch_id
                       where s.parent_profile_id = uid and s.purged_at is null),
    -- S13b: the yes for levels and badges, and what is kept under it (also while a switch is Off).
    'progress_agreed', (select jsonb_agg(jsonb_build_object('child', s.child_first_name, 'class', x.name, 'version', c.text_version, 'date', c.agreed_at) order by c.agreed_at)
                          from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
                          join public.batch x on x.id = e.batch_id where c.profile_id = uid),
    'progress', (select jsonb_agg(jsonb_build_object('child', q.child, 'class', q.class, 'kind', q.kind, 'name', q.name, 'date', q.on_date) order by q.on_date, q.child, q.name)
                   from (select s.child_first_name as child, x.name as class, z.kind, z.name, z.on_date
                           from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
                           join public.batch x on x.id = e.batch_id
                           cross join lateral (
                             select 'Level' as kind, l.name, k.reached_on as on_date from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = c.enrollment_id
                             union all select 'Badge', private.badge_words(g.badge), g.given_on from public.student_badge g where g.enrollment_id = c.enrollment_id
                             union all select 'Badge', a.n || ' classes attended', a.on_date from private.attended_badges(c.enrollment_id) a) z
                          where c.profile_id = uid) q),
    'messages_to_me', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', m.kind, 'text', m.body, 'date', m.created_at) order by m.created_at)
                         from public.host_message_to mt join public.host_message m on m.id = mt.message_id
                         join public.business b on b.id = m.business_id where mt.parent_profile_id = uid),
    'tiffin', (select jsonb_agg(jsonb_build_object('page', b.name, 'plan', p.name, 'start', ts.start_on, 'end', ts.ends_on) order by ts.created_at)
                 from public.tiffin_subscriber ts join public.business b on b.id = ts.business_id join public.tiffin_plan p on p.id = ts.plan_id
                where ts.linked_profile_id = uid),
    'phones_for_alerts', (select jsonb_build_array(jsonb_build_object('devices', count(*)::int)) from public.push_subscription ps where ps.profile_id = uid),
    -- Hosts: their own pages and everything they keep on Aangan.
    'pages', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', b.type, 'category', b.category, 'status', b.status,
                'link_code', b.page_code, 'about', b.bio, 'upi', b.upi_id, 'fssai', b.fssai_no, 'created', b.created_at,
                'sent', b.sent_at, 'accepted', b.page_ok_at, 'published', b.published_at, 'closed', b.closed_at) order by b.created_at)
                from public.business b where b.owner_id = uid),
    -- S13e: a host gets the totals she can see on her own screen, nothing more.
    'page_ratings', (select jsonb_agg(jsonb_build_object('page', b.name, 'ratings', h.j -> 'ratings' -> 'n', 'average', h.j -> 'ratings' -> 'avg',
                       'teaching', h.j -> 'ratings' -> 'teaching' -> 'avg', 'behaviour', h.j -> 'ratings' -> 'behaviour' -> 'avg',
                       'service', h.j -> 'ratings' -> 'service' -> 'avg', 'recommendations', h.j -> 'recommends', 'classes_held', h.j -> 'milestones' -> 'classes') order by b.created_at)
                       from public.business b cross join lateral (select private.host_trust_json(b.id) as j) h where b.owner_id = uid
                        and (b.type = 'class' or h.j -> 'recommends' <> 'null'::jsonb)),
    'classes', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'days', array_to_string(x.days, ', '),
                  'start', x.start_time, 'end', x.end_time, 'age_band', x.age_band, 'places', x.capacity, 'fee', x.fee_amount,
                  'fee_cycle', x.fee_cycle, 'active', x.active) order by b.created_at, x.created_at)
                  from public.batch x join public.business b on b.id = x.business_id where b.owner_id = uid),
    -- S13b: a host's level lists, and what she recorded for students whose parent said yes.
    'class_levels', (select jsonb_agg(jsonb_build_object('class', x.name, 'number', l.sort, 'name', l.name, 'meaning', l.meaning) order by x.created_at, l.sort)
                       from public.batch_level l join public.batch x on x.id = l.batch_id join public.business b on b.id = x.business_id where b.owner_id = uid),
    'levels_recorded', (select jsonb_agg(jsonb_build_object('class', q.class, 'child', q.child, 'kind', q.kind, 'name', q.name, 'date', q.on_date) order by q.on_date, q.class, q.child)
                          from (select x.name as class, s.child_first_name as child, z.kind, z.name, z.on_date
                                  from public.progress_consent c join public.enrollment e on e.id = c.enrollment_id join public.student s on s.id = e.student_id
                                  join public.batch x on x.id = e.batch_id join public.business b on b.id = x.business_id
                                  cross join lateral (
                                    select 'Level' as kind, l.name, k.reached_on as on_date from public.student_level k join public.batch_level l on l.id = k.level_id where k.enrollment_id = c.enrollment_id
                                    union all select 'Badge', private.badge_words(g.badge), g.given_on from public.student_badge g where g.enrollment_id = c.enrollment_id) z
                                 where b.owner_id = uid) q),
    'students', (select jsonb_agg(jsonb_build_object('page', b.name, 'child', s.child_first_name, 'parent', s.parent_name,
                   'age_band', s.age_band, 'linked', s.consent_state, 'added', s.created_at, 'removed', s.purged_at) order by b.created_at, s.created_at)
                   from public.student s join public.business b on b.id = s.business_id where b.owner_id = uid),
    'attendance', (select jsonb_agg(jsonb_build_object('class', x.name, 'child', s.child_first_name, 'date', a.session_date,
                     'status', a.status) || case when a.slot_id is null then '{}'::jsonb else jsonb_build_object('class_time', a.start_time || '–' || a.end_time) end order by a.session_date, x.name, a.start_time nulls first)
                     from private.attendance_all a join public.batch x on x.id = a.batch_id join public.business b on b.id = x.business_id
                     join public.student s on s.id = a.student_id where b.owner_id = uid),
    'fees', (select jsonb_agg(jsonb_build_object('class', x.name, 'child', s.child_first_name, 'month', d.period, 'amount', d.amount,
               'status', d.status, 'paid_by', d.paid_method, 'marked', d.marked_at)
                        || coalesce((select jsonb_build_object('paused', z.date_from::text || ' – ' || z.date_to::text) from public.fee_pause z
                                      where z.enrollment_id = d.enrollment_id and z.month = d.period), '{}'::jsonb) order by d.period, x.name)
               from public.due d join public.enrollment e on e.id = d.enrollment_id join public.batch x on x.id = e.batch_id
               join public.student s on s.id = e.student_id join public.business b on b.id = d.business_id where b.owner_id = uid),
    'waitlist_requests', (select jsonb_agg(jsonb_build_object('page', b.name, 'class', x.name, 'child', w.child_first_name, 'age_band', w.age_band,
                    'status', w.status, 'asked', w.created_at, 'offered', w.offered_at, 'closed', w.closed_at) order by w.created_at)
                    from public.waitlist_entry w join public.business b on b.id = w.business_id join public.batch x on x.id = w.batch_id
                   where b.owner_id = uid),
    -- S13b run 2: the tags this host set. First names only for someone who has only asked.
    'family_tags', (select jsonb_agg(jsonb_build_object('page', q.page, 'parent', q.parent, 'child', q.child, 'tag', private.family_tag_words(q.tag), 'date', q.created_at) order by q.created_at, q.page, q.child, q.tag)
                      from (select b.name as page, s.parent_name as parent, s.child_first_name as child, g.tag, g.created_at
                              from public.family_tag g join public.student s on s.id = g.student_id join public.business b on b.id = s.business_id
                             where b.owner_id = uid and s.purged_at is null
                            union all
                            select b.name, private.first_name(r.requester_id), r.child_first_name, g.tag, g.created_at
                              from public.family_tag g join public.trial_request r on r.id = g.trial_id join public.business b on b.id = r.business_id
                             where b.owner_id = uid and private.trial_state(r) in ('requested', 'accepted')
                            union all
                            select b.name, private.first_name(w.profile_id), w.child_first_name, g.tag, g.created_at
                              from public.family_tag g join public.waitlist_entry w on w.id = g.waitlist_id join public.business b on b.id = w.business_id
                             where b.owner_id = uid) q),
    -- S13d1: a host's own events with headcounts, never who. Empty numbers = already deleted (90 days after the event).
    'events', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'kind', e.kind, 'text', e.about, 'date', e.start_date, 'until', e.end_date,
                 'start', e.start_time, 'end', e.end_time, 'place', case e.place when 'home' then 'My home' else 'Clubhouse' end,
                 'age_band', coalesce(e.age_band || ' – ' || e.age_band_to, e.age_band), 'places', e.seats, 'price', e.price, 'cancelled', e.cancelled_at,
                 'people_going', case when e.end_date > private.india_today() - 90 then private.event_people(e.id) end,
                 'interested', case when e.end_date > private.india_today() - 90 then (select count(*) from public.event_rsvp r where r.event_id = e.id and r.answer = 'interested') end)
                 order by e.start_date, e.created_at) from public.event e join public.business b on b.id = e.business_id where b.owner_id = uid),
    -- S13d2: the results a host recorded, for as long as she can see them herself.
    'entry_results', (select jsonb_agg(jsonb_build_object('page', b.name, 'event', e.name, 'date', e.start_date, 'child', x.child_first_name,
                        'result', private.result_words(x.result), 'recorded', x.result_on) order by e.start_date, x.agreed_at)
                        from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id join public.event e on e.id = r.event_id
                        join public.business b on b.id = e.business_id
                       where b.owner_id = uid and x.result is not null and e.end_date > private.india_today() - 90),
    'offers', (select jsonb_agg(jsonb_build_object('offer', o.offer, 'dismissed', o.dismissed, 'date', o.updated_at) order by o.updated_at)
                 from (select f.offer, f.dismissed, f.updated_at, f.profile_id from public.host_offer f
                       union all select g.offer, g.dismissed, g.updated_at, g.profile_id from public.tool_offer g) o where o.profile_id = uid),
    'menu', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', m.name, 'price', m.price_paise / 100.0, 'unit', m.unit,
               'on', m.is_on) order by b.created_at, m.sort)
               from public.menu_item m join public.business b on b.id = m.business_id where b.owner_id = uid),
    'catalogue', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', c.name, 'price', c.price_paise / 100.0, 'unit', c.unit,
                    'on', c.is_on) order by b.created_at, c.sort)
                    from public.catalog_item c join public.business b on b.id = c.business_id where b.owner_id = uid),
    'food_orders', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', o.customer_name, 'tower', (select w.code from public.tower w where w.id = o.tower_id), 'pickup', o.pickup_on,
                      'status', o.status, 'paid_by', o.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.food_order_line l where l.order_id = o.id))
                      order by o.pickup_on)
                      from public.food_order o join public.business b on b.id = o.business_id where b.owner_id = uid),
    'jobs', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', j.customer_name, 'tower', (select w.code from public.tower w where w.id = j.tower_id), 'date', j.job_on, 'status', j.status,
               'paid_by', j.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.catalog_job_line l where l.job_id = j.id))
               order by j.job_on)
               from public.catalog_job j join public.business b on b.id = j.business_id where b.owner_id = uid),
    'tiffin_customers', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', ts.first_name, 'plan', p.name,
                           'start', ts.start_on, 'end', ts.ends_on) order by ts.created_at)
                           from public.tiffin_subscriber ts join public.business b on b.id = ts.business_id
                           join public.tiffin_plan p on p.id = ts.plan_id where b.owner_id = uid),
    'messages_sent', (select jsonb_agg(jsonb_build_object('page', b.name, 'kind', m.kind, 'text', m.body, 'date', m.created_at) order by m.created_at)
                        from public.host_message m join public.business b on b.id = m.business_id where b.owner_id = uid),
    -- S-IA build: the host's tool switches (today's 3 in profile_feature + the new groups in host_tool).
    'tools', (select jsonb_agg(jsonb_build_object('tool', w.tool, 'on', w.enabled, 'changed', w.updated_at) order by w.updated_at, w.tool)
                from (select case f.feature when 'discounts' then 'Discounts' when 'fee_types' then 'Per-class and one-time fees'
                             else 'Poster and QR code' end as tool, f.enabled, f.updated_at
                        from public.profile_feature f where f.profile_id = uid and f.feature <> 'nudge'
                      union all
                      select case h.tool when 'levels_badges' then 'Levels & badges' when 'families_campaigns' then 'Families list & campaigns'
                             when 'scheduling' then 'Scheduling' else 'Events' end, h.enabled, h.updated_at
                        from public.host_tool h where h.profile_id = uid) w)
  ) into out;
  -- R4a (A.14): the rows that were missing (one call can't hold more than 50 keys, so they come from their own function).
  out := out || private.my_data_more(uid);

  insert into public.audit_log (actor_id, actor_kind, action, target, n) values (uid, 'user', 'data.exported', 'profile:' || uid::text, 1);
  perform private.count_event('data_exported');
  return out;
end;
$function$;

-- ---------- who may run what ----------
revoke execute on function private.account_agreed(uuid), private.setup_state(public.business), private.page_waits(public.business), private.page_only_waits(public.business),
  private.nothing_hangs_on(uuid), private.stale_signup(uuid), private.my_data_more(uuid) from public, anon, authenticated, service_role;
revoke execute on function public.my_setup(), public.host_setup_save(jsonb), public.business_send(uuid, text, text), public.admin_page_ok(uuid), public.admin_page_checks(),
  public.system_delete_stale_signups() from public, anon, authenticated, service_role;
grant execute on function public.my_setup(), public.host_setup_save(jsonb), public.business_send(uuid, text, text), public.admin_page_ok(uuid), public.admin_page_checks() to authenticated;
grant execute on function public.system_delete_stale_signups() to service_role;
comment on function public.my_setup() is 'R4a: the caller''s own pages that are not live: what is left for the host, what is being checked, and whether "Go live" may show.';
comment on function public.business_send(uuid, text, text) is 'R4a: "Send for checking". Own draft only; adults who agreed to the terms in force; stores the Host Agreement tick with version and time.';
comment on function public.admin_page_ok(uuid) is 'R4a: "Page is fine". Admins only; written to audit_log. A page that was never live can''t go live without it.';
