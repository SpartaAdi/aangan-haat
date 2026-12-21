# S12c · Post-S12b fixes — screen plan (½ page)

No redesign, no new screen. Paid cost: **₹0** (no new service, no new plan; `CSP_ENFORCE` is a free Vercel env var).

| Screen | EXISTS (S12a/S12b) | WEAKER (what we give up) | NEW (S12c) |
|---|---|---|---|
| `/report/[code]` result | Sent / sent + paused / already / limit (5 a day) / not signed in | A reporter on hold sees "Thanks, we'll check within 6 hours" without the "we paused it" line, so they can't tell the page is still live (by design; they are never told about the hold) | `limit_child` result: "You've sent 2 child-safety reports today. We're checking them." + **"If a child is in danger right now, call 112."** + link to the Grievance Officer (`/contact`). `sentChild` result for an unpaused child-safety report. EN + HI |
| `/admin/reports` | List with reason, page, 6-hour clock, Resume / Keep paused / Unpublish / No action; "Not paused" line for the page hold | Two "Not paused" lines are shorter so the admin bundle stays the same size ("page had 2 no-finding pauses in 30 days") | Red line per report: **"Not paused: reporter had 2 no-finding reports in 30 days."** (`reporter_hold`) or the page-hold line; red **Overdue** chip once `respond_by` has passed and the report is still open. Existing tokens only |
| `/admin` home | Child-safety lines with the 6-hour clock | — | Same "Not paused" wording on child-safety lines that didn't pause |
| Host screens | "Paused while we check a report" | — | Unchanged (never who, never the reason text) |
| Every page (header) | CSP Report-Only | — | `CSP_ENFORCE=1` switches to blocking (still reports). Off in Production until the gate in `docs/LAUNCH-CLEANUP.md` §7 |
| Ideas › food card | Disclaimer "Food pages need an FSSAI number." | — | Test only (S9-17 expected an old line) |
