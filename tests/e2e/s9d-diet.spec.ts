import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, randomMobile, returning, settled as pageSettled, signInWithMobile, untilLive } from "./helpers";

/**
 * S9d · Bundle diet. Nothing on screen changes; these prove the moved code still arrives in time.
 * S9d-1 sign-in still works (SMS code, fake adapter) and Firebase / reCAPTCHA code is never downloaded on Home, Today or
 *        Mark attendance · S9d-2 each lazy sheet opens on the first and second tap, and pressing its button starts the
 *        download (preload on intent) · S9d-3 mark → Undo bar → Undo, also on a slow network · S9d-4 first sheet on
 *        throttled Fast 4G + 4× CPU (logged; 2× tolerance) · S9d-5 Hindi + Bigger text on the first paint ·
 *        S9d-6 offline: Mark attendance's sheet and the offline page (Hindi) still work.
 * Other sign-in methods, Filters, Undo details and offline saving are covered by signin, passkeys, s9-discovery and
 * attendance specs, unchanged.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const TODAY = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const DOW = ((d) => (d === 0 ? 7 : d))(new Date(`${TODAY}T00:00:00Z`).getUTCDay());
const OTHER_DAY = (DOW % 7) + 1;
const batchName = `Diet ${RUN}`;

type Host = { context: BrowserContext; page: Page; id: string };
let host: Host;
let batchId = "";
const sheetUrl = () => `/host/attendance/${batchId}/${TODAY}`;

/** Firebase phone auth / reCAPTCHA code: these strings appear only in those chunks. */
const SIGNIN_ONLY = /identitytoolkit|RecaptchaVerifier/;

/** Every script this page downloads (same origin), with its text. */
function scripts(page: Page) {
  const got: { url: string; body: Promise<string> }[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script" && r.url().includes("/_next/")) got.push({ url: r.url(), body: r.text().catch(() => "") });
  });
  return got;
}

async function newHost(browser: Browser, baseURL: string): Promise<Host> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto("/signin/phone?as=host");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, "Priya", "Sharma");
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  const id = uuid(sql(`select id from public.profile where phone = '91${mobile.replace(/\D/g, "")}'`));
  return { context, page, id };
}

/** Time from the tap until the sheet is on screen (Playwright's own overhead included: an upper bound). */
/** Waits until no new script has arrived for 300 ms (the preload has landed). */
async function settled(got: unknown[]) {
  let last = -1;
  await expect
    .poll(
      () => {
        const same = got.length === last;
        last = got.length;
        return same;
      },
      { intervals: [300] },
    )
    .toBe(true);
}

/** Finger down → sheet in the page, timed by the browser's own clock (Playwright's visibility polling is too coarse). */
async function openMs(page: Page, button: ReturnType<Page["getByTestId"]>) {
  await page.evaluate(() => {
    const w = window as unknown as { __open?: Promise<number> };
    w.__open = new Promise<number>((done) => {
      addEventListener(
        "pointerdown",
        () => {
          const t0 = performance.now();
          const seen = () => !!document.querySelector('[role="dialog"]');
          if (seen()) return done(0);
          const mo = new MutationObserver(() => {
            if (!seen()) return;
            mo.disconnect();
            done(Math.round(performance.now() - t0));
          });
          mo.observe(document.body, { childList: true, subtree: true });
        },
        { capture: true, once: true },
      );
    });
  });
  await button.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  return page.evaluate(() => (window as unknown as { __open: Promise<number> }).__open);
}

