import { describe, expect, it } from "vitest";
import { traceJson } from "./trace-json";

const trace = (n: number) => ({ db: 1, waves: 1, dbMs: n, nth: n, instanceAgeMs: n, calls: [{ name: "rpc/feed_live", start: n, ms: n, status: 200 }] });

describe("the perf block's text", () => {
  it("reads back as exactly the same numbers", () => {
    for (const n of [0, 7, 50, 999, 1000, 1001, 1507, 9999, 15070, 231507, 839_999, 840_000, 999_999, 1_507_150]) expect(JSON.parse(traceJson(trace(n)))).toEqual(trace(n));
  });

  it("never holds four digits side by side, up to a server that is 16 minutes old (a test run stops after 14)", () => {
    for (let n = 0; n < 1_000_000; n += n < 20_000 ? 1 : 97) expect(/\d{4}/.test(traceJson(trace(n))), String(n)).toBe(false);
    expect(traceJson(trace(231_507))).not.toContain("1507"); // CI run 429
  });

  it("hides nothing: a flat number inside a text still stands there, and a tag can't end the block", () => {
    expect(traceJson({ name: "A3-1507" })).toContain("1507");
    expect(traceJson({ name: '":1507,' })).toContain("1507");
    expect(traceJson({ name: "</script>" })).toBe('{"name":"\\u003c/script>"}');
  });
});
