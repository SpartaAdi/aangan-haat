import { existsSync } from "node:fs";
import { expect, test, type Browser, type Page } from "./fixtures";
import { hasLocalSupabase, randomMobile, returning, settled, speedBound, watchRequests } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectFits, q, recordResponses, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S9b · Part B (speed) + Part C (privacy hint) — against the LOCAL Supabase.
 * Timings are logged with their real numbers; the limits here are generous for CI runners (the phone walk S9b-M3 is
 * the real check). The database counts come from the page's perf block (src/components/aangan/PerfTrace.tsx), which
 * exists everywhere except Production.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const PAGE = `Speed Kathak ${RUN}`;
const KIDS = [`Aaru${RUN}`, `Bina${RUN}`, `Chiku${RUN}`];
let host: Person;
let neha: Person; // B2, 3 children in the class
let ritu: Person; // A3
let pageId = "";
let pageCode = "";
let batchId = "";

const tower = (code: string) => `(select id from public.tower where code = ${q(code)})`;
type Trace = { db: number; waves: number; dbMs: number; calls: Array<{ name: string; start: number; ms: number }> };
async function trace(p: Page): Promise<Trace> {
  const raw = await p.getByTestId("perf-trace").textContent({ timeout: 20_000 });
  return JSON.parse(raw ?? "{}") as Trace;
}

/** ms from a tap on a bottom-bar tab to the first visible answer: the tab lit, a skeleton, or the new address. */
async function tapAnswer(p: Page, link: string, expected: string): Promise<number> {
  return p.evaluate(
    ({ link, expected }) =>
      new Promise<number>((resolve) => {
        const a = document.querySelector<HTMLAnchorElement>(link);
        if (!a) throw new Error(`no ${link}`);
        const t0 = performance.now();
        const tick = () => {
          const lit = a.getAttribute("aria-current") === "page";
          if (lit || document.querySelector("[data-skeleton]") || location.pathname === expected) return resolve(performance.now() - t0);
          if (performance.now() - t0 > 10_000) return resolve(10_000);
          requestAnimationFrame(tick);
        };
        a.click();
        tick();
      }),
    { link, expected },
  );
}

async function guestPage(browser: Browser, baseURL: string) {
  const context = await browser.newContext();
  await returning(context, baseURL);
  return { context, page: await context.newPage() };
}

