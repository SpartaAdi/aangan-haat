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
