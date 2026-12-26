/**
 * S9 · the resident feed (pure, unit-tested): chips, Learn & Play buckets, order, card facts and quick filters.
 * Every number comes from feed_live() / search_live() (live pages, public facts only). Nothing here ranks hosts:
 * the order is own tower → clubhouse → rest of the society, newest page first inside each group.
 */
import { CATEGORIES, type BusinessType } from "@/lib/onboarding/catalog";
import type { Stars } from "@/lib/trust/rules";
import { bandsCovered, rangeText } from "@/lib/rules/age-range";

export type LiveBatch = {
  days: number[];
  start: string;
  end: string;
  day_times: Record<string, [string, string]> | null;
  age_band: string;
  /** S10d Part F: upper end of the age range (absent on older rows / functions). */
  age_band_to?: string | null;
  fee: number;
  cycle: "monthly" | "per_session" | "one_time";
  seats_left: number;
  full: boolean;
  /** R3a: only while a new weekly time waits: the Monday it starts on, and this week's old times of the days that move. */
  new_from?: string | null;
  before?: Record<string, [string, string]> | null;
};

export type LiveCard = {
  id: string;
  code: string;
  name: string;
  type: BusinessType;
  category: string;
  category_other: string | null;
  location_kind: "tower" | "clubhouse";
  tower: string | null;
  host_first_name: string | null;
  audience: string[];
  photo: string | null;
  /** S10: live photos (the "1/3" pill). Absent from S9-era rows. */
  photo_count?: number;
  published_at: string | null;
  batches: LiveBatch[];
  /** S13e: only from 5 ratings, with the switch On and not hidden. Shown, never used to order or filter. */
  stars?: Stars;
};

// ---------------------------------------------------------------------------
// Chips and buckets
// ---------------------------------------------------------------------------
export const CHIPS = ["learn", "food", "services"] as const;
export type Chip = (typeof CHIPS)[number];
const CHIP_TYPES: Record<Chip, BusinessType[]> = { learn: ["class", "event"], food: ["food"], services: ["service", "made"] };

export function chipOf(type: BusinessType): Chip {
  return (Object.keys(CHIP_TYPES) as Chip[]).find((c) => CHIP_TYPES[c].includes(type)) ?? "learn";
}

export function parseChip(v: unknown): Chip | null {
  return typeof v === "string" && (CHIPS as readonly string[]).includes(v) ? (v as Chip) : null;
}

/** PRD §5c buckets inside Learn & Play, from the catalog keys. */
export const BUCKETS = {
  movement: ["dance", "yoga_fitness"],
  creative: ["art_craft", "music"],
  learning: ["tuition", "phonics", "abacus", "chess", "coding", "languages"],
  growing: ["public_speaking"],
  play: [...CATEGORIES.event],
} as const satisfies Record<string, readonly string[]>;
export type Bucket = keyof typeof BUCKETS;
export const BUCKET_KEYS = Object.keys(BUCKETS) as Bucket[];

export function bucketOf(card: Pick<LiveCard, "type" | "category">): Bucket | null {
  if (card.type === "event") return "play";
  if (card.type !== "class") return null;
  return BUCKET_KEYS.find((b) => (BUCKETS[b] as readonly string[]).includes(card.category)) ?? null;
}

export function parseBucket(v: unknown): Bucket | null {
  return typeof v === "string" && (BUCKET_KEYS as string[]).includes(v) ? (v as Bucket) : null;
}

/** Buckets with at least one live page, in the fixed order (never an empty bucket chip). */
export function bucketsWithPages(cards: LiveCard[]): Bucket[] {
  const have = new Set(cards.map(bucketOf).filter(Boolean));
  return BUCKET_KEYS.filter((b) => have.has(b));
}

// ---------------------------------------------------------------------------
// Order: own tower → clubhouse → the rest; newest first inside each group
// ---------------------------------------------------------------------------
export function placeGroup(card: Pick<LiveCard, "location_kind" | "tower">, viewerTower: string | null): 0 | 1 | 2 {
  if (card.location_kind === "clubhouse") return 1;
  if (viewerTower && card.tower === viewerTower) return 0;
  return 2;
}

export function orderFeed<T extends Pick<LiveCard, "location_kind" | "tower" | "published_at" | "id">>(cards: T[], viewerTower: string | null): T[] {
  const time = (c: T) => (c.published_at ? Date.parse(c.published_at) : 0);
  return [...cards].sort((a, b) => placeGroup(a, viewerTower) - placeGroup(b, viewerTower) || time(b) - time(a) || a.id.localeCompare(b.id));
}

