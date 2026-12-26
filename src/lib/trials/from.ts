import { opened } from "./source";

/**
 * R3a · where a host's page was opened from, for the one count `trial_requested` (Aditya, 26 Dec 2026): `link` = from
 * outside (a link the app handed out, the poster's QR code, another website), `app` = from Home, Search or Saved,
 * `unknown` = anything else. Never guessed, and only these three words ever leave the phone.
 */
export type From = "link" | "app" | "unknown";

const words = new Map<string, From>();

const LISTS = ["/", "/search", "/saved"];
/** Screens that only lie in between: whoever comes back from them opened the page before. */
const BETWEEN = /^\/(signin|auth|trial)(\/|$)/;

export function wordFor(o: { s: string | null | undefined; before: string | null; referrer: string; origin: string; known?: From }): From {
  if (o.s === "wa" || o.s === "qr") return "link";
  if (o.before !== null) return LISTS.includes(o.before) ? "app" : BETWEEN.test(o.before) && o.known ? o.known : "unknown";
  let from: URL;
  try {
    from = new URL(o.referrer);
  } catch {
    return o.known ?? "unknown"; // no address given: an app, a typed address, a bookmark
  }
  if (from.origin !== o.origin) return "link";
  return LISTS.includes(from.pathname) ? "app" : (o.known ?? "unknown");
}

let here: string | null = null;

/** Every screen, in order (src/lib/visit.ts). */
export function passed(pathname: string): void {
  const before = here;
  here = pathname;
  const s = opened.s ?? new URLSearchParams(location.search).get("s");
  opened.s = undefined;
  const code = /^\/p\/([^/]+)/.exec(pathname)?.[1];
  if (!code || before === pathname) return;
  words.set(code, wordFor({ s, before, referrer: document.referrer, origin: location.origin, known: words.get(code) }));
}

export const openedFrom = (code: string): From => words.get(code) ?? "unknown";
