# Prompts to paste into Claude Code

## One-time: S1 kickoff (paste in a new Claude Code session, inside the empty repo folder that contains this kit)

```
You are building Aangan Haat. Read CLAUDE.md, then docs/STATE.md, docs/SEGMENTS.md (S1 only), docs/ARCHITECTURE.md and docs/DESIGN.md. Load the aangan-ui skill.

Run segment S1 · Foundation + design system.

- Start in plan mode: show me the plan in plain English (max 12 bullets) and the list of accounts/keys you'll need from me, in order. Then proceed.
- Ask me for one account or key at a time, with exact click-by-click steps. Wait for me before continuing.
- Use pnpm. Pin versions you install in package.json.
- Build the /dev/ui gallery so I can see every component and colour on my phone.
- When done: run lint, typecheck, unit and Playwright tests, run the aangan-ui §7 self-audit, deploy a Vercel preview, update docs/STATE.md, and give me the report in the format CLAUDE.md requires.
```

## Every later segment (replace S2 with the segment id)

```
Read CLAUDE.md and docs/STATE.md. Run segment S2 from docs/SEGMENTS.md — nothing beyond it. Plan mode first. Ask for any account/key one at a time with click-by-click steps. Finish with tests, the aangan-ui self-audit, a preview deploy, STATE.md updated, and the report in the CLAUDE.md format.
```

## When a test fails (paste my report under it)

```
Aditya tested S2 on his phone. Results below. Use systematic debugging: reproduce with a Playwright test first, then fix, then show me the re-test steps. Do not change anything outside S2.

<paste PASS/FAIL list and screenshots here>
```

## UI review of a finished segment

```
Run the aangan-ui skill in review mode (audit-only) on the screens changed in this segment. Then, if installed, run /marketplace-ux-architect --audit-only on the same files. Where the two disagree, aangan-ui wins. List CRITICAL/HIGH/MEDIUM with file:line. Don't refactor until I say "fix".
```

## S5 · Batches + roster (classes) — the brief as run (3 Dec 2026, PASS 4 Dec)

