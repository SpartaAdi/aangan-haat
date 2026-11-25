/**
 * Design tokens — DESIGN.md §2. Single source of truth for JS.
 * The same values live as CSS variables in src/app/globals.css;
 * src/design/tokens.test.ts fails if the two drift apart or a pair drops below WCAG AA.
 */

export const colors = {
  bg: "#FFF9F1",
  surface: "#FFFFFF",
  ink: "#1E1A2B",
  "ink-2": "#55506A",
  "ink-3": "#6E6985",
  brand: "#5B2EE0",
  "brand-press": "#4A22C4",
  "brand-tint": "#EFE9FF",
  marigold: "#FFB020",
  success: "#16834A",
  warn: "#B45309",
  danger: "#C0262D",
  whatsapp: "#13804A",
  "chip-neutral": "#F1EFF5",
} as const;

/** Hairline divider — rgba, so kept out of the hex map. */
export const line = "rgba(30,26,43,0.08)";

/** Dark-mode values are defined now and ship in V1.1 (DESIGN.md §2). */
export const darkColors = {
  bg: "#15121F",
  surface: "#1E1A2B",
  ink: "#F6F3FF",
  "ink-2": "#CFC9E3",
  "ink-3": "#A9A3C0",
  brand: "#9C7BFF",
  "brand-press": "#B39BFF",
  "brand-tint": "#2C2347",
  marigold: "#FFB020",
  success: "#4CC283",
  warn: "#F0A44B",
  danger: "#FF6B6B",
  whatsapp: "#2FB36B",
  "chip-neutral": "#2A2538",
} as const;

export type CategoryKey = "learn" | "food" | "services" | "made" | "events";

export const categories: Record<CategoryKey, { tint: string; ink: string; icon: string }> = {
  learn: { tint: "#EFE9FF", ink: "#4A22C4", icon: "palette" },
  food: { tint: "#FFF0D4", ink: "#9A4A00", icon: "cooking-pot" },
  services: { tint: "#DDF5EE", ink: "#0B6B5C", icon: "scissors" },
  made: { tint: "#FFE3EC", ink: "#A61E57", icon: "gift" },
  events: { tint: "#E1F0FF", ink: "#1D5FA8", icon: "party-popper" },
};

/** Only these radii exist (DESIGN.md §2): chips/inputs · cards · sheets · pills. */
export const radius = { chip: 8, card: 14, sheet: 24, pill: 999 } as const;

/** px / line-height / weight. Rendered in rem so "Bigger text" (S2) can scale the root. */
export const type = {
  display: { size: 32, line: 38, weight: 800 },
  h1: { size: 26, line: 32, weight: 700 },
  h2: { size: 20, line: 26, weight: 700 },
  body: { size: 16, line: 24, weight: 400 },
  "body-strong": { size: 16, line: 24, weight: 600 },
  small: { size: 14, line: 20, weight: 500 },
  micro: { size: 12, line: 16, weight: 600 },
} as const;

/** Text/background pairs that must meet WCAG AA (4.5:1) — checked in tests. */
export const contrastPairs: Array<[fg: string, bg: string, label: string]> = [
  [colors.ink, colors.bg, "ink on bg"],
  [colors["ink-2"], colors.surface, "ink-2 on surface"],
  [colors["ink-2"], colors.bg, "ink-2 on bg"],
  [colors["ink-3"], colors.surface, "ink-3 on surface"],
  [colors["ink-3"], colors.bg, "ink-3 on bg"],
  [colors.surface, colors.brand, "white on brand"],
  [colors.surface, colors["brand-press"], "white on brand-press"],
  [colors.brand, colors["brand-tint"], "brand on brand-tint"],
  [colors.ink, colors.marigold, "ink on marigold"],
  [colors.surface, colors.success, "white on success"],
  [colors.surface, colors.warn, "white on warn"],
  [colors.surface, colors.danger, "white on danger"],
  [colors.success, colors.surface, "success on surface"],
  [colors.warn, colors.surface, "warn on surface"],
  [colors.danger, colors.surface, "danger on surface"],
  [colors.surface, colors.whatsapp, "white on whatsapp"],
  [colors["ink-2"], colors["chip-neutral"], "ink-2 on chip-neutral"],
  ...Object.entries(categories).map(
    ([k, c]) => [c.ink, c.tint, `${k} ink on tint`] as [string, string, string],
  ),
];
