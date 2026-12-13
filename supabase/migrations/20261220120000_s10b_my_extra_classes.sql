-- S10b · My activities: the parent's own children's extra classes, today … +14 (IST). New function only (additive;
-- my_classes() keeps its shape). Linked, confirmed parent; never another child; logged-out nothing.
create or replace function public.my_extra_classes()
returns table (enrollment_id uuid, session_date date, start_time text, end_time text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, xs.session_date, xs.start_time, xs.end_time
    from public.student s
    join public.enrollment e on e.student_id = s.id and e.status in ('trial', 'active')
    join public.batch x on x.id = e.batch_id and x.active
    join public.batch_extra_session xs on xs.batch_id = x.id
   where s.parent_profile_id = (select auth.uid()) and s.consent_state = 'parent_confirmed' and s.purged_at is null
     and xs.session_date between private.india_today() and private.india_today() + 14
     and e.joined_on <= xs.session_date
   order by xs.session_date, xs.start_time
$$;
revoke execute on function public.my_extra_classes() from public, anon;
grant execute on function public.my_extra_classes() to authenticated;
