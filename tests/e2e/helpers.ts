import fs, { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** Settings from .env.local (local Supabase). Sign-in tests are skipped when it isn't configured. */
export function localEnv(): Record<string, string> {
  try {
    return Object.fromEntries(
      readFileSync(".env.local", "utf8")
        .split("\n")
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => {
          const i = l.indexOf("=");
          return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")];
        }),
    );
  } catch {
    return {};
  }
}
const env = localEnv();
export const hasLocalSupabase = /127\.0\.0\.1|localhost/.test(env.SUPABASE_URL ?? "");
export const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54334";

/** A returning visitor: the language is chosen (so "हिंदी में देखें" isn't offered any more). */
export async function returning(context: BrowserContext, baseURL: string, locale: "en" | "hi" = "en") {
  await context.addCookies([{ name: "NEXT_LOCALE", value: locale, url: baseURL }]);
}

/**
 * A fresh Indian mobile each run (fake Firebase in the browser, code 123456 → real Send SMS Hook → Supabase).
 * Never with "1507" in it: that is the flat several privacy tests search a page for (one number in 1,400 had it).
 */
export function randomMobile(): string {
  const mobile = `98${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  return mobile.includes("1507") ? randomMobile() : mobile;
}
export const FAKE_SMS_CODE = "123456";

export async function emailCode(address: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`);
    const list = (await res.json()) as { messages?: Array<{ Subject: string }> };
    const code = list.messages?.[0]?.Subject.match(/\d{6}/)?.[0];
    if (code) return code;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("no email code arrived");
}

export async function signInWithMobile(page: Page, mobile: string) {
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await page.getByText("We sent a code to").waitFor();
  await page.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
}

/**
 * F3 (A29): a page whose script files got lost loads itself once more (src/lib/repair/inline.ts). A test that loses
 * them on purpose waits here until that one repair is over, as a person would who hasn't touched the page yet.
 */
