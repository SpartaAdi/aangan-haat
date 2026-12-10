/**
 * Tiny event sender for screens (S6b): the analytics adapter already loads with the app (AnalyticsPageview in the
 * root layout), so a screen hands its event over with a window event instead of bundling a second copy of the
 * adapter. The adapter still applies the allow-list and the privacy scrubber.
 */
export const TRACK_EVENT = "aangan-track";

export function track(event: string, props?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TRACK_EVENT, { detail: { event, props } }));
}
