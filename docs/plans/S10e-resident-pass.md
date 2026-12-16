# S10e · Resident pass: tap audit (Part A) + loose-end plan

**Written:** 16 Dec 2026. **Status:** waiting for Aditya's OK (questions + plan in one stop, rule 17).
**Rule:** remove, merge, move, reorder, re-word only. No new features, no new tables, **no database change** in this plan. Paid cost of every row: **₹0**.

Tags: **EXISTS** = already meets the target, no change · **WEAKER** = exists but too deep or too wordy, gets moved/merged · **NEW** = a screen or control that doesn't exist today (none in this plan).

Taps are counted from the resident's Home with the bottom bar (Home · Saved · My activities · Profile). Typing and the legal consent tick are not counted as taps (they are inputs, not navigation); they are listed so nothing is hidden.

## Part A · Tap table

| # | Task | How often | Today (path · taps) | Proposed (path · taps) | Tag |
|---|---|---|---|---|---|
| 1 | Find a class | weekly | Home → category chip → class card · **2** | same · **2** | EXISTS |
| 2 | Book a free trial | monthly | Home → card → "Book free trial" → (slot + child already picked; tick consent) → Send · **3** + consent tick | same · **3** + tick. Consent tick stays (legal, S10) | EXISTS |
| 3 | See my child's attendance | weekly | My activities → class card · **2** | same · **2** | EXISTS |
| 4 | Send an absence note ("Absent today") | weekly | My activities → class card → Absent today · **3** | My activities → **"Absent today" on the class card** (only on a class day, before the class ends) · **2**. Same server action and same guards (`notice_send`: today only, class day, not over). Reason chips + "Also on WhatsApp" then show on the card's confirmation line, or one tap down on the class page | WEAKER → moved |
| 5a | Pay a fee (UPI link) | monthly | My activities → class card → Pay ₹… by UPI · **3** | same · **3** (no fee line on the card: note 1) | EXISTS |
| 5b | See paid status / tell host "I paid" | monthly | My activities → class card → (status shows) / "I've paid" · **2 / 3** | same | EXISTS |
| 6 | Read updates / alerts | weekly | Home → bell · **1** | same · **1** | EXISTS |
| 7 | Message the host on WhatsApp | monthly (note 2) | No button for an enrolled class: only after sending a notice, or Home → search → host page → WhatsApp · **3–4** | My activities → class card → **"WhatsApp {host}"** on the class page (the existing `ContactButton`, number fetched on tap, never in the page) · **3** | WEAKER → moved |
| 8 | Confirm my flat | once | Profile → "Confirm your flat" card · **2** | same · **2** | EXISTS |
| 9a | Switch language | rare | EN/हि in the top bar · **1** | same · **1** | EXISTS |
| 9b | Bigger text | rare | Profile → switch · **2** | same · **2** | EXISTS |
| 10 | Phone alerts on/off | once | Profile → Settings → "Alerts" switch (consent) **and** Settings → Phone alerts → switch (this phone) · **3 + 4** | Profile → Settings → **one alerts row** (switch) · **3** (Part C4) | WEAKER → merged |
| 11 | Withdraw consent / remove child / delete | rare, dangerous | Settings / class page foot, behind a confirm | unchanged (stays deep on purpose) | EXISTS |

**Result:** every weekly task ≤ 2 taps, every monthly ≤ 3.

**Note 1 (fee line on the card):** My activities reads `my_classes`, which has no fee data; adding it means one `my_fees` call per class (slower page) or a database read change. **Not proposed**: fees already meet "monthly ≤ 3", and the fee alert/updates corner already tells parents a fee is due.
**Note 2 (WhatsApp host = monthly):** parents in a class almost always already have the host in WhatsApp (bridge, don't replace). Putting the button on the My activities card (2 taps) needs the page code in `my_classes` = a database function change, so it is **not proposed**. The class page already has the page code.

## Part B · Lean copy on the touched screens
- **My activities card:** child · class · time (as now) + the Absent button on class days; no new sentence.
- **Class page:** header lines unchanged; the "WhatsApp {host}" button sits under Absent/Late; any explainer line > ~12 words moves behind "More".
- **Settings › alerts row:** one title + one short line ("Class updates on this phone"); the "What you get" list and lock-screen note move behind "More".
- Legal pages: untouched (they already lead with a summary).

## Part C4 · One alerts row (detail)
- Settings shows one row, testid kept `alerts-card` / `alerts-switch` where the tests read them.
- **On:** records the `alerts` consent (same purpose + `CONSENT_VERSION` as today, same `updateChoice` action) **and** subscribes this phone (same push code as /profile/alerts; iPhone-in-Safari still shows "Add to Home Screen first").
- **Off:** unsubscribes this phone only; consent kept. Under **More**: "Stop all alerts" = consent off (today's switch-off) + this phone off.
- `/profile/alerts` stays reachable (old links, the test-alert button) but Settings no longer shows two switches.
- **Consent tests (`@critical`) touched:** none need editing if the testids stay. Checked: `signin.spec.ts` #4 (sign-up consent page, not Settings), `passkeys.spec.ts` PASSKEYS=off (expects `alerts-card` visible in Settings: kept). Non-critical specs that click the old two-step path (`s8-alerts`, `s8-message`, `push-fix`, `s10c-fixes`, `s9c-profile` S9c-5) will be updated; none are consent-gate tests. If a `@critical` test does need a change, I stop and ask.

## Part C1 · Timeout (approach, for the record)
- One shared `withTimeout` (8 s) in the action/fetch helper + a client `SlowNotice` used by `loading.tsx` screens: after 8 s → "Taking longer than usual." + **Try again** (`router.refresh()` / re-run the action).
- `navigator.onLine === false` → the existing offline message, never "Try again"; the Mark attendance offline queue is not touched. Mark attendance first load: +0 KB (the notice is lazy, only on that route's loading state, which isn't in its first-load JS).
- Test: a Playwright route delays the server 10 s on one page load and one action.

## Part D · Safari hint
- iOS + not `display-mode: standalone` + on `/join/*`, `/p/*`, trial links (Q5) → one dismissible line; dismissed = `localStorage`. Reuses `InstallPrompt`'s iOS check. Never Android, never in the installed app.

## Budgets (to report before/after)
Home, My activities, class page, Profile, Settings, Mark attendance (+0 KB), host Today. Each ≤ 170 KB; on-tap chunks ≤ 30 KB.
