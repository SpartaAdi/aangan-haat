import { expect, test } from "./fixtures";
import { emailCode, hasLocalSupabase, holdLock, returning } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectFits, q, sameUser, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S9 Part B · ideas library, kits, Trending (docs/PHONE-TESTS-MAP.md S9-15 … S9-18). Rules in the database: pgTAP
 * s9_ideas. The ideas are app-wide (published or not) and so is Trending for "languages" (S13g2: a category no other spec uses; s9c-home's live chess page could be the 4th), so the iPhone and Pixel runs take
 * turns on this file (holdLock), and every item goes back to draft at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const CLUB = (i: number) => `French club ${i} ${RUN}`;
const FILLER = `Filler tailor ${RUN}`;
const SLUGS = ["dance-class", "home-tuition", "phonics-early", "home-baking", "tiffin-service", "tailoring-service", "kit-storytelling", "kit-art-jam", "kit-treasure-hunt", "kit-movie-night"];
let host: Person;
let asha: Person; // resident
let vik: Person; // admin
let release: (() => void) | undefined;

function trendPage(i: number): string {
  const id = uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
         values ('${host.id}', 'class', 'languages', ${q(CLUB(i))}, 'clubhouse', null, '{8-10}', 'French for children, every week.', 'Every week') returning id`),
  );
  sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${id}'`);
  // Two different neighbours saved it in the last 7 days (none the week before): growth.
  sql(`insert into public.saved_listing (profile_id, business_id, created_at) values ('${asha.id}', '${id}', now() - interval '1 day'), ('${vik.id}', '${id}', now() - interval '2 days')`);
  return id;
}

const livePages = () => Number(sql(`select count(*) from public.business where status = 'live'`));
/** R3a (PLAN.md 19c): Trending waits for 40 live pages. Service pages under Tailoring, far from what other specs count. */
function fillTo(n: number) {
  sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
       select '${host.id}', 'service', 'tailoring', ${q(FILLER)} || ' ' || i, 'clubhouse', null, '{adults}', 'Hems, falls and small repairs.', 'By appointment'
       from generate_series(1, greatest(0, ${n} - ${livePages()})) i`);
  sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where name like ${q(`${FILLER} %`)} and status = 'draft'`);
}

