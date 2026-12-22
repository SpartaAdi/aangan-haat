-- S13b run 2 · Families list and offer text (docs/ARCHITECTURE.md, decision of 22 Dec 2026). Additive only: 1 table,
-- 1 app setting (Off), new functions, 4 triggers, and the newest version of 6 functions replaced with the same
-- arguments and result.
-- Rules that live here, not in the app:
--   * The list is worked out live from records the host already has. Nothing about a family is copied.
--   * A family that has only asked, or waits, shows first names. The number only after Offer seat, or once it is a student.
--   * A request is joined to a student only when that parent confirmed the number (parent_confirmed), and the line then
--     says nothing about the request.
--   * A closed request is gone from the list at once, also before the nightly wipe (trial_state).
--   * A tag hangs on one student, trial or waitlist record and goes when that record's details go. "Asked not to be
--     messaged" counts for the whole family, and stays on the family's other records when one of them goes.
--   * Admin switch Off, or the host's own Off = nothing returned and nothing saved. Tags already saved are kept, in the
--     family's download, and in every deletion.
--   * Offer text: the database answers who may be offered to. Nothing about an offer is ever sent here or stored.

-- ---------------------------------------------------------------------------
-- 1. Switch (admin), Off
-- ---------------------------------------------------------------------------
insert into private.app_setting (key, value) values ('families_campaigns', 'off') on conflict (key) do nothing;

create function private.families_available()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value = 'on' from private.app_setting s where s.key = 'families_campaigns'), false)
$$;

create function private.has_class_page(p_host uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.business b where b.owner_id = p_host and b.type = 'class')
$$;

