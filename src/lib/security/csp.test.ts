import { describe, expect, it } from "vitest";
import { buildCsp, cspHeaderName, cspHosts, makeNonce, reduceReport, reportsFrom } from "./csp";

const env = {
  supabaseUrl: "https://abc.supabase.co",
  firebaseAuthDomain: "aangan-haat.firebaseapp.com",
  posthogHost: "https://eu.i.posthog.com",
  sentryDsn: "https://key@o1.ingest.de.sentry.io/2",
};

describe("S12b · Content-Security-Policy", () => {
  it("a nonce is fresh and unguessable each time", () => {
    const a = makeNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(makeNonce()).not.toBe(a);
  });

  it("pages: nonce + strict-dynamic, no unsafe-inline or eval for scripts, and the locked-down basics", () => {
    const p = buildCsp("N0nce", env);
    const script = p.split("; ").find((d) => d.startsWith("script-src "))!;
    expect(script).toContain("'nonce-N0nce'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("unsafe-inline");
    expect(script).not.toContain("unsafe-eval");
    for (const d of ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'", "report-uri /api/csp-report"]) expect(p).toContain(d);
  });

  it("the hosts sign-in, uploads, alerts and counts really use", () => {
    const h = cspHosts(env);
    for (const x of ["https://abc.supabase.co", "wss://abc.supabase.co", "https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com", "https://www.google.com", "https://eu.i.posthog.com", "https://o1.ingest.de.sentry.io"]) {
      expect(h.connect).toContain(x);
    }
    expect(h.frame).toEqual(expect.arrayContaining(["https://aangan-haat.firebaseapp.com", "https://www.google.com"]));
    expect(h.img).toContain("https://abc.supabase.co");
    const p = buildCsp("n", env);
    expect(p).toMatch(/img-src 'self' data: blob: https:\/\/abc\.supabase\.co/);
  });

  it("a pre-rendered page (no nonce) gets inline scripts from this site only", () => {
    const p = buildCsp(null, env);
    expect(p).toContain("script-src 'self' 'unsafe-inline'");
    expect(p).not.toContain("nonce-");
  });

  it("dev adds eval (React's dev tools); production never does", () => {
    expect(buildCsp("n", { ...env, dev: true })).toContain("'unsafe-eval'");
    expect(buildCsp("n", env)).not.toContain("'unsafe-eval'");
  });

  it("a report keeps only the directive and the host: never a path, query string or person", () => {
    expect(reduceReport("script-src-elem", "https://evil.example/x.js?user=919876543210")).toEqual({ directive: "script-src-elem", host: "evil.example" });
    expect(reduceReport("script-src 'self'", "inline")).toEqual({ directive: "script-src", host: "inline" });
    expect(reduceReport("img-src", "data:image/png;base64,AAAA")).toEqual({ directive: "img-src", host: "data" });
    expect(reduceReport("Bad!", "https://x.example")).toBeNull();
    expect(reduceReport("connect-src", "something weird with spaces")).toEqual({ directive: "connect-src", host: "other" });
  });

  it("reads both report formats", () => {
    expect(reportsFrom({ "csp-report": { "effective-directive": "img-src", "blocked-uri": "https://x.example/a" } })).toEqual([{ directive: "img-src", blocked: "https://x.example/a" }]);
    expect(reportsFrom([{ type: "csp-violation", body: { effectiveDirective: "connect-src", blockedURL: "https://y.example" } }, { type: "deprecation", body: {} }])).toEqual([
      { directive: "connect-src", blocked: "https://y.example" },
    ]);
    expect(reportsFrom(null)).toEqual([]);
  });
});

describe("S12c · CSP_ENFORCE switch", () => {
  it("Report-Only unless CSP_ENFORCE is exactly 1", () => {
    for (const v of [undefined, "", "0", "true", "yes", "2"]) expect(cspHeaderName(v)).toBe("Content-Security-Policy-Report-Only");
    expect(cspHeaderName("1")).toBe("Content-Security-Policy");
    expect(cspHeaderName(" 1 ")).toBe("Content-Security-Policy");
  });
  it("blocking mode keeps reporting, so the /admin counter keeps working", () => {
    const p = buildCsp("N", { supabaseUrl: "https://abc.supabase.co" });
    expect(p).toContain("report-uri /api/csp-report");
    expect(p).toContain("report-to csp");
  });
});
