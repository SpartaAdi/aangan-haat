/**
 * R5b · Where a tap on a phone alert goes. One login can be a host and a parent, and the app shows one view at a time
 * (S9b, src/lib/auth/mode.ts): an alert for the other view used to end on that view's first screen, so a host never saw
 * the trial request she was told about. These three addresses go through /open, which turns the view first.
 * The phone does this when the alert is tapped, so alerts that arrived earlier are right too, and what the server sends
 * stays as it was. Every other address opens as it is.
 */
export const ALERT_VIEW = { "/host/today": "host", "/host/trials": "host", "/activities": "resident" } as const;
export type AlertScreen = keyof typeof ALERT_VIEW;

export const isAlertScreen = (path: unknown): path is AlertScreen => typeof path === "string" && Object.hasOwn(ALERT_VIEW, path);

/** Same-site paths only; anything else opens Home. */
export function alertWay(raw: string): string {
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return isAlertScreen(raw) ? `/open?to=${raw}` : raw;
}
