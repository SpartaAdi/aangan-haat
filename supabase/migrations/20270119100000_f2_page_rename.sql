-- F2 (A22) · A host can change the name on her signboard after the page went out.
--
-- Nothing new is allowed here: a host could always write `business.name` (the set-up saves it), the page's address is
-- its code (`/p/<code>`; the words after it are decoration and an old one redirects), and the word guard
-- `business_content_guard` already reads a changed name. What was missing is the record: a name neighbours have seen is
-- public, so a change to it must be in the audit log, whichever way it is made (the app, a support fix, an admin).
--
-- So: one trigger. After a name changes on a page that has been published, one line "page.renamed" is written with who
-- and which page. Never the old or the new name: the log holds no names (see audit_log.target).
-- A draft that has never been published writes nothing: that is the set-up, where she types the name for the first time.
--
-- Additive only: one function, one trigger. No table, column, grant or policy changes.

create function private.page_renamed_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.published_at is not null and btrim(new.name) is distinct from btrim(old.name) then
    perform private.audit_count((select auth.uid()), 'page.renamed', 'business:' || new.id::text, 1);
  end if;
  return null;
end $$;
revoke execute on function private.page_renamed_log() from public, anon, authenticated, service_role;

create trigger business_renamed_log after update of name on public.business
  for each row execute function private.page_renamed_log();
