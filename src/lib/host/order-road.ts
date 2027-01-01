/**
 * F2 (A21) · the way from "Order on WhatsApp" on a host's page through sign-in and back: `?order=1` opens the order (or
 * request) sheet once. The address never says what is in it, and nothing is sent by itself: the person still picks the
 * items and presses the button that opens their own WhatsApp. Pure: used by the server and the phone.
 */
const ROAD = /^\/p\/([A-Za-z0-9]{4,16})(?:\/[a-z0-9-]{0,80})?\?order=1$/;

export function orderRoad(next: unknown): { code: string } | null {
  const m = typeof next === "string" ? ROAD.exec(next) : null;
  return m ? { code: m[1]! } : null;
}

/** A visitor signs in first; the page opens again with the sheet. */
export const orderWay = (page: string): string => `/signin?next=${encodeURIComponent(`${page}?order=1`)}`;

/** Open once: Back or a reload doesn't bring the sheet again. For the phone only. */
export function forgetOrderRoad(): void {
  const u = new URL(window.location.href);
  if (!u.searchParams.has("order")) return;
  u.searchParams.delete("order");
  window.history.replaceState(null, "", u.pathname + u.search + u.hash);
}
