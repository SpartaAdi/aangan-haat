import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportLine, safeEvent, sentryOptions } from "./index";

/**
 * R1 · E.1: error reports run on the server only, and no name, number, flat or child leaves it.
 * The second half sends real reports through the real SDK and reads what would go over the wire.
 */
const PERSONAL = ["Aarav", "Neha", "9810012345", "98100 12345", "B2-102", "neha@example.com", "sick", "2026-11-03", "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f", "peanut"];
const clean = (sent: string) => PERSONAL.filter((x) => sent.includes(x));

describe("error reports · only named facts leave", () => {
  it("the text of an error never leaves, not even a name no pattern knows", () => {
    const e = safeEvent({
      message: "Aarav is sick",
      transaction: "POST /host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-11-03",
      exception: {
        values: [
          {
            type: "TypeError",
            value: "Aarav (B2-102, 9810012345) has no parent",
            mechanism: { type: "auto.function.nextjs.on_request_error", handled: false },
            stacktrace: { frames: [{ filename: "app/host/fees/page.js", function: "load", lineno: 12, vars: { child: "Aarav" }, context_line: 'const x = "Neha"' } as never] },
          },
        ],
      },
      request: { url: "https://x.app/p/ab12", headers: { cookie: "s" } },
      user: { id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f" },
      breadcrumbs: [{ message: "neha@example.com" }],
      tags: { child: "Aarav" },
      server_name: "Neha",
      contexts: { nextjs: { request_path: "/host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-11-03", router_path: "/host/attendance/[batch]/[date]", route_type: "render" } },
      extra: { area: "push", count: 2, child: "Aarav", why: "sick" },
    });
    expect(clean(JSON.stringify(e))).toEqual([]);
    expect(e.exception?.values?.[0]).toMatchObject({ type: "TypeError", value: "", stacktrace: { frames: [{ filename: "app/host/fees/page.js", function: "load", lineno: 12 }] } });
    expect(e.contexts?.nextjs).toEqual({ router_path: "/host/attendance/[batch]/[date]", route_type: "render" });
    expect(e.extra).toEqual({ area: "push", count: 2 });
    for (const k of ["message", "transaction", "request", "user", "breadcrumbs", "tags", "server_name"]) expect(e).not.toHaveProperty(k);
  });

  it("our own line about a refused alert keeps its words", () => {
    const line = new ReportLine("push refused: 403 BadJwtToken by web.push.apple.com");
    const e = safeEvent({ exception: { values: [{ type: "ReportLine", value: line.message }] } }, line);
    expect(e.exception?.values?.[0]?.value).toBe(line.message);
  });

  it("no recording, no trail, no variables", () => {
    expect(sentryOptions("https://k@dsn.example/1")).toMatchObject({ replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 0, tracesSampleRate: 0, maxBreadcrumbs: 0, sendDefaultPii: false, includeLocalVariables: false });
  });
});

describe("error reports · never from the browser", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
  it("there is no browser start, and no screen code names the SDK or a public key", () => {
    expect(existsSync("src/instrumentation-client.ts")).toBe(false);
    expect(existsSync("instrumentation-client.ts")).toBe(false);
    const all = files("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(".test."));
    expect(all.filter((f) => /@sentry\//.test(readFileSync(f, "utf8"))).sort()).toEqual(["src/instrumentation.ts", "src/lib/adapters/errors/index.ts"]);
    expect(all.filter((f) => /NEXT_PUBLIC_SENTRY/.test(readFileSync(f, "utf8")))).toEqual([]);
    // Nothing that runs in the browser reaches the adapter.
    expect(all.filter((f) => /adapters\/errors/.test(readFileSync(f, "utf8")) && /^\s*["']use client["']/m.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});

describe("error reports · what really goes over the wire", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("a crash on a screen and one in a job, through the real SDK", async () => {
    const Sentry = await import("@sentry/nextjs");
    const sent: string[] = [];
    const types: string[] = [];
    Sentry.init({
      ...sentryOptions("https://key@o1.ingest.example/1"),
      // As on GitHub and Vercel, where the SDK finds a release by itself. Only then does it send its "session" messages.
      release: "test-release",
      transport: () => ({
        send: async (envelope: unknown) => {
          sent.push(JSON.stringify(envelope));
          for (const [head] of (envelope as [unknown, [{ type: string }, unknown][]])[1]) types.push(head.type);
          return { statusCode: 200 };
        },
        flush: async () => true,
      }),
    } as never);
    Sentry.addBreadcrumb({ category: "http", message: "GET /rest/v1/student?phone=eq.9810012345" });
    Sentry.setUser({ id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f", email: "neha@example.com" });
    Sentry.setTag("child", "Aarav");
    Sentry.captureRequestError(
      new Error("Aarav (B2-102, 98100 12345) is allergic to peanut", { cause: new Error("Neha is sick") }),
      { path: "/host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-11-03?note=sick", method: "POST", headers: { cookie: "name=Neha", referer: "https://x.app/?q=peanut" } },
      { routerKind: "App Router", routePath: "/host/attendance/[batch]/[date]", routeType: "action" } as never,
    );
    Sentry.captureException(new TypeError("Neha: 9810012345"), { extra: { area: "push", child: "Aarav" } });
    await Sentry.flush(2000);
    const all = sent.join("\n");
    expect(sent.length).toBeGreaterThanOrEqual(2);
    expect(all).toContain("/host/attendance/[batch]/[date]");
    expect(all).toContain("TypeError");
    expect(clean(all)).toEqual([]);
    await Sentry.close(500);
    // Read again after closing, which can send a last message. Only events pass through safeEvent, so nothing else may go.
    expect(clean(sent.join("\n"))).toEqual([]);
    expect([...new Set(types)]).toEqual(["event"]);
  });
});
