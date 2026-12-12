import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SPEED_INSIGHTS_INLINE, speedInsightsEnabled } from "./speed";

type Vital = { type: string; url: string; route?: string };

/** Runs the inline script in a fake window and returns the beforeSend it registered. */
function beforeSend(): (e: Vital) => Vital | null {
  const win: { si?: (...a: unknown[]) => void; siq?: unknown[][] } = {};
  new Function("window", "URL", SPEED_INSIGHTS_INLINE)(win, URL);
  const entry = win.siq?.find((q) => q[0] === "beforeSend");
  return entry?.[1] as (e: Vital) => Vital | null;
}

/** Every page route under src/app with a [dynamic] segment, as a URL path pattern. */
function dynamicRoutes(dir = "src/app", base = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    const seg = name.startsWith("(") ? "" : `/${name}`;
    if (readdirSync(full).includes("page.tsx") && `${base}${seg}`.includes("[")) out.push(`${base}${seg}`);
    out.push(...dynamicRoutes(full, `${base}${seg}`));
  }
  return out;
}

describe("Speed Insights (S9c Part 0, on everywhere since S9d)", () => {
  it("runs only on Vercel, unless forced", () => {
    expect(speedInsightsEnabled({})).toBe(false);
    expect(speedInsightsEnabled({ VERCEL_ENV: "production" })).toBe(true);
    expect(speedInsightsEnabled({ VERCEL_ENV: "preview" })).toBe(true);
    expect(speedInsightsEnabled({ SPEED_INSIGHTS: "1" })).toBe(true);
    expect(speedInsightsEnabled({ VERCEL_ENV: "production", SPEED_INSIGHTS: "0" })).toBe(false);
  });
  it("sends the route pattern only: no query string, hash, ids or tokens", () => {
    const send = beforeSend();
    expect(send({ type: "vital", url: "https://a.app/search?q=dance#x" })).toEqual({ type: "vital", url: "https://a.app/search", route: "/search" });
    expect(send({ type: "vital", url: "https://a.app/?ask=priya+B2-102" })?.url).toBe("https://a.app/");
    expect(send({ type: "vital", url: "https://a.app/join/SECRET123" })?.url).toBe("https://a.app/join/[token]");
    expect(send({ type: "vital", url: "https://a.app/p/ab12/priyas-dance" })?.route).toBe("/p/[code]/[[...slug]]");
    expect(send({ type: "vital", url: "https://a.app/p/ab12" })?.route).toBe("/p/[code]/[[...slug]]");
    expect(send({ type: "vital", url: "https://a.app/activities/4a5e-uuid" })?.route).toBe("/activities/[enrollment]");
    expect(send({ type: "vital", url: "https://a.app/host/batches/new" })?.route).toBe("/host/batches/new");
    expect(send({ type: "vital", url: "https://a.app/host/batches/abc/edit" })?.route).toBe("/host/batches/[id]/edit");
    expect(send({ type: "vital", url: "https://a.app/admin/drafts/new" })?.route).toBe("/admin/drafts/new");
  });
  it("S9d: sends the host daily screens too, as route patterns (no batch id or date)", () => {
    const send = beforeSend();
    expect(send({ type: "vital", url: "https://a.app/host/attendance/b1-uuid/2026-12-12" })).toEqual({ type: "vital", url: "https://a.app/host/attendance/[batch]/[date]", route: "/host/attendance/[batch]/[date]" });
    expect(send({ type: "vital", url: "https://a.app/host/attendance/b1-uuid/2026-12-12/tell" })?.route).toBe("/host/attendance/[batch]/[date]/tell");
    for (const p of ["/host/today", "/host/attendance", "/host/fees", "/host/message"]) expect(send({ type: "vital", url: `https://a.app${p}?b=x#y` })?.url).toBe(`https://a.app${p}`);
    expect(send({ type: "vital", url: "not a url" })).toBeNull();
  });
  it("maps every dynamic page route to its pattern (a new [route] must be added to the list)", () => {
    const send = beforeSend();
    for (const r of dynamicRoutes()) {
      const sample = r.replace(/\[\[\.\.\.[a-z]+\]\]/g, "x/y").replace(/\[[a-z]+\]/g, "id9");
      const out = send({ type: "vital", url: `https://a.app${sample}` });
      expect(out?.route, `${r} keeps an id in the URL`).not.toContain("id9");
    }
  });
});
