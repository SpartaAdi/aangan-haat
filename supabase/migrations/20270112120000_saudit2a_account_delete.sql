-- S-AUDIT 2a · Deleting an account also clears the person's row on a seller's tiffin list, when they had confirmed it.
-- Additive: three nullable columns, two columns become optional (nothing is dropped or changed), new and replaced functions.
--   · The row keeps no name, tower, flat, link or skips. Its months stay (amount, paid date): the seller's money record,
--     like a removed child's fees. A row with no month on it goes completely.
--   · A row the customer never confirmed is the seller's own note and stays; the delete screen says so.

alter table public.tiffin_subscriber add column removed_at timestamptz;
alter table public.tiffin_plan add column off_on date;
comment on column public.tiffin_plan.off_on is 'Set by the nightly job: the day it found the plan switched off; null while it is on.';
alter table public.account_deletion add column started_at timestamptz;
comment on column public.account_deletion.started_at is 'The nightly job has begun to delete this account: it can no longer be kept.';
alter table public.tiffin_subscriber alter column first_name drop not null, alter column tower_id drop not null;
alter table public.tiffin_subscriber add constraint removed_is_blank check (
  case when removed_at is null then first_name is not null and tower_id is not null
       else first_name is null and tower_id is null and flat is null and linked_profile_id is null and invite_hash is null end);

create function private.tiffin_customer_remove(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tiffin_notice n using public.tiffin_subscriber s where s.id = n.subscriber_id and s.linked_profile_id = p_profile;
  delete from public.tiffin_subscriber s
   where s.linked_profile_id = p_profile and not exists (select 1 from public.tiffin_due d where d.subscriber_id = s.id);
  update public.tiffin_subscriber s
     set first_name = null, tower_id = null, flat = null, linked_profile_id = null, invite_hash = null, invite_expires_at = null, removed_at = now(),
         ends_on = greatest(s.start_on, least(coalesce(s.ends_on, private.india_today() - 1), private.india_today() - 1))
   where s.linked_profile_id = p_profile;
end $$;
revoke execute on function private.tiffin_customer_remove(uuid) from public, anon, authenticated;

create or replace function public.system_account_delete_due()
 RETURNS TABLE(profile_id uuid, files text[])
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  d record;
  s record;
  b record;
begin
  for d in select x.profile_id from public.account_deletion x
            where x.cancelled_at is null and x.due_at <= now()
              and not exists (select 1 from public.profile p where p.id = x.profile_id and 'admin' = any (p.roles))
            order by x.due_at limit 200 loop
    -- The row is locked from here: "Keep my account" either came first or comes too late.
    update public.account_deletion x set started_at = coalesce(x.started_at, now()) where x.profile_id = d.profile_id and x.cancelled_at is null and x.due_at <= now();
    continue when not found;
    for s in select x.id from public.student x where x.parent_profile_id = d.profile_id and x.purged_at is null loop
      perform private.child_remove(s.id, d.profile_id);
    end loop;
    for b in select x.id from public.business x where x.owner_id = d.profile_id and (x.closed_at is null or x.status <> 'draft') loop
      perform private.page_close_for_delete(b.id, d.profile_id);
    end loop;
    perform private.tiffin_customer_remove(d.profile_id);
    profile_id := d.profile_id;
    files := coalesce((select array_agg(v.file_path) from public.verification_request v
                        where v.profile_id = d.profile_id and v.file_path is not null), '{}');
    return next;
  end loop;
end;
$function$;

create or replace function public.account_delete_cancel()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  update public.account_deletion set cancelled_at = now() where profile_id = uid and cancelled_at is null and started_at is null;
  if not found then return false; end if;
  perform private.audit_user(uid, 'account.delete_cancelled', 'profile:' || uid::text);
  return true;
end;
$function$;

-- The seller's list leaves a cleared row out; Payments still shows its unpaid months, without a name.
create or replace function public.tiffin_roster(p_business uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
               from public.tiffin_subscriber s join public.tower t on t.id = s.tower_id where s.business_id = b.id and s.removed_at is null),
    'notices', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'sub', n.subscriber_id, 'kind', n.kind, 'from', n.from_on, 'to', n.to_on,
                                                            'by_seller', n.by_seller) order by n.from_on, n.created_at), '[]'::jsonb)
                  from public.tiffin_notice n where n.business_id = b.id and n.cancelled_at is null and n.to_on >= private.india_today())
  );
end;
$function$;

create or replace function public.tiffin_dues(p_business uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b public.business := private.my_business(p_business);
  m date := date_trunc('month', private.india_today())::date;
begin
  insert into public.tiffin_due (subscriber_id, business_id, month, amount_paise)
  select s.id, b.id, m, p.price_paise
    from public.tiffin_subscriber s join public.tiffin_plan p on p.id = s.plan_id
   where s.business_id = b.id and s.start_on < (m + interval '1 month')::date and (s.ends_on is null or s.ends_on >= m)
     -- S-AUDIT 2a: no new month after the plan was switched off or the page closed.
     and (p.active or p.off_on is null or p.off_on >= m) and (b.closed_at is null or (b.closed_at at time zone 'Asia/Kolkata')::date >= m)
  on conflict (subscriber_id, month) do nothing;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'month', d.month, 'amount', d.amount_paise, 'name', s.first_name,
                                                       'tower', t.code, 'plan', p.name, 'paid_method', d.paid_method)
                                    order by d.month desc, s.first_name), '[]'::jsonb)
            from public.tiffin_due d
            join public.tiffin_subscriber s on s.id = d.subscriber_id
            join public.tiffin_plan p on p.id = s.plan_id
            left join public.tower t on t.id = s.tower_id
           where d.business_id = b.id and d.paid_at is null and d.month >= (m - interval '1 month')::date);
end;
$function$;

-- A cleared row can't be written on, shared or paused again.
create or replace function public.tiffin_sub_save(p_business uuid, p_sub uuid, p_plan uuid, p_first text, p_tower text, p_flat text, p_start_on date, p_ends_on date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
     where x.id = p_sub and x.business_id = b.id and x.removed_at is null returning x.id into id_;
    if id_ is null then raise exception 'not yours' using errcode = '42501'; end if;
  end if;
  return id_;
end;
$function$;

create or replace function public.tiffin_invite_create(p_sub uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  s public.tiffin_subscriber;
  tok text := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
begin
  select x.* into s from public.tiffin_subscriber x join public.business b on b.id = x.business_id
   where x.id = p_sub and b.owner_id = uid and x.removed_at is null for update of x;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
  if s.linked_profile_id is not null then raise exception 'already linked' using errcode = '55000'; end if;
  if not public.rate_limit_hit('tiffin_invite', md5(uid::text), 100, 86400) then raise exception 'too many today' using errcode = '54000'; end if;
  update public.tiffin_subscriber set invite_hash = private.token_hash(tok), invite_expires_at = now() + interval '30 days' where id = s.id;
  perform private.count_event('tiffin_invite_sent');
  return tok;
end;
$function$;

create or replace function public.tiffin_notice_add(p_sub uuid, p_kind text, p_from date, p_to date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  s public.tiffin_subscriber;
  seller boolean;
  id_ uuid;
  to_ date := case when p_kind = 'skip' then p_from else p_to end;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into s from public.tiffin_subscriber x where x.id = p_sub and x.removed_at is null;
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
$function$;
