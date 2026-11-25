import { describe, expect, it } from "vitest";
import { duration, transitions } from "./presets";

describe("motion presets (aangan-ui §6)", () => {
  it("nothing runs longer than 400ms", () => {
    for (const [name, ms] of Object.entries(duration)) expect(ms, name).toBeLessThanOrEqual(400);
  });
  it("exits are shorter than entries", () => {
    expect(duration.sheetOut).toBeLessThan(duration.sheetIn);
    expect(transitions.pageExit.duration).toBeLessThan(transitions.pageEnter.duration);
  });
  it("press is 120ms (DESIGN.md)", () => expect(duration.press).toBe(120));
});
