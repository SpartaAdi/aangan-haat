import type { BusinessType } from "@/lib/onboarding/catalog";

/**
 * Redesign R2a (PLAN.md §7) · what a host runs, over all of her open pages. The second tab of the host bar carries the
 * word for it, and one kind of page never hides the work of another. Pure; no page is switched to read it.
 */
export type WorkWord = "students" | "orders" | "jobs" | "people";
export type WorkPage = { id: string; type: BusinessType; name: string; closed_at: string | null; created_at?: string };

/** One list of work: all students of all class pages together, or the orders / jobs of one other page. */
export type WorkList = { word: Exclude<WorkWord, "people">; page: string | null; name: string | null; type: "class" | "food" | "service" | "made"; href: string };

/** The screens a list's page can be opened on; the route below makes that page the one in use first. */
export type PageDoor = "work" | "add" | "pay" | "message" | "batch" | "page";

const isFood = (t: BusinessType) => t === "food";
const isCatalog = (t: BusinessType) => t === "service" || t === "made";

const WORK_PATHS = {
  class: { work: "/host/students", add: "/host/today/extra", pay: "/host/fees", message: "/host/message" },
  food: { work: "/host/food/orders", add: "/host/food/orders/new", pay: "/host/fees", message: "/host/food/message" },
  catalog: { work: "/host/catalog/jobs", add: "/host/catalog/jobs/new", pay: "/host/fees", message: "/host/catalog/share" },
} as const;

const kindOf = (t: BusinessType) => (t === "class" ? "class" : isFood(t) ? "food" : isCatalog(t) ? "catalog" : null);

/** The address behind a door of the page in use. */
export function doorPath(type: BusinessType, door: Exclude<PageDoor, "page">): string {
  const kind = kindOf(type);
  if (door === "batch") return kind === "class" ? "/host/batches/new" : "/host";
  return kind ? WORK_PATHS[kind][door] : "/host";
}

/** R2b · Fees and payments is one screen for every page; `?p=` opens it on one page's chip (left out: all together). */
export const feesDoor = (page: string): string => `/host/fees?p=${page}`;

/**
 * Where one page's screen is. These screens show the chosen page when it fits, else her first page of that kind. So a
 * second page of the same kind needs /host/go/page/…, which chooses it first.
 */
export function pageDoor(pages: WorkPage[], p: WorkPage, door: "work" | "add" | "pay" | "message"): string {
  if (door === "pay") return feesDoor(p.id);
  const same = pages.filter((x) => !x.closed_at && kindOf(x.type) === kindOf(p.type));
  return same.length > 1 ? `/host/go/page/${p.id}?to=${door}` : doorPath(p.type, door);
}

/** Every list of work of her open pages: students first, then each food, service or made-at-home page. */
export function workLists(pages: WorkPage[]): WorkList[] {
  const open = pages.filter((p) => !p.closed_at).sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id));
  const lists: WorkList[] = open.some((p) => p.type === "class") ? [{ word: "students", page: null, name: null, type: "class", href: "/host/students" }] : [];
  for (const p of open) {
    if (!isFood(p.type) && !isCatalog(p.type)) continue;
    lists.push({ word: p.type === "service" ? "jobs" : "orders", page: p.id, name: p.name, type: p.type as "food" | "service" | "made", href: pageDoor(open, p, "work") });
  }
  return lists;
}

/** The second tab: Students, Orders or Jobs; People for two kinds of work. null = nothing to list (events only). */
export function workTab(pages: WorkPage[]): { word: WorkWord; href: string } | null {
  const lists = workLists(pages);
  if (!lists[0]) return null;
  const words = new Set(lists.map((l) => l.word));
  // The page in use, never a door that changes it: with two kitchens the tab shows the one she worked in last.
  return { word: words.size > 1 ? "people" : lists[0].word, href: lists[0].page ? doorPath(lists[0].type, "work") : lists[0].href };
}

/** One button on top of Message: which screen it opens and for which page. */
export type SideDoor = { word: "parents" | "menu" | "share"; page: string; name: string; href: string };

/**
 * Aditya's answer 4 (25 Dec 2026) · the screens behind the Message button: a message goes to the parents of one page, so
 * two class pages are two doors. (Fees and payments need no doors: one list with a chip per page, R2b.)
 */
export function sideDoors(pages: WorkPage[]): SideDoor[] {
  const open = pages.filter((p) => !p.closed_at).sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id));
  const word = (p: WorkPage): SideDoor["word"] | null => (p.type === "class" ? "parents" : isFood(p.type) ? "menu" : isCatalog(p.type) ? "share" : null);
  const doors = open.flatMap((p) => (word(p) ? [{ word: word(p)!, page: p.id, name: p.name, href: pageDoor(open, p, "message") }] : []));
  return [...doors.filter((d) => d.word === "parents"), ...doors.filter((d) => d.word !== "parents")];
}

/** The word changes once in a host's life: the day (India time) her second kind of page is added. Said once, that day. */
export function tabWordChanged(pages: WorkPage[], today: string): boolean {
  if (workTab(pages)?.word !== "people") return false;
  const before = pages.filter((p) => indiaDay(p.created_at) !== today);
  const was = workTab(before);
  return !!was && was.word !== "people";
}
const indiaDay = (at: string | undefined): string => (at ? new Date(Date.parse(at) + 330 * 60_000).toISOString().slice(0, 10) : "");