test.describe("S9b · speed, freshness, privacy hint", () => {
  test("setup: a class host, Neha (B2) with 3 children in the class, Ritu (A3)", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    host = await fastSignIn(browser, baseURL!, "Meera", "Rao", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Rao");
    ritu = await fastSignIn(browser, baseURL!, "Ritu", "Rao");
    sql(`update public.profile set tower_id = ${tower("B2")} where id in ('${host.id}', '${neha.id}')`);
    sql(`update public.profile set tower_id = ${tower("A3")} where id = '${ritu.id}'`);
    pageId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', ${tower("B2")}, '{5-7}', 'Small groups, every week.', 'Every week') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${pageId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    pageCode = sql(`select page_code from public.business where id = '${pageId}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${pageId}', ${q(`Kathak ${RUN}`)}, '{1,2,3,4,5,6,7}', '00:05', '23:55', '5-7', 10, 1500, 'monthly') returning id`),
    );
    for (const kid of KIDS) {
      sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
             values ('${pageId}', '${neha.mobile}', 'Neha', ${q(kid)}, '5-7', '${neha.id}', 'parent_confirmed') returning id)
           insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, current_date - 7 from s`);
    }
    void randomMobile;
  });

  test("S9b-5 · every tab screen has its own skeleton, and a tab tap answers at once (resident and host bars)", async () => {
    for (const f of ["(resident)/loading.tsx", "(resident)/saved/loading.tsx", "(resident)/activities/loading.tsx", "(resident)/profile/loading.tsx", "host/today/loading.tsx", "host/more/loading.tsx", "host/loading.tsx"]) {
      expect(existsSync(`src/app/${f}`), f).toBe(true);
    }
    const r = neha.page;
    await r.goto("/");
    await settled(r);
    const times: Record<string, number> = {};
    // S-TEST: each tap starts on a screen that has finished loading (was a 300 ms pause before each tap).
    const rIdle = watchRequests(r);
    for (const [label, path] of [
      ["Saved", "/saved"],
      ["My activities", "/activities"],
      ["Profile", "/profile"],
      ["Home", "/"],
    ] as const) {
      await rIdle();
      times[`resident ${label}`] = await tapAnswer(r, `nav[aria-label="Main"] a[href="${path}"]`, path);
      await r.waitForURL((u) => u.pathname === path);
      await settled(r);
    }
    const h = host.page;
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    const hIdle = watchRequests(h);
    await h.goto("/host/today");
    await settled(h);
    for (const [key, path] of [
      ["page", "/host"],
      ["more", "/host/more"],
      ["today", "/host/today"],
    ] as const) {
      await hIdle();
      times[`host ${key}`] = await tapAnswer(h, `[data-testid="host-tab-${key}"]`, path);
      await h.waitForURL((u) => u.pathname === path);
      await settled(h);
    }
    console.log("S9b-5 tap → first answer (ms):", JSON.stringify(Object.fromEntries(Object.entries(times).map(([k, v]) => [k, Math.round(v)]))));
    // Target on a phone: < 100 ms. CI runners are slow and shared: generous limit, real numbers in the log above.
    for (const [k, v] of Object.entries(times)) speedBound(v, 1000, `S9b-5 ${k}`);
  });

  test("S9b-6 · Home, Saved and Profile ask the database in at most 2 waves (Home ≤ 10 calls)", async () => {
    const p = neha.page;
    await p.goto("/");
    const home = await trace(p);
    console.log("S9b-6 Home:", home.db, "calls,", home.waves, "waves,", home.dbMs, "ms ·", home.calls.map((c) => c.name).join(" "));
    expect(home.db).toBeLessThanOrEqual(10);
    expect(home.waves).toBeLessThanOrEqual(2);
    for (const path of ["/saved", "/profile"]) {
      await p.goto(path);
      const t = await trace(p);
      console.log(`S9b-6 ${path}:`, t.db, "calls,", t.waves, "waves,", t.dbMs, "ms");
      expect(t.waves, path).toBeLessThanOrEqual(2);
    }
  });

  test("S9b-7 · after save / unsave and after marking attendance, the next screen shows the fresh state", async () => {
    const p = ritu.page;
    await p.goto("/");
    const heart = p.locator(`#c-${pageCode}`).getByTestId("save-heart");
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await p.locator('nav[aria-label="Main"] a[href="/saved"]').click();
    await p.waitForURL((u) => u.pathname === "/saved");
    await expect(p.getByTestId("saved-list")).toContainText(PAGE);
    await p.locator(`#c-${pageCode}`).getByTestId("save-heart").click();
    await expect(p.getByTestId("saved-list")).toHaveCount(0);
    await p.locator('nav[aria-label="Main"] a[href="/"]').click();
    await p.waitForURL((u) => u.pathname === "/");
    await expect(p.locator(`#c-${pageCode}`).getByTestId("save-heart")).toHaveAttribute("aria-pressed", "false");
    // Mark attendance → back to Today → the batch is no longer "Not marked". (Mode switch freshness: S9b-1 … 4.)
    const h = host.page;
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    await h.goto("/host/today");
    const status = h.getByTestId("today-batch").filter({ hasText: `Kathak ${RUN}` }).getByTestId("today-batch-status");
    await expect(status).toHaveText("Not marked");
    await h.getByTestId("tile-attendance").click();
    await expect(h.getByTestId("att-row")).toHaveCount(3);
    await h.getByTestId("all-present").click();
    await expect(h.getByTestId("att-counter")).toHaveText("3 present · 0 absent · 0 not marked");
    await expect.poll(() => sql(`select count(*) from public.attendance where batch_id = '${batchId}'`)).toBe("3");
    await h.getByTestId("back").click();
    await h.waitForURL((u) => u.pathname === "/host/today");
    await expect(status).not.toHaveText("Not marked");
  });

  test("S9b-8 · per-person facts never leak between people: Neha (B2) → guest → Ritu (A3)", async ({ browser, baseURL }) => {
    const card = (p: Page) => p.locator(`#c-${pageCode}`);
    sql(`insert into public.saved_listing (profile_id, business_id) values ('${neha.id}', '${pageId}') on conflict do nothing`);
    await neha.page.goto("/");
    await expect(card(neha.page)).toContainText("3 children from your tower");
    await expect(card(neha.page).getByTestId("save-heart")).toHaveAttribute("aria-pressed", "true");
    const g = await guestPage(browser, baseURL!);
    const read = recordResponses(g.page);
    await g.page.goto("/");
    await expect(card(g.page).getByTestId("save-heart")).toHaveAttribute("aria-pressed", "false");
    // Let Home's tab prefetches finish first: a response cut off by the next navigation never ends its body.
    await settled(g.page);
    await read(); // every response Home started has finished (web-first: no wait on network silence)
    await g.page.goto("/saved");
    await settled(g.page);
    // The message template ships with the app; a count for this page never does (as in S9-8).
    for (const r of await read()) expect(r.body, r.url).not.toContain("3 children from your tower");
    await g.context.close();
    await ritu.page.goto("/");
    await expect(card(ritu.page)).toBeVisible();
    await expect(card(ritu.page)).not.toContainText("from your tower");
    await expect(card(ritu.page).getByTestId("save-heart")).toHaveAttribute("aria-pressed", "false");
  });

  // S9c: the demand step moved from Home to a search with no results (one search box); the hint moved with it.
  test("S9b-9 · the privacy hint at “Didn't find it?” fits at 320 px, English and Hindi, Bigger text", async ({ browser, baseURL }, info) => {
    for (const locale of ["en", "hi"] as const) {
      const { context, page } = await sameUser(browser, baseURL!, neha, { width: 320, locale, large: true });
      await page.goto("/search?q=karate");
      const hint = page.getByTestId("demand-privacy");
      await expect(hint).toHaveText(locale === "en" ? "Please don't add children's names or flat numbers." : "कृपया बच्चों के नाम या फ़्लैट नंबर न लिखें।");
      await expect(page.getByTestId("demand-send")).toHaveAttribute("aria-describedby", "ask-privacy");
      // Inside the demand box, nothing running sideways (clipped text anywhere on the page: expectFits below).
      const ok = await hint.evaluate((el) => {
        const box = el.closest('[data-testid="demand-box"]')!.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && r.left >= box.left && r.right <= box.right + 0.5;
      });
      expect(ok).toBe(true);
      await hint.scrollIntoViewIfNeeded();
      await expectFits(page, info, `s9b demand hint ${locale} 320 large`);
      await context.close();
    }
  });
});
