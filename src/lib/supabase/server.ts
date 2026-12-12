import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { AUTH_COOKIE_MAX_AGE, supabaseConfig } from "./config";
import { perfOn, tracedFetch } from "@/lib/perf/trace";

export class AuthNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY missing)");
  }
}

async function isHttps(): Promise<boolean> {
  const h = await headers();
  return h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
}

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Cookies: httpOnly, SameSite=Lax, 400 days, Secure over HTTPS (Safari drops Secure cookies on http).
 * In Server Components cookies are read-only; the proxy (src/proxy.ts) refreshes them instead.
 */
export async function createSupabaseServer(): Promise<SupabaseClient> {
  const config = supabaseConfig();
  if (!config) throw new AuthNotConfiguredError();
  const store = await cookies();
  const secure = await isHttps();
  return createServerClient(config.url, config.publishableKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: AUTH_COOKIE_MAX_AGE },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) {
            store.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure, path: "/" });
          }
        } catch {
          // Called from a Server Component: cookies are read-only there. The proxy refreshes them.
        }
      },
    },
    auth: { flowType: "pkce" },
    // S9b: timings per call off Production (src/lib/perf/trace.ts).
    ...(perfOn() ? { global: { fetch: tracedFetch } } : {}),
  });
}

/** The signed-in user, or null (also null when auth isn't configured yet). */
export async function getUser() {
  if (!supabaseConfig()) return null;
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
