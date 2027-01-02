import { expect, test, type Browser, type Page } from "./fixtures";
import { hasLocalSupabase, holdLock, returning, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectFits, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S9c · UX simplify, Home (docs/PHONE-TESTS-MAP.md S9c-1, 2, 3, 6, 10, 11): one search box, the "Showing …" line
 * right under it, compact cards, the help sheet, the ideas link in empty states.
 * Shares the S9 lock: both files change which pages are live (Learn & Play counts, the filter threshold).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const CHESS = `Chess club ${RUN}`; // no photo
const ABACUS = `Abacus with Ravi ${RUN}`;
const TUITION = `Maths tuition ${RUN}`;
let host: Person;
let neha: Person; // tower B2
const ids: string[] = [];
let release: (() => void) | undefined;

const tower = (code: string) => `(select id from public.tower where code = ${q(code)})`;

function livePage(name: string, category: string): string {
  const id = uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
         values ('${host.id}', 'class', '${category}', ${q(name)}, 'tower', ${tower("B2")}, '{11-13}', 'Small groups, every Saturday.', 'Every week') returning id`),
  );
  sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${id}'`);
  sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
       values ('${id}', ${q(`Batch ${RUN}`)}, '{6}', '18:00', '19:00', '11-13', 8, 1200, 'monthly')`);
  ids.push(id);
  return id;
}

async function guestPage(browser: Browser, baseURL: string, o: { width?: number; height?: number } = {}): Promise<Page> {
  const context = await browser.newContext(o.width ? { viewport: { width: o.width, height: o.height ?? 568 } } : {});
  await returning(context, baseURL);
  return context.newPage();
}

test.describe("S9c · Home", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s9-discovery", { waitMs: 900_000, staleMs: 900_000 });
  });
  test.afterAll(() => {
    if (ids.length) sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id in (${ids.map((i) => `'${i}'`).join(",")})`);
    release?.();
  });

  test("setup: a host with three class pages in B2 (one without a photo); Neha in B2", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await fastSignIn(browser, baseURL!, "Ravi", "Menon", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Rao");
    sql(`update public.profile set tower_id = ${tower("B2")} where id in ('${host.id}', '${neha.id}')`);
    livePage(CHESS, "chess");
    livePage(ABACUS, "abacus");
    livePage(TUITION, "tuition");
  });

  test("S9c-1 · one search box on Home (keyboard Search key submits); no results → “Didn't find it?” + hint → Tell neighbours → one demand", async ({ baseURL }) => {
    const p = neha.page;
    await p.goto("/");
    await expect(p.getByTestId("search-input")).toBeVisible();
    await expect(p.locator("main input:not([type=hidden])")).toHaveCount(1);
    await expect(p.getByTestId("demand-box")).toHaveCount(0);
    await expect(p.getByTestId("search-input")).toHaveAttribute("enterkeyhint", "search");
    await p.getByTestId("search-input").fill(`karate${RUN}x`);
    await p.getByTestId("search-input").press("Enter");
    await p.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("q") === `karate${RUN}x`);
    const box = p.getByTestId("demand-box");
    await expect(box).toContainText("Didn't find it?");
    await expect(box).toContainText("Ask for it. When 2 neighbours want the same thing, it shows here. Never your name.");
    await expect(p.getByTestId("demand-privacy")).toHaveText("Please don't add children's names or flat numbers.");
    await expect(p.getByTestId("search-none").getByTestId("start-own")).toHaveAttribute("href", "/ideas");
    await p.getByTestId("demand-send").click();
    await expect(p.getByTestId("demand-thanks")).toBeVisible();
    expect(sql(`select count(*) from public.demand_request where profile_id = '${neha.id}' and text = ${q(`karate${RUN}x`)}`)).toBe("1");
    void baseURL;
  });

  // F3: the line moved from above the chips to directly above the list (search → chips → "Showing …" → listings).
  test("S9c-2 · “Showing …” stands directly above the list and follows the chips (what the feed really shows)", async ({ browser, baseURL }) => {
    const p = neha.page;
    await p.goto("/");
    const summary = p.getByTestId("view-summary");
    await expect(summary).toHaveText("Showing everything · B2 first");
    await expect(p.getByTestId("search-form")).toBeVisible(); // the streamed page, not the loading screen
    await expect(p.getByTestId("chips")).toBeVisible();
    const form = (await p.getByTestId("search-form").boundingBox())!;
    const s = (await summary.boundingBox())!;
    const chips = (await p.getByTestId("chips").boundingBox())!;
    const feed = (await p.getByTestId("feed").boundingBox())!;
    expect(chips.y).toBeGreaterThan(form.y + form.height - 1);
    expect(s.y).toBeGreaterThan(chips.y + chips.height - 1);
    expect(feed.y - (s.y + s.height)).toBeLessThan(24); // directly above the list
    expect(feed.y).toBeGreaterThan(s.y);
    await expect(p.getByTestId("prefs-summary")).toHaveCount(0); // the old line of welcome answers is gone
    await p.getByTestId("chip-food").click();
    await expect(summary).toHaveText(/^Showing Food · B2 first/);
    await p.goto("/?c=learn&b=learning");
    await expect(summary).toContainText("Showing Learn & Play · Learning");
    await summary.getByTestId("view-clear").click();
    await expect(summary).toHaveText("Showing everything · B2 first");
    // A guest: no tower known on the server, so no "first".
    const g = await guestPage(browser, baseURL!);
    await g.goto("/");
    await expect(g.getByTestId("view-summary")).toHaveText("Showing everything");
    await g.context().close();
  });

  test("S9c-3 · a card without a photo has no picture box at all, and stays a compact row", async ({ browser, baseURL }) => {
    const p = await guestPage(browser, baseURL!, { width: 320 });
    await p.goto("/?c=learn&b=learning");
    const card = p.getByTestId("feed-card").filter({ hasText: CHESS });
    await expect(card).toBeVisible();
    const box = (await card.boundingBox())!;
    expect(box.height, "card height at 320 px").toBeLessThan(170);
    await expect(card.getByTestId("card-thumb")).toHaveCount(0); // R1: never a big empty picture, not even a small one
    await expect(card.getByTestId("save-heart")).toBeVisible();
    await p.context().close();
  });

  test("S9c-10 · at least 3 compact cards fit on one 320 × 568 screen (English; Hindi + Bigger text still fit sideways)", async ({ browser, baseURL }, info) => {
    const p = await guestPage(browser, baseURL!, { width: 320, height: 568 });
    await p.goto("/?c=learn&b=learning");
    const cards = p.getByTestId("feed-card");
    await expect(cards.nth(2)).toBeVisible();
    await cards.first().evaluate((el) => el.scrollIntoView({ block: "start" }));
    const third = (await cards.nth(2).boundingBox())!;
    expect(third.y + third.height, "third card's bottom, after scrolling the first to the top").toBeLessThanOrEqual(568);
    await p.context().close();
    const { context, page } = await sameUser(browser, baseURL!, neha, { width: 320, locale: "hi", large: true });
    await page.goto("/?c=learn&b=learning");
    await expect(page.getByTestId("feed-card").first()).toBeVisible();
    await expectFits(page, info, "s9c home hi 320 large");
    await context.close();
  });

  test("S9c-6 · Home's empty category offers “Start one yourself: ideas and kits”", async ({ browser, baseURL }) => {
    // Empty the "Growing up" bucket for this test (under the S9 lock), then put back what was live.
    const live = sql(`select coalesce(string_agg(id::text, ','), '') from public.business where status = 'live' and category = 'public_speaking'`).split(",").filter(Boolean);
    if (live.length) sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id in (${live.map((i) => `'${i}'`).join(",")})`);
    try {
      const p = await guestPage(browser, baseURL!);
      await p.goto("/?c=learn&b=growing");
      const none = p.getByTestId("nobody");
      await expect(none.getByTestId("start-own")).toHaveText("Start one yourself: ideas and kits");
      await expect(none.getByTestId("start-own")).toHaveAttribute("href", "/ideas");
      await p.context().close();
    } finally {
      if (live.length) sql(`update public.business set status = 'live', status_reason = null where id in (${live.map((i) => `'${i}'`).join(",")})`);
    }
  });

  test("S9c-11 · “Need help?” opens a sheet with WhatsApp Aditya + Email us; no email line on Home", async ({ browser, baseURL }) => {
    const p = await guestPage(browser, baseURL!);
    await p.goto("/");
    await expect(p.getByText(/Or email us/)).toHaveCount(0);
    const help = p.getByTestId("need-help");
    await untilLive(help);
    await help.click();
    const sheet = p.getByTestId("help-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId("help-whatsapp")).toHaveText("WhatsApp Aditya");
    await expect(sheet.getByTestId("help-email")).toContainText("Email us");
    await expect(sheet.getByTestId("help-email")).toHaveAttribute("href", /^mailto:/);
    await expect(sheet.getByTestId("ask-aangan")).toHaveCount(0);
    await p.context().close();
  });
});
