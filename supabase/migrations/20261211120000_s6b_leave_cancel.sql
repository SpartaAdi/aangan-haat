-- S6b round 1 (Aditya, 10 Dec): cancelling a leave removes only the days whose class hasn't passed. Today counts as
-- passed once today's class (on the child's own day) has ended — the same moment "I'm coming after all" closes for
-- Absent today. So a leave that only covers today can't be cancelled after the class; a longer one is cut to today.
create or replace function public.notice_cancel(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n public.attendance_notice;
  c record;
  x public.batch;
  today date := private.india_today();
  first_open date;  -- the first day whose class hasn't passed
begin
  select * into n from public.attendance_notice a where a.id = p_id and a.cancelled_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into c from private.my_child(n.enrollment_id);
  select * into x from public.batch b where b.id = n.batch_id;
  if n.kind in ('late', 'absent') then
    if private.clock() >= private.class_at(n.date_from, x.end_time) then raise exception 'class is over' using errcode = '22023'; end if;
    update public.attendance_notice set cancelled_at = now() where id = n.id;
  else
    first_open := case when private.on_their_day(n.enrollment_id, today)
                            and private.clock() >= private.class_at(today, x.end_time)
                       then today + 1 else today end;
    if n.date_to < first_open then raise exception 'already passed' using errcode = '22023'; end if;
    if n.date_from >= first_open then
      update public.attendance_notice set cancelled_at = now() where id = n.id;
    else
      update public.attendance_notice set date_to = first_open - 1 where id = n.id;
    end if;
  end if;
  perform private.audit_count((select auth.uid()), 'notice.cancelled', 'business:' || n.business_id::text, 1);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.notice_cancel(uuid) from public, anon;
grant execute on function public.notice_cancel(uuid) to authenticated;
