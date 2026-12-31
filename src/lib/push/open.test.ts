import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import { ALERT_VIEW, alertWay, isAlertScreen } from "./open";
import { trialAlert } from "./texts";

describe("R5b · a tapped alert opens its own screen, whichever view was used last", () => {
  it("the three screens that belong to one view go through /open; everything else opens as it is", () => {
    expect(alertWay("/host/trials")).toBe("/open?to=/host/trials");
    expect(alertWay("/host/today")).toBe("/open?to=/host/today");
    expect(alertWay("/activities")).toBe("/open?to=/activities");
    for (const same of ["/activities/0b9c", "/p/abc123", "/admin", "/profile/alerts", "/"]) expect(alertWay(same)).toBe(same);
  });
  it("never another site", () => {
    for (const bad of ["//evil.example", "https://evil.example", "javascript:alert(1)", ""]) expect(alertWay(bad)).toBe("/");
    for (const bad of ["//evil.example", "/host", "toString", "__proto__", null, undefined]) expect(isAlertScreen(bad)).toBe(false);
  });
  it("covers what the server really sends for a trial", () => {
    const url = (kind: "new" | "accepted" | "declined") => trialAlert(en.push, { trial: "t", kind, className: "Kathak", host: "Priya", when: "Thu" }).url;
    for (const kind of ["new", "accepted", "declined"] as const) expect(Object.keys(ALERT_VIEW)).toContain(url(kind));
  });
});
