import type { Page } from "@playwright/test";
import { expect } from "./fixtures";
import { animationsDone, settled, untilLive, watchRequests } from "./helpers";
import { q, sql, uuid } from "./phone-helpers";

/**
 * R4a · becoming a host, as a neighbour taps it. Each function does one screen and waits until the next one stands
 * there; `taps` counts what the finger does, so a test can hold the number.
 */
export type Kind = "class" | "food" | "service" | "made";
export const taps = { n: 0 };
const tap = async (el: import("@playwright/test").Locator) => {
  taps.n += 1;
  await el.click();
};

/** Two different small pictures, drawn in the browser: no file in the repo, and no two hosts share one. */
export async function twoPhotos(page: Page, n = 2): Promise<{ name: string; mimeType: string; buffer: Buffer }[]> {
  const data = await page.evaluate((count) => {
    const seed = Math.random();
    return Array.from({ length: count }, (_, i) => {
      const c = document.createElement("canvas");
      c.width = 1200;
      c.height = 900;
      const g = c.getContext("2d")!;
      g.fillStyle = ["#d9c7a8", "#b9cdb0", "#c9b7d4", "#d8a99a", "#a9c4d6", "#e0d29a", "#bbb"][i % 7]!;
      g.fillRect(0, 0, 1200, 900);
      g.fillStyle = "#6b4f3a";
      g.fillRect(140 + i * 60, 500, 700, 220);
      g.fillStyle = "#fff";
      g.fillText(String(seed) + i, 30, 30);
      return c.toDataURL("image/jpeg", 0.9).split(",")[1]!;
    });
  }, n);
  return data.map((b, i) => ({ name: `room-${i + 1}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(b, "base64") }));
}

export const nextButton = (page: Page) => page.getByTestId("setup-next");
export async function onStep(page: Page, screen: string) {
  await expect(page.locator(`[data-testid="setup-step"][data-screen="${screen}"]`)).toBeVisible({ timeout: 20_000 });
}
export async function next(page: Page) {
  await tap(nextButton(page));
}
/**
 * A tap on the button at the bottom edge while something is missing. It says aria-disabled then, but it answers: it names
 * what is missing. Playwright would wait for it to be enabled, a finger doesn't.
 */
export const tapTooEarly = (button: import("@playwright/test").Locator) => button.click({ force: true });

export type Words = { hi?: boolean };
/** Screens 1 to 5. Starts on /onboarding/host. */
export async function beforeSignIn(page: Page, kind: Kind, o: { tower?: [string, string] | null | "clubhouse"; photos?: boolean; shot?: (name: string) => Promise<void> } = {}) {
  const shot = o.shot ?? (async () => undefined);
  await settled(page);
  await onStep(page, "kind");
  await shot("1-kind");
  await tap(page.getByTestId(`kind-${kind}`));
  await onStep(page, "basics");
  await tap(page.locator('[data-need="kind"] button').first());
  if (o.tower === "clubhouse") await tap(page.locator('[data-need="tower"] button').nth(1));
  else if (o.tower !== null) {
    const [block, tower] = o.tower ?? ["B", "B2"];
    if (block === "A") await tap(page.locator(`[data-need="tower"] [role="radio"]`).nth(0));
    await tap(page.getByRole("radio", { name: tower, exact: true }));
  }
  await shot("2-basics");
  await next(page);
  await onStep(page, "first");
  if (kind === "class") {
    for (const d of [1, 3, 5]) await tap(page.locator('[data-need="days"] button').nth(d - 1));
    await tap(page.locator('[data-need="start"] button').nth(1));
    await tap(page.locator('[data-need="ages"] button').nth(1));
    await page.locator('[data-need="fee"] input').fill("1500");
  } else {
    await page.locator('[data-need="item"] input').fill(kind === "food" ? "Paneer thali" : kind === "made" ? "Clay diya, set of 6" : "Blouse stitching");
    await page.locator('[data-need="price"] input').fill("180");
    if (kind === "food") {
      await tap(page.locator('[data-need="mark"] button').first());
      await tap(page.locator('[data-need="allergens"] button').first());
    }
    if (kind === "made") await tap(page.locator('[data-need="mode"] button').first());
  }
  await shot("3-first");
  await next(page);
  await onStep(page, "photos");
  if (o.photos !== false) {
    await expect(page.getByTestId("photo-input")).toBeEnabled();
    await page.getByTestId("photo-input").setInputFiles(await twoPhotos(page));
    await expect(page.getByTestId("kept-photos").locator("li")).toHaveCount(2, { timeout: 20_000 });
    await shot("4-photos");
    await next(page);
  } else await tap(page.getByTestId("setup-later"));
  await onStep(page, "states");
  await answerStates(page);
  await shot("5-states");
  await next(page);
}

/** Every line by hand, "No" for all but the first. */
export async function answerStates(page: Page) {
  const lines = page.locator('[data-need^="state-"]');
  await expect(lines.first()).toBeVisible();
  const n = await lines.count();
  for (let i = 0; i < n; i++) await tap(lines.nth(i).locator('[role="radio"]').nth(i === 0 ? 0 : 1));
}

/**
 * After sign-in the picked photos go up by themselves, and then the screen is read again. A tap in that very moment can
 * get lost in WebKit (2 of 41 runs, 28 Dec 2026: the paper wasn't chosen, or Next did nothing). A neighbour
 * needs far longer to fill in the flat than a test, so the test waits: no photo left on the phone, everything read.
 */
async function photosArrived(page: Page) {
  const read = watchRequests(page);
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          if (localStorage.getItem("aangan.keptPhotos.v1") !== "1") return 0; // never open the app's store when it keeps nothing
          const db = await new Promise<IDBDatabase>((ok, no) => {
            const r = indexedDB.open("aangan-photos", 1);
            r.onsuccess = () => ok(r.result);
            r.onerror = () => no(r.error);
          });
          const left = await new Promise<number>((ok, no) => {
            const r = db.transaction("photos").objectStore("photos").count();
            r.onsuccess = () => ok(r.result);
            r.onerror = () => no(r.error);
          });
          db.close();
          return left;
        }),
      { timeout: 20_000 },
    )
    .toBe(0);
  await expect(page.getByTestId("photos-sending")).toHaveCount(0);
  await read();
}

/** The flat with a paper, on the set-up's flat screen. */
export async function sendFlat(page: Page, flat = "1507", o: { shot?: (name: string) => Promise<void> } = {}) {
  await onStep(page, "flat");
  await untilLive(page.locator("form"));
  await photosArrived(page);
  await page.locator("#flat-number, input[name=flat]").fill(flat);
  await tap(page.locator("form fieldset").last().locator("button").first());
  const [paper] = await twoPhotos(page, 1);
  await page.locator('form input[type="file"]').first().setInputFiles(paper!);
  await o.shot?.("7-flat");
  await next(page);
}

export const still = async (page: Page) => animationsDone(page.locator("main"));

/** What the host does last: a line about themselves, the tick, Send for checking. */
export async function checkAndSend(page: Page, o: { bio?: string; shot?: (name: string) => Promise<void> } = {}) {
  await onStep(page, "send");
  await untilLive(page.locator("textarea[name=text]"));
  await page.locator("textarea[name=text]").fill(o.bio ?? "I have taught Kathak at home for six years. Small groups, and beginners are welcome.");
  const when = page.locator('[data-need="when"]');
  if (await when.count()) await tap(when.locator("section button").first());
  await tap(page.getByTestId("host-agreement-tick"));
  await o.shot?.("8-send");
  await tap(page.getByTestId("setup-send"));
  await expect(page.getByTestId("setup-sent")).toBeVisible({ timeout: 20_000 });
}

/**
 * A draft with everything filled in goes live the way it does now: the host sends it, Aditya's yes to the page
 * (admin_page_ok writes exactly this column and the audit line; its screen: r4a-live.spec.ts), the host taps Go live.
 */
export async function sendAndGoLive(page: Page, id: string) {
  await page.goto("/onboarding/setup?s=send");
  await onStep(page, "send");
  await settled(page);
  await page.getByTestId("setup-send").click();
  await expect(page.getByTestId("setup-sent")).toBeVisible({ timeout: 20_000 });
  sql(`update public.business set page_ok_at = now() where id = '${uuid(id)}'`);
  await page.goto("/host");
  await page.getByTestId("go-live").click();
  await expect(page.getByTestId("live-now")).toBeVisible({ timeout: 20_000 });
}

/** The page of a person, as the database has it. */
export const pageOf = (person: string) => JSON.parse(sql(`select coalesce((select row_to_json(b) from public.business b where owner_id = '${uuid(person)}' order by created_at desc limit 1), '{}'::json)`)) as Record<string, unknown> & { id: string };
export const personWith = (mobile: string) => sql(`select id from auth.users where phone = ${q(`91${mobile}`)}`);
