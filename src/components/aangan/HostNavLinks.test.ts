import { describe, expect, it } from "vitest";
import { hostTabFor } from "./HostNavLinks";

// S10d: the bar no longer hides on any screen (only while the keyboard is open: e2e S10d-4), so S7d's
// "hides only on the five task screens" check went with the rule it tested.
describe("host bar (S7d)", () => {
  it("R2a: what Today opens lights Today; students, orders and jobs light the second tab; More and what only More opens light More", () => {
    for (const p of ["/host/today", "/host/today/extra", "/host/fees", "/host/fees/pause", "/host/attendance", "/host/attendance/b1/2026-12-11/tell", "/host/message", "/host/trials", "/host/food/payments", "/host/food/message", "/host/catalog/payments", "/host/catalog/share"]) {
      expect(hostTabFor(p), p).toBe("today");
    }
    for (const p of ["/host/students", "/host/batches/b1", "/host/batches/b1/time", "/host/batches/new", "/host/food/orders", "/host/food/orders/new", "/host/food/tiffin", "/host/catalog/jobs", "/host/catalog/jobs/new"]) {
      expect(hostTabFor(p), p).toBe("people");
    }
    for (const p of ["/host", "/host/pages", "/host/photos", "/host/bio", "/host/poster", "/host/publish", "/host/states", "/host/when", "/host/insights", "/host/food/menu", "/host/food/drop", "/host/catalog/item", "/host/catalog/away", "/host/trial", "/host/events"]) {
      expect(hostTabFor(p), p).toBe("page");
    }
    // S-IA build: More = /host/more (+ the account screens it opens); /profile is no longer "more".
    for (const p of ["/host/more", "/host/more/tools", "/host/tips", "/host/families", "/host/campaigns", "/host/events/clubhouse", "/profile/settings"]) {
      expect(hostTabFor(p), p).toBe("more");
    }
    expect(hostTabFor("/profile")).toBe(null);
    expect(hostTabFor("/hosting")).toBe(null);
    expect(hostTabFor("/")).toBe(null);
  });
});
