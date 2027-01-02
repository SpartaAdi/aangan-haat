import { expect, test, type Browser, type Page } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, noHorizontalOverflow, returning } from "./helpers";
import { q, sql, tag, type Person } from "./phone-helpers";
import { newPage } from "./r2b-seed";

/**
 * F3 · Search finds dishes (A23; docs/plans/fable/DECISIONS.md).
 * "rajma" finds the kitchen that has it on its menu, in English, in Hindi and in the spellings people type. The row
 * says which dish matched. Never a dish of a paused or draft kitchen, never a dish that is switched off.
 * (The database rules behind it: supabase/tests/database/f3_dish_search.test.sql.)
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.describe.configure({ mode: "serial" });

const RUN = tag();
// No kitchen's NAME or bio holds a dish word: only the menu can find them.
const OPEN = `Annapoorna Ghar ${RUN}`;
// No family name in a page's name: the privacy tests of other files (phone-resident R9) watch Home for "Sharma" and "Gupta".
const HINDI = `Apni Rasoi ${RUN}`;
const PAUSED = `Band Rasoi ${RUN}`;
const DRAFT = `Kachcha Rasoi ${RUN}`;
const NAMED = `Rajma House ${RUN}`;
let host: Person;
const ids: Record<string, string> = {};

const dish = (biz: string, name: string, on = true) =>
  sql(`insert into public.menu_item (business_id, name, price_paise, is_on, veg_mark, allergens) values ('${biz}', ${q(name)}, 12000, ${on}, 'veg', '{none}')`);

async function guest(browser: Browser, baseURL: string, o: { width?: number; height?: number; locale?: "en" | "hi"; large?: boolean } = {}): Promise<Page> {
  const context = await browser.newContext(o.width ? { viewport: { width: o.width, height: o.height ?? 568 } } : {});
  await returning(context, baseURL, o.locale ?? "en");
  if (o.large) await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL }]);
  return context.newPage();
}

async function search(p: Page, text: string) {
  await p.goto(`/search?q=${encodeURIComponent(text)}`);
  await expect(p.getByTestId("search-form")).toBeVisible();
  await expect(p.getByTestId("search-results").or(p.getByTestId("search-none"))).toBeVisible();
}
const row = (p: Page, name: string) => p.getByTestId("feed-card").filter({ hasText: name });

// The setup carries the tag too: the merge-blocking run takes only tagged tests, and F3-30 and F3-31 need these kitchens.
test("setup: five kitchens of one host: open, Hindi menu, paused, draft, and one with the dish in its name", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Sunita", "Rao", true);
  ids.open = newPage(host.id, "food", "tiffin", OPEN);
  ids.hindi = newPage(host.id, "food", "tiffin", HINDI);
  ids.paused = newPage(host.id, "food", "tiffin", PAUSED);
  ids.draft = newPage(host.id, "food", "tiffin", DRAFT);
  ids.named = newPage(host.id, "food", "tiffin", NAMED);
  dish(ids.open, "Rajma chawal");
  dish(ids.open, "Kaju katli", false); // switched off
  dish(ids.open, "Methi thepla");
  dish(ids.hindi, "राजमा चावल");
  dish(ids.paused, "Rajma special");
  dish(ids.draft, "Rajma bowl");
  dish(ids.named, "Rajma rice");
  sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${ids.paused}'`);
  sql(`update public.business set status = 'draft', published_at = null where id = '${ids.draft}'`);
});

test("F3-30 · “rajma” finds the kitchens that cook it, in the spellings people type, and each row says which dish; a paused or draft kitchen and a switched-off dish are never found", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const p = await guest(browser, baseURL!);
  for (const typed of ["rajma", "Rajmah", "राजमा", "rajma chawal"]) {
    await search(p, typed);
    // The English menu and the Hindi menu are both found, whatever was typed.
    await expect(row(p, OPEN).getByTestId("card-dish"), typed).toHaveText("On the menu: Rajma chawal");
    await expect(row(p, HINDI).getByTestId("card-dish"), typed).toHaveText("On the menu: राजमा चावल");
    // Hidden kitchens: not in the list at all, and their dish names nowhere on the screen.
    await expect(row(p, PAUSED), typed).toHaveCount(0);
    await expect(row(p, DRAFT), typed).toHaveCount(0);
    const text = await p.locator("main").innerText();
    expect(text, typed).not.toContain("Rajma special");
    expect(text, typed).not.toContain("Rajma bowl");
    // The count above the list counts these rows too.
    const n = await p.getByTestId("feed-card").count();
    await expect(p.getByTestId("search-count")).toContainText(String(n));
  }
  // A kitchen found by its name and by its dish stands once, with the dish named.
  await search(p, "rajma");
  await expect(row(p, NAMED)).toHaveCount(1);
  await expect(row(p, NAMED).getByTestId("card-dish")).toHaveText("On the menu: Rajma rice");
  // The row is the same row as on Home: kind, who, tower; no flat, no price (a menu has many).
  await expect(row(p, OPEN)).toContainText("Tiffin");
  await expect(row(p, OPEN)).toContainText("Sunita");
  await expect(row(p, OPEN)).toContainText("Tower B2");
  expect(await row(p, OPEN).innerText()).not.toMatch(/\b[AB]\d{1,2}-\d{3,4}\b|₹/);
  // A dish that is switched off finds nothing; a dish on no spelling list is found as typed.
  await search(p, "kaju katli");
  await expect(row(p, OPEN)).toHaveCount(0);
  await search(p, "thepla");
  await expect(row(p, OPEN).getByTestId("card-dish")).toHaveText("On the menu: Methi thepla");
  // A search for something else shows no dish line on anybody.
  await search(p, "tiffin");
  await expect(row(p, OPEN)).toHaveCount(1);
  await expect(row(p, OPEN).getByTestId("card-dish")).toHaveCount(0);
  // The row opens the kitchen's page, where the dish stands on the menu.
  await search(p, "rajma");
  await row(p, OPEN).getByRole("link", { name: OPEN }).click();
  await expect(p).toHaveURL(/\/p\/[a-z0-9]{6}\//);
  await expect(p.getByRole("main")).toContainText("Rajma chawal");
  await p.context().close();
});

test("F3-31 · the moment a kitchen pauses or switches the dish off, search stops finding it", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const p = await guest(browser, baseURL!);
  await search(p, "thepla");
  await expect(row(p, OPEN)).toHaveCount(1);
  sql(`update public.menu_item set is_on = false where business_id = '${ids.open}' and name = 'Methi thepla'`);
  await search(p, "thepla");
  await expect(row(p, OPEN)).toHaveCount(0);
  sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${ids.hindi}'`);
  await search(p, "राजमा");
  await expect(row(p, HINDI)).toHaveCount(0);
  await expect(row(p, OPEN)).toHaveCount(1);
  sql(`update public.business set status = 'live' where id = '${ids.hindi}'`);
  await p.context().close();
});

test("F3-32 · in Hindi with Bigger text at 320 px the dish line reads “मेन्यू में: …” and nothing is cut", async ({ browser, baseURL }) => {
  const p = await guest(browser, baseURL!, { width: 320, locale: "hi", large: true });
  await search(p, "राजमा");
  await expect(row(p, HINDI).getByTestId("card-dish")).toHaveText("मेन्यू में: राजमा चावल");
  await expect(row(p, OPEN).getByTestId("card-dish")).toHaveText("मेन्यू में: Rajma chawal");
  await noHorizontalOverflow(p);
  const line = (await row(p, HINDI).getByTestId("card-dish").boundingBox())!;
  expect(line.x + line.width).toBeLessThanOrEqual(320);
  await p.context().close();
});