-- Both switches, and a class page.
create function private.families_on(p_host uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.families_available() and private.has_class_page(p_host)
     and exists (select 1 from public.host_tool h where h.profile_id = p_host and h.tool = 'families_campaigns' and h.enabled)
$$;

-- ---------------------------------------------------------------------------
-- 2. Table (functions only: no direct reads or writes)
-- ---------------------------------------------------------------------------
create table public.family_tag (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.student (id) on delete cascade,
  trial_id uuid references public.trial_request (id) on delete cascade,
  waitlist_id uuid references public.waitlist_entry (id) on delete cascade,
  tag text not null check (tag in ('call_back', 'another_time', 'not_now', 'no_messages')),
  created_at timestamptz not null default now(),
  constraint family_tag_one_record check (num_nonnulls(student_id, trial_id, waitlist_id) = 1),
  constraint family_tag_student_once unique (student_id, tag),
  constraint family_tag_trial_once unique (trial_id, tag),
  constraint family_tag_waitlist_once unique (waitlist_id, tag)
);
comment on table public.family_tag is 'S13b run 2: a host''s tag from a fixed list, on a record she already has. Never a name, number or free text. The family sees it in Download my data.';
alter table public.family_tag enable row level security;
revoke all on public.family_tag from public, anon, authenticated, service_role;

create function private.family_tag_words(p_tag text)
returns text language sql immutable set search_path = '' as $$
  select case p_tag when 'call_back' then 'Call back' when 'another_time' then 'Wants another time' when 'not_now' then 'Not now'
                    when 'no_messages' then 'Asked not to be messaged' end
$$;

create function private.first_name(p_profile uuid)
returns text language sql stable security definer set search_path = '' as $$
  select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profile p where p.id = p_profile
$$;

-- ---------------------------------------------------------------------------
-- 3. A tag goes with its record
-- ---------------------------------------------------------------------------
-- "Asked not to be messaged" on a record that is going: put it on the family's other records at this host, if any.
create function private.family_stop_carry(p_host uuid, p_phone text, p_profile uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.family_tag (student_id, tag)
  select s.id, 'no_messages' from public.student s join public.business b on b.id = s.business_id
   where b.owner_id = p_host and s.purged_at is null
     and (s.parent_phone = p_phone or (s.parent_profile_id = p_profile and s.consent_state = 'parent_confirmed'))
  on conflict do nothing;
  insert into public.family_tag (trial_id, tag)
  select r.id, 'no_messages' from public.trial_request r join public.business b on b.id = r.business_id
   where b.owner_id = p_host and r.requester_id = p_profile and r.status in ('requested', 'accepted')
  on conflict do nothing;
  insert into public.family_tag (waitlist_id, tag)
  select w.id, 'no_messages' from public.waitlist_entry w join public.business b on b.id = w.business_id
   where b.owner_id = p_host and w.profile_id = p_profile and w.status in ('waiting', 'offered')
  on conflict do nothing;
$$;

-- A student's details go (take-back, the 90-day clean-up, account deletion) or the host deletes the row.
create function private.family_tag_student_gone()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  h uuid := (select b.owner_id from public.business b where b.id = old.business_id); -- null while the whole page is being deleted
begin
  if h is not null and exists (select 1 from public.family_tag g where g.student_id = old.id and g.tag = 'no_messages') then
    perform private.family_stop_carry(h, old.parent_phone, old.parent_profile_id);
  end if;
  delete from public.family_tag g where g.student_id = old.id;
  return case when tg_op = 'DELETE' then old else null end;
end;
$$;
create trigger student_family_tag_purged after update on public.student for each row
  when (old.purged_at is null and new.purged_at is not null) execute function private.family_tag_student_gone();
create trigger student_family_tag_deleted before delete on public.student for each row execute function private.family_tag_student_gone();

-- A trial or waitlist entry closes: joined = the tag moves to the student, anything else = it goes.
create function private.family_tag_request_closed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  h uuid := (select b.owner_id from public.business b where b.id = new.business_id);
  tr uuid := case when tg_table_name = 'trial_request' then new.id end;
  wa uuid := case when tg_table_name = 'waitlist_entry' then new.id end;
begin
  if not exists (select 1 from public.family_tag g where g.trial_id = tr or g.waitlist_id = wa) then return null; end if;
  if new.status in ('enrolled', 'joined') and new.child_student_id is not null then
    insert into public.family_tag (student_id, tag, created_at)
    select new.child_student_id, g.tag, g.created_at from public.family_tag g where g.trial_id = tr or g.waitlist_id = wa
    on conflict do nothing;
  end if;
  if exists (select 1 from public.family_tag g where (g.trial_id = tr or g.waitlist_id = wa) and g.tag = 'no_messages') then
    perform private.family_stop_carry(h, null, case when tr is null then (to_jsonb(new) ->> 'profile_id')::uuid else (to_jsonb(new) ->> 'requester_id')::uuid end);
  end if;
  delete from public.family_tag g where g.trial_id = tr or g.waitlist_id = wa;
  return null;
end;
$$;
create trigger trial_family_tag_closed after update on public.trial_request for each row
  when (old.status in ('requested', 'accepted') and new.status not in ('requested', 'accepted')) execute function private.family_tag_request_closed();
create trigger waitlist_family_tag_closed after update on public.waitlist_entry for each row
  when (old.status in ('waiting', 'offered') and new.status not in ('waiting', 'offered')) execute function private.family_tag_request_closed();

-- ---------------------------------------------------------------------------
-- 4. The host's families: every record she has now, with the family it belongs to
-- ---------------------------------------------------------------------------
-- fam: her student's number across all her class pages. A request joins that family only if its parent confirmed the
-- number; otherwise it is a family of its own (the account that asked). rank: 1 in class · 2 waiting · 3 asked · 4 left.
create function private.family_records(p_host uuid)
returns table (kind text, id uuid, fam text, rank int, parent text, child text, adult boolean, classes text[], phone text, left_on date, own boolean, not_them boolean)
language sql stable security definer set search_path = '' as $$
  with pages as (
    select b.id from public.business b where b.owner_id = p_host and b.type = 'class' and b.closed_at is null
  ), kids as (
    select s.id, s.parent_phone, s.parent_profile_id, s.consent_state, nullif(btrim(s.parent_name), '') as parent,
           nullif(btrim(s.child_first_name), '') as child, s.age_band = 'adults' as adult, s.parent_not_them_at is not null as not_them,
           bool_or(e.status <> 'left') as here, max(e.left_on) as left_on,
           array_agg(distinct x.name) filter (where e.status <> 'left') as now_in, array_agg(distinct x.name) as been_in
      from public.student s
      join public.enrollment e on e.student_id = s.id
      join public.batch x on x.id = e.batch_id
     where s.business_id in (select p.id from pages p) and s.purged_at is null
     group by s.id
  ), shown as (
    select * from kids k where k.here or k.left_on > private.india_today() - 90 -- the same day the nightly clean-up uses
  ), asks as (
    select 'trial' as kind, r.id, r.requester_id as who, 3 as rank, nullif(btrim(r.child_first_name), '') as child, r.for_self, r.batch_id, null::text as phone
      from public.trial_request r where r.business_id in (select p.id from pages p) and private.trial_state(r) in ('requested', 'accepted')
    union all
    select 'wait', w.id, w.profile_id, 2, nullif(btrim(w.child_first_name), ''), w.for_self, w.batch_id,
           case when w.status = 'offered' then (select substr(u.phone, 3) from auth.users u
                 where u.id = w.profile_id and u.phone_confirmed_at is not null and u.phone ~ '^91[6-9]\d{9}$') end
      from public.waitlist_entry w where w.business_id in (select p.id from pages p) and w.status in ('waiting', 'offered')
  )
  select 'student', k.id, 's:' || k.parent_phone, case when k.here then 1 else 4 end, k.parent, k.child, k.adult,
         case when k.here then k.now_in else k.been_in end, k.parent_phone, case when k.here then null else k.left_on end,
         coalesce(k.parent_profile_id = p_host, false), k.not_them
    from shown k
  union all
  select a.kind, a.id,
         coalesce((select 's:' || min(k.parent_phone) from shown k where k.parent_profile_id = a.who and k.consent_state = 'parent_confirmed'), 'p:' || a.who::text),
         a.rank, private.first_name(a.who), a.child, a.for_self, array[x.name], a.phone, null, false, false
    from asks a
    join public.batch x on x.id = a.batch_id
$$;

-- One line per family: only the records of its first group are described. Tags count from all of its records.
create function private.family_list(p_host uuid)
returns table (kind text, id uuid, rank int, parent text, phone text, left_on date, children jsonb, tags text[], own boolean, not_them boolean)
language sql stable security definer set search_path = '' as $$
  with r as (select x.*, min(x.rank) over (partition by x.fam) as top from private.family_records(p_host) x),
  names as ( -- the same child on two of her pages is one name with both classes
    select n.fam, jsonb_agg(jsonb_build_object('name', n.child, 'adult', n.adult, 'classes', n.classes) order by n.child nulls last) as children
      from (select r.fam, min(r.child) as child, r.adult, array_agg(distinct c.name order by c.name) as classes
              from r cross join lateral unnest(r.classes) c(name) where r.rank = r.top group by r.fam, lower(r.child), r.adult) n
     group by n.fam
  ), tagged as (
    select r.fam, array_agg(distinct g.tag) as tags
      from r join public.family_tag g on g.student_id = r.id or g.trial_id = r.id or g.waitlist_id = r.id group by r.fam
  )
  select (array_agg(r.kind order by r.id) filter (where r.rank = r.top))[1], (array_agg(r.id order by r.id) filter (where r.rank = r.top))[1], min(r.top),
         (array_agg(r.parent order by length(r.parent) desc, r.id) filter (where r.rank = r.top and r.parent is not null))[1],
         max(r.phone) filter (where r.rank = r.top), max(r.left_on) filter (where r.rank = r.top),
         (select n.children from names n where n.fam = r.fam), coalesce((select t.tags from tagged t where t.fam = r.fam), '{}'),
         bool_or(r.own), bool_or(r.not_them)
    from r group by r.fam
$$;

-- own = her own child · wrong = "Parent says this isn't them", as on Students (both: no Message button).
-- /host/families. null = one of the switches is Off (or no class page): the screen goes back to More.
create function public.host_families()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not private.families_on(me) then return null; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('kind', f.kind, 'id', f.id,
             'group', (array['class', 'waiting', 'asked', 'left'])[f.rank], 'parent', f.parent, 'phone', f.phone, 'left', f.left_on,
             'children', f.children, 'tags', to_jsonb(f.tags), 'own', f.own, 'wrong', f.not_them)
             order by f.rank, f.left_on desc nulls last, lower(coalesce(f.children -> 0 ->> 'name', f.parent, '~')), f.id), '[]'::jsonb)
            from private.family_list(me) f);