async function closeSheet(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.describe("S9d · bundle diet", () => {
  test("S9d-1 · sign in by SMS code; then Home, Today and Mark attendance never download Firebase or reCAPTCHA", async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    host = await newHost(browser, baseURL!);
    const biz = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', 'Diet Kathak ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Small groups, every week.', 'Every day · evening') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${biz}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${biz}', '${batchName}', '{1,2,3,4,5,6,7}', '06:00', '23:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
           values ('${biz}', '${randomMobile()}', 'Neha', 'Aarav', '5-7'), ('${biz}', '${randomMobile()}', 'Ritu', 'Bina', '5-7'),
                  ('${biz}', '${randomMobile()}', 'Kavita', 'Chirag', '5-7') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${TODAY}'::date - 40 from s`);
    // Chirag doesn't come on today's weekday: he is the one "Add a child from another day" offers.
    sql(`update public.enrollment_days set days = '{${OTHER_DAY}}' where enrollment_id = (select e.id from public.enrollment e
           join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = 'Chirag')`);

    const guestCtx = await browser.newContext();
    await returning(guestCtx, baseURL!);
    for (const [ctx, path] of [[guestCtx, "/"], [host.context, "/host/today"], [host.context, sheetUrl()]] as const) {
      const page = await ctx.newPage();
      const got = scripts(page);
      await page.goto(path);
      await pageSettled(page);
      if (path === sheetUrl()) {
        await page.getByRole("button", { name: /^Aarav:/ }).click(); // the first tap loads the Undo bar
        await expect(page.locator("[data-sonner-toast]")).toBeVisible();
      }
      const bodies = await Promise.all(got.map((g) => g.body));
      expect(got.length, `${path}: scripts seen`).toBeGreaterThan(3);
      bodies.forEach((b, i) => expect(SIGNIN_ONLY.test(b), `${path} downloaded sign-in code: ${got[i]!.url}`).toBe(false));
      await page.close();
    }
    await guestCtx.close();
    // Undo that first mark so the next tests start clean.
    sql(`delete from public.attendance where batch_id = '${batchId}'`);
  });

  test("S9d-2 · Mark attendance: pressing a sheet's button starts its download; batch, date and make-up sheets open on the 1st and 2nd tap", async () => {
    const p = host.page;
    const got = scripts(p);
    await p.goto(sheetUrl());
    await pageSettled(p);
    await expect(p.getByTestId("att-row")).toHaveCount(2);
    const before = got.length;
    // Pointer-down alone (no tap yet) starts downloading the sheet's code.
    await p.getByTestId("date-switch").dispatchEvent("pointerdown");
    await expect.poll(() => got.length, { message: "pointer-down started a download" }).toBeGreaterThan(before);
    const ms: Record<string, number[]> = {};
    for (const id of ["date-switch", "batch-switch", "add-makeup"] as const) {
      const button = p.getByTestId(id);
      await untilLive(button);
      // A finger resting on the button (or scrolling it into view) starts the download; the tap comes after.
      await button.dispatchEvent("pointerdown");
      await settled(got);
      ms[id] = [await openMs(p, button)];
      if (id === "add-makeup") await expect(p.getByTestId("makeup-pick").filter({ hasText: "Chirag" })).toBeVisible();
      await closeSheet(p);
      ms[id]!.push(await openMs(p, button));
      await closeSheet(p);
    }
    console.log(`S9d-2 · finger down → sheet in the page (ms, 1st · 2nd): ${JSON.stringify(ms)}`);
    // Target 100 ms after the preload; 3× for CI machines.
    for (const [id, [first]] of Object.entries(ms)) expect(first, `${id}: first open`).toBeLessThan(300);
  });

  test("S9d-2 · Home: Need help opens on the 1st and 2nd tap; pressing it starts the download", async ({ browser, baseURL, browserName }) => {
    // Known flake (Aditya, 15 Dec 2026, rule 4; logged in docs/STATE.md): on CI's shared WebKit runner the first
    // open took 635 ms against 300. Skipped there only; it still runs on CI's Pixel and on every local run.
    test.skip(!!process.env.CI && browserName === "webkit", "known flake on CI WebKit: see docs/STATE.md › Known flakes");
    const ctx = await browser.newContext();
    await returning(ctx, baseURL!);
    const p = await ctx.newPage();
    const got = scripts(p);
    await p.goto("/");
    await pageSettled(p);
    const help = p.getByTestId("need-help");
    await untilLive(help);
    const before = got.length;
    await help.dispatchEvent("pointerdown");
    await expect.poll(() => got.length).toBeGreaterThan(before);
    // The pointer-down above started the download; once it lands, the sheet is mounted closed (draws nothing).
    await settled(got);
    const first = await openMs(p, help);
    expect(first, "Need help: first open").toBeLessThan(300);
    await expect(p.getByTestId("help-whatsapp")).toBeVisible();
    await closeSheet(p);
    const second = await openMs(p, help);
    console.log(`S9d-2 · Home Need help: ${first} · ${second} ms`);
    await ctx.close();
  });

  test("S9d-3 · mark → Undo bar → Undo restores the row, also on a slow network", async ({ browserName }) => {
    const p = host.page;
    await p.goto(sheetUrl());
    await pageSettled(p);
    let cdp: import("@playwright/test").CDPSession | undefined;
    if (browserName === "chromium") {
      cdp = await host.context.newCDPSession(p);
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    }
    const row = p.getByTestId("att-row").filter({ hasText: "Bina" });
    const t0 = Date.now();
    await row.getByRole("button", { name: /^Bina:/ }).click();
    const toast = p.locator("[data-sonner-toast]").filter({ hasText: "Bina" });
    await expect(toast).toBeVisible();
    console.log(`S9d-3 · tap → Undo bar: ${Date.now() - t0} ms (${cdp ? "slow 4G" : "no throttle"})`);
    await expect(row).toHaveAttribute("data-status", "absent");
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(row).toHaveAttribute("data-status", "none");
    await cdp?.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await expect.poll(() => sql(`select count(*) from public.attendance a join public.enrollment e on e.id = a.enrollment_id join public.student s on s.id = e.student_id where a.batch_id = '${batchId}' and s.child_first_name = 'Bina'`)).toBe("0");
  });

  test("S9d-4 · throttled Fast 4G + 4× CPU: the first sheet is on screen within 600 ms of the tap (300 ms target × 2)", async ({ browserName, browser, baseURL }) => {
    test.skip(browserName !== "chromium", "network and CPU throttling need Chromium");
    const ctx = await browser.newContext();
    await returning(ctx, baseURL!);
    await ctx.addCookies(await host.context.cookies());
    const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const got = scripts(p);
    await p.goto(sheetUrl());
    await pageSettled(p);
    await settled(got); // the page's own downloads have stopped before the timed tap (as networkidle used to ensure)
    const button = p.getByTestId("date-switch");
    await untilLive(button);
    const ms = await openMs(p, button);
    console.log(`S9d-4 · first date sheet on throttled Fast 4G + 4× CPU: ${ms} ms`);
    expect(ms).toBeLessThan(600);
    await ctx.close();
  });

  test("S9d-5 · Hindi + Bigger text are in the first paint of Home, Today, Mark attendance and Profile", async ({ browser, baseURL }) => {
    const guestCtx = await browser.newContext();
    await returning(guestCtx, baseURL!, "hi");
    const big = { name: "aangan_text", value: "large", url: baseURL! };
    await guestCtx.addCookies([big]);
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }, big]);
    for (const [ctx, path] of [[guestCtx, "/"], [host.context, "/host/today"], [host.context, sheetUrl()], [host.context, "/profile"]] as const) {
      const page = await ctx.newPage();
      const res = await page.goto(path);
      const html = (await res!.text()).slice(0, 400);
      expect(html, path).toMatch(/<html lang="hi" data-text="large"/);
      await page.close();
    }
    await host.context.clearCookies({ name: "aangan_text" });
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await guestCtx.close();
  });

  test("S9d-6 · offline: Mark attendance's date sheet still opens; the offline page speaks Hindi", async ({ browserName, baseURL }) => {
    test.skip(browserName !== "chromium", "Playwright WebKit can't emulate offline for service workers");
    const p = host.page;
    await p.goto(sheetUrl());
    await pageSettled(p);
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15_000 });
    await host.context.setOffline(true);
    try {
      const button = p.getByTestId("date-switch");
      await untilLive(button);
      await button.click();
      await expect(p.getByTestId("date-list")).toBeVisible();
      await closeSheet(p);
      await host.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
      await p.goto("/a-page-never-visited", { waitUntil: "domcontentloaded" }).catch(() => undefined);
      await expect(p.getByRole("heading", { name: "आप offline हैं" })).toBeVisible();
      await expect(p.getByRole("button", { name: "दोबारा कोशिश करें" })).toBeVisible();
    } finally {
      await host.context.setOffline(false);
      await host.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    }
  });
});
