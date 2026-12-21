# Handoff · S-IA build (host More + More tools) · 22 Dec 2026

## Active context
A host's **More** tab now opens its own short, grouped screen, `/host/more`. All her optional tools sit behind one
**More tools** screen, `/host/more/tools`. Today, Mark attendance and the resident Profile got no bigger: Profile shrank
from 163.1 to 162.6 KB. The new `host_tool` table is ready for S13b–S13g. It is empty and no screen writes it until a
segment adds its group to `TOOL_GROUPS_LIVE` (`src/lib/host/features.ts`).

## Decisions made
- Q1–Q7 defaults (Aditya, "Go with defaults", 21 Dec 2026):
  - **Q1** new groups hidden until built
  - **Q2** `host_tool` holds on/off only; `host_offer` comes with S13c
  - **Q3** admin nav grouped now, existing 14 links
  - **Q4** one `more_row_tap` event, row id only
  - **Q5** Hindi from plan B.11
  - **Q6** no class page → no More tools row; the screen sends them back to More
  - **Q7** Download my data gets one "Tool switches" sheet: today's 3 switches + `host_tool`
- `host_tool` is **per person**, like `profile_feature`, not per page.
  - Writes go only through `host_tool_set()`, and only for someone who owns a page.
  - Admin can read but not write.
- `/host/more` is **host view only**: in resident view it sends you to `/profile`. This keeps Back after "Switch to
  resident view" landing on Profile with the resident bar (S9b-3).
- Profile's sub-screens (Settings, Edit profile, Download my data…): in host view the back arrow goes to `/host/more`;
  everyone else still goes back to `/profile` (`BackToAccount`).
- The host bar lights **More** on `/host/more*` and `/profile/*`. `/profile` itself is no longer "more".
- The Host Agreement screen's back arrow stays on `/profile`. `/host/more` sits under the host layout, which would send
  a host who hasn't ticked the agreement straight back to the agreement screen.
- Text change, approved in the brief: `draft.profile` "Profile and settings" → "More". The English baseline file was
  updated for that one key.

## Open threads
- 22 Dec 00:00 UTC nightly Database backup: see STATE. If it's red, it is fix #1 next segment.
- Hindi labels (plan B.11) are checked at Aditya's phone test (1–2 Jan).
- `hostMore.groupFamilies` is in en/hi but unused until S13b / S13d1 add a row to that group.

## Key artifacts
- Database: `supabase/migrations/20261231100000_s_ia_host_tool.sql`, `supabase/tests/database/s_ia_host_tool.test.sql`.
- Screens: `src/app/host/more/page.tsx`, `src/app/host/more/tools/{page,AdvancedCard}.tsx`,
  `src/app/host/more/MoreTapTracker.tsx`.
- Shared parts: `src/components/aangan/AccountGroups.tsx`, `BackToAccount.tsx`, `src/lib/host/features.ts`
  (`TOOL_GROUPS`, `TOOL_GROUPS_LIVE`, `toolsOn`).
- Tests: `tests/e2e/s-ia-more.spec.ts`.
- Screenshots: `docs/plans/s-ia-shots/`.

## How a later segment turns on a group (e.g. S13b Levels & badges)
1. Add the key to `TOOL_GROUPS_LIVE`.
2. Add its switch to More tools. Save with `host_tool_set` through a server action, the same way as `setFeature`.
3. Read it as `features.tools.levels_badges`.
4. Add its rows to `/host/more` (Families & events renders once it has a row).
5. Add en + hi strings from plan B.11.

## Lines for Aditya's project files (not in the repo)
- **BUILD-SUMMARY §4.5:** "Host More screen + More tools: **V1.0** (S-IA build, 22 Dec 2026). More tab → own grouped
  screen (Your business · Grow · Families & events · Help & account; basic host 16 rows, was 20 on Profile). Optional
  tools behind one More tools screen, one switch per group. New tool groups appear as their segments ship (S13b–S13g)."
- **Phone-test checklist (steps 100–105, run 1–2 Jan):**
  - 100 · iPhone, host view: tap **More** → a grouped screen with 4 group headings or fewer; **Sign out** is last.
  - 101 · More › **More tools** → 3 switches. Turn **Discounts** on → open a student → the discount part shows. Turn
    it off → it's gone.
  - 102 · If Today shows **"Want more tools?"**, tap it → More tools opens.
  - 103 · Your page → the **More** link at the bottom → the More screen opens.
  - 104 · More → **Switch to resident view** → Profile shows no How it's going / Tips / Advanced / Your page card.
  - 105 · Same screens in हिं and with **Bigger text** on the narrowest phone: nothing cut off, no sideways scroll.

## Next step
Next segment, Step 0: record this merge, `main`'s run and the nightly backup. Then S13b (Levels, badges, CRM,
campaigns), only when Aditya asks.
