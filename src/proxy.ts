import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/i18n/config";
import { ONBOARDED_COOKIE, signInTooOld } from "@/lib/auth/flow";
import { oldHostRedirect } from "@/lib/old-host";
import { CANONICAL_ORIGIN_VALUE } from "@/lib/origin";
import { PATH_HEADER } from "@/lib/perf/speed";
import { buildCsp, cspEnvFromProcess, cspHeaderName, CSP_REPORT_PATH, makeNonce, NONCE_HEADER, STATIC_PATHS } from "@/lib/security/csp";
import { AUTH_COOKIE_MAX_AGE, supabaseConfig } from "@/lib/supabase/config";

/**
 * Runs before every page:
 * 1. Very first open (no language cookie) → full-screen language choice, then back to where they were going.
 * 2. First open of the home page → Welcome (until they skip or finish onboarding).
 * 3. Keeps the Supabase session fresh (server-set httpOnly cookies, so Safari's 7-day script-storage
 *    wipe never signs anyone out) and forces a new sign-in 12 months after the last one.
 */
// Legal pages open directly for anyone (Google's consent screen links to them).
// /admin is English only (S3a), so it never needs the language choice.
// Public host pages (/p/, S4) open straight away from a shared link: WhatsApp's preview reader must get
// the page (not a redirect), and a parent on 4G saves a round trip. They show a slim language bar instead.
// An event's own link (/event/, S13d1) works the same way.
const NO_LANGUAGE_GATE = ["/language", "/~offline", "/auth/", "/api/", "/dev/", "/terms", "/privacy", "/contact", "/host-agreement", "/ideas/disclaimer", "/admin", "/p/", "/event/", "/og/"];

// S9b: a Server-Timing header with this step's time, off Production (same switch as src/lib/perf/trace.ts).
const PERF = process.env.PERF_TRACE === "1" || (process.env.PERF_TRACE !== "0" && process.env.VERCEL_ENV !== "production");

export async function proxy(req: NextRequest) {
  if (!PERF) return run(req);
  const t0 = performance.now();
  const res = await run(req);
  res.headers.append("Server-Timing", `proxy;dur=${(performance.now() - t0).toFixed(1)}`);
  return res;
}

const CSP_ENV = cspEnvFromProcess();

/**
 * S9c: pass the page's path to the root layout (Speed Insights stays off the host daily screens). Query string never.
 * S12b: plus this request's CSP nonce (Next.js stamps its own scripts with it) and the policy.
 * S12c: Report-Only, or blocking when CSP_ENFORCE=1 (read here, per request; Next.js finds the nonce under either name).
 */
function nextWithPath(req: NextRequest, nonce: string | null): NextResponse {
  const headers = new Headers(req.headers);
  headers.set(PATH_HEADER, req.nextUrl.pathname);
  if (!nonce) return NextResponse.next({ request: { headers } });
  const isStatic = STATIC_PATHS.includes(req.nextUrl.pathname);
  const policy = buildCsp(isStatic ? null : nonce, CSP_ENV);
  const header = cspHeaderName(process.env.CSP_ENFORCE);
  if (!isStatic) {
    headers.set(NONCE_HEADER, nonce);
    headers.set(header, policy);
  }
  const res = NextResponse.next({ request: { headers } });
  res.headers.set(header, policy);
  res.headers.set("Reporting-Endpoints", `csp="${CSP_REPORT_PATH}"`);
  return res;
}

async function run(req: NextRequest): Promise<NextResponse> {
  const { pathname, search } = req.nextUrl;
  // S-DOMAIN Part B: the old Vercel address → aanganhaat.com (Production only, exact host; see src/lib/old-host.ts).
  const moved = oldHostRedirect({ host: req.headers.get("x-forwarded-host") ?? req.headers.get("host"), method: req.method, pathname, search, vercelEnv: process.env.VERCEL_ENV, canonical: CANONICAL_ORIGIN_VALUE, off: process.env.OLD_HOST_REDIRECT });
  if (moved) return NextResponse.redirect(moved, 308);
  const isPage = req.method === "GET" && !NO_LANGUAGE_GATE.some((p) => pathname.startsWith(p));

  if (isPage && !req.cookies.get(LOCALE_COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/language";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  if (isPage && pathname === "/" && !req.cookies.get(ONBOARDED_COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/welcome";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Pages get a policy; API routes, Next's own data requests and the report endpoint don't need one.
  const nonce = pathname.startsWith("/api/") || req.headers.has("next-router-prefetch") ? null : makeNonce();
  let res = nextWithPath(req, nonce);
  const config = supabaseConfig();
  const hasAuthCookie = req.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!config || !hasAuthCookie) return res;

  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: AUTH_COOKIE_MAX_AGE },
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = nextWithPath(req, nonce);
        for (const { name, value, options } of list) res.cookies.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure, path: "/" });
      },
    },
  });

  // getClaims verifies the token (and refreshes it when expired, writing new cookies via setAll).
  const { data } = await supabase.auth.getClaims();
  if (data?.claims && signInTooOld(data.claims.amr)) {
    await supabase.auth.signOut({ scope: "local" });
    const url = req.nextUrl.clone();
    url.pathname = "/signin";
    url.search = "?expired=1";
    const out = NextResponse.redirect(url);
    for (const c of res.cookies.getAll()) out.cookies.set(c);
    return out;
  }
  return res;
}

export const config = {
  // Pages only: skip static files, images, the service worker and the manifest.
  matcher: ["/((?!_next/static|_next/image|favicon|icon|apple-icon|manifest|sw.js|swe-worker|.*\\.(?:png|jpg|svg|webp|ico|js|css|woff2?|txt|map)$).*)"],
};
