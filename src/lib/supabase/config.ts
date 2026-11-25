/**
 * Supabase connection settings (server-side only). Never imported by client components:
 * all sign-in work happens on the server, so the browser never runs Supabase code
 * and every auth cookie is set by the server (httpOnly).
 */
export type SupabaseConfig = { url: string; publishableKey: string };

export function supabaseConfig(env: NodeJS.ProcessEnv = process.env): SupabaseConfig | null {
  const url = env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

/** True when pointing at a Supabase running on this machine (dev / CI). */
export function isLocalSupabase(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return host === "127.0.0.1" || host === "localhost" || host === "host.docker.internal";
  } catch {
    return false;
  }
}

/** Cookies last 400 days (the browser maximum). The app itself forces a fresh sign-in after 12 months. */
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;
