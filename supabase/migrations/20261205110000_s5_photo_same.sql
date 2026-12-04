-- S5 round 2 (Aditya, 4 Dec): the same photo can't be added twice to one page.
-- The browser sends a SHA-256 of the picked file (before shrinking). Nothing about the picture is stored,
-- only this fingerprint. A copy re-saved or cropped elsewhere has a different fingerprint and is allowed.
alter table public.business_photo
  add column content_hash text check (content_hash ~ '^[0-9a-f]{64}$');

create index business_photo_hash on public.business_photo (business_id, content_hash)
  where content_hash is not null and status in ('pending', 'live', 'rejected');

-- New two-argument version. The one-argument photo_start(uuid) stays for Production until the S5 merge
-- (shared database); drop it in S12. PostgREST picks the version by argument names, so no default here.
create or replace function public.photo_start(p_business uuid, p_hash text)
returns table (photo_id uuid, large_path text, small_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  ph public.business_photo;
  same text;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'bad fingerprint' using errcode = '22023'; end if;
  b := private.my_business(p_business);
  if b.status = 'paused' then raise exception 'paused' using errcode = '55000'; end if;
  select x.status into same from public.business_photo x
   where x.business_id = b.id and x.content_hash = p_hash and x.status in ('pending', 'live', 'rejected')
   order by (x.status = 'rejected') limit 1;
  if same = 'rejected' then raise exception 'same photo was not accepted' using errcode = 'P0006'; end if;
  if same is not null then raise exception 'same photo already added' using errcode = 'P0005'; end if;
  update public.business_photo set status = 'removed' where business_id = b.id and status = 'uploading';
  if (select count(*) from public.business_photo x where x.business_id = b.id and x.status in ('pending', 'live')) >= 6 then
    raise exception 'six photos already' using errcode = '23514';
  end if;
  if not public.rate_limit_hit('photo_upload', md5(uid::text), 30, 86400) then
    raise exception 'too many uploads today' using errcode = '54000';
  end if;
  insert into public.business_photo (business_id, sort, content_hash)
  values (b.id, coalesce((select max(x.sort) + 1 from public.business_photo x where x.business_id = b.id), 0), p_hash)
  returning * into ph;
  return query select ph.id, (private.photo_paths(ph))[1], (private.photo_paths(ph))[2];
end;
$$;
revoke execute on function public.photo_start(uuid, text) from public, anon;
grant execute on function public.photo_start(uuid, text) to authenticated;
