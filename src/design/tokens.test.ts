import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { categories, colors, contrastPairs } from "./tokens";

function luminance(hex: string): number {
  const v = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(v.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("colour contrast (WCAG AA 4.5:1, for Gurugram sun and cheap screens)", () => {
  it.each(contrastPairs)("%s on %s — %s", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("CSS tokens match src/design/tokens.ts", () => {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  const theme = css.slice(css.indexOf("@theme"), css.indexOf(".dark {"));
  const cssVar = (name: string) => theme.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toUpperCase();

  it.each(Object.entries(colors))("--color-%s", (name, hex) => {
    expect(cssVar(name)).toBe(hex.toUpperCase());
  });

  it.each(Object.entries(categories))("category %s tint/ink", (key, c) => {
    expect(cssVar(`cat-${key}-tint`)).toBe(c.tint.toUpperCase());
    expect(cssVar(`cat-${key}-ink`)).toBe(c.ink.toUpperCase());
  });

  it("only the 8/14/24/pill radius scale exists", () => {
    const radii = [...theme.matchAll(/--radius-([a-z]+):\s*([^;]+);/g)].map((m) => `${m[1]}=${m[2]}`);
    expect(radii).toEqual(["chip=8px", "card=14px", "sheet=24px", "pill=999px"]);
  });
});
