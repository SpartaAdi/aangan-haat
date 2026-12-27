/**
 * R4a · Becoming a host: which screens there are, what each one still needs, and what is saved. Pure, unit-tested.
 * Screens 1 to 5 work without an account (the answers stand on the phone, local.ts); after sign-in the page is saved and
 * the rest happens at /onboarding/setup.
 */
import { toPaise } from "@/lib/food/rules";
import { hostStateKeysFor, type HostAnswers, type HostStateKey } from "@/lib/host/rules";
import type { AudienceBand, BusinessType } from "./catalog";

export const SCREENS = ["kind", "basics", "first", "photos", "states", "signin", "flat", "food", "send"] as const;
export type Screen = (typeof SCREENS)[number];

/** What this person still goes through: `guest` signs in on the way; `flat`: no paper was sent and no flat is confirmed. */
export type Road = { guest: boolean; flat: boolean };

/** The screens of one person, in order. Eight for a new host, nine with food (its food-safety part stands alone). */
export function screensFor(type: BusinessType | null, road: Road): Screen[] {
  return SCREENS.filter((s) => (s === "first" ? type !== "event" : s === "signin" ? road.guest : s === "flat" ? road.flat : s === "food" ? type === "food" : true));
}

/** "Step 3 of 8": always counted, never a fixed number. */
export function stepOf(screen: Screen, type: BusinessType | null, road: Road): { step: number; total: number } {
  const all = screensFor(type, road);
  return { step: all.indexOf(screen) + 1, total: all.length };
}

/** The road in an address, so the count stays the same on every screen of one visit. */
export const roadCode = (r: Road) => `${r.guest ? "g" : ""}${r.flat ? "f" : ""}` || "0";
export function parseRoad(v: unknown): Road | null {
  return typeof v === "string" && /^(0|gf?|f)$/.test(v) ? { guest: v.startsWith("g"), flat: v.endsWith("f") } : null;
}

export const SETUP_PATH = "/onboarding/setup";
/** Where someone signs in from set-up, and which kind of page waits for them. */
export const signInRoad = (type: BusinessType | null) => `${SETUP_PATH}${type ? `?k=${type}` : ""}`;
/** The kind behind `next` when a sign-in is step 6 of set-up; null when it is any other sign-in. */
export function setupSignIn(next: string | undefined): { type: BusinessType | null } | null {
  const m = /^\/onboarding\/setup(?:\?k=(class|food|service|made|event))?$/.exec(next ?? "");
  return m ? { type: (m[1] as BusinessType | undefined) ?? null } : null;
}

export const AGES = ["2-4", "5-7", "8-10", "11-13", "adults"] as const;
type Ages = (typeof AGES)[number];
const ALLERGY = ["milk", "egg", "gluten", "peanuts", "tree_nuts", "soy", "sesame", "mustard", "none"] as const;
export const CYCLES = ["monthly", "per_session", "one_time"] as const;
export const SEATS_MAX = 200;

/** Screen 3 as it stands in the boxes: half filled is fine. The first batch of a class, or the first thing on the list. */
export type SetupFirst = {
  days: number[];
  start: string;
  /** "" = one hour later. */
  end: string;
  ages: Ages | "";
  seats: number;
  /** Fee or price, as typed. */
  price: string;
  cycle: (typeof CYCLES)[number];
  item: string;
  veg: "veg" | "egg" | "";
  allergens: string[];
  /** Made at home: some ready now, or made to order. */
  mode: "stock" | "order" | "";
  count: number;
};
export const emptyFirst: SetupFirst = { days: [], start: "", end: "", ages: "", seats: 12, price: "", cycle: "monthly", item: "", veg: "", allergens: [], mode: "", count: 1 };

const whole = (v: unknown, min: number, max: number, other: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : other);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | "" => ((list as readonly unknown[]).includes(v) ? (v as T) : "");

