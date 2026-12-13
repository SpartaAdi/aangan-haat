-- S10c Part H · /admin/demand: an admin can delete a row (e.g. a child's name typed into "What are you looking for?").
-- Shared database (Production + previews): additive only. admin_demand gains an 'id' key per text (no key removed);
-- one new function. 13 Dec 2026.

create or replace function public.admin_demand()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'terms', coalesce((
      select jsonb_agg(jsonb_build_object('term', q.term, 'n30', q.n30, 'n90', q.n90, 'people', q.people, 'known', q.term = any (private.demand_known_terms()))
                       order by q.n90 desc, q.term)
        from (select d.term,
                     count(*) filter (where d.created_at > now() - interval '30 days')::int as n30,
                     count(*)::int as n90,
                     count(distinct d.profile_id)::int as people
                from public.demand_request d
               where d.created_at > now() - interval '90 days'
               group by d.term) q), '[]'::jsonb),
    'texts', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'text', r.text, 'day', r.day) order by r.created_at desc)
        from (select d.id, d.text, d.day, d.created_at from public.demand_request d order by d.created_at desc limit 300) r), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.admin_demand() from public, anon;
grant execute on function public.admin_demand() to authenticated;

-- Delete, not hide (Aditya, Q5: data minimisation beats a hidden copy). Admin + fresh authenticator code
-- (public.is_admin()). audit_log keeps the row id and the reason code only, never the text.
create or replace function public.admin_demand_delete(p_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_reason is null or p_reason not in ('child_name', 'flat_phone', 'other') then raise exception 'bad reason' using errcode = '22023'; end if;
  delete from public.demand_request d where d.id = p_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit((select auth.uid()), 'demand.deleted', 'demand:' || p_id::text, p_reason);
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.admin_demand_delete(uuid, text) from public, anon;
grant execute on function public.admin_demand_delete(uuid, text) to authenticated;
