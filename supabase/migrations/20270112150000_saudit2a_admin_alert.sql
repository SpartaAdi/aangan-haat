-- S-AUDIT 2a · A report or complaint alerts every admin phone with alerts on. This only says who the admins are; which
-- phones, and whether alerts are on, stays with system_push_targets. Additive: one new function, for the server only.
create function public.system_push_admins() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.profile p where 'admin' = any (p.roles)
$$;
revoke execute on function public.system_push_admins() from public, anon, authenticated;
grant execute on function public.system_push_admins() to service_role;