```
# S5 · Batches + roster (classes) — Aangan Haat

You are continuing Aangan Haat (repo SpartaAdi/aangan-haat). S1–S4b are merged and live.
Work in PLAN MODE first. Do not write code until I approve the plan.

## 0. Read first (source of truth = repo)
CLAUDE.md, docs/STATE.md, docs/SEGMENTS.md (S5), docs/ARCHITECTURE.md (§1 identity/mobile match, §3 schema: batch/student/enrollment, §4 RLS), PROMPTS.md, .claude/skills (use the aangan-ui skill for every screen).
If anything below conflicts with the repo docs, STOP and list the conflict in the plan. Do not pick one silently.

## 1. Goal
A class host can create batches and keep a roster in under 2 minutes on an iPhone. The public page shows only "seats left".

## 2. In scope
**Batches**
- Create/edit/archive a batch with smart defaults: name (suggested from category + days + time, e.g. "Kathak · Mon Wed · 4:30"), day chips, start/end time, age band (chips), capacity, fee amount, fee cycle (monthly | per_session | one_time).
- Follow the "examples to tap, everywhere" rule: every field has example chips.
- Class hosts with no batch see a "Add your first batch" nudge. It never blocks publishing.
- Do NOT add a 4th action to host home. Batches live where the existing IA puts host tools (propose where in the plan).

**Adding students (3 ways)**
1. Paste a list. Parse Indian mobiles in any common form (+91, 0-prefix, spaces, dashes; 10 digits starting 6–9), with an optional name on the same line. Show a preview with valid rows, invalid rows (with the reason) and duplicates (same phone already in this business) before saving.
2. Contact picker: Android Chrome only, using feature detection on `navigator.contacts`. Hidden everywhere else (iOS Safari doesn't support it by default). No UA sniffing.
3. One by one.
- Fields: parent name (required), parent phone (required), child first name (optional), age band (required). Nothing else about the child. No photos.
- New rows get consent_state = host_only. Add a one-line notice on the add screen: "Add only parents who've agreed to join. They'll get a link to confirm."

**Per-student discount** (per SEGMENTS S5)
- Chips 5 / 10 / 15 / 20 % or a custom ₹ amount, plus an optional reason chip ("sibling", "early joiner", custom). Store it on the enrollment (fee_override + reason). It is shown only to the host now. Parent display comes in S7.

**Parent invite**
- "Invite on WhatsApp" opens wa.me with prefilled Hindi/English text and a link.
- The link carries an opaque, unguessable token (hashed at rest, expiring, revocable). It must not reveal anything except the business name and first name of the host before sign-in.
- After sign-in, link the parent's profile to a student row ONLY IF their verified mobile matches parent_phone (ARCHITECTURE §1). Then set consent_state = parent_confirmed.
- On a mismatch, show a friendly message and link nothing.
- A confirmed parent can see their own child's batch(es), and can remove their row ("Remove us from this class") → status left.

**Leaving + retention**
- Enrollment status: trial | active | left, with left_on.
- 90 days after left_on (and no active enrollment remaining for that student in the business): delete parent_phone, parent_name and child_first_name, keeping an anonymous stub so counts survive. Reuse the existing retention mechanism (the one behind the 30-day flat-proof and 60-day concierge deletions). Propose it in the plan. Write an audit_log entry per purge batch (counts only).

**Seats left**
- Computed: capacity − (trial + active). Never stored.
- Public page /p/<code>/<name> shows per batch: name, days, time, age band, fee, and "N seats left" / "Full". This is the only roster-derived public number.
- The host may exceed capacity after a confirm dialog. The public page then shows "Full", never a negative number.

**Excel export**
- Host-only. One .xlsx of their own roster (batch, parent name, phone, child first name, age band, status, joined_on, discount).
- First row: "This file has parents' numbers — don't forward it." (and Hindi).
- Generate it server-side (route handler). The xlsx library must not enter any client bundle (JS budget 170 KB gz per route).
- Each export writes audit_log (actor, business, row count).

## 3. Out of scope
Attendance and parent notices (S6), dues/UPI/ledger (S7), child photos (V1.1), trial requests from parents, RSVP, WhatsApp login codes, Android-device testing (S7b).

## 4. Data + security
- Migrations only through the existing GitHub Action. Show every migration in the plan.
- RLS (ARCHITECTURE §4): student/enrollment are readable/writable by the business owner, and readable by the linked parent for their own rows only. Default deny. Add pgTAP tests for: another host can't read; a parent can't see other students; anon sees only the public view; the public view has no phones/names.
- The public listing view gains batches + seats_left only.
- Server-only Supabase calls for invite redemption.
- Rate-limit invite redemption and paste-import (propose limits).

## 5. i18n + UI
All new strings go into next-intl in English + Hindi (Devanagari) + Hinglish where the brand copy already uses it. Check that Hindi conjuncts render on screens. Follow the aangan-ui skill. Sonner for confirmations, Vaul sheets for add-student.

## 6. Plan must include
Files to touch, migrations, RLS + pgTAP list, the retention-job choice, the bundle-size check per changed route, a feature switch name (if you propose one), and the full test list below mapped to code.

## 7. Test list (I test on iPhone; record PASS/FAIL per line)
1. Create "Kathak · Mon Wed · 4:30", capacity 10, ₹1,500 monthly, using only taps on example chips + one number entry.
2. Paste 6 numbers in mixed formats + 1 invalid + 1 duplicate → preview shows 6 valid, 1 invalid with reason, 1 duplicate → save 6.
3. Public page (logged out) shows "4 seats left". Nothing else about students is visible (also check the page source / network responses).
4. Add a 7th student one by one with child name blank → saved; age band is required.
5. On iPhone, the contact-picker button is NOT shown.
6. Give one student 10% "sibling" → host sees ₹1,500 → ₹1,350.
7. Invite on WhatsApp → open the link on the test number (+91 99999 00011) where that number is on the roster → links + shows "parent confirmed". The same link opened by a non-matching number → links nothing.
8. Parent taps "Remove us" → status left; seats left goes up by 1.
9. Over-capacity add → confirm dialog → public shows "Full".
10. Export → opens in Excel/Google Sheets with the warning line first; audit_log has the entry.
11. Retention: run the purge with a back-dated left_on (test-only path) → personal fields gone, counts unchanged.
12. pgTAP suite green; bundle budget green on every changed route; Hindi screens render correctly.

## 8. Process
- Branch + preview deploy. Tell me the preview URL so I can add it to Firebase Authorized domains + the reCAPTCHA key.
- Merge to main only after I report PASS on the full list. A merge with a switch off needs my explicit OK.
- After merge: update docs/STATE.md, docs/SEGMENTS.md (S5 done + the 6 decisions), docs/ARCHITECTURE.md (enrollment.left_on, discount_reason, invite token, retention), and append this prompt to PROMPTS.md.
```
