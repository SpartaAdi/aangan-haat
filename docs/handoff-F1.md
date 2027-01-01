# Handoff · F1 · Fable reviews every screen, then designs the next Aangan Haat · 1 Jan 2027

**Status: DONE up to the one stop. Waiting for Aditya's answers.** Documents and a prototype only. Nothing in `src/`, `supabase/` or `messages/` changed. Branch `claude/sharp-davinci-71dwgg`, draft PR (documents only, no auto-merge).

## What exists
Everything is in `docs/plans/fable/`.

| File | What it is |
|---|---|
| `FIRST-LOOK.md` | Raw notes and my own verdict, committed (`6eb0423`) before I read the old plan; then where I changed my mind |
| `REVIEW.md` | Today's app, worst first: a five-minute page with ten points, then a row for every screen with KEEP / IMPROVE / REDESIGN / MERGE / REMOVE |
| `PLAN.md` | The design "Signboard": idea, four directions, structure, look, every screen tagged, taps, sizes S / M / L, challenged decisions, waiting ideas, the case against |
| `FEATURES.md` | Six "better" and four "new" ideas, each with when, cost in simplicity, effort, privacy and advice; weaker ones in a line each |
| `prototype.html` | One file, sample data. Built by `python3 docs/plans/fable/source/build.py` from `source/` (`proto.css`, `1-core.js` … `4-setup.js`, `5-hi.js`, `today/*.jpg`) |
| `shots/` | Before-and-after pictures and the three directions not chosen |

**Private link to the prototype** (a Claude artifact, visible to Aditya only): `https://claude.ai/artifact/RWicpESAKj6gE1rCS2QQJp`. Not on the live site. To update it after a change: build, then publish the file again to the same artifact.

## The design in four lines
- Every home business gets a signboard painted from what the host typed: kind's colour, emblem, name, "by Priya · Tower A3". It is the top of the page from a link, the share picture, the Home square, the poster. "No photo yet" goes.
- Structure stays: four host tabs, three neighbour tabs, three big actions, UPI or Cash, tools Off at the start.
- **S** = repairs inside today's look (2 runs: S1 Front door and Home, S2 Order and done). **M** = S plus the sign everywhere (1 more run: M1). **L** = M plus Home shelves, set-up in three screens, My page edited in place, one Today for a host who is a parent, Orders with paid on the row (3 more runs).
- **Advice: S first, then M1; L's parts only after neighbours have used the app. 7/10.**

## How the prototype was tested
By a script that taps (`proto.mjs`, on this machine only, not in the repo): the six tasks of `TRY-IT.md`, set-up of a new host to "Sent for checking", finding a student, a tool switched on, a trial without a child on file, a food order sheet, every still screen, the "new ideas". 71 screens per run, each checked for sideways scroll, anything outside the screen, and tap targets under 44 px.
- English 390 px · **Hindi, Bigger text, 320 px** · very full data, Bigger text, 320 px · long names, Hindi · computer width: **0 script errors, 0 failed steps, 0 layout findings, 0 English words left in Hindi** in the last runs.
- With nothing in it: the screens that can exist are right (empty Today, Students, Fees, Home, My classes); the steps that need data can't run, as expected.
- Looked at by eye: about 120 of the screenshots, in contact sheets.
- **Not tested:** a real phone · Safari's engine · a screen reader · the link inside the Claude app (this machine can't open claude.ai) · the Hindi by a native reader (fixed sentences are copied from `messages/hi.json`; the rest is my wording).

## What a fresh session does next
1. Read Aditya's answers. Write them, with the date and word for word, into `PLAN.md` › "Aditya's answers".
2. Update this file and `docs/STATE.md`. Mark the PR ready, merge it on green with a merge commit. Documents only.
3. End. **Do not start building.** The first build run, if he says so, is S1 (PLAN.md part 7), in its own session, with its own questions.

## Open, for whoever builds
- Sizes and test counts in PLAN.md part 7 are estimates. Each run measures before and after (`node scripts/perf/bundle-report.mjs`).
- Home has no room today (161.0 of 161 KB). S1 must first move the quick-filter row into the on-tap sheet.
- L2 (set-up) needs one reading by the lawyer: "saved privately before Host states are answered".
- The test phone numbers with a fixed code (`docs/PRE-LAUNCH-AUDIT.md`, D.11) are a launch blocker that no design run fixes.

## This machine (nothing of it is in the repo)
Local Supabase in Docker, the app built and served on port 3100, the invented society of `supabase/try-it.sql`. The database *aangan-preview*, its "Try it · fresh start" button and `TRY-IT.md` were not touched.
