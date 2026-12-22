# Handoff · S13b run 2 (Families list and offer text) · 22 Dec 2026

## Active context
A class host can see every family she deals with now in one list (asked, waiting, in class, left in the last 90 days), put one of
four fixed tags on a family, and write an offer that she sends herself on WhatsApp, one family at a time. **The admin switch
"Families list" is Off** when this merges, so nobody sees any of it. S13b is complete with this run.

## Decisions made
Aditya: "Go with defaults" (Q1–Q5, listed in `docs/STATE.md`). The 11 small decisions made while building are there too.

## aangan-ui §7 self-audit (changed screens, 320 px, en + हिं, normal + Bigger text)
1. Rules §0: pass. Real counts only; no flat, tower, level, attendance or fee on the list; no urgency or praise in the ready message.
2. Host screens: pass. More → Families list → Message or a tag. Offer text: pick who, Copy or Share.
3. No dead ends: pass. No families → Add students or Share your page; nobody to send to → See Families list; can't load → Try again.
4. Buttons say what they do: pass ("Copy message", "Share", "Add a tag", "Turn families list On").
5. Photos: none.
6. Hierarchy: child and class first, then parent, then number. Tags are quiet chips.
7. Motion: press feedback and the page fade only. Transform and opacity; reduced motion handled by the shared styles.
8. Broken on purpose: 57 families, 28-letter first names, a family with no name at all, a 40-letter class name, all four tags on one family, no families. One very long word breaks at 320 px + Bigger text (real phones are wider).
9. Copy: pass; every new line is one idea.

`animation-performance`: nothing new moves; no work per frame. From code, not recorded on a phone.
`break-ui`: found and fixed: "Add a tag" sat on its own line and made a long list much longer (now beside Message); the offer on
Message was outside the page's landmarks for screen readers. Left alone: all families are on one page, no paging (about 60 is the
realistic top; the jump chips help).

## Open threads
- **23 Dec nightly backup:** see `docs/STATE.md` › Step 0. The first backup with this run's table (`family_tag`) comes after the merge.
- **Lawyer rows 49, 51–58 and 59–60.** All four switches stay Off until then. Row 60 (offers to families that left) is the biggest question.
- Hindi to check by eye: the ready offer messages ("campaign" and "families" in `messages/hi.json`).
- Bottom bar: screens opened from More light up "Your page" (older behaviour, listed in STATE).

## Key artifacts
- Database: `supabase/migrations/20270105100000_s13b_families.sql`, `supabase/tests/database/s13b_families.test.sql`.
- Code: `src/lib/families/`, `src/app/host/families/`, `src/app/host/campaigns/`, `src/app/host/offers/actions.ts`,
  `src/components/aangan/OfferCard.tsx`, `src/app/admin/pages/TrustControls.tsx`.
- Tests: `tests/e2e/s13b-families.spec.ts`. Screenshots: `docs/plans/s13b2-shots/`.
- **For S13d1 (events):** its heading "Families & events" on More now exists; the `events` tool needs its own `available` key in
  `features_all_mine`, the check in `host_tool_set`, a line in `TOOL_GROUPS_LIVE` and in `turnOnTool`'s list. LAWYER-CHECKS continues at row 61.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY, host tools:** "Families list and offer text: **V1.0** (S13b run 2, 22 Dec 2026), switch Off. One list of the
  families a class host already deals with: asked, waiting, in class, left (90 days). A number only where she already had it. Four
  fixed tags, no free text; the family sees its tags in Download my data. Offer text goes from her own WhatsApp, one family at a
  time; Aangan saves and sends nothing. Legal lines inside `launch-1`, no re-accept."
- **Phone-test checklist (122–124, run 1–2 Jan):** copy from `docs/PHONE-TESTS.md` › S13b run 2. Switch On before, Off after.
- **Lawyer list:** rows 49 and 51–60 in `docs/legal/LAWYER-CHECKS.md`.

## Next step
Phone checks 112–124 on 1–2 Jan (switches On before, Off after), then the lawyer's answers. Next build segment: S13d, in a fresh session.

## Carry-forward prompt
"Read CLAUDE.md, docs/STATE.md and docs/handoff-S13b-run2-2026-12-22.md. S13b is complete, its switches Off. First record run 2's
merge, CI time, the full `main` run and the latest nightly backup, then start the segment in the brief below."
