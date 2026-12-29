/**
 * R1 · One prompt at a time (PLAN.md §12). At most one card asks something per visit; a visit ends after 30 minutes
 * without a tap. "Not now" gives a rest, and after the second one that card never asks again.
 * What it remembers stays on this phone (Privacy › On your phone): on how many days the app was opened (counts to 3,
 * then stops), when it last asked something, and how often the answer was "Not now".
 *
 * Never in here: consent, "Is that you?", the updated terms, safety, a cancelled class, an unsent mark.
 * R4b · "tools" is any question about an extra tool. Here it only takes the visit's place; how long a tool rests after
 * "Not now" is kept with the account (host_extra), so it is the same on every phone.
 * "tip" (./tip.ts) asks nothing, but it takes the same one place.
 */
export type PromptId = "alerts" | "install" | "passkey" | "tools" | "tip";
/** What stands on the screen: the card, and for a tool which one, so that two tools never ask in one visit. */
type Card = PromptId | `tools:${string}`;
export type Memory = { days: number; day: string; asked?: Card | "live"; quiet?: number; no: Partial<Record<PromptId, [times: number, until: number]>> };

const KEY = "aangan.prompts.v1";
const DAY = 86_400_000;
export const VISIT_MS = 30 * 60_000;
/** "Put Aangan on your home screen" waits for the third day someone opens the app. */
export const INSTALL_FROM_DAY = 3;
/** Days of rest after the first "Not now". The second is the last. */
const REST: Record<Exclude<PromptId, "tip">, number> = { alerts: 30, install: 30, passkey: 60, tools: 30 };
export const MAX_NO = 2;

export const empty = (): Memory => ({ days: 0, day: "", no: {} });

/** The app is open on `day` ("2026-12-24"): counts different days, up to the one that matters. */
export function opened(m: Memory, day: string): Memory {
  return m.day === day || m.days >= INSTALL_FROM_DAY ? m : { ...m, days: m.days + 1, day };
}

/** May this card ask now? Nothing else asked in this visit, enough days, not resting, not turned down twice. */
export function may(m: Memory, id: PromptId, now: number, card: Card = id): boolean {
  if (m.asked && m.asked !== card && (m.quiet ?? 0) > now) return false;
  if (id === "install" && m.days < INSTALL_FROM_DAY) return false;
  const [times, until] = m.no[id] ?? [0, 0];
  return times < MAX_NO && until <= now;
}

export const asked = (m: Memory, id: Card, now: number): Memory => ({ ...m, asked: id, quiet: now + VISIT_MS });
/** A tap keeps the visit (and its quiet) going. */
export const tapped = (m: Memory, now: number): Memory => ((m.quiet ?? 0) > now ? { ...m, quiet: now + VISIT_MS } : m);
/** "Not now". `counts` = false: the person said yes but didn't finish (closed the install steps): only a rest. */
export const saidNo = (m: Memory, id: keyof typeof REST, now: number, counts = true): Memory => ({
  ...m,
  no: { ...m.no, [id]: [(m.no[id]?.[0] ?? 0) + (counts ? 1 : 0), now + REST[id] * DAY] },
});

// The phone's own storage; without it (private mode) this page's memory, so there is still only one card.
let here: Memory | null = null;
export function read(): Memory {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? "null") as Memory | null;
    if (m && typeof m.days === "number" && m.no && typeof m.no === "object") return m;
  } catch {
    if (here) return here;
  }
  return here ?? empty();
}
export function write(before: Memory, m: Memory) {
  if (m === before) return;
  here = m;
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* private mode */
  }
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** After the screen is up (src/lib/visit.ts): this day counts, and every tap keeps the visit open. */
export function watchVisit(): () => void {
  const tap = () => {
    const m = read();
    write(m, tapped(m, Date.now()));
  };
  const m = read();
  write(m, opened(m, today()));
  addEventListener("pointerdown", tap, { passive: true, capture: true });
  return () => removeEventListener("pointerdown", tap, { capture: true });
}

export const mayAsk = (id: PromptId): boolean => may(opened(read(), today()), id, Date.now());

/** R4a: right after "Go live" only Share stands on the screen. Nothing else asks in this visit. */
export function holdVisit(): void {
  const m = read();
  write(m, { ...m, asked: "live", quiet: Date.now() + VISIT_MS });
}

/** Take this visit's one place. False = something else has it, or it isn't this card's time. `tool`: which extra tool asks. */
export function claim(id: PromptId, tool?: string): boolean {
  const before = read();
  const m = opened(before, today()); // today counts, even when a card asks before the day was written down
  const now = Date.now();
  const card: Card = tool ? `tools:${tool}` : id;
  if (!may(m, id, now, card)) return false;
  write(before, asked(m, card, now));
  return true;
}

export function notNow(id: keyof typeof REST, counts = true): void {
  const m = read();
  write(m, saidNo(m, id, Date.now(), counts));
}
