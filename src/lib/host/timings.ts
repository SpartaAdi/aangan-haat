/**
 * "When" (S4, Aditya round 2): picked, not typed. Pure + unit-tested; mirrors private.timings_valid in SQL.
 * Rendered in the viewer's language from the stored picks; an English line is also saved (timings_note).
 */
export type Timings = {
  mode: "times" | "appointment" | "message";
  /** 1 = Monday … 7 = Sunday */
  days: number[];
  start?: string; // "16:30"
  end?: string; // "17:30"
  note?: string;
};

export const NOTE_MAX = 80;

/** Every half hour from 6 AM to 10 PM — enough for classes, tiffin pick-ups and evening sessions. */
export const TIME_OPTIONS: string[] = Array.from({ length: (22 - 6) * 2 + 1 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`;
});

const HM = /^([01]\d|2[0-3]):(00|30)$/;

export function timingsValid(t: Timings): boolean {
  if (!["times", "appointment", "message"].includes(t.mode)) return false;
  if (new Set(t.days).size !== t.days.length || t.days.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) return false;
  if (t.start && !HM.test(t.start)) return false;
  if (t.end && (!HM.test(t.end) || !t.start || t.end <= t.start)) return false;
  if (t.note !== undefined && (t.note.trim().length < 1 || t.note.trim().length > NOTE_MAX)) return false;
  if (t.mode === "times" && (t.days.length === 0 || !t.start)) return false;
  return true;
}

/** Strips empty parts and sorts days, so the stored value is always tidy. */
export function cleanTimings(t: Timings): Timings {
  const out: Timings = { mode: t.mode, days: [...new Set(t.days)].sort((a, b) => a - b) };
  if (t.start) out.start = t.start;
  if (t.start && t.end) out.end = t.end;
  const note = t.note?.replace(/\s+/g, " ").trim();
  if (note) out.note = note;
  return out;
}

export type TimingLabels = {
  /** Short day names, index 0 = Monday. */
  days: string[];
  everyDay: string;
  weekdays: string;
  weekends: string;
  appointment: string;
  message: string;
  from: (time: string) => string;
};

/** "4:30 PM", "10 AM" */
function clock(hm: string): { text: string; ampm: "AM" | "PM" } {
  const [h, m] = hm.split(":").map(Number) as [number, number];
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { text: m ? `${h12}:${String(m).padStart(2, "0")}` : String(h12), ampm };
}

/** "4:30–5:30 PM", "11 AM–1 PM", "from 4:30 PM" */
export function timeRange(start?: string, end?: string, from?: (t: string) => string): string {
  if (!start) return "";
  const a = clock(start);
  if (!end) return from ? from(`${a.text} ${a.ampm}`) : `${a.text} ${a.ampm}`;
  const b = clock(end);
  return a.ampm === b.ampm ? `${a.text}–${b.text} ${b.ampm}` : `${a.text} ${a.ampm}–${b.text} ${b.ampm}`;
}

/** "Every day", "Weekdays", "Weekends", "Mon–Sat" (3+ in a row), "Mon, Wed, Fri" */
export function dayText(days: number[], L: TimingLabels): string {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (!d.length) return "";
  if (d.length === 7) return L.everyDay;
  if (d.join() === "1,2,3,4,5") return L.weekdays;
  if (d.join() === "6,7") return L.weekends;
  const name = (n: number) => L.days[n - 1] ?? "";
  const consecutive = d.every((v, i) => i === 0 || v === (d[i - 1] ?? 0) + 1);
  if (consecutive && d.length >= 3) return `${name(d[0]!)}–${name(d[d.length - 1]!)}`;
  return d.map(name).join(", ");
}

/** The one line neighbours read: "Mon, Wed, Fri · 4:30–5:30 PM · Orders by 8 PM". */
export function timingsLine(t: Timings, L: TimingLabels): string {
  const parts: string[] = [];
  if (t.mode === "appointment") parts.push(L.appointment);
  if (t.mode === "message") parts.push(L.message);
  const days = dayText(t.days, L);
  if (days) parts.push(days);
  const time = timeRange(t.start, t.end, L.from);
  if (time) parts.push(time);
  if (t.note?.trim()) parts.push(t.note.trim());
  return parts.join(" · ");
}

export const EN_LABELS: TimingLabels = {
  days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  everyDay: "Every day",
  weekdays: "Weekdays",
  weekends: "Weekends",
  appointment: "By appointment",
  message: "Message me to fix a time",
  from: (time) => `from ${time}`,
};

/** Ready-made starting points (tap → the whole form fills in, then she adjusts). */
export const TIMING_EXAMPLES: Record<"class" | "food" | "service" | "made" | "event", Timings[]> = {
  class: [
    { mode: "times", days: [1, 3, 5], start: "16:30", end: "17:30" },
    { mode: "times", days: [2, 4], start: "17:00", end: "18:00" },
    { mode: "times", days: [6, 7], start: "10:00", end: "11:30" },
    { mode: "times", days: [1, 2, 3, 4, 5], start: "18:30", end: "19:30" },
  ],
  food: [
    { mode: "times", days: [1, 2, 3, 4, 5], start: "12:30", end: "13:30", note: "Lunch tiffin, order by 9 AM" },
    { mode: "times", days: [6, 7], start: "11:00", end: "19:00", note: "Order a day before" },
    { mode: "message", days: [], note: "Orders by 8 PM for the next day" },
  ],
  service: [
    { mode: "appointment", days: [1, 2, 3, 4, 5, 6], start: "10:00", end: "18:00" },
    { mode: "appointment", days: [6, 7], start: "11:00", end: "17:00" },
    { mode: "message", days: [] },
  ],
  made: [
    { mode: "message", days: [], note: "Custom orders take 3–4 days" },
    { mode: "times", days: [6, 7], start: "11:00", end: "18:00", note: "See what's ready" },
    { mode: "appointment", days: [1, 2, 3, 4, 5, 6, 7], start: "10:00", end: "20:00" },
  ],
  event: [
    { mode: "times", days: [7], start: "16:00", end: "18:00" },
    { mode: "times", days: [6], start: "11:00", end: "13:00" },
    { mode: "message", days: [], note: "Dates shared on WhatsApp" },
  ],
};

/** Labels from the "when" messages (works with next-intl's server or client translator). */
export function labelsFrom(t: (key: string, values?: Record<string, string>) => string): TimingLabels {
  return {
    days: [1, 2, 3, 4, 5, 6, 7].map((n) => t(`d${n}`)),
    everyDay: t("everyDay"),
    weekdays: t("weekdays"),
    weekends: t("weekends"),
    appointment: t("appointment"),
    message: t("message"),
    from: (time) => t("from", { time }),
  };
}