end;
$$;

-- Tap a tag: on or off for the whole family. Answers the family's tags after the tap (null = the family isn't there now).
create function public.family_tag_set(p_kind text, p_id uuid, p_tag text, p_on boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  f text;
begin
  if me is null then raise exception 'signed out' using errcode = '42501'; end if;
  if private.family_tag_words(p_tag) is null or p_on is null then raise exception 'bad tag' using errcode = '22023'; end if;
  if not private.families_on(me) then raise exception 'off' using errcode = '55000'; end if;
  -- One change at a time per host, and never next to a record that is closing (its trigger takes the same row).
  perform 1 from public.profile p where p.id = me for no key update;
  perform 1 from public.student s where p_kind = 'student' and s.id = p_id for update;
  perform 1 from public.trial_request r where p_kind = 'trial' and r.id = p_id for update;
  perform 1 from public.waitlist_entry w where p_kind = 'wait' and w.id = p_id for update;
  select x.fam into f from private.family_records(me) x where x.kind = p_kind and x.id = p_id;
  if f is null then return null; end if;
  if p_on then
    insert into public.family_tag (student_id, trial_id, waitlist_id, tag)
    select case when x.kind = 'student' then x.id end, case when x.kind = 'trial' then x.id end, case when x.kind = 'wait' then x.id end, p_tag
      from private.family_records(me) x where x.fam = f
    on conflict do nothing;
  else
    delete from public.family_tag g using private.family_records(me) x
     where x.fam = f and g.tag = p_tag and (g.student_id = x.id or g.trial_id = x.id or g.waitlist_id = x.id);
  end if;
  return (select coalesce(jsonb_agg(distinct g.tag), '[]'::jsonb) from private.family_records(me) x
            join public.family_tag g on g.student_id = x.id or g.trial_id = x.id or g.waitlist_id = x.id where x.fam = f);
end;
$$;

-- /host/campaigns: who an offer may go to. Students only, so only numbers she already sees. Left out: "Asked not to be
-- messaged" (the whole family), a number whose owner said "Not me", and the host's own number.
create function public.host_offer_people()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not private.families_on(me) then return null; end if;
  return (select jsonb_build_object(
            'class', coalesce(jsonb_agg(p.j order by p.s, p.id) filter (where p.rank = 1), '[]'::jsonb),
            'left', coalesce(jsonb_agg(p.j order by p.left_on desc, p.s, p.id) filter (where p.rank = 4), '[]'::jsonb))
            from (select f.id, f.rank, f.left_on, lower(coalesce(f.children -> 0 ->> 'name', f.parent, '~')) as s,
                         jsonb_build_object('id', f.id, 'parent', f.parent, 'phone', f.phone,
                           'children', (select jsonb_agg(c -> 'name') from jsonb_array_elements(f.children) c where c ->> 'name' is not null)) as j
                    from private.family_list(me) f
                   where f.rank in (1, 4) and f.phone is not null and not f.own and not f.not_them and not ('no_messages' = any (f.tags))) p);
end;
$$;

-- O4 on Message: 10+ families, Aangan's switch On, the tool never used, and not closed with "Not now".
create function public.host_families_offer(p_business uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'signed out' using errcode = '42501'; end if;
  if not private.families_available()
     or not exists (select 1 from public.business b where b.id = p_business and b.owner_id = me and b.type = 'class' and b.closed_at is null)
     or exists (select 1 from public.host_tool h where h.profile_id = me and h.tool = 'families_campaigns')
     or exists (select 1 from public.tool_offer o where o.profile_id = me and o.offer = 'families' and o.target = p_business
                 and (o.dismissed >= 2 or o.quiet_until is null or o.quiet_until > now())) then
    return false;
  end if;
  return (select count(distinct x.fam) >= 10 from private.family_records(me) x);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Admin: the switch only. No list, no tag, no count.
-- ---------------------------------------------------------------------------
create function public.admin_families()
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return private.families_available();
end;
$$;

create function public.admin_families_set(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_on is null then raise exception 'bad setting' using errcode = '22023'; end if;
  update private.app_setting set value = case when p_on then 'on' else 'off' end, updated_at = now() where key = 'families_campaigns';
  perform private.audit((select auth.uid()), 'settings.families_campaigns', null, case when p_on then 'on' else 'off' end);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Who may call what
-- ---------------------------------------------------------------------------
do $$
declare
  f regprocedure;
begin
  foreach f in array array[
    'private.families_available()', 'private.has_class_page(uuid)', 'private.families_on(uuid)', 'private.family_tag_words(text)', 'private.first_name(uuid)',
    'private.family_stop_carry(uuid, text, uuid)', 'private.family_tag_student_gone()', 'private.family_tag_request_closed()',
    'private.family_records(uuid)', 'private.family_list(uuid)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array[
    'public.host_families()', 'public.family_tag_set(text, uuid, text, boolean)', 'public.host_offer_people()', 'public.host_families_offer(uuid)',
    'public.admin_families()', 'public.admin_families_set(boolean)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, service_role', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Newest versions replaced: same arguments and result, new keys / lines only (marked S13b run 2)
-- ---------------------------------------------------------------------------
-- host_levels_save (from S13b run 1): "What it means" is checked like the name.
create or replace function public.host_levels_save(p_batch uuid, p_levels jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x public.batch := private.my_levels_batch(p_batch, true);
  n int;
  r record;
begin
  if p_levels is null or jsonb_typeof(p_levels) <> 'array' then raise exception 'bad levels' using errcode = '22023'; end if;
  n := jsonb_array_length(p_levels);
  if n > 10 then return jsonb_build_object('ok', false, 'problem', 'many'); end if;
  for r in select v.j, v.i from jsonb_array_elements(p_levels) with ordinality v(j, i) loop
    if jsonb_typeof(r.j) <> 'object' then raise exception 'bad level' using errcode = '22023'; end if;
    if not coalesce(private.name_ok(r.j ->> 'name', 30), false) then return jsonb_build_object('ok', false, 'problem', 'name', 'at', r.i); end if;
    -- S13b run 2: parents read this line, so no phone or flat number here either (same rule as the name). Empty is fine.
    if btrim(coalesce(r.j ->> 'meaning', '')) <> '' and not private.name_ok(r.j ->> 'meaning', 100) then
      return jsonb_build_object('ok', false, 'problem', 'meaning', 'at', r.i);
    end if;
  end loop;
  if (select count(distinct lower(btrim(v ->> 'name'))) from jsonb_array_elements(p_levels) v) < n then return jsonb_build_object('ok', false, 'problem', 'twice'); end if;
  -- Every id sent is one of this class's levels, once.
  if exists (select 1 from jsonb_array_elements(p_levels) v where nullif(v ->> 'id', '') is not null
              and not exists (select 1 from public.batch_level l where l.batch_id = x.id and l.id::text = v ->> 'id'))
     or (select count(nullif(v ->> 'id', '')) <> count(distinct nullif(v ->> 'id', '')) from jsonb_array_elements(p_levels) v) then
    return jsonb_build_object('ok', false, 'problem', 'changed');
  end if;
  perform 1 from public.batch_level l where l.batch_id = x.id for update;
  if exists (select 1 from public.batch_level l where l.batch_id = x.id and exists (select 1 from public.student_level k where k.level_id = l.id)
              and not exists (select 1 from jsonb_array_elements(p_levels) v where v ->> 'id' = l.id::text)) then
    return jsonb_build_object('ok', false, 'problem', 'reached');
  end if;
  if exists (select 1 from (select l.sort, v.i, lag(v.i) over (order by l.sort) as before
                              from public.batch_level l join jsonb_array_elements(p_levels) with ordinality v(j, i) on v.j ->> 'id' = l.id::text
                             where l.batch_id = x.id and exists (select 1 from public.student_level k where k.level_id = l.id)) q where q.before > q.i) then
    return jsonb_build_object('ok', false, 'problem', 'order');
  end if;
  delete from public.batch_level l where l.batch_id = x.id
     and not exists (select 1 from jsonb_array_elements(p_levels) v where v ->> 'id' = l.id::text);
  update public.batch_level l set sort = v.i, name = btrim(v.j ->> 'name'), meaning = nullif(btrim(coalesce(v.j ->> 'meaning', '')), ''), updated_at = now()
    from jsonb_array_elements(p_levels) with ordinality v(j, i) where l.batch_id = x.id and v.j ->> 'id' = l.id::text;
  insert into public.batch_level (batch_id, sort, name, meaning)
  select x.id, v.i, btrim(v.j ->> 'name'), nullif(btrim(coalesce(v.j ->> 'meaning', '')), '')
    from jsonb_array_elements(p_levels) with ordinality v(j, i) where nullif(v.j ->> 'id', '') is null;
  return jsonb_build_object('ok', true);
end;
$$;

-- host_tool_set (from S13b run 1): the families tool needs Aangan's own switch and a class page.
create or replace function public.host_tool_set(p_tool text, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_tool is null or p_tool not in ('levels_badges', 'families_campaigns', 'scheduling', 'events') or p_on is null then
    raise exception 'bad tool' using errcode = '22023';
  end if;
  if not exists (select 1 from public.business b where b.owner_id = me) then
    raise exception 'hosts only' using errcode = '42501';
  end if;
  if p_tool = 'levels_badges' and not (private.levels_available() and exists (select 1 from public.business b where b.owner_id = me and b.type = 'class')) then -- S13b
    raise exception 'not available' using errcode = '42501';
  end if;
  if p_tool = 'families_campaigns' and not (private.families_available() and private.has_class_page(me)) then -- S13b run 2
    raise exception 'not available' using errcode = '42501';
  end if;
  insert into public.host_tool (profile_id, tool, enabled) values (me, p_tool, p_on)
  on conflict (profile_id, tool) do update set enabled = excluded.enabled, updated_at = now();
end $$;

-- features_all_mine (from S13b run 1).
create or replace function public.features_all_mine()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  return public.features_mine() || jsonb_build_object('tools', jsonb_build_object(
    'levels_badges', private.levels_on(me), -- S13b
    'families_campaigns', private.families_on(me), -- S13b run 2
    'scheduling', coalesce((select h.enabled from public.host_tool h where h.profile_id = me and h.tool = 'scheduling'), false),
    'events', coalesce((select h.enabled from public.host_tool h where h.profile_id = me and h.tool = 'events'), false)),
    'available', jsonb_build_object('levels_badges', private.levels_available(), 'families_campaigns', private.families_available())); -- S13b
end $$;

-- tool_offer_dismiss (from S13b run 1): + O4.
create or replace function public.tool_offer_dismiss(p_offer text, p_target uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_offer = 'levels' then
    perform private.my_batch(p_target);
  elsif p_offer = 'families' then -- S13b run 2: this one belongs to her page, not to one class
    if not exists (select 1 from public.business b where b.id = p_target and b.owner_id = (select auth.uid())) then
      raise exception 'not yours' using errcode = '42501';
    end if;
  else
    raise exception 'bad offer' using errcode = '22023';
  end if;
  insert into public.tool_offer (profile_id, offer, target, quiet_until) values ((select auth.uid()), p_offer, p_target, now() + interval '30 days')
  -- A double tap is one "Not now": it only counts again once the offer has been shown again.
  on conflict (profile_id, offer, target) do update set dismissed = public.tool_offer.dismissed + 1, quiet_until = null, updated_at = now()
     where public.tool_offer.quiet_until <= now();
end;
$$;

-- system_purge_left_students (from S13b run 1): + O4's closed offers. A purged student's tags go by trigger.
CREATE OR REPLACE FUNCTION public.system_purge_left_students()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ids uuid[];
  n int;
  na int;
  nn int;
begin
  -- S13b: levels and badges go 90 days after the student left THAT class, even if they are still in another one here.
  delete from public.progress_consent c using public.enrollment e
   where e.id = c.enrollment_id and e.status = 'left' and e.left_on <= private.india_today() - 90;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit_count(null, 'progress.purged', null, n); end if;
  delete from public.tool_offer o where o.offer = 'levels' and not exists (select 1 from public.batch x where x.id = o.target and x.active);
  delete from public.tool_offer o where o.offer = 'families' and not exists (select 1 from public.business b where b.id = o.target and b.closed_at is null); -- S13b run 2
  -- S13b run 2: tags go by trigger the moment a record closes; this only catches one saved in that same second.
  delete from public.family_tag g using public.trial_request r where r.id = g.trial_id and r.status not in ('requested', 'accepted');
  delete from public.family_tag g using public.waitlist_entry w where w.id = g.waitlist_id and w.status not in ('waiting', 'offered');
  delete from public.family_tag g using public.student s where s.id = g.student_id and s.purged_at is not null;
  select array_agg(id) into ids from (
    select s.id from public.student s
     where s.purged_at is null
       and exists (select 1 from public.enrollment e where e.student_id = s.id)
       and not exists (select 1 from public.enrollment e where e.student_id = s.id and e.status <> 'left')
       and (select max(e.left_on) from public.enrollment e where e.student_id = s.id) <= private.india_today() - 90
     order by s.id
     limit 2000
     for update skip locked) due;
  if ids is null then return 0; end if;
  delete from public.roster_invite k where k.student_id = any(ids);
  delete from public.attendance a where a.student_id = any(ids);
  get diagnostics na = row_count;
  delete from public.attendance_extra a where a.student_id = any(ids);
  get diagnostics nn = row_count;
  na := na + nn;
  delete from public.extra_slot_student p using public.enrollment e where p.enrollment_id = e.id and e.student_id = any(ids); -- S13c
  delete from public.fee_pause p using public.enrollment e where p.enrollment_id = e.id and e.student_id = any(ids); -- S13c run 2
  delete from public.attendance_notice a where a.student_id = any(ids);
  get diagnostics nn = row_count;
  delete from public.enrollment_days d using public.enrollment e where d.enrollment_id = e.id and e.student_id = any(ids);
  update public.student s
     set parent_phone = null, parent_name = null, child_first_name = null, parent_profile_id = null, purged_at = now()
   where s.id = any(ids);
  get diagnostics n = row_count;
  if n > 0 then
    perform private.audit_count(null, 'roster.purged', null, n);
    perform private.count_event('roster_purged');
  end if;
  if na > 0 then perform private.audit_count(null, 'attendance.purged', null, na); end if;
  if nn > 0 then perform private.audit_count(null, 'notice.purged', null, nn); end if;
  return n;
end;
$function$;

-- my_data_export (from S13b run 1): tags_about_me (the family) and family_tags (the host).
CREATE OR REPLACE FUNCTION public.my_data_export()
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
                     'date', g.created_at, 'reply', g.reply_note, 'closed', g.resolved_at) order by g.created_at)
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
                'published', b.published_at, 'closed', b.closed_at) order by b.created_at)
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
    'offers', (select jsonb_agg(jsonb_build_object('offer', o.offer, 'dismissed', o.dismissed, 'date', o.updated_at) order by o.updated_at)
                 from (select f.offer, f.dismissed, f.updated_at, f.profile_id from public.host_offer f
                       union all select g.offer, g.dismissed, g.updated_at, g.profile_id from public.tool_offer g) o where o.profile_id = uid),
    'menu', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', m.name, 'price', m.price_paise / 100.0, 'unit', m.unit,
               'on', m.is_on) order by b.created_at, m.sort)
               from public.menu_item m join public.business b on b.id = m.business_id where b.owner_id = uid),
    'catalogue', (select jsonb_agg(jsonb_build_object('page', b.name, 'item', c.name, 'price', c.price_paise / 100.0, 'unit', c.unit,
                    'on', c.is_on) order by b.created_at, c.sort)
                    from public.catalog_item c join public.business b on b.id = c.business_id where b.owner_id = uid),
    'food_orders', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', o.customer_name, 'pickup', o.pickup_on,
                      'status', o.status, 'paid_by', o.paid_method, 'total', (select sum(l.price_paise * l.qty) / 100.0 from public.food_order_line l where l.order_id = o.id))
                      order by o.pickup_on)
                      from public.food_order o join public.business b on b.id = o.business_id where b.owner_id = uid),
    'jobs', (select jsonb_agg(jsonb_build_object('page', b.name, 'customer', j.customer_name, 'date', j.job_on, 'status', j.status,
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

  insert into public.audit_log (actor_id, actor_kind, action, target, n) values (uid, 'user', 'data.exported', 'profile:' || uid::text, 1);
  perform private.count_event('data_exported');
  return out;
end;
$function$;
