import "server-only";
import { headers } from "next/headers";
import { CANONICAL_ORIGIN_VALUE } from "./origin";

/** The one address every QR code and share link uses on Production (ARCHITECTURE.md §9, 25 Nov). */
export const CANONICAL_ORIGIN = CANONICAL_ORIGIN_VALUE;

/**
 * Where links we hand out should point. Production → the canonical address. Previews and local
 * runs → this deployment, so a claim link made on a preview opens that preview (same database).
 */
export async function appOrigin(): Promise<string> {
  if (process.env.VERCEL_ENV === "production") return CANONICAL_ORIGIN;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
