-- S-AUDIT 2a · Admin: a full mobile number, or a flat document, only after a stated reason, with one line in the admin log.
-- Additive: one new function, three replaced with the same arguments and columns.
--   · Flat checks and FSSAI lists: the phone column carries the last 4 digits.
--   · admin_contact_phone: new kinds flat_check, flat_decision, fssai, each with its own reasons.
--   · admin_file_opened(request, reason) takes over from admin_note_file_opened(request), which is closed.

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
       when 'host' then p_reason = 'host_help'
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

create or replace function public.admin_verification_list(p_open boolean)
 RETURNS TABLE(request_id uuid, status text, flat_no text, method text, file_kind text, file_path text, submitted_at timestamp with time zone, decided_at timestamp with time zone, reason text, reason_note text, file_deleted_at timestamp with time zone, full_name text, phone text, locale text, decided_by_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.status, r.flat_no, r.method, r.file_kind, r.file_path,
           r.submitted_at, r.decided_at, r.reason, r.reason_note, r.file_deleted_at,
           p.full_name, '…' || right(p.phone, 4), p.locale, d.full_name
      from public.verification_request r
      join public.profile p on p.id = r.profile_id
      left join public.profile d on d.id = r.decided_by
     where case when p_open then r.status = 'pending' else r.status in ('approved', 'rejected', 'expired') end
     order by case when p_open then r.submitted_at end asc,
              case when not p_open then coalesce(r.decided_at, r.file_deleted_at) end desc
     limit 200;
end;
$function$;

create or replace function public.admin_fssai_list(p_open boolean)
 RETURNS TABLE(business_id uuid, business_name text, page_code text, business_status text, fssai_no text, fssai_status text, owner_name text, owner_phone text, submitted_at timestamp with time zone, decided_at timestamp with time zone, reason text, reason_note text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    with q as (
      select b.id, b.name, b.page_code, b.status, b.fssai_no, b.fssai_status,
             p.full_name, '…' || right(u.phone::text, 4) as phone,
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
$function$;

create function public.admin_file_opened(p_request uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if coalesce(p_reason, '') not in ('check_flat', 'second_look', 'they_asked') then raise exception 'reason needed' using errcode = '22023'; end if;
  perform private.audit((select auth.uid()), 'verification.file_opened', 'verification_request:' || p_request::text, p_reason);
end $$;
revoke execute on function public.admin_file_opened(uuid, text) from public, anon;
grant execute on function public.admin_file_opened(uuid, text) to authenticated;
revoke execute on function public.admin_note_file_opened(uuid) from public, anon, authenticated;
