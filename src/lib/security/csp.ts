/**
 * S12b Part 2 · Content-Security-Policy, built per request in src/proxy.ts. Violations are counted at
 * /api/csp-report (directive + host only) and shown as one line on /admin.
 * S12c Part B · one server-side switch, CSP_ENFORCE (read per request, so a Vercel env change + redeploy is enough):
 * unset or 0 = Report-Only (nothing blocked); 1 = blocking Content-Security-Policy, same text, still reporting.
 * CI and Vercel Preview run with 1; Production turns it on after the gate in docs/LAUNCH-CLEANUP.md. Way back: delete
 * CSP_ENFORCE in Vercel and redeploy.
 *
 * script-src uses a fresh nonce + 'strict-dynamic': only scripts this server stamped run, and scripts they load
 * (Firebase's reCAPTCHA, Speed Insights) inherit that trust. Host lists in script-src are ignored by browsers that
 * understand 'strict-dynamic'; 'self' and https: stay only as the fallback for very old browsers.
 * Pre-rendered pages (STATIC_PATHS) carry no nonce, so they get the same policy with 'unsafe-inline' instead.
 */

export const CSP_REPORT_PATH = "/api/csp-report";
export const CSP_HEADER_REPORT_ONLY = "Content-Security-Policy-Report-Only";
export const CSP_HEADER_ENFORCE = "Content-Security-Policy";

/** Which header carries the policy: blocking only when CSP_ENFORCE is exactly "1". */
export function cspHeaderName(enforce: string | undefined): string {
  return enforce?.trim() === "1" ? CSP_HEADER_ENFORCE : CSP_HEADER_REPORT_ONLY;
}

/** Routes Next.js renders at build time (no request, so no nonce). Checked against the build output in S12b. */
export const STATIC_PATHS = ["/~offline"];

export type CspEnv = {
  supabaseUrl?: string;
  firebaseAuthDomain?: string;
  posthogHost?: string;
  sentryDsn?: string;
  dev?: boolean;
};

function origin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.includes("://") ? url : `https://${url}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

/** A fresh, unguessable nonce (16 random bytes, base64). Web Crypto, so it runs in the proxy as well as in Node. */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** The hosts each sign-in way, upload, alert and count really talks to (checked in the code, S12b). */
export function cspHosts(env: CspEnv) {
  const supabase = origin(env.supabaseUrl);
  const supabaseWs = supabase ? supabase.replace(/^http/, "ws") : null;
  const firebaseAuth = origin(env.firebaseAuthDomain);
  const posthog = origin(env.posthogHost) ?? "https://eu.i.posthog.com";
  const sentry = env.sentryDsn ? origin(`https://${env.sentryDsn.split("@")[1]?.split("/")[0] ?? ""}`) : null;
  const google = ["https://www.google.com", "https://www.gstatic.com", "https://recaptcha.google.com"];
  const firebaseApis = ["https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com", "https://www.googleapis.com", "https://recaptchaenterprise.googleapis.com"];
  const ok = (xs: (string | null)[]) => xs.filter((x): x is string => !!x);
  return {
    connect: ok([supabase, supabaseWs, ...firebaseApis, posthog, sentry, ...google]),
    img: ok([supabase, ...google]),
    frame: ok([firebaseAuth, ...google]),
  };
}

/** The whole policy. `nonce` null = a pre-rendered page (see STATIC_PATHS). */
export function buildCsp(nonce: string | null, env: CspEnv): string {
  const h = cspHosts(env);
  const script = nonce
    ? [`'nonce-${nonce}'`, "'strict-dynamic'", "'self'", "https:"]
    : ["'self'", "'unsafe-inline'"];
  if (env.dev) script.push("'unsafe-eval'");
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", script],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:", ...h.img]],
    ["font-src", ["'self'", "data:"]],
    ["connect-src", ["'self'", ...h.connect]],
    ["frame-src", ["'self'", ...h.frame]],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["media-src", ["'self'", "blob:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
    ["report-uri", [CSP_REPORT_PATH]],
    ["report-to", ["csp"]],
  ];
  return directives.map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");
}

export function cspEnvFromProcess(env: NodeJS.ProcessEnv = process.env): CspEnv {
  return {
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL,
    firebaseAuthDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || (env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ? `${env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseapp.com` : undefined),
    posthogHost: env.NEXT_PUBLIC_POSTHOG_HOST,
    sentryDsn: env.NEXT_PUBLIC_SENTRY_DSN,
    dev: env.NODE_ENV === "development",
  };
}

/**
 * What /api/csp-report keeps from one report: the directive and the blocked address's host. No path, no query
 * string, no page address, nothing about the person. Inline / eval violations are named as such.
 */
export function reduceReport(directive: unknown, blocked: unknown): { directive: string; host: string } | null {
  const d = typeof directive === "string" ? directive.trim().split(/\s+/)[0]!.toLowerCase() : "";
  if (!/^[a-z-]{1,40}$/.test(d)) return null;
  const b = typeof blocked === "string" ? blocked.trim() : "";
  let host: string;
  if (b === "" || b === "inline" || b === "eval" || b === "wasm-eval" || b === "trusted-types-policy" || b === "trusted-types-sink") host = b || "inline";
  else if (b === "self") host = "self";
  else {
    try {
      const u = new URL(b);
      host = u.protocol === "data:" || u.protocol === "blob:" ? u.protocol.slice(0, -1) : u.host.toLowerCase();
    } catch {
      host = /^[a-z][a-z0-9+.-]{0,20}$/.test(b) ? b : "other";
    }
  }
  return { directive: d, host: host.slice(0, 120) };
}

/** Request header that carries the nonce to server components (SpeedInsightsTags). */
export const NONCE_HEADER = "x-nonce";

const MAX_REPORTS = 20;
type Legacy = { "csp-report"?: { "effective-directive"?: unknown; "violated-directive"?: unknown; "blocked-uri"?: unknown } };
type Modern = { type?: unknown; body?: { effectiveDirective?: unknown; blockedURL?: unknown } };

/** Both formats: the older `application/csp-report` object and the Reporting API's array. */
export function reportsFrom(json: unknown): { directive: unknown; blocked: unknown }[] {
  if (Array.isArray(json)) {
    return (json as Modern[])
      .filter((r) => r && r.type === "csp-violation" && r.body)
      .slice(0, MAX_REPORTS)
      .map((r) => ({ directive: r.body!.effectiveDirective, blocked: r.body!.blockedURL }));
  }
  const r = (json as Legacy | null)?.["csp-report"];
  return r ? [{ directive: r["effective-directive"] ?? r["violated-directive"], blocked: r["blocked-uri"] }] : [];
}
