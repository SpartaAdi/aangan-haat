import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, returning, untilLive } from "./helpers";

/**
 * F3 (A29) · a page repairs itself once when one of its script files gets lost on the way (src/lib/repair/inline.ts).
 * The lost file is fetched once more and put into the page; the page itself is never loaded again. Once per file,
 * never in a loop, never after she has typed, not when the phone is offline, and not for a part that loads on a tap.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

type Seen = { pages: number; lost: string; asScript: number; fetched: number; otherFetches: number };
/**
 * Counts how often the page itself was asked for, and loses one script file of the first load: the `nth` one asked for.
 * "once": it arrives when asked again. "always": it is lost every time a page asks for it as a script, but the fetch
 * gets through. "dead": it never arrives, whoever asks.
 */
async function lose(p: Page, nth: number, how: "once" | "always" | "dead" | "never") {
  const seen: Seen = { pages: 0, lost: "", asScript: 0, fetched: 0, otherFetches: 0 };
  let n = 0;
  p.on("request", (r) => void (r.isNavigationRequest() && r.frame() === p.mainFrame() && seen.pages++));
  // As on a bad connection, the file fails a moment after the page has begun to show, not in the very first instant
  // (the limit in src/lib/repair/inline.ts: a failure before the style sheets are there is not noticed).
  const showing = new Promise<void>((d) => p.once("domcontentloaded", () => d()));
  await p.route("**/_next/static/chunks/**", async (r) => {
    const q = r.request();
    const script = q.resourceType() === "script";
    if (script && how !== "never" && ++n === nth) seen.lost = q.url();
    if (q.url() !== seen.lost) {
      if (!script) seen.otherFetches++;
      return r.continue();
    }
    if (!script) {
      if (q.method() === "GET") seen.fetched++; // (the app's own error screen asks with HEAD whether the file still exists)
      return how === "dead" ? r.abort() : r.continue();
    }
    if (++seen.asScript > 1) return how === "once" ? r.continue() : r.abort();
    await showing;
    return r.abort();
  });
  return seen;
}
/**
 * The page has finished loading: every script file has arrived or failed, and the repair lines have decided. A fetch
 * that they started would be on its way by now (the test counts it). No fixed wait.
 */
async function calm(p: Page) {
  await p.waitForLoadState("load");
  await p.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, 0))));
}

test("F3-70 · one script file is lost: it is fetched once more and put into the page; the buttons work and the page is not loaded again", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  // The first file (the one that starts all the others), one from the middle, and a late one.
  for (const nth of [1, 4, 10]) {
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const p = await context.newPage();
    const seen = await lose(p, nth, "once");
    await p.goto("/");
    await untilLive(p.locator("body")); // the page's code runs now
    await p.getByTestId("lang-button").first().click();
    await expect(p.getByTestId("lang-sheet"), `file ${nth}`).toBeVisible();
    await calm(p);
    expect(seen.lost, `file ${nth}`).toContain("/_next/static/chunks/");
    expect(seen, `file ${nth}: fetched once, added once, the page loaded once`).toMatchObject({ pages: 1, fetched: 1, asScript: 2, otherFetches: 0 });
    await context.close();
  }
});

test("F3-71 · the file is lost again and again: one more try and no third; never a loop, and the page is never loaded again", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  // 1 · The fetch gets through, but the file is lost again when the page takes it in: that was the one try.
  const a = await browser.newContext();
  await returning(a, baseURL!);
  const p = await a.newPage();
  const seen = await lose(p, 1, "always");
  await p.goto("/");
  await expect.poll(() => seen.asScript).toBe(2);
  await calm(p);
  expect(seen, "no third try").toMatchObject({ pages: 1, fetched: 1, asScript: 2, otherFetches: 0 });
  // The page still stands there to be read, as before this repair existed.
  await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await a.close();

  // 2 · The file never arrives, also not when fetched: one fetch, nothing is put into the page, nothing more happens.
  const b = await browser.newContext();
  await returning(b, baseURL!);
  const q = await b.newPage();
  const dead = await lose(q, 1, "dead");
  await q.goto("/");
  await expect.poll(() => dead.fetched).toBe(1);
  await calm(q);
  expect(dead, "one fetch and that is all").toMatchObject({ pages: 1, fetched: 1, asScript: 1, otherFetches: 0 });
  await expect(q.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await b.close();
});

