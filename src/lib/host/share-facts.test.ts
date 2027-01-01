import { describe, expect, it } from "vitest";
import type { PublicBatch } from "./public";
import { readFileSync } from "node:fs";
import { SHARE_LOOK, shareFacts, shareKey, shareKind } from "./share-facts";

const b = (x: Partial<PublicBatch>): PublicBatch => ({ name: "Beginners", days: [1, 3, 5], start: "16:30", end: "17:30", age_band: "5-7", fee: 1500, cycle: "monthly", seats_left: 3, full: false, ...x });
const page = (batches: PublicBatch[], category = "dance") => ({ batches, category, audience: [] as never[], updated_at: "2026-12-24T10:00:00Z" });

describe("the share picture's facts (R1)", () => {
  it("one batch: ages, days, price", () => {
    expect(shareFacts(page([b({})]))).toEqual({ kind: null, who: "Ages 5–7", days: "Mon, Wed, Fri", price: "₹1,500 per month" });
  });
  it("different fees: the lowest, and it says From", () => {
    expect(shareFacts(page([b({}), b({ fee: 1200, days: [6], age_band: "adults" })]))).toEqual({ kind: null, who: "Ages 5–7 · Adults", days: "Mon, Wed, Fri, Sat", price: "From ₹1,200 per month" });
  });
  it("free, and only partly free, are not the same", () => {
    expect(shareFacts(page([b({ fee: 0 })])).price).toBe("Free");
    expect(shareFacts(page([b({ fee: 0 }), b({})])).price).toBe("Some classes are free");
  });
  it("no batches (food, services, not yet): the kind of thing it is; “Other” says nothing", () => {
    expect(shareFacts(page([], "tailoring"))).toEqual({ kind: "Tailoring & alterations", who: null, days: null, price: null });
    expect(shareFacts(page([], "other")).kind).toBeNull();
  });
  it("a new fee is a new picture; the same facts are the same picture", () => {
    expect(shareKey(page([b({})]))).toBe(shareKey(page([b({})])));
    expect(shareKey(page([b({})]))).not.toBe(shareKey(page([b({ fee: 1600 })])));
  });
  it("F2: the picture's look is part of its address, so links already shared ask for the new picture", () => {
    expect(SHARE_LOOK).toBeGreaterThanOrEqual(2);
    // The key before F2 was made without the look: the same page must not give that key again.
    const p = page([b({})]);
    const old = JSON.stringify([p.updated_at, p.audience, ...p.batches.map((x) => [x.fee, x.cycle, x.days, x.age_band])]);
    expect(shareKey(p)).not.toBe(shareKey({ ...p, updated_at: old }));
    expect(shareKey(p)).toMatch(/^[a-z0-9]+$/);
  });
  it("F2: the kind on the sign: the category's name, or her own word for “Other”", () => {
    expect(shareKind({ category: "dance", category_other: null })).toBe("Dance");
    expect(shareKind({ category: "other", category_other: " Pottery " })).toBe("Pottery");
    expect(shareKind({ category: "other", category_other: null })).toBeNull();
  });
  it("F2: the picture is painted only from the public page: no flat, phone, child or address is ever read", () => {
    const src = readFileSync("src/app/og/p/[code]/route.tsx", "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(src).toContain("loadPublicPage(code)");
    expect(src).not.toMatch(/flat|mobile|phone|whatsapp|child|student|email|createAdmin|serviceClient|\.rpc\(|createClient|serverClient/i);
  });
});