test.describe("S9 Part B · ideas, kits, Trending", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s9-ideas", { waitMs: 900_000, staleMs: 900_000 });
  });
  test.afterAll(() => {
    if (hasLocalSupabase) sql(`update public.idea set status = 'draft', published_at = null`);
    release?.();
  });

  test("setup: a host, a resident (Asha) and an admin (Vik); every idea and kit is a draft", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    host = await fastSignIn(browser, baseURL!, "Sunil", "Rao", true);
    asha = await fastSignIn(browser, baseURL!, "Asha", "Menon");
    vik = await signedIn(browser, baseURL!, "Vik", "Bose");
    sql(`update public.idea set status = 'draft', published_at = null`);
    sql(`update public.business set status = 'paused', status_reason = 'host_asked' where status = 'live' and (category = 'languages' or name like 'Filler tailor %')`);
  });

  test("S9-15 · /ideas shows only published items: a draft is hidden; the admin publishes it → residents see it", async () => {
    test.setTimeout(180_000);
    const r = asha.page;
    // Entry: one row in Profile, not on Home.
    await r.goto("/profile");
    await r.getByTestId("ideas-row").click();
    await r.waitForURL("**/ideas");
    await expect(r.getByTestId("idea-item")).toHaveCount(0);
    await expect(r.getByText("No ideas here yet")).toBeVisible();
    await r.goto("/ideas/kit-art-jam");
    await expect(r.getByTestId("idea-title")).toHaveCount(0); // a draft is not found for a resident
    await r.goto("/");
    await expect(r.getByTestId("ideas-row")).toHaveCount(0);

    // Vik becomes the admin (authenticator set-up), then publishes the art jam kit.
    sql(`update public.profile set roles = '{resident,admin}' where id = '${vik.id}'`);
    const a = vik.page;
    await a.goto("/admin");
    const address = `s9i-${vik.mobile}@example.com`;
    await a.getByLabel("Email").fill(address);
    await a.getByRole("button", { name: "Send a code to this email" }).click();
    await a.getByLabel("Code from the email").fill(await emailCode(address));
    await a.getByRole("button", { name: "Add this email" }).click();
    await a.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await a.locator("code").innerText()).trim();
    await a.getByLabel("6-digit code").fill(totp(secret));
    await a.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(a.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    await a.getByRole("link", { name: "Ideas" }).click();
    await a.waitForURL("**/admin/ideas");
    const row = a.getByTestId("admin-idea-kit-art-jam");
    await expect(row.getByTestId("admin-idea-status")).toHaveText("Draft");
    // The admin can preview the draft.
    await a.goto("/ideas/kit-art-jam");
    await expect(a.getByTestId("idea-draft-note")).toBeVisible();
    await a.goto("/admin/ideas");
    await row.getByTestId("admin-idea-toggle").click();
    await expect(a.getByTestId("ideas-ok")).toHaveText("Published. Residents can see it now.");
    await expect(row.getByTestId("admin-idea-status")).toHaveText("Published");
    const kit = uuid(sql(`select id from public.idea where slug = 'kit-art-jam'`));
    expect(sql(`select count(*) from public.audit_log where action = 'idea.published' and target = 'idea:${kit}' and actor_id = '${vik.id}'`)).toBe("1");

    await r.goto("/ideas");
    await expect(r.getByTestId("kits-list").getByTestId("idea-item")).toHaveText([/Art jam/]);
    await expect(r.getByTestId("ideas-list")).toHaveCount(0); // the business ideas are still drafts
    await r.getByTestId("idea-item").click();
    await r.waitForURL("**/ideas/kit-art-jam");
    await expect(r.getByTestId("idea-title")).toHaveText("Art jam");
    await expect(r.getByTestId("idea-draft-note")).toHaveCount(0);
  });

  test("S9-16 · kit → Host this → a new draft page with type, category and title filled in; nothing published", async () => {
    const r = asha.page;
    const before = sql(`select count(*) from public.business where owner_id = '${asha.id}'`);
    await r.goto("/ideas/kit-art-jam");
    await r.getByTestId("idea-host-this").click();
    await r.waitForURL((u) => u.pathname === "/onboarding/host" && u.searchParams.get("s") === "2"); // R4a: name and place share a screen
    await expect.poll(async () => JSON.parse((await r.evaluate(() => localStorage.getItem("aangan.hostDraft.v1"))) ?? "{}")).toMatchObject({
      type: "event",
      category: "workshop",
      name: "Art jam",
      nameIsSuggested: false,
    });
    await expect(r.getByLabel("Page name")).toHaveValue("Art jam");
    expect(sql(`select count(*) from public.business where owner_id = '${asha.id}'`)).toBe(before);
    expect(sql(`select count(*) from public.business where name = 'Art jam' and status = 'live'`)).toBe("0");
  });

  test("S9-17 · every permissions card quotes the Terms and ends with the disclaimer", async () => {
    sql(`update public.idea set status = 'published', published_at = now()`);
    const r = asha.page;
    for (const slug of SLUGS) {
      await r.goto(`/ideas/${slug}`);
      const card = r.getByTestId("idea-permissions");
      await expect(card, slug).toBeVisible();
      await expect(r.getByTestId("idea-disclaimer"), slug).toContainText("Your class, your responsibility. You are responsible for your class");
      await expect(r.getByTestId("idea-disclaimer").getByRole("link", { name: "Read the Terms" })).toHaveAttribute("href", "/terms");
      // Facts only: no earnings, prices or badge words anywhere on the page.
      const text = await r.locator("main").innerText();
      expect(text, slug).not.toMatch(/₹|earn|income|profit|verified|certified|trusted|bestseller|top rated/i);
    }
    // Food ideas carry the Terms lines about food and excluded categories.
    await r.goto("/ideas/tiffin-service");
    // S12c: launch-1 Terms (food pages go live since S11a, with FSSAI + the Food Seller Declaration).
    await expect(r.getByTestId("idea-permissions")).toContainText("Food pages need an FSSAI number.");
    await expect(r.getByTestId("idea-permissions")).not.toContainText("can't go live");
    await expect(r.getByTestId("idea-permissions")).toContainText("meat, fish or infant food");
    sql(`update public.idea set status = 'draft', published_at = null`);
  });

  test("S9-17b · Hindi + Bigger text at 320 px: /ideas and a kit page fit (no sideways scroll, nothing cut off)", async ({ browser, baseURL }, info) => {
    sql(`update public.idea set status = 'published', published_at = now() where slug in ('kit-treasure-hunt', 'tiffin-service')`);
    const { context, page } = await sameUser(browser, baseURL!, asha, { width: 320, locale: "hi", large: true });
    await page.goto("/ideas");
    await expect(page.getByTestId("idea-item")).toHaveCount(2);
    await expectFits(page, info, "s9 ideas hi 320");
    await page.goto("/ideas/kit-treasure-hunt");
    await expect(page.getByTestId("idea-permissions")).toBeVisible();
    await expectFits(page, info, "s9 kit hi 320");
    await context.close();
    sql(`update public.idea set status = 'draft', published_at = null`);
  });

  test("S9-18 · Trending: hidden below 40 live pages and with 3 live language pages, shown with 4; at most 3 cards; no rank numbers or banned words", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    for (const i of [1, 2, 3]) trendPage(i);
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const g = await context.newPage();
    await g.goto("/?c=learn");
    await expect(g.getByTestId("chips")).toBeVisible();
    await expect(g.getByTestId("trending-languages")).toHaveCount(0);
    // R3a: 4 language pages, but the whole haat is still small: the list itself says enough. (On a long-used database this
    // step has nothing to prove; a fresh one, as in CI, starts near zero.)
    trendPage(4);
    if (livePages() < 35) {
      await g.goto("/?c=learn");
      await expect(g.getByTestId("chips")).toBeVisible();
      await expect(g.getByTestId("trending-languages")).toHaveCount(0);
    }
    // 45 pages: 3 of the kind are too few, 4 are enough.
    fillTo(45);
    sql(`update public.business set status = 'paused', status_reason = 'host_asked' where name = ${q(CLUB(4))}`);
    await g.goto("/?c=learn");
    await expect(g.getByTestId("chips")).toBeVisible();
    await expect(g.getByTestId("trending-languages")).toHaveCount(0);
    sql(`update public.business set status = 'live' where name = ${q(CLUB(4))}`);
    await g.goto("/?c=learn");
    const section = g.getByTestId("trending-languages");
    await expect(section).toBeVisible();
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("Trending this week · Languages");
    await expect(section.getByTestId("trending-card")).toHaveCount(3);
    const text = await section.innerText();
    expect(text).not.toMatch(/#\s?\d|\bNo\.\s?\d|\b(1st|2nd|3rd)\b|bestseller|best|top|popular|most loved/i);
    // Not on the plain Home, and not once a filter is on.
    await g.goto("/");
    await expect(g.getByTestId("trending-languages")).toHaveCount(0);
    await g.goto("/?c=learn&age=8-10");
    await expect(g.getByTestId("trending-languages")).toHaveCount(0);
    await context.close();
    sql(`update public.business set status = 'paused', status_reason = 'host_asked' where status = 'live' and (category = 'languages' or name like 'Filler tailor %')`);
  });
});
