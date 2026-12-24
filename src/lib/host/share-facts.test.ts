import { describe, expect, it } from "vitest";
import type { PublicBatch } from "./public";
import { shareFacts, shareKey } from "./share-facts";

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
});
