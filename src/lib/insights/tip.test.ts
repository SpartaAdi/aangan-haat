import { describe, expect, it } from "vitest";
import type { Tip } from "./load";
import { tipForToday } from "./tip";

const tip = (slug: string) => ({ slug, title: slug, body: "" }) as Tip;
const three = [tip("a"), tip("mark-same-day"), tip("b")];

describe("which published tip stands on a quiet Today", () => {
  it("none published: none", () => {
    expect(tipForToday([], "2026-12-29", true)).toBeNull();
    expect(tipForToday([tip("mark-same-day")], "2026-12-29", false)).toBeNull();
  });
  it("the same one for 15 days, then the next, and round again", () => {
    const day = (n: number) => new Date(Date.parse("2026-12-29T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
    const seen = Array.from({ length: 60 }, (_, i) => tipForToday(three, day(i), true)!.slug);
    const runs = seen.reduce<{ slug: string; n: number }[]>((r, slug) => (r.at(-1)?.slug === slug ? ((r.at(-1)!.n += 1), r) : [...r, { slug, n: 1 }]), []);
    expect(runs.slice(1, -1).every((r) => r.n === 15)).toBe(true);
    expect(new Set(runs.slice(0, 3).map((r) => r.slug)).size).toBe(3);
  });
  it("a kitchen never gets the tip about attendance", () => {
    for (let d = 1; d <= 28; d++) expect(tipForToday(three, `2027-02-${String(d).padStart(2, "0")}`, false)!.slug).not.toBe("mark-same-day");
  });
});
