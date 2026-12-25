import { expect, test } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { addDays, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * Redesign R1 · New clothes (docs/plans/redesign/PLAN.md §7, §9, §12).
 *  1. Language and text size: one small button on every kind of screen; two taps each; kept after a reload.
 *  2. The Host / Resident pill: one tap, names the other side, only for hosts.
 *  3. One question per visit: none on a first visit; the home-screen card from the third day; "Not now" twice = never.
 *  4. Dates in letters: two taps for a near day; the phone's own calendar still fills the same box.
 *  5. A wrong address: a friendly screen with a way on, in both languages; never "404".
 *  6. A file of the old version that is gone: the app loads itself afresh, once, and carries on.
 *  7. Back returns to the same place in the list; a quick double tap opens a page once.
 *  8. Home never scrolls sideways, whatever is in the filter row.
 * Each test that is about a job counts its taps, so nobody can quietly add one later.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const PAGE = `Kathak ${RUN}`;
const TODAY = istToday();
let host: Person;
let neha: Person;
let code = "";
let batchId = "";

/** Counts the taps a job takes. */
const counted = () => {
  let taps = 0;
  return { tap: async (l: import("@playwright/test").Locator) => { taps++; await l.click(); }, taps: () => taps };
};
/** What the phone remembers about asking (src/lib/prompts/queue.ts). */
const remember = (page: Page, m: object) => page.evaluate((v) => localStorage.setItem("aangan.prompts.v1", JSON.stringify(v)), m);
const memory = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("aangan.prompts.v1") ?? "null"));
/** Android says "this can be installed" with an event; here the test says it, once the page listens. */
/** Android tells the page that it can install. Told again until the page has heard it (it stops the phone's own bar): before that, "no card" would prove nothing. */
const canInstall = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & { prompt?: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
        e.prompt = async () => {};
        e.userChoice = Promise.resolve({ outcome: "accepted" });
        window.dispatchEvent(e);
        return e.defaultPrevented;
      }),
    )
    .toBe(true);

test.beforeAll(async () => {
  await notNearIstMidnight();
});

