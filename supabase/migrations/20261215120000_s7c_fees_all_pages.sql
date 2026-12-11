-- S7c · Fees covers every class page of the login (Aditya, 11 Dec: "In the fee section a person should see all the
-- pages they have"). One Excel download for the month now holds all her class pages, so it needs one export call
-- that counts once against the daily limit (30 a day per account, the same bucket as fees_export).
--   * Only the caller's own class pages (owner_id = auth.uid(), type = 'class'); each goes through fees_month,
--     which checks ownership again and brings the month's dues up to date.
--   * audit_log keeps the count only, one line per page (same action and target as fees_export).
--   * Signed out → 42501; no class page → 22023; over the limit → 54000 (nothing returned, nothing audited).

create or replace function public.fees_export_all(p_month date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b record;
  r jsonb;
  pages jsonb := '[]'::jsonb;
  p jsonb;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  for b in select x.id from public.business x where x.owner_id = uid and x.type = 'class' order by x.created_at, x.id loop
    r := public.fees_month(b.id, p_month);
    pages := pages || jsonb_build_array(jsonb_build_object('business', b.id) || r);
  end loop;
  if jsonb_array_length(pages) = 0 then raise exception 'classes only' using errcode = '22023'; end if;
  if not public.rate_limit_hit('fees_export', md5(uid::text), 30, 86400) then
    raise exception 'too many today' using errcode = '54000';
  end if;
  for p in select * from jsonb_array_elements(pages) loop
    perform private.audit_count(uid, 'fees.exported', 'business:' || (p ->> 'business'), jsonb_array_length(p -> 'rows'));
  end loop;
  return pages;
end;
$$;
revoke execute on function public.fees_export_all(date) from public, anon;
grant execute on function public.fees_export_all(date) to authenticated;