export async function repaired(page: Page) {
  await expect
    .poll(() => page.evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload" && document.readyState !== "loading").catch(() => false), { timeout: 15_000 })
    .toBe(true);
}

/** F3 (A7): the name is the first of two short screens. "Next" shows the second one, with the choices. */
export async function toChoices(page: Page) {
  await page.getByTestId("signup-next").click();
  await expect(page.getByTestId("signup-step2")).toBeVisible();
}

/** R3a: name and choices are one form, with one button that saves. F3 (A7): in two short screens, "Next" between them.
 *  Both ticks still start empty and still have to be made.
 *  With a trial request waiting that button says "Agree and send request" (R3a part 2). */
export async function nameAndConsent(page: Page, first = "Asha", last = "K", button = "Agree and continue") {
  await page.waitForURL("**/signin/name");
  await page.getByLabel("First name").fill(first);
  await page.getByLabel("Last name").fill(last);
  await toChoices(page);
  await page.getByLabel("I am 18 or older").check({ force: true });
  await page.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
  await page.getByRole("button", { name: button }).click();
}

/**
 * S10d · "the page has settled", web-first (replaces waitForLoadState("networkidle"), which never settles on CI WebKit
 * while any request stays open): every file in the page's HTML has loaded, React has started on the page, its heading
 * or main area (when it has one) is visible, and nothing on it is still busy ([aria-busy="true"]).
 */
export async function settled(page: Page, anchor?: import("@playwright/test").Locator) {
  await page.waitForLoadState("load");
  // R2b: a screen that forwards (an old address, someone without a page) loads first and then opens the next one by
  // itself. Next.js marks it with #__next-page-redirect. Reading it at that moment fails: wait for the last screen.
  let type = "";
  await expect(async () => {
    type = await page.evaluate(() => (document.readyState !== "complete" || document.getElementById("__next-page-redirect") ? "" : document.contentType));
    expect(type, "still forwarding to another screen").not.toBe("");
  }).toPass({ timeout: 15_000 });
  // A JSON or text response (e.g. /api/feed-count) has no page to start: loaded is settled.
  if (type !== "text/html") return;
  await untilLive(page.locator("body"));
  const main = anchor ?? page.locator("main, h1").first();
  if (anchor || (await page.locator("main, h1").count()) > 0) await expect(main).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
}

/**
 * R1 (redesign): language and text size sit behind one small button at the top right of every screen. Opens it, picks
 * the language, waits until the page itself is in it, closes the sheet. Two taps for the person: the button, the language.
 */
export async function switchLanguage(page: Page, to: "en" | "hi") {
  const button = page.getByTestId("lang-button").first();
  await untilLive(button);
  await button.click();
  await page.getByTestId("lang-sheet").getByRole("button", { name: to === "hi" ? "हिंदी" : "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", to);
  await expect(page.getByTestId("lang-sheet")).toHaveAttribute("aria-busy", "false");
  await page.getByTestId("lang-done").click();
  await expect(page.getByTestId("lang-sheet")).toHaveCount(0);
}

/** Waits for the page to settle (e.g. after a language switch re-renders it), then checks for sideways scroll. */
export async function noHorizontalOverflow(page: Page): Promise<boolean> {
  await settled(page);
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

/**
 * One holder at a time across Playwright workers on this machine (both phone projects share one local database).
 * For a spec that flips app-wide state, e.g. host-page.spec.ts and private.app_setting photo_review: hold it for the
 * whole file. A lock older than `staleMs` (a crashed worker) is taken over. Returns the release function.
 */
export async function holdLock(name: string, o: { waitMs?: number; staleMs?: number } = {}): Promise<() => void> {
  const dir = path.join(os.tmpdir(), `aangan-e2e-${name}.lock`);
  const until = Date.now() + (o.waitMs ?? 240_000);
  for (;;) {
    try {
      fs.mkdirSync(dir);
      return () => fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      const age = Date.now() - (fs.statSync(dir, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > (o.staleMs ?? 300_000)) fs.rmSync(dir, { recursive: true, force: true });
      else if (Date.now() > until) throw new Error(`waited too long for the ${name} lock`);
      else await new Promise((r) => setTimeout(r, 250));
    }
  }
}

const SENDING = "aangan-e2e-photos-";
const sending = () =>
  fs.readdirSync(os.tmpdir()).filter((d) => d.startsWith(SENDING) && Date.now() - (fs.statSync(path.join(os.tmpdir(), d), { throwIfNoEntry: false })?.mtimeMs ?? 0) < 400_000);

/**
 * R5b · Whether a sent photo waits for Aditya or is live at once is one switch for the whole app, and one test turns it
 * (host-page.spec.ts, "post mode"). A test that sends photos and expects them to wait is on record while it runs: any
 * number of them side by side, only never while the switch is turned. fixtures.ts does it for the files named there.
 * Returns the release function.
 */
export async function photosWait(): Promise<() => void> {
  const mine = path.join(os.tmpdir(), `${SENDING}${process.pid}-${Math.random().toString(36).slice(2, 8)}`);
  const release = () => fs.rmSync(mine, { recursive: true, force: true });
  const free = await holdLock("photo-switch", { waitMs: 400_000, staleMs: 420_000 }); // held only while the switch is being turned
  fs.mkdirSync(mine);
  free();
  return release;
}

/** The one test that turns the switch: whoever is sending photos finishes first, and nobody new starts. Turn it back before releasing. */
export async function photoSwitch(): Promise<() => void> {
  const release = await holdLock("photo-switch", { staleMs: 420_000 });
  for (const until = Date.now() + 300_000; sending().length; await new Promise((r) => setTimeout(r, 500)))
    if (Date.now() > until) {
      release();
      throw new Error("waited too long for the tests that send photos");
    }
  return release;
}

/**
 * Waits until React has hydrated this element (its event handlers are attached). On WebKit a tap that lands
 * before that does nothing, and "networkidle" isn't proof of it. React marks hydrated DOM nodes with __reactProps$….
 */
export async function untilLive(el: import("@playwright/test").Locator) {
  await el.waitFor();
  for (let i = 0; i < 100; i++) {
    if (await el.evaluate((n) => Object.keys(n).some((k) => k.startsWith("__reactProps$")))) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("the screen never finished starting up (no React handlers on the element after 10 s)");
}

/**
 * R3b · "Can't come?": the button, then the sheet with the three answers. `on` = the page, or the card of one child.
 * Returns the sheet, once it stands there (its code comes on the tap).
 */
export async function cantCome(page: import("@playwright/test").Page, on: import("@playwright/test").Locator | import("@playwright/test").Page = page) {
  const button = on.getByTestId("cant-come").first();
  await untilLive(button);
  await button.click();
  const sheet = page.getByTestId("cant-come-sheet");
  await sheet.waitFor();
  return sheet;
}

/**
 * S-INFRA (Aditya, 15 Dec 2026): a speed limit in ms. On a local run it fails the test as before; on CI (shared,
 * slower machines) a miss is a GitHub warning + report annotation instead of a failure. Real speed is measured on
 * Production by Vercel Speed Insights.
 */
export function speedBound(ms: number, limit: number, label: string): void {
  if (!process.env.CI) {
    expect(ms, label).toBeLessThan(limit);
    return;
  }
  if (ms < limit) return;
  const note = `${label}: ${Math.round(ms)} ms (limit ${limit} ms, CI warning only)`;
  console.log(`::warning::${note}`);
  test.info().annotations.push({ type: "speed-warning", description: note });
}

// ---------- S-TEST · waits for a real event instead of a fixed sleep ----------

/**
 * The element's own CSS animations and transitions have finished (a toast's entry slide, a step's 220 ms slide-in).
 * Endless ones (spinners, skeleton pulse) and ones tied to scrolling (the top bar's line, R1) are ignored. getAnimations() flushes styles, so a transition that a render
 * just started is already counted.
 */
export async function animationsDone(el: import("@playwright/test").Locator, o: { subtree?: boolean } = {}) {
  await el.waitFor();
  await expect
    .poll(() =>
      el.evaluate(
        (n, subtree) => n.getAnimations({ subtree }).filter((a) => a.timeline === document.timeline && (a.playState === "running" || a.pending) && a.effect?.getComputedTiming().endTime !== Infinity).length,
        o.subtree ?? true,
      ),
    )
    .toBe(0);
}

/** Lets the page run one macrotask (React commits in one); MessageChannel is not faked by page.clock. */
const turn = () => new Promise<void>((r) => {
  const c = new MessageChannel();
  c.port1.onmessage = () => r();
  c.port2.postMessage(0);
});

/**
 * Starts counting the page's requests. The returned `idle()` resolves once no request is open and none started
 * across two turns of the page: the screen has loaded every lazy piece and answered every server call it makes on
 * its own. Use it before asserting that something did NOT appear (a button, a sheet): "decided", not "waited long".
 * Call before the navigation or tap whose outcome you check. Requests that never end on purpose (none today) would
 * keep it waiting until the poll's timeout.
 */
export function watchRequests(page: Page): (timeout?: number) => Promise<void> {
  // The requests themselves, not a number: one that began before the counting must not be subtracted when it ends, or
  // the wait is over while another one still runs (R2b-22, 28 Dec 2026).
  const open = new Set<import("@playwright/test").Request>();
  let started = 0;
  page.on("request", (r) => {
    open.add(r);
    started++;
  });
  const done = (r: import("@playwright/test").Request) => {
    open.delete(r);
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  return async (timeout = 15_000) => {
    await expect
      .poll(
        async () => {
          if (open.size) return false;
          const before = started;
          await page.evaluate(turn);
          await page.evaluate(turn);
          return open.size === 0 && started === before;
        },
        { timeout },
      )
      .toBe(true);
  };
}

/**
 * The server holds every alert for PUSH_DELAY_MS (6 s; src/lib/push/config.ts pushDelayMs, same default) so a host's
 * Undo can cancel it, then decides in the background with nothing a test can wait for. A check that an alert was NOT
 * sent has to let that window pass. The only fixed waits left in tests/e2e besides the 30 s SMS resend rule
 * (Aditya, S-TEST Q6 option A, 21 Dec 2026). Margin: the background job's own database round trip.
 */
export const PUSH_DELAY_MS = (() => {
  const n = Number(process.env.PUSH_DELAY_MS);
  return Number.isFinite(n) && n >= 0 && n <= 20_000 ? n : 6_000;
})();
export async function pushWindowPassed(page: Page) {
  // allowed: the server's alert delay has no event to wait for (see above).
  await page.waitForTimeout(PUSH_DELAY_MS + 3_000);
}