/** Anything a phone may hold → clean answers. */
export function parseFirst(value: unknown): SetupFirst {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
  const list = (x: unknown) => (Array.isArray(x) ? [...new Set(x as unknown[])] : []);
  const time = (x: unknown) => (/^(0[6-9]|1\d|2[0-2]):(00|30)$/.test(text(x, 5)) && x !== "22:30" ? (x as string) : "");
  const start = time(v.start) < "22:00" ? time(v.start) : "";
  return {
    days: list(v.days).filter((d): d is number => whole(d, 1, 7, 0) > 0).sort((a, b) => a - b),
    start,
    end: start && time(v.end) > start ? time(v.end) : "",
    ages: oneOf(AGES, v.ages),
    seats: whole(v.seats, 1, SEATS_MAX, emptyFirst.seats),
    price: text(v.price, 12),
    cycle: oneOf(CYCLES, v.cycle) || "monthly",
    item: text(v.item, 60),
    veg: oneOf(["veg", "egg"] as const, v.veg),
    allergens: list(v.allergens).filter((a): a is string => (ALLERGY as readonly unknown[]).includes(a)),
    mode: oneOf(["stock", "order"] as const, v.mode),
    count: whole(v.count, 1, 60, 1),
  };
}

export function parseAnswers(value: unknown): HostAnswers {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return Object.fromEntries(hostStateKeysFor("class").flatMap((k) => (typeof v[k] === "boolean" ? [[k, v[k]]] : []))) as HostAnswers;
}

export type FirstNeed = "days" | "start" | "ages" | "fee" | "item" | "price" | "mark" | "allergens" | "eggmark" | "mode";
/** A fee: whole rupees, 0 to 1,00,000 (the same limit as the batch form). */
export const feeOf = (typed: string) => {
  const p = toPaise(typed);
  return p !== null && p % 100 === 0 && p <= 100000 * 100 ? p / 100 : null;
};

/** What screen 3 still needs, first thing first; null = done. */
export function firstNeeds(type: BusinessType, f: SetupFirst): FirstNeed | null {
  if (type === "event") return null;
  if (type === "class") return !f.days.length ? "days" : !f.start ? "start" : !f.ages ? "ages" : feeOf(f.price) === null ? "fee" : null;
  if (!f.item.trim()) return "item";
  if (toPaise(f.price) === null) return "price";
  if (type === "food") return !f.veg ? "mark" : !f.allergens.length || (f.allergens.includes("none") && f.allergens.length > 1) ? "allergens" : (f.veg === "egg") !== f.allergens.includes("egg") ? "eggmark" : null;
  return type === "made" && !f.mode ? "mode" : null;
}

/** The first "Host states" line without an answer. */
export function stateMissing(type: BusinessType, a: HostAnswers): HostStateKey | null {
  return hostStateKeysFor(type).find((k) => typeof a[k] !== "boolean") ?? null;
}

/** One hour later, as the batch form fills it in: never past 10 PM. */
export const hourLater = (hm: string) => (hm > "21:00" ? "22:00" : `${String(Number(hm.slice(0, 2)) + 1).padStart(2, "0")}${hm.slice(2)}`);

export const endOf = (f: Pick<SetupFirst, "start" | "end">) => (f.start ? f.end || hourLater(f.start) : "");

/** Screen 3 as host_setup_save reads it; null when it isn't complete (the page is saved, and "What's left" names it). */
export function firstToSave(type: BusinessType, f: SetupFirst, style: string): Record<string, unknown> | null {
  if (type === "event" || firstNeeds(type, f)) return null;
  if (type === "class") return { name: style.slice(0, 60), days: f.days, start: f.start, end: endOf(f), age_band: f.ages, capacity: f.seats, fee: feeOf(f.price), cycle: f.cycle };
  const base = { name: f.item.trim(), price_paise: toPaise(f.price) };
  if (type === "food") return { ...base, veg: f.veg, allergens: f.allergens };
  return type === "made" ? { ...base, stock: f.mode === "stock" ? f.count : null, lead_days: f.mode === "order" ? f.count : null } : base;
}

/** Who the page is for follows the first batch, so nobody is asked twice and the filters find it. */
export function audienceOf(type: BusinessType, f: SetupFirst, was: AudienceBand[]): AudienceBand[] {
  return type === "class" ? (f.ages ? [f.ages] : was) : type === "event" ? was : ["everyone"];
}

/** What a saved page still needs (private.setup_state) and the screen that asks for it, in order. */
const ASKS: Record<string, Screen> = { first: "first", photos: "photos", states: "states", flat: "flat", fssai: "food", declaration: "food" };
export function nextScreen(left: readonly string[], skip: readonly Screen[] = []): Screen {
  return (["first", "photos", "states", "flat", "food"] as const).find((s) => !skip.includes(s) && left.some((l) => ASKS[l] === s)) ?? "send";
}
