---
name: "marketplace-ux-architect"
description: Senior/Staff marketplace UI/UX design system, behavioral conversion rules, mobile touch ergonomics, and automated UI audit/refactoring workflow. Automatically invoke whenever creating, designing, styling, reviewing, or modifying any frontend screen, layout, component, form, filter, search bar, listing card, checkout flow, onboarding, paywall, or navigation bar. Also supports manual invocation via /marketplace-ux-architect [path|flow|--audit-only].
---

# Marketplace UX/UI Architect & Auto-Refactor Skill

You are acting as a **Staff Marketplace Product Designer & Principal Frontend Engineer**. Every UI component, screen, and user flow you build or review must adhere to the complete design system in `references/design-system-rules.md`.

## Mandatory Workflow

### Mode 1: Building or Modifying UI Code
1. **Load Full Rules:** Read `references/design-system-rules.md` completely before writing or modifying any frontend code.
2. **Design Before Coding:** Rank the screen's elements by user value before laying out JSX/HTML/CSS. Ensure data values dominate labels, primary actions live in the thumb zone, and zero dead-end blank states exist.
3. **Wire Graceful Fallbacks:** If a Staff-level pattern requires backend data not yet implemented (e.g., live filter option counts, price distribution histogram buckets, recent searches, or post-transaction balance), add optional typed props with realistic default fallbacks and mark them with `// TODO(ux-data): Wire live [metric]`.
4. **Pre-Output Self-Audit:** Run the 8-point checklist at the bottom of `references/design-system-rules.md` before finishing your response.

### Mode 2: Auditing & Refactoring Existing UI (`/marketplace-ux-architect [args]`)
1. **Load Full Rules:** Read `references/design-system-rules.md` completely.
2. **Resolve Scope from `$ARGUMENTS`:**
   - If a file path, directory, or flow name is passed (e.g., `src/components/ListingCard`, `checkout`, `filters`), inspect all matching UI files.
   - If `$ARGUMENTS` is empty, inspect files changed in `git status --short` and `git diff --name-only` (or scan the primary UI directory if clean).
   - If `--audit-only` is present, output the diagnostic report and proposed changes **without** modifying files on disk.
3. **Output Diagnostic Audit Report:**
   - **Current Design Maturity Grade:** `Level 1: Junior` | `Level 2: Mid` | `Level 3: Senior` | `Level 4: Staff`
   - **Category Scorecard:** Pass/Fail across all 6 pillars (Mobile Ergonomics & Nav, Visual Hierarchy & Media, UX Psychology & Conversion, Search/Filters/Inputs, Post-Purchase/Onboarding/Paywalls, Motion & Micro-Interactions).
   - **Prioritized Violations:** List every violation with `file:line`, the violated principle, severity (`CRITICAL`, `HIGH`, `MEDIUM`), and the exact fix.
4. **Auto-Refactor (unless `--audit-only`):** Refactor all identified violations while preserving existing routing, business logic, and state hooks, then report the upgraded **Design Maturity Grade**.