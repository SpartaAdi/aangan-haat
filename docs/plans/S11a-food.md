# S11a · Food bridge — plan (waiting for Aditya's answers)

Written 16 Dec 2026 on `seg/s11a` from `main` `5c36ac7`. Brief: "S11a · Food bridge" (16 Dec). Rules: CLAUDE.md Session protocol + Segment rules 1–17.

## Questions (recommended default in *italics*)

- **Q1 · `live_has_basics` drop + re-add** so a checked food page can go live (the one non-additive step). *Yes: its own migration, same rule as today plus "food needs `fssai_status = 'checked'`"; a pgTAP gate test; no data change.*
- **Q2 · Follow alerts**: at most one push per kitchen per day, only to followers with alerts on. *Yes.*
- **Q3 · One standing menu** (on/off per item, optional max per day) + time-boxed drops as tags + dates on the same items. *Yes.*
- **Q4 · Order log customer** = typed first name + tower (flat optional, seller-only), not linked to an account. *Yes; linking waits for food ratings (S13e).*
- **Q5 · Privacy line** for the order log without re-consent (version bump like the S9 voice line). *Yes; the lawyer hour reviews it.*
- **Q6 (new, found in the schema) · FSSAI admin queue.** The brief says reuse `verification_request` kind `fssai`. That table doesn't fit without more non-additive changes: `method` must be one of mygate / rent_agreement / maintenance_bill, `file_kind` is required (an FSSAI check has no upload), it has no `business_id`, and "one open request per person per kind" would block a host's second food page. Options:
  - *(a) Recommended: the queue = food pages with `business.fssai_status = 'pending'` (the column exists since S2); a new append-only `fssai_check` log (business, number, decision, reason, who, when); decide via a server action + `audit_log`. Fully additive; nothing else in the old table changes.*
  - (b) Bend `verification_request`: add `business_id`, then drop + re-add the `method` check, drop NOT NULL on `file_kind`, replace the one-open index. Three more non-additive steps on a table the flat check depends on.

## Part 0 · Last merge + `main` (first commit)
- `main` full suite on `5c36ac7` (run 49756751976) is **red: all 6 parts, 3 distinct tests**, each on both phones:
  1. `host-page.spec.ts:266` (S4) and 2. `phone-resident.spec.ts:130` (U10 L7 R9) expect "Sign in करके"; S10e changed the Hindi to "साइन इन करके …" (`messages/hi.json`). Test text only; the app is right.
  3. `s10c-fixes.spec.ts:332` S10c-11 (Hindi + Bigger text at 320 px): "click: Test ended" on Mark attendance. To diagnose from the uploaded trace (likely the S10e Hindi text pushing a row, or the 180 s limit). Fix the cause, no skip.
  These are the 3 allowed by rule 14. S10e-3 did not fail. Merge gate failed on `main` only as the sum of these.
- Known flakes: settle the count in STATE (S-INFRA says 0 of 2; the list still names S9d-2 + S9c-5) by checking `playwright.config` / the CI-only skips actually in the code.
- `claude/festive-babbage-3891il`: `git cherry origin/main` shows its one commit (`9c37563`, S10e plan) as already in `main` (same patch). Delete it after your OK on the plan. Other stale branches, listed only: `claude/determined-cerf-ftjei2`, `claude/ecstatic-archimedes-95r5q9`, `claude/funny-hamilton-jlcle8` (pre-restart history, keep), `claude/pensive-lamport-obglox`, `claude/youthful-allen-axlvkr`, `fix/e2e-tag-consonants`, `fix/x9-discard-confirm`.

## Database (each migration tested on a fresh local database before the single push)
| Migration | What |
|---|---|
| `s11a_food_menu` | `menu_item` (business, name, price_paise, unit, veg_mark veg/egg, allergens text[] with `none`, shelf_note, max_per_day, is_on, sort, photo_path, drop_tag, order_by, drop_ends); `private.food_blocked(text)` (same word list as the S3b import); trigger refuses blocked words on food pages + items |
| `s11a_food_gate` | `food_declaration` (append-only); `fssai_check` log (Q6a); `fssai_submit()`, `admin_fssai_decide()` (audit_log), food rows in `private.checklist`, food path in `business_publish()` |
| `s11a_live_food` | **drop + re-add `live_has_basics`** (Q1) |
| `s11a_food_orders` | `food_order`, `food_order_line`; prep list + "left today" functions; 180-day retention in the nightly job |
| `s11a_tiffin_follow` (Part F) | `tiffin_plan`, `tiffin_subscriber`, `tiffin_notice`, `kitchen_follow`; drop switch-off in the nightly job; one-push-per-day key |

RLS on every table, restrictive default, a pgTAP RLS test each (logged-out sees nothing; another host can't read a seller's orders/roster; a resident reads only menu items that are on, on live pages). Blocked-word list: SQL is the truth; a unit test fails if the TS concierge list (`src/lib/concierge/parse.ts`) and the SQL list differ.

## Build order (small commits)
0. Part 0 above → 1. migrations + pgTAP → 2. host menu editor + exclusions (A) → 3. FSSAI guide, number entry, declaration, admin queue, publish gate, chip (B) → 4. public menu + Order / Custom / Order again on WhatsApp (C) → 5. Food Today tiles, Log orders, prep list, Ready/Collected/Paid, Payments, Excel (D) → 6. docs + privacy line + W15 (E) → **green commit + handoff if context is low** → 7. tiffin, follow, drops (F) → self-QA, screenshots, sizes → one push, PR, auto-merge, handoff, end.

Hindi compensation tick (not in the approved text), drafted in the same register, flagged for the lawyer hour: "मेरे खाने या खाद्य-सुरक्षा कानून तोड़ने की वजह से आदित्य सिंह पर कोई दावा, जुर्माना या खर्च आए, तो उसकी भरपाई मैं करूँगी/करूँगा।"

## Risks
- Size: larger than S9 (two sessions). Part F likely lands in session 2, same branch, one push at the end.
- Page budget: food Today and the public food page are new routes/sections; the menu editor and order log go in on-tap chunks. Mark attendance and class Today must stay +0 KB.
- Follow alerts reuse the S8 push path, which has delivered only test alerts so far (S10c Part G).

## As built (16 Dec 2026)
Aditya: "Defaults Q1–Q6a, go. Merge A–E as its own PR, then build Part F as a second PR." PR 1 = Part 0 + A–E in **two** migrations (`20261223100000_s11a_food.sql` additive; `20261223110000_s11a_live_food.sql` = the approved `live_has_basics` drop + re-add). Part F (tiffin, follow, drops) is PR 2, in a new session on a new branch from `main` after PR 1 merges. Extra, not in the brief: `business_set_upi` now also accepts food pages (sellers need a UPI ID for Payments), `food_upi` reads it back to the seller.
