/**
 * S-DOMAIN Part B · the old Production address → the canonical domain (308, same path + query).
 * Vercel's dashboard can't redirect a project's own `.vercel.app` name, so the proxy does it.
 * Only on Production, only for the exact old host (never a preview `aangan-haat-git-*`), only GET/HEAD (a form post
 * or server action started on the old address finishes there), never `/api/` (crons, webhooks, CSP reports) and never
 * `/auth/callback` (a sign-in begun on the old address keeps its cookies and finishes there).
 * Off switch: OLD_HOST_REDIRECT=off in Vercel (no code change; redeploy), e.g. while a dashboard step is unfinished.
 */
export const OLD_PRODUCTION_HOST = "aangan-haat.vercel.app";

export type OldHostInput = { host: string | null; method: string; pathname: string; search: string; vercelEnv: string | undefined; canonical: string; off?: string | undefined };

export function oldHostRedirect({ host, method, pathname, search, vercelEnv, canonical, off }: OldHostInput): string | null {
  if (vercelEnv !== "production" || off?.trim().toLowerCase() === "off") return null;
  const h = (host ?? "").trim().toLowerCase().replace(/:\d+$/, "");
  if (h !== OLD_PRODUCTION_HOST) return null;
  if (method !== "GET" && method !== "HEAD") return null;
  if (pathname.startsWith("/api/") || pathname === "/auth/callback" || pathname.startsWith("/auth/callback/")) return null;
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(canonical) || new URL(canonical).hostname === OLD_PRODUCTION_HOST) return null;
  return `${canonical}${pathname.startsWith("/") ? pathname : `/${pathname}`}${search}`;
}
