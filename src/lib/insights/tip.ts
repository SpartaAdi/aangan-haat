import type { Tip } from "./load";

/** R4b · The tip for a quiet Today: another one every 15 days. A tip about attendance is for a host with classes. */
export function tipForToday(tips: Tip[], todayIso: string, classes: boolean): Tip | null {
  const fit = classes ? tips : tips.filter((x) => x.slug !== "mark-same-day");
  if (!fit.length) return null;
  return fit[Math.floor(Date.parse(`${todayIso}T00:00:00Z`) / (15 * 86_400_000)) % fit.length] ?? null;
}