// ---------------------------------------------------------------------------
// Card facts
// ---------------------------------------------------------------------------
/** India time now as ISO weekday (1 = Mon) and minutes since midnight. */
export function indiaNow(now: Date = new Date()): { dow: number; minutes: number } {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const js = ist.getUTCDay();
  return { dow: js === 0 ? 7 : js, minutes: ist.getUTCHours() * 60 + ist.getUTCMinutes() };
}

/** Today's date in India, moved by some days ("2026-12-28"). */
const indiaDate = (now: Date, plus: number) => new Date(now.getTime() + 5.5 * 3600_000 + plus * 86400_000).toISOString().slice(0, 10);

const toMin = (hm: string) => {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * The next class from now (India time) over every active batch's weekly times: its weekday and start, and which
 * batch. A class that started already today counts from next week. Null when there are no batches.
 * R3a: while a new weekly time waits for its Monday, a class before that Monday still runs at the old time.
 */
export function nextClass(batches: LiveBatch[], now: Date = new Date()): { dow: number; start: string; batch: number } | null {
  const { dow, minutes } = indiaNow(now);
  let best: { dow: number; start: string; batch: number; wait: number } | null = null;
  batches.forEach((b, i) => {
    const startOn = (d: number, days: number) =>
      (b.new_from && indiaDate(now, days) < b.new_from ? b.before?.[String(d)]?.[0] : undefined) ?? b.day_times?.[String(d)]?.[0] ?? b.start;
    for (const d of b.days) {
      let days = (d - dow + 7) % 7;
      if (days === 0 && toMin(startOn(d, 0)) <= minutes) days = 7;
      const start = startOn(d, days);
      const wait = days * 1440 + toMin(start) - minutes;
      if (!best || wait < best.wait) best = { dow: d, start, batch: i, wait };
    }
  });
  if (!best) return null;
  const { dow: d, start, batch } = best;
  return { dow: d, start, batch };
}

/** R3a: the new weekly times that wait for their Monday, one entry per batch: from when, and the weekdays that move. */
export function waitingTimes(batches: LiveBatch[], now: Date = new Date()): { from: string; days: number[]; batch: LiveBatch }[] {
  return batches.flatMap((b) => {
    const days = b.days.filter((d) => b.before?.[String(d)]);
    return b.new_from && b.new_from > indiaDate(now, 0) && days.length ? [{ from: b.new_from, days, batch: b }] : [];
  });
}

/** Lowest active fee (free beats any amount). Null without batches. */
export function lowestFee(batches: LiveBatch[]): { fee: number; cycle: LiveBatch["cycle"] } | null {
  if (!batches.length) return null;
  const b = [...batches].sort((x, y) => x.fee - y.fee)[0]!;
  return { fee: b.fee, cycle: b.cycle };
}

/** Age bands across batches (classes) or the page's own audience (everything else), in the fixed order. */
const AGE_ORDER = ["2-4", "5-7", "8-10", "11-13", "adults"];
export function ageBands(card: Pick<LiveCard, "batches" | "audience">): string[] {
  const raw = card.batches.length ? card.batches.flatMap((b) => bandsCovered(b.age_band, b.age_band_to)) : card.audience.filter((a) => a !== "everyone");
  return AGE_ORDER.filter((a) => raw.includes(a));
}

/** S10d Part F: what a card shows: one entry per distinct batch range ("5–10"), else per band, in age order.
 *  "adults" stays the word key's job (returned as "adults"). */
export function ageLabels(card: Pick<LiveCard, "batches" | "audience">): string[] {
  if (!card.batches.length) return ageBands(card).map((b) => (b === "adults" ? b : b.replace("-", "–")));
  const seen = new Map<string, number>();
  for (const b of card.batches) {
    const label = b.age_band === "adults" ? "adults" : rangeText(b.age_band, b.age_band_to);
    if (!seen.has(label)) seen.set(label, AGE_ORDER.indexOf(b.age_band) * 10 + bandsCovered(b.age_band, b.age_band_to).length);
  }
  return [...seen.entries()].sort((x, y) => x[1] - y[1]).map(([l]) => l);
}

// ---------------------------------------------------------------------------
// Quick filters (all in the URL; server-rendered)
// ---------------------------------------------------------------------------
export const FILTER_MIN_PAGES = 6;
/** R3a (PLAN.md 19c): below this many live pages "Trending" would only repeat the list under it. */
export const TRENDING_MIN_PAGES = 40;
export const AGE_FILTERS = ["2-4", "5-7", "8-10", "11-13", "adults"] as const;
export const DAY_FILTERS = ["weekdays", "weekend", "1", "2", "3", "4", "5", "6", "7"] as const;
export const TIME_FILTERS = ["morning", "afternoon", "evening"] as const;
export const PRICE_FILTERS = ["free", "1000", "2000"] as const;

export type Filters = {
  age?: (typeof AGE_FILTERS)[number];
  day?: (typeof DAY_FILTERS)[number];
  time?: (typeof TIME_FILTERS)[number];
  price?: (typeof PRICE_FILTERS)[number];
  seats?: true;
};
export type FilterGroup = keyof Filters;
export const FILTER_GROUPS: FilterGroup[] = ["age", "day", "time", "price", "seats"];

const pick = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

type Params = Record<string, string | string[] | undefined> | URLSearchParams;
const read = (p: Params, k: string): string | undefined => {
  const v = p instanceof URLSearchParams ? p.get(k) : p[k];
  return (Array.isArray(v) ? v[0] : v) ?? undefined;
};

export function parseFilters(p: Params): Filters {
  const f: Filters = {};
  const age = pick(AGE_FILTERS, read(p, "age"));
  const day = pick(DAY_FILTERS, read(p, "day"));
  const time = pick(TIME_FILTERS, read(p, "time"));
  const price = pick(PRICE_FILTERS, read(p, "price"));
  if (age) f.age = age;
  if (day) f.day = day;
  if (time) f.time = time;
  if (price) f.price = price;
  if (read(p, "seats") === "1") f.seats = true;
  return f;
}

export type View = { c: Chip | null; b: Bucket | null; f: Filters };

export function parseView(p: Params): View {
  const c = parseChip(read(p, "c"));
  return { c, b: c === "learn" ? parseBucket(read(p, "b")) : null, f: parseFilters(p) };
}

/** "/?c=learn&b=movement&age=5-7&day=weekdays" — fixed key order, nothing empty. */
export function viewHref(v: View, path = "/"): string {
  const q = new URLSearchParams();
  if (v.c) q.set("c", v.c);
  if (v.c === "learn" && v.b) q.set("b", v.b);
  if (v.f.age) q.set("age", v.f.age);
  if (v.f.day) q.set("day", v.f.day);
  if (v.f.time) q.set("time", v.f.time);
  if (v.f.price) q.set("price", v.f.price);
  if (v.f.seats) q.set("seats", "1");
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export function hasFilters(f: Filters): boolean {
  return FILTER_GROUPS.some((g) => f[g] !== undefined);
}

function dayMatch(days: number[], day: NonNullable<Filters["day"]>): boolean {
  if (day === "weekdays") return days.some((d) => d <= 5);
  if (day === "weekend") return days.some((d) => d >= 6);
  return days.includes(Number(day));
}

function timeMatch(b: LiveBatch, time: NonNullable<Filters["time"]>): boolean {
  const starts = [b.start, ...b.days.map((d) => b.day_times?.[String(d)]?.[0]).filter((s): s is string => !!s)].map(toMin);
  return starts.some((m) => (time === "morning" ? m < 12 * 60 : time === "afternoon" ? m >= 12 * 60 && m < 16 * 60 : m >= 16 * 60));
}

function priceMatch(b: LiveBatch, price: NonNullable<Filters["price"]>): boolean {
  if (b.fee === 0) return true;
  if (price === "free") return false;
  return b.cycle === "monthly" && b.fee <= Number(price);
}

/**
 * One batch must meet every batch filter (age, day, time, price, open seats) at once: "5–7 on weekdays" means a 5–7
 * batch that runs on a weekday. A page without batches (food, services, made, events) passes only the age filter
 * (its own "For whom"), never day / time / price / seats.
 */
export function matchesFilters(card: LiveCard, f: Filters): boolean {
  const batchFilters = f.day || f.time || f.price || f.seats;
  if (!card.batches.length) {
    if (batchFilters) return false;
    return !f.age || card.audience.includes(f.age) || card.audience.includes("everyone");
  }
  return card.batches.some(
    (b) =>
      // S10d Part F: any overlap with the batch's range.
      (!f.age || bandsCovered(b.age_band, b.age_band_to).includes(f.age)) &&
      (!f.day || dayMatch(b.days, f.day)) &&
      (!f.time || timeMatch(b, f.time)) &&
      (!f.price || priceMatch(b, f.price)) &&
      (!f.seats || (!b.full && b.seats_left > 0)),
  );
}

/** Chip → bucket → filters. */
export function applyView(cards: LiveCard[], v: View): LiveCard[] {
  return cards.filter(
    (c) => (!v.c || chipOf(c.type) === v.c) && (!v.b || bucketOf(c) === v.b) && matchesFilters(c, v.f),
  );
}