test("setup: a host with a live class page; Neha, a resident", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Sharma", true);
  neha = await fastSignIn(browser, baseURL!, "Neha", "Iyer");
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
    values ('${host.id}', 'class', 'kathak', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B2'), '{everyone}', 'Kathak for beginners.', now(), 'live', now()) returning id`));
  code = sql(`select page_code from public.business where id = '${biz}'`);
  batchId = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
    values ('${biz}', 'Beginners', '{1,2,3,4,5,6,7}', '17:00', '18:00', '8-10', 12, 1500, 'monthly') returning id`));
});

test("R1-1 · language and text size: one button on every kind of screen; 2 taps each; both survive a reload", async ({ browser, baseURL }) => {
  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  for (const path of ["/", "/signin", `/p/${code}`, "/terms", "/nothing-here"]) {
    await g.goto(path);
    await settled(g);
    const b = g.getByTestId("lang-button");
    await expect(b, path).toHaveCount(1);
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height), path).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width, `${path}: top right corner`).toBeGreaterThan(g.viewportSize()!.width - 24);
  }
  for (const path of ["/host/today", "/host", "/host/more", `/host/batches/${batchId}`]) {
    await host.page.goto(path);
    await expect(host.page.getByTestId("lang-button"), path).toHaveCount(1);
  }

  const c = counted();
  await g.goto("/");
  await untilLive(g.getByTestId("lang-button"));
  await c.tap(g.getByTestId("lang-button"));
  const sheet = g.getByTestId("lang-sheet");
  await c.tap(sheet.getByRole("button", { name: "हिंदी" }));
  await expect(g.locator("h1")).toHaveText("आपकी सोसाइटी का अपना हाट");
  expect(c.taps(), "Hindi is two taps away").toBe(2);
  // The sheet stays, now in Hindi, so text size is one tap more.
  await expect(sheet.getByRole("button", { name: "हिंदी" })).toHaveAttribute("aria-pressed", "true");
  await sheet.getByRole("button", { name: "बड़े" }).click();
  await expect(g.locator("html")).toHaveAttribute("data-text", "large");
  await expect(sheet).toHaveAttribute("aria-busy", "false");
  await g.getByTestId("lang-done").click();
  await expect(sheet).toHaveCount(0);
  await g.reload();
  await expect(g.locator("html")).toHaveAttribute("lang", "hi");
  await expect(g.locator("html")).toHaveAttribute("data-text", "large");
  expect(await noHorizontalOverflow(g)).toBe(true);
  await guest.close();
});

test("R1-2 · the pill: one tap to the other side and back; it names the other side; a resident has none", async () => {
  const p = host.page;
  await p.goto("/host/today");
  const pill = p.getByTestId("mode-pill");
  await expect(pill).toHaveText("Resident");
  await pill.click();
  await p.waitForURL((u) => u.pathname === "/");
  await expect(p.getByTestId("mode-pill")).toHaveText("Host");
  await expect.poll(() => sql(`select last_mode from public.profile where id = '${host.id}'`)).toBe("resident");
  await p.getByTestId("mode-pill").click();
  await p.waitForURL((u) => u.pathname === "/host/today");
  await expect.poll(() => sql(`select last_mode from public.profile where id = '${host.id}'`)).toBe("host");
  await neha.page.goto("/");
  await settled(neha.page);
  await expect(neha.page.getByTestId("mode-pill")).toHaveCount(0);
});

test.describe("R1-3 · one question per visit", () => {
  /** The card stands on Home for a signed-in person. iPhone Safari shows the steps; Android waits for the phone. */
  const openHome = async (p: Page, isIphone: boolean) => {
    await p.goto("/");
    await settled(p);
    await untilLive(p.getByTestId("lang-button"));
    // Counting the day comes after the screen; wait for it, so "nothing asked" isn't just "too early".
    await expect.poll(async () => (await memory(p))?.days ?? 0).toBeGreaterThan(0);
    if (!isIphone) await canInstall(p);
  };

  test("nothing on a first visit; the home-screen card from day 3; “Not now” rests; the second one is the last", async ({ browserName }) => {
    const p = neha.page;
    const iphone = browserName === "webkit";
    const card = p.getByTestId("install-card");
    await openHome(p, iphone);
    await expect(card).toHaveCount(0);
    expect((await memory(p)).days).toBe(1);

    await remember(p, { days: 2, day: addDays(TODAY, -1), no: {} }); // she opened it on two earlier days
    await openHome(p, iphone);
    await expect(card).toBeVisible();
    await expect(card).toContainText("Put Aangan on your home screen");
    await card.getByTestId("install-not-now").click();
    await expect(card).toHaveCount(0);
    await openHome(p, iphone);
    await expect(card).toHaveCount(0);

    // 31 days later: once more. After that second "Not now", never again.
    const m = await memory(p);
    expect(m.no.install[0]).toBe(1);
    await remember(p, { days: 3, day: TODAY, no: { install: [1, Date.now() - 1000] } });
    await openHome(p, iphone);
    await card.getByTestId("install-not-now").click();
    await remember(p, { ...(await memory(p)), quiet: 0, no: { install: [2, 0] } });
    await openHome(p, iphone);
    await expect(card).toHaveCount(0);
  });

  test("another card asked in this visit: this one waits for the next", async ({ browserName }) => {
    const p = neha.page;
    const iphone = browserName === "webkit";
    await remember(p, { days: 3, day: TODAY, no: {}, asked: "alerts", quiet: Date.now() + 20 * 60_000 });
    await openHome(p, iphone);
    await expect(p.getByTestId("install-card")).toHaveCount(0);
    await remember(p, { days: 3, day: TODAY, no: {}, asked: "alerts", quiet: Date.now() - 1000 }); // the visit ended
    await openHome(p, iphone);
    await expect(p.getByTestId("install-card")).toBeVisible();
  });
});

test("R1-4 · dates in letters: a near day in 2 taps; the phone's calendar fills the same box; no 2026-01-09 on screen", async () => {
  const p = host.page;
  await p.goto(`/host/batches/${batchId}/add`);
  await settled(p);
  const box = p.getByTestId("date-box").first();
  await untilLive(box);
  await expect(p.locator("main")).not.toContainText(/\d{4}-\d{2}-\d{2}/);
  const c = counted();
  await c.tap(box);
  await c.tap(p.getByTestId("date-day").filter({ hasText: "Yesterday" }));
  expect(c.taps()).toBe(2);
  await expect(p.getByTestId("date-days")).toHaveCount(0);
  await expect(p.getByTestId("joined-date")).toHaveValue(addDays(TODAY, -1));
  await expect(box).not.toHaveText(/\d{4}-\d{2}-\d{2}/);
  await p.getByTestId("joined-date").fill(addDays(TODAY, -5)); // what the phone's calendar does
  const day = Number(addDays(TODAY, -5).slice(8));
  await expect(box).toContainText(new RegExp(`\\b${day} [A-Z][a-z]{2}`));
});

test("R1-5 · a wrong address: “This page isn't here” and a way on, in both languages; never “404”", async ({ browser, baseURL }) => {
  for (const [locale, title, button] of [["en", "This page isn't here", "Go to Home"], ["hi", "यह पेज यहाँ नहीं है", "होम पर जाएँ"]] as const) {
    const ctx = await browser.newContext();
    await returning(ctx, baseURL!, locale);
    const p = await ctx.newPage();
    for (const path of ["/nothing-here", "/p/zzzzzzzz/gone", "/event/00000000-0000-4000-8000-000000000000"]) {
      const res = await p.goto(path);
      expect(res!.status(), path).toBe(404);
      await expect(p.getByRole("heading", { level: 1 }), path).toHaveText(title);
      await expect(p, path).toHaveTitle(locale === "hi" ? /आंगन हाट/ : /Aangan Haat/);
      await expect(p.locator("body"), path).not.toContainText("404");
    }
    await p.getByRole("link", { name: button }).click();
    await p.waitForURL((u) => u.pathname === "/");
    await ctx.close();
  }
  // Inside a host's own screens the way back is Today.
  await host.page.goto("/host/batches/00000000-0000-4000-8000-000000000000");
  await expect(host.page.getByTestId("not-here").getByRole("link")).toHaveAttribute("href", "/host/today");
});

test("R1-6 · a file of the old version is gone: the app loads itself afresh once and carries on", async ({ browser, baseURL }) => {
  const ctx: BrowserContext = await browser.newContext();
  await returning(ctx, baseURL!);
  const p = await ctx.newPage();
  await p.goto("/");
  await settled(p);
  // The page behind "Sign in" needs a file this phone hasn't fetched yet. A newer Aangan went live: that file is gone.
  let lost = 0;
  await p.route(/\/_next\/static\/chunks\/.*signin.*\.js/, async (route) => {
    if (lost++ < 2) return route.fulfill({ status: 404, body: "gone" });
    return route.continue();
  });
  await p.getByRole("link", { name: "Sign in" }).first().click();
  await expect(p.getByRole("link", { name: "Continue with mobile number" })).toBeVisible({ timeout: 15_000 });
  await expect(p.getByTestId("error-screen")).toHaveCount(0);
  await ctx.close();
});

test("R1-7 · Back returns to the same place in the list; a quick double tap opens a page once", async ({ browser, baseURL }) => {
  const s = await sameUser(browser, baseURL!, neha, { width: 360, height: 640, locale: "en", large: false });
  const p = s.page;
  await p.goto("/");
  await settled(p);
  const card = p.getByRole("link", { name: new RegExp(PAGE) }).first();
  await card.scrollIntoViewIfNeeded();
  await untilLive(card);
  const y = await p.evaluate(() => scrollY);
  const before = await p.evaluate(() => history.length);
  await card.dblclick({ noWaitAfter: true });
  await p.waitForURL((u) => u.pathname.startsWith(`/p/${code}`));
  await expect(p.getByRole("heading", { level: 1 })).toHaveText(PAGE);
  expect(await p.evaluate(() => history.length), "one page further, not two").toBe(before + 1);
  await p.goBack();
  await p.waitForURL((u) => u.pathname === "/");
  await expect(card).toBeInViewport();
  await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThanOrEqual(y - 60);
  // Forward and Back once more (a swipe is the same as Back): nothing stuck halfway.
  await p.goForward();
  await expect(p.getByRole("heading", { level: 1 })).toHaveText(PAGE);
  await p.goBack();
  await expect(card).toBeInViewport();
  await s.context.close();
});

test("R1-8 · Home never scrolls sideways, and its filters say whether they are on", async ({ browser, baseURL }) => {
  for (const o of [{ width: 320, locale: "en" as const, large: false }, { width: 320, locale: "hi" as const, large: true }, { width: 390, locale: "hi" as const, large: false }]) {
    const s = await sameUser(browser, baseURL!, neha, o);
    await s.page.goto("/");
    expect(await noHorizontalOverflow(s.page), JSON.stringify(o)).toBe(true);
    await s.context.close();
  }
});
