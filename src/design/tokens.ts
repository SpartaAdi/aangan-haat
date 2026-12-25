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
  "ink-3": "#55506A",
  line: "#EADFD3",
  field: "#8D86A0",
  brand: "#5B2EE0",
  "brand-press": "#4A22C4",
  "brand-tint": "#F0EBFF",
  lead: "#43209F",
  "lead-sub": "#DDD3FF",
  "lead-ink": "#3A1A9E",
  marigold: "#FFB020",
  wait: "#FFF0D2",
  warn: "#7A3B00",
  "warn-ink": "#7A3B00",
  success: "#0F6E3C",
  "success-ink": "#0F6E3C",
  "success-tint": "#E1F4E8",
  danger: "#A81F27",
  "danger-tint": "#FDE8E8",
  whatsapp: "#13804A",
  "whatsapp-tint": "#E3F4EA",
  "chip-neutral": "#EADFD3",
  sand: "#F5EEE6",
} as const;

/** The edge of a card and the rule between rows. */
export const line = colors.line;

/** Dark-mode values are defined now and ship in V1.1 (DESIGN.md §2). */
export const darkColors = {
  bg: "#15121F",
  surface: "#1E1A2B",
  ink: "#F6F3FF",
  "ink-2": "#CFC9E3",
  "ink-3": "#CFC9E3",
  brand: "#9C7BFF",
  "brand-press": "#B39BFF",
  "brand-tint": "#2C2347",
  marigold: "#FFB020",
  success: "#4CC283",
  warn: "#F0A44B",
  danger: "#FF6B6B",
  whatsapp: "#2FB36B",
  "chip-neutral": "#3A3450",
} as const;

export type CategoryKey = "learn" | "food" | "services" | "made" | "events";

export const categories: Record<CategoryKey, { tint: string; ink: string; icon: string }> = {
  learn: { tint: "#F0EBFF", ink: "#4A22C4", icon: "palette" },
  food: { tint: "#FFF0D4", ink: "#9A4A00", icon: "cooking-pot" },
  services: { tint: "#DDF5EE", ink: "#0B6B5C", icon: "scissors" },
  made: { tint: "#FFE3EC", ink: "#A61E57", icon: "gift" },
  events: { tint: "#E1F0FF", ink: "#1D5FA8", icon: "party-popper" },
};

/** Only these radii exist (DESIGN.md §2): chips/inputs · cards · sheets · pills. */
export const radius = { chip: 8, card: 14, sheet: 24, pill: 999 } as const;

/** px / line-height / weight. Rendered in rem so "Bigger text" (S2) can scale the root. */
export const type = {
  display: { size: 26, line: 31, weight: 700 },
  h1: { size: 21, line: 26, weight: 700 },
  h2: { size: 18, line: 23, weight: 700 },
  body: { size: 17, line: 24, weight: 400 },
  "body-strong": { size: 17, line: 24, weight: 600 },
  small: { size: 15, line: 21, weight: 500 },
  micro: { size: 13, line: 17, weight: 600 },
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
  [colors["ink-2"], colors["chip-neutral"], "ink-2 on chip-neutral (also a switched-off button)"],
  [colors["ink-2"], colors.sand, "ink-2 on sand"],
  [colors["ink-2"], colors["brand-tint"], "ink-2 on brand-tint"],
  [colors["warn-ink"], colors.wait, "warn-ink on wait"],
  [colors["ink-2"], colors.wait, "ink-2 on wait"],
  [colors["success-ink"], colors["success-tint"], "success-ink on success-tint"],
  [colors.danger, colors["danger-tint"], "danger on danger-tint"],
  [colors.ink, colors["whatsapp-tint"], "ink on whatsapp-tint"],
  [colors.surface, colors.lead, "white on lead"],
  [colors["lead-sub"], colors.lead, "lead-sub on lead"],
  [colors["lead-ink"], colors.surface, "lead-ink on white"],
  ...Object.entries(categories).map(
    ([k, c]) => [c.ink, c.tint, `${k} ink on tint`] as [string, string, string],
  ),
];
