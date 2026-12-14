-- S10d Part B · an extra class on any date up to 60 days ahead (Aditya, 14 Dec, Q2 default). 14 Dec 2026.
-- Shared database: same function, same arguments and result; only the date limit widens from today + 14 to today + 60
-- (the table's own rule, batch_extra_session, already allowed 60). No column, row or other rule changes. An older app
-- offers only the next 14 days, so it is unaffected.
create or replace function public.host_extra_session_create(p_batch uuid, p_date date, p_start text, p_end text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.batch := private.my_batch(p_batch, true);
  today date := private.india_today();
  uid uuid := (select auth.uid());
  nid uuid;
begin
  if not x.active then raise exception 'archived' using errcode = '55000'; end if;
  if exists (select 1 from public.business z where z.id = x.business_id and z.closed_at is not null) then
    raise exception 'page closed' using errcode = '55000';
  end if;
  if p_date is null or p_date < today or p_date > today + 60 then raise exception 'bad date' using errcode = '22023'; end if;
  if p_start is null or p_end is null or p_start !~ '^([01]\d|2[0-3]):[0-5]\d$' or p_end !~ '^([01]\d|2[0-3]):[0-5]\d$'
     or p_end <= p_start then
    raise exception 'bad times' using errcode = '22023';
  end if;
  if private.is_extra(x.id, p_date)
     or (extract(isodow from p_date)::int = any(x.days) and not private.is_cancelled(x.id, p_date)) then
    raise exception 'already a class' using errcode = '23505';
  end if;
  delete from public.batch_cancel c where c.batch_id = x.id and c.session_date = p_date;
  delete from public.batch_time_change t where t.batch_id = x.id and t.session_date = p_date;
  insert into public.batch_extra_session (batch_id, session_date, start_time, end_time, created_by)
  values (x.id, p_date, p_start, p_end, uid) returning id into nid;
  perform private.audit_count(uid, 'batch.extra_added', 'batch:' || x.id::text, 1);
  return jsonb_build_object('ok', true, 'id', nid, 'date', p_date, 'start', p_start, 'end', p_end);
end;
$$;
