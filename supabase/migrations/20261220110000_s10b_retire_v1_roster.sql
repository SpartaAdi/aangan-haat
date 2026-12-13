-- S10b Part B · Retire the v1 roster functions (no consent box). 13 Dec 2026.
-- Production runs S10 code since merge e76f320 (checked: Vercel Production on a9ea890): /join and "Yes, that's us"
-- call roster_invite_accept_v2 / roster_match_answer_v2. No code calls v1. No DROP. Undo:
--   grant execute on function public.roster_invite_accept(text), public.roster_match_answer(uuid, boolean) to authenticated;
revoke execute on function public.roster_invite_accept(text) from public, anon, authenticated;
revoke execute on function public.roster_match_answer(uuid, boolean) from public, anon, authenticated;
