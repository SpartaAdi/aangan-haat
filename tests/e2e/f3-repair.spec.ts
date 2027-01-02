import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, returning, untilLive } from "./helpers";

/**
 * F3 (A29) · a page repairs itself once when one of its script files gets lost on the way (src/lib/repair/inline.ts).
 * Once only, never in a loop, never after she has typed or tapped, and not when the phone is offline.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const KEY = "aangan.repair.v1";
/** Counts how often the page itself was asked for, and loses script files: the first `lose` times one is asked for, or always. */
async function flaky(p: Page, lose: number | "always") {
  const seen = { pages: 0, lost: 0 };
  p.on("request", (r) => void (r.isNavigationRequest() && r.frame() === p.mainFrame() && seen.pages++));
  await p.route("**/_next/static/chunks/**", (r) => {
    if (r.request().resourceType() !== "script" || (lose !== "always" && seen.lost >= lose)) return r.continue();
    seen.lost++;
    return r.abort();
  });
  return seen;
}
const quiet = (p: Page, ms = 2500) => p.waitForTimeout(ms);

test("F3-70 · one script file is lost: the page loads itself once more, and then its buttons work", async ({ context, page: p, baseURL }) => {
  await returning(context, baseURL!);
  const seen = await flaky(p, 1);
  await p.goto("/");
  await expect.poll(() => seen.pages).toBe(2); // the first load, and the one repair
  await untilLive(p.locator("body")); // the page's code runs now
  await p.getByTestId("lang-button").first().click();
  await expect(p.getByTestId("lang-sheet")).toBeVisible();
  await quiet(p, 1500);
  expect(seen.pages, "once").toBe(2);
  expect(await p.evaluate((k) => sessionStorage.getItem(k), KEY)).toBe("/");
});

test("F3-71 · every script file is lost, again and again: one more load and no third; never a loop", async ({ context, page: p, baseURL }) => {
  await returning(context, baseURL!);
  const seen = await flaky(p, "always");
  await p.goto("/");
  await expect.poll(() => seen.pages).toBe(2);
  await quiet(p, 4000);
  expect(seen.pages, "no third load").toBe(2);
  // The page still stands there to be read, as before this repair existed.
  await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // Coming back to the same address in this visit: no repair a second time.
  await p.goto("/");
  await quiet(p);
  expect(seen.pages, "the visit itself, and nothing more").toBe(3);
});

test("F3-72 · she has typed something, or the phone is offline, or the tab can't keep a mark: the page is left alone", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  // 1 · Typed before the file got lost: her words stay.
  const a = await browser.newContext();
  await returning(a, baseURL!);
  const p = await a.newPage();
  let lose!: () => void;
  const gate = new Promise<void>((d) => (lose = d));
  let pages = 0;
  p.on("request", (r) => void (r.isNavigationRequest() && r.frame() === p.mainFrame() && pages++));
  await p.route("**/_next/static/chunks/**", async (r) => (await gate, r.abort()));
  await p.goto("/", { waitUntil: "domcontentloaded" }); // the whole page is there; its script files are still on their way
  const box = p.getByTestId("search-input");
  await box.pressSequentially("rajma");
  await expect(box).toHaveValue("rajma");
  lose();
  await quiet(p);
  expect(pages).toBe(1);
  await expect(box).toHaveValue("rajma");
  await a.close();

  // 2 · Offline: nothing is loaded again.
  const b = await browser.newContext();
  await returning(b, baseURL!);
  await b.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false }));
  const q = await b.newPage();
  const off = await flaky(q, "always");
  await q.goto("/");
  await quiet(q);
  expect(off.pages).toBe(1);
  await b.close();

  // 3 · A tab that can't keep the mark (private mode on some phones): no repair, because it couldn't know when to stop.
  const c = await browser.newContext();
  await returning(c, baseURL!);
  await c.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("no room");
    };
  });
  const r = await c.newPage();
  const none = await flaky(r, "always");
  await r.goto("/");
  await quiet(r);
  expect(none.pages).toBe(1);
  await c.close();
});

test("F3-73 · a healthy page is never loaded twice, and the repair lines are the first thing in every page", async ({ context, page: p, baseURL, request }) => {
  await returning(context, baseURL!);
  const seen = await flaky(p, 0);
  await p.goto("/");
  await untilLive(p.locator("body"));
  await quiet(p, 1500);
  expect(seen.pages).toBe(1);
  expect(await p.evaluate((k) => sessionStorage.getItem(k), KEY)).toBeNull();
  for (const path of ["/", "/signin", "/terms", "/search"]) {
    const html = await (await request.get(path)).text();
    const body = html.slice(html.indexOf("<body"));
    expect(body.slice(0, 400), path).toContain(KEY);
  }
});
