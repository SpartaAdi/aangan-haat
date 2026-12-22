import type { Locale } from "@/i18n/config";
import { dateRange, dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/timings";

/** S13d1 · one-off events, workshops and camps. Pure parts (types, limits, words). The database checks every rule again. */
export const EVENT_KINDS = ["event", "workshop", "camp"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const NAME_MAX = 60;
export const ABOUT_MAX = 300;
export const CAMP_DAYS = 14;
export const MESSAGE_MAX = 600;

/** What anyone may see. `seats_left` null = no limit. Never a flat, a number, or how many are going. */
export type EventCard = {
  id: string;
  name: string;
  about: string | null;
  kind: EventKind;
  start_date: string;
  end_date: string;
  start: string;
  end: string;
  place: "home" | "clubhouse";
  tower: string | null;
  age_band: string;
  age_band_to: string | null;
  price: number;
  seats_left: number | null;
  photo: string | null;
};
export type EventRow = Omit<EventCard, "about" | "photo">;

export type MyAnswer = { answer: "going" | "interested"; adults: number; children: number };
export type EventInfo = EventCard & {
  state: "open" | "started" | "cancelled" | "over" | "page_off";
  code: string;
  page: string;
  page_id: string;
  host: string | null;
  own: boolean;
  mine: MyAnswer | null;
};

export type MyEvent = Omit<EventRow, "price" | "seats_left"> & { page: string; host: string | null; adults: number; children: number; state: EventInfo["state"] };

export type HostEventRow = {
  id: string;
  name: string;
  kind: EventKind;
  start_date: string;
  end_date: string;
  start: string;
  end: string;
  status: "on" | "cancelled";
  over: boolean;
  seats: number | null;
  /** Null once the answers are gone (90 days after the event): unknown, never 0. */
  people: number | null;
  interested: number | null;
};
export type HostEvents = { live: boolean; events: HostEventRow[] };

export type Goer = { name: string | null; tower: string | null; adults: number; children: number; phone: string | null };
export type HostEvent = EventCard & {
  page_id: string;
  code: string;
  page: string;
  live: boolean;
  status: "on" | "cancelled";
  started: boolean;
  over: boolean;
  seats: number | null;
  people: number | null;
  interested: number | null;
  going: Goer[];
};

export const SAVE_PROBLEMS = ["page", "over", "name", "about", "kind", "date", "time", "place", "ages", "seats", "price", "days", "far", "past", "hours", "tower", "taken", "children", "photo", "limit", "daily", "failed"] as const;
export type SaveProblem = (typeof SAVE_PROBLEMS)[number];
export const RSVP_PROBLEMS = ["gone", "own", "started", "no_phone", "people", "adults_only", "daily", "full", "seats", "failed"] as const;
export type RsvpProblem = (typeof RSVP_PROBLEMS)[number];
export const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null => ((list as readonly unknown[]).includes(v) ? (v as T) : null);

export const eventPath = (id: string) => `/event/${id}`;
export const EVENT_PATH = /^\/event\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type When = Pick<EventCard, "start_date" | "end_date" | "start" | "end">;
/** "Sat, 3 Jan · 4–6 PM"; a camp over several days: "5–9 Jan · 10 AM–1 PM". */
export function eventWhen(e: When, locale: Locale): string {
  const date = e.start_date === e.end_date ? dayDate(e.start_date, locale) : dateRange(e.start_date, e.end_date, locale);
  return `${date} · ${timeRange(e.start, e.end)}`;
}

export const MESSAGES = ["reminder", "change", "cancel"] as const;
export type EventMessage = (typeof MESSAGES)[number];
/** Which ready messages fit: cancelled → only that one; over → none. */
export function messagesFor(e: Pick<HostEvent, "status" | "over">): EventMessage[] {
  if (e.over) return [];
  return e.status === "cancelled" ? ["cancel"] : ["reminder", "change"];
}
