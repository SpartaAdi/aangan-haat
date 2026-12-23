/**
 * One small piece of "When" on its own (S13d2): screens that only print a time don't download the whole picker's rules
 * and examples (timings.ts, 1.2 KB gz). timings.ts hands it on, so nothing else changes.
 */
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
