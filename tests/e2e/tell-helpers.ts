import { expect, type Page } from "./fixtures";
import { untilLive } from "./helpers";

/**
 * Redesign R2b (part 2) · Message, Change time and Extra class share one form (src/app/host/message/TellForm.tsx):
 * choose, then one button that saves and tells the parents, then the screen that says what happened.
 */

/** A day: its chip, or "Another day" when it has none. Call it once the screen is live. */
export async function pickDay(p: Page, date: string) {
  const chip = p.locator(`[data-testid="day-chip"][data-v="${date}"]`);
  await untilLive(p.getByTestId("day-other"));
  if (await chip.count()) await chip.click();
  else await p.getByTestId("day-other").fill(date);
}
/** "Other time": From, and To where it isn't an hour later. */
export async function otherTime(p: Page, from: string, to?: string) {
  await p.locator('[data-testid="time-chip"][data-v=""]').click();
  await p.getByTestId("time-from").selectOption(from);
  if (to) await p.getByTestId("time-to").selectOption(to);
}
/** The one button, then the screen that says what happened. */
export async function tellParents(p: Page) {
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("msg-send").click();
  await p.waitForURL((u) => u.pathname === "/host/message/sent");
  await expect(p.getByTestId("msg-did")).toBeVisible();
}
/** Message with one thing to say chosen. F4: it opens on the five choices; without `kind` this taps "Write my own". */
export async function openMessage(p: Page, kind: "no" | "hol" | "own" = "own") {
  await p.goto("/host/message");
  await untilLive(p.getByTestId(`msg-kind-${kind}`));
  await expect(p.getByTestId("msg-send"), "nothing to send before she has chosen").toHaveCount(0);
  await p.getByTestId(`msg-kind-${kind}`).click();
  await untilLive(p.getByTestId("msg-send"));
}
/** The one button for a class with nobody in it: saved, and nobody to tell. */
export async function saveAlone(p: Page) {
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("msg-send").click();
  await expect(p.getByTestId("tell-saved")).toHaveAttribute("data-why", "nobody");
}
