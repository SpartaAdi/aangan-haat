# Handoff · S-DOMAIN · 21 Dec 2026

## Active context
The app's code now treats `https://aanganhaat.com` as the Production address everywhere (links, QR codes, page previews, WhatsApp texts, alert origin, passkeys). The old `aangan-haat.vercel.app` redirects there from the code (308, path + query kept). Previews and local runs are unchanged. PR open with auto-merge on (merge commit).

## Decisions made
- Q1 apex `aanganhaat.com` (www → apex) · Q2 code fallback = the domain · Q3 Gmail contact stays · Q4 legal wording fixed in place in `launch-1` (no re-accept, no DB change); `launch-2` kept for the lawyer.
- Old-address redirect in code (Vercel's dashboard can't redirect a project's own `.vercel.app` name); off switch `OLD_HOST_REDIRECT=off`.
- Child-safety wording "may pause the page while we check" everywhere (row 45), not just the two strings the row named.
- No change for passkeys, alerts or CSP (each checked; alerts proven by e2e S-DOMAIN-1).

## Open threads
- Lawyer rows 45–46: confirm both changes are non-material. Our own Terms promise "changes shown 7 days before they apply"; with no real users yet this is moot, but the lawyer should confirm.
- Aditya's dashboard Steps 1–10 (`DOMAIN-SWITCH-STEPS.md`), then the live check of acceptance criteria 2 and 4.

## Key artifacts
`src/lib/origin.ts`, `src/lib/old-host.ts` (+ tests), `src/proxy.ts`, `tests/e2e/s-domain.spec.ts`, `content/legal/launch-1/*`, `docs/legal/CHANGES-launch-1.md`, `docs/plans/custom-domain.md`, `docs/plans/s-domain-shots/`.

## Lines for Aditya's project files (not in the repo)
- BUILD-SUMMARY §4.5: "Custom domain: **V1.0** (S-DOMAIN, 21 Dec 2026). Production = https://aanganhaat.com; old vercel.app address redirects (308)."
- Phone-test checklist Part 0: "Use https://aanganhaat.com. Delete the old Home Screen icon and add Aangan again from aanganhaat.com; sign in once more, turn alerts on again, make Face ID sign-in again."

## Next step
After merge + Steps 1–10: the 7 phone checks in the brief; then S-IA-replan (never in parallel).
