# Handoff · F1 · Fable reviews every screen, then designs the next Aangan Haat · started 1 Jan 2027

**Status: IN PROGRESS.** Documents and a prototype only. Nothing in `src/`, `supabase/` or `messages/` may change. Branch `claude/sharp-davinci-71dwgg`.

## Done so far
- All 143 screens seen in the running app on this machine (normal data at 390 px, the computer layout at 1280 px, very full data in Hindi with Bigger text at 320 px). The six tasks of `TRY-IT.md` and a new host's set-up done by tapping.
- `docs/plans/fable/FIRST-LOOK.md`: my own verdict, committed (`6eb0423`) before I opened the old plan, `DESIGN.md`, the R5b doubts or `aangan-ui`; then "where I changed my mind".

## The design I chose (so a fresh session can go on)
**Direction "Signboard" (नाम-पट्टी).** Every home business gets a painted signboard: its kind's colour, a small hand-drawn sign for what it does (anklet bells, a tiffin, scissors, a candle), its name in large letters, "by Priya · Tower A3". The sign is made from what the host already typed. It is the top of the page a WhatsApp link opens, the picture WhatsApp shows for the link, the card on Home, the poster and the first thing a new host sees in set-up. Photos of the space sit under it when there are any. The words "No photo yet" go.
- Structure stays: four host tabs, three neighbour tabs, three big actions, UPI or Cash, tools Off at the start.
- Other directions explored and not chosen: "Thread" (the app as a WhatsApp-like conversation), "Register" (a paper diary, one day per page), "One door" (one bar for everybody).
- Sizes: **S** = repairs inside today's look (front door, Home under Bigger text, lists grouped by batch, a clear "done", Message opens on choices). **M** = S plus the Signboard look everywhere on today's structure. **L** = M plus: Home in shelves by kind, My page as the page itself, set-up in a new order (sign on screen 2, saved after screen 3, the rest as a list), one Today for a host who is also a parent. **My advice: M, built S first.**
- Feature ideas (separate, each can be refused): receipt on WhatsApp after Paid · "Tap to add" link inside a WhatsApp order · a kitchen says "Cooking today, order by 6 PM" · share cards made from the sign (replaces "Create with AI") · the six switched-off features leave the launch app for good until a host asks.

## Still to do, in order
1. `docs/plans/fable/prototype.html` (sources in `docs/plans/fable/source/`, built by `build.py`), tested by tapping at 320 px, Hindi, Bigger text, long names, empty and overfull.
2. `REVIEW.md`, `PLAN.md`, `FEATURES.md` in `docs/plans/fable/`.
3. A private link to the prototype (an artifact), a draft PR (documents only, no auto-merge), the one-page report with at most five questions. Then stop.
4. After Aditya's answers: write them into `PLAN.md` with the date, merge the PR on green, end. No building.

## This machine (nothing of it is in the repo)
Local Supabase in Docker, the app built and served on port 3100, the invented society of `supabase/try-it.sql`. The database *aangan-preview*, its "Try it · fresh start" button and `TRY-IT.md` were not touched.
