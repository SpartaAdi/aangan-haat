import type { BrowserContext } from "./fixtures";

/**
 * S12c Part B · records every Content-Security-Policy violation in a browser context, in every page and frame
 * (reCAPTCHA's included), across navigations. The browser fires `securitypolicyviolation` in both modes: blocking
 * (CSP_ENFORCE=1, what CI runs) and Report-Only. Each entry: directive · blocked address · page path.
 *
 *   const csp = await watchCsp(context);
 *   … the flow …
 *   expect(csp.list(), "CSP violations").toEqual([]);
 */
export async function watchCsp(context: BrowserContext): Promise<{ list: () => string[]; clear: () => void }> {
  const seen: string[] = [];
  await context.exposeBinding("__ahCspViolation", (_source, line: string) => {
    seen.push(line);
  });
  await context.addInitScript(() => {
    const report = (e: SecurityPolicyViolationEvent) => {
      const send = (window as unknown as { __ahCspViolation?: (s: string) => void }).__ahCspViolation;
      send?.(`${e.effectiveDirective} · ${e.blockedURI || "inline"} · ${location.pathname}${e.disposition === "report" ? " (report-only)" : ""}`);
    };
    document.addEventListener("securitypolicyviolation", report);
  });
  return { list: () => [...seen], clear: () => void seen.splice(0) };
}

/** The response's policy, whichever header carries it, and which one that is. */
export function cspFrom(headers: Record<string, string>): { header: "enforce" | "report-only" | null; policy: string } {
  if (headers["content-security-policy"]) return { header: "enforce", policy: headers["content-security-policy"] };
  if (headers["content-security-policy-report-only"]) return { header: "report-only", policy: headers["content-security-policy-report-only"] };
  return { header: null, policy: "" };
}

/** What the server on :3100 was started with (CI: 1). The test process gets the same env (playwright.config.ts). */
export const ENFORCED = process.env.CSP_ENFORCE?.trim() === "1";
