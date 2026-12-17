# Legal pages: what changed from Legal Pack v0.2 to pilot-1

Written by Claude for Aditya, 11 Dec 2026 (S7c). **Not reviewed by a lawyer.** Open questions for a lawyer are in `LAWYER-CHECKS.md`.

The rule for pilot-1 was **the app is the truth**: the pages describe what the code does today, not what v0.2 planned. Where the code and v0.2 disagreed, the page follows the code. Each case is listed below, so Aditya can choose to change the app or keep the wording.

Source files: `content/legal/pilot-1/{terms,privacy,contact}.en.md`. The version and the contact details live in `src/lib/legal/config.ts`.

## Big structural changes
| v0.2 | pilot-1 | Why |
|---|---|---|
| 15-section Terms covering food, reviews, events, services | 13 sections. Food and reviews are described as "not live yet" | Those features are not built (S9–S11). The pages must not describe features that don't exist. |
| Separate Host Agreement (incl. §7A Food Seller Declaration) | A short "If you run a page" section in the Terms | The Host Agreement is deferred to S11/S12, when food goes live. Food pages can't go live today. |
| "Grievance & Contact" page | `/contact` "Complaints & contact" | Plainer words. The Grievance Officer details are unchanged. |
| `[dedicated Aangan number]` | The number behind "Need help? WhatsApp Aditya" (`NEXT_PUBLIC_HELP_WHATSAPP`) | As the brief asked: same config, no new hard-coded number. If the variable is unset, the page says "the WhatsApp button on this page". |
| Address "Tulip Violet, Sector 69…" | "Tower B2, Tulip Violet, Sector 69, Gurugram, Haryana" | Tower only, as the brief asked. |
| Consent text `draft-1` | `pilot-1` (new `consent.pilot-1.*` keys; draft-1 keys kept) | Accounts that agreed to draft-1 are **not** asked again (`ACCEPTED_CONSENT_VERSIONS`). New sign-ups store `pilot-1`. |

## Fact check: v0.2 against the code (11 Dec 2026)
| Topic | v0.2 said | The code does | pilot-1 says |
|---|---|---|---|
| SMS codes | Message Central | Firebase phone auth. VerifyNow/Message Central adapter kept only as a dormant rollback | Google Firebase |
| Email codes | Gmail | Gmail SMTP (Supabase Auth) | Same |
| Google sign-in, passkeys | "Google if you choose it" | Google on; passkeys on in Production | Both listed |
| Flat proof file | Kept "until decided, max 7 days" | Deleted on the admin's decision, or 30 days after upload; unfinished uploads after 1 day. The typed flat number stays on the request record until the account is deleted | Code behaviour |
| What hosts see | "Tower, never flat" | Hosts never see flats. They **do** see the parent's full phone number on their roster and in the Excel export | Said plainly |
| Discounts | Shown on that parent's dues | Same; the parent sees their own discount | Same |
| Host UPI ID | Not mentioned | Shown to parents linked to that host's students, and sent in the host's WhatsApp fee reminder | Added |
| Fee records | Deleted 30 days after host closure | No end date. After the child purge, fee rows stay with the names removed | Code behaviour (gap → LAWYER-CHECKS) |
| Child purge | "90 days after last enrolment" | Per child, per business, 90 days after they left | Code behaviour |
| "Remove us from this class" | Removes the child | Marks the child as left; the 90-day purge removes the record | Code behaviour |
| Host phone number | Shown on request | `page_contact` gives the host's number to **any signed-in account** that taps WhatsApp | Said plainly in §5 (and LAWYER-CHECKS) |
| PostHog | "Without names or phone numbers" | No names or phones. But `ip: false` in our setup does not stop PostHog storing the IP, and the page title (which can hold a page name) is in `$pageview` | Says PostHog sees the IP and the page name. **Action for Aditya:** turn on "Discard client IP data" in PostHog |
| Sentry | "Strips personal data" | `sendDefaultPii: false`; tap, typing and console breadcrumbs dropped; messages and extra data scrubbed; request and user removed. Page-address (navigation) breadcrumbs remain. Only active when a DSN is set | "When we switch it on. Set up to remove personal data from reports" |
| Admin log | Not mentioned | `audit_log` is kept for the life of the service, includes user and system rows. Marking paid is **not** in the log | Kept for the life of the service |
| Grievances | Not mentioned | No retention period. `resolve_due` is stored but not shown to the person | No period promised (LAWYER-CHECKS) |
| Alerts consent | "We'll send alerts" | The choice is stored, but nothing is sent yet (push is S8) | "Nothing is sent yet" |
| UPI payment note | Batch and month | Batch, month **and the child's first name** | Added |
| Parent data source | Typed by the host | Typed by the host or picked from the phone's contacts (Contact Picker) | Both |
| Admin flat approval | Not mentioned | The approval WhatsApp message the admin sends from his own WhatsApp includes the flat number | Covered by the admin row in "who sees what" and the WhatsApp paragraph |
| Backups | Not mentioned | Nightly encrypted backup in GitHub Actions, kept 30 days (S7c P2) | Deleted data can remain in a backup for up to 30 days |
| Data rights | Buttons in Profile | No buttons yet. Requests by email/WhatsApp, done by hand within 15 days | Code behaviour |

## Wording rules applied
- No "verified", "safe", "certified", "trusted", "approved". One sentence says Aangan does not check or certify hosts (a unit test enforces this).
- No "Settings → …" paths. Paths match the app: "Profile → Help and complaints → …".
- Clocks: acknowledge in 24 h, resolve in 15 days, remove unlawful content in 72 h, first response on child safety in 6 h. 112 and 1098 kept.
- Every `[LAWYER CHECK]` moved to `LAWYER-CHECKS.md`. None appear on a page (a unit test checks this).

## When this version takes effect
`LEGAL_EFFECTIVE_FROM` is `2026-12-11`. If S7c merges on another day, Claude updates it in the merge commit, so the page date is the day the text went live.

## 17 Dec 2026 (S11b) · Alerts paragraph corrected
Privacy §2 "Alerts" said "Aangan does not send any alerts yet", false since S8 (Dec 2026). It now lists the alerts the code sends (`system_push_attendance`, `_message`, `_notice`, `_trial`, `_follow` and the test alert). Nothing else changed: consent wording, consent screen, terms and contact are the same; version stays `pilot-1`; `LEGAL_EFFECTIVE_FROM` unchanged; no re-consent. Lawyer item 26.

## 17 Dec 2026 (S11b) · Job / order log line
Privacy §2 and the retention table each gain one line for the job / order log of service and made-at-home hosts (first name, tower, optional flat, items, date, Done / Paid; deleted 180 days after the date). Same rule as the S11a food order log: version stays `pilot-1`, no re-consent, lawyer item 27.