test("F3-72 · she has typed something, or the phone is offline, or it is a part that loads on a tap: the page is left alone", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  // 1 · Typed before the file got lost: nothing is fetched, nothing is added, her words stay.
  const a = await browser.newContext();
  await returning(a, baseURL!);
  const p = await a.newPage();
  let go!: () => void;
  const gate = new Promise<void>((d) => (go = d));
  const asked = { pages: 0, fetches: 0 };
  p.on("request", (r) => void (r.isNavigationRequest() && r.frame() === p.mainFrame() && asked.pages++));
  await p.route("**/_next/static/chunks/**", async (r) => {
    if (r.request().resourceType() !== "script") asked.fetches++;
    await gate;
    return r.abort();
  });
  await p.goto("/", { waitUntil: "domcontentloaded" }); // the whole page is there; its script files are still on their way
  const box = p.getByTestId("search-input");
  // On a full Home the list arrives a moment after the frame, and the page shows it one frame later: wait for the box she sees.
  await expect(box).toBeVisible();
  await box.pressSequentially("rajma");
  await expect(box).toHaveValue("rajma");
  go();
  await calm(p);
  expect(asked).toEqual({ pages: 1, fetches: 0 });
  await expect(box).toHaveValue("rajma");
  await a.close();

  // 2 · Offline: nothing is fetched.
  const b = await browser.newContext();
  await returning(b, baseURL!);
  await b.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false }));
  const q = await b.newPage();
  const off = await lose(q, 1, "always");
  await q.goto("/");
  await calm(q);
  expect(off).toMatchObject({ pages: 1, fetched: 0, asScript: 1 });
  await b.close();

  // 3 · A part that loads on a tap is not these lines' business: the app's own "Something went wrong" looks after it.
  // (webpack marks the files it loads on a tap with data-webpack; this one is made here, so nothing else reacts to it.)
  const c = await browser.newContext();
  await returning(c, baseURL!);
  const r = await c.newPage();
  const tap = { script: 0, fetched: 0 };
  await r.route("**/_next/static/chunks/f3-on-tap.js", (x) => {
    if (x.request().resourceType() === "script") tap.script++;
    else tap.fetched++;
    return x.abort();
  });
  await r.goto("/");
  await untilLive(r.locator("body"));
  await r.evaluate(() => {
    const s = document.createElement("script");
    s.setAttribute("data-webpack", "f3");
    s.nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
    s.src = "/_next/static/chunks/f3-on-tap.js";
    document.head.appendChild(s);
  });
  await expect.poll(() => tap.script).toBe(1);
  await calm(r);
  expect(tap, "the repair lines did not fetch the on-tap file").toEqual({ script: 1, fetched: 0 });
  // The same file without webpack's mark is theirs: fetched once (it fails again here), and that is all.
  await r.evaluate(() => {
    const s = document.createElement("script");
    s.nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
    s.src = "/_next/static/chunks/f3-on-tap.js";
    document.head.appendChild(s);
  });
  await expect.poll(() => tap.fetched).toBe(1);
  await calm(r);
  expect(tap).toEqual({ script: 2, fetched: 1 });
  await c.close();
});

test("F3-73 · a healthy page fetches nothing twice, and the repair lines are the first thing in every page", async ({ context, page: p, baseURL, request }) => {
  await returning(context, baseURL!);
  const seen = await lose(p, 0, "never");
  await p.goto("/");
  await untilLive(p.locator("body"));
  await calm(p);
  expect(seen).toMatchObject({ pages: 1, fetched: 0, otherFetches: 0, lost: "" });
  for (const path of ["/", "/signin", "/terms", "/search"]) {
    const html = await (await request.get(path)).text();
    const body = html.slice(html.indexOf("<body"));
    const at = body.indexOf('addEventListener("error"');
    expect(at, path).toBeGreaterThan(0);
    // Nothing that is loaded stands before them: no script file, no picture, no style sheet.
    expect(body.slice(0, at), path).not.toMatch(/<(script[^>]*\ssrc=|img|link)\b/);
    expect(body.slice(0, at).match(/<script\b/g)?.length, path).toBe(1);
  }
});
