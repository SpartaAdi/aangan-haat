-- S11a · the one non-additive step of S11a (Aditya's OK on Q1, 16 Dec 2026): live_has_basics is dropped and
-- re-added (as S6b did) so a food page may go live — only with a checked FSSAI number. No data changes: every row
-- that passes today's rule passes the new one (today no food page is live).
-- The declaration (another table) can't sit in a CHECK; business_publish() requires it through private.checklist.
alter table public.business drop constraint live_has_basics;
alter table public.business add constraint live_has_basics check (
  status <> 'live' or (
    owner_id is not null and host_states_at is not null
    and (timings_note is not null or type = 'class') and char_length(btrim(coalesce(bio, ''))) >= 20
    and (type <> 'food' or fssai_status = 'checked')
  )
);
