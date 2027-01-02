import { gzipSync } from "node:zlib";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { expect, test, type Page } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, returning, settled, untilLive } from "./helpers";
import { sql, tag, type Person } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";

/**
 * F3 · A27 · Each screen sends the phone only the words its own parts use (src/i18n/words.tsx, scripts/words/scan.mjs).
 *
 * The danger is a forgotten sentence that stands on the screen as a raw key ("discover.title"). Two nets:
 *  1. tests/e2e/fixtures.ts fails ANY phone test during which the browser logs "MISSING_MESSAGE".
 *  2. This file walks the screens people meet first, in English and in Hindi, with their on-tap parts, the
 *     "Something went wrong" screen and the no-internet screen, and also reads the screen for anything that looks like a key.
 * And it proves the point of the change: Home no longer carries the words of other screens.
 *
 * WORDS_MEASURE=1 prints what the first opening of Home, a page behind a link and Today weighs (for the report).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.describe.configure({ mode: "default" });

const GROUPS = Object.keys(en);
/** "discover.title", "common.close": a word group, a dot, a key. Never a sentence. */
const RAW_KEY = new RegExp(`(?<![\\w./@-])(?:${GROUPS.join("|")})\\.[A-Za-z][A-Za-z0-9_]*(?:\\.[A-Za-z0-9_]+)*(?![\\w/@-])`, "g");

type Tree = { [key: string]: string | Tree };
/** Every sentence of a word group. */
const leaves = (tree: Tree | string): string[] => (typeof tree === "string" ? [tree] : Object.values(tree).flatMap(leaves));

async function rawKeys(page: Page): Promise<string[]> {
  const text = await page.evaluate(() => document.body.innerText + " " + [...document.querySelectorAll("[aria-label],[placeholder],[title]")].map((el) => `${el.getAttribute("aria-label") ?? ""} ${el.getAttribute("placeholder") ?? ""} ${el.getAttribute("title") ?? ""}`).join(" "));
  return [...new Set(text.match(RAW_KEY) ?? [])];
}

let t = "";
let host: Person;
let parent: Person;
let classCode = "";
let foodCode = "";
let batch = "";

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  t = tag();
  host = await fastSignIn(browser, baseURL!, "Priya", "Nair", true);
  parent = await fastSignIn(browser, baseURL!, "Meera", "Iyer");
  const cls = newPage(host.id, "class", "dance", `Kathak ${t}`);
  const food = newPage(host.id, "food", "tiffin", `Rasoi ${t}`);
  sql(`insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values ('${food}', 'Rajma chawal', 12000, 'veg', '{none}');
       update public.profile set last_mode = 'host' where id = '${host.id}'`);
  batch = newBatch(cls, `Beginners ${t}`, { from: "00:00", to: "23:55" });
  newStudent(cls, batch, "Tara", { profile: parent.id, parent: "Meera Iyer" });
  classCode = sql(`select page_code from public.business where id = '${cls}'`);
  foodCode = sql(`select page_code from public.business where id = '${food}'`);
});

test.afterAll(async () => {
  await host?.context.close();
  await parent?.context.close();
});

/** The screens, each with the on-tap parts that read words of their own. */
async function walk(page: Page, who: "guest" | "parent" | "host", found: string[]) {
  const see = async (address: string, taps: (() => Promise<void>)[] = []) => {
    await page.goto(address);
    await settled(page);
    found.push(...(await rawKeys(page)).map((k) => `${k} on ${address} (${who})`));
    for (const tap of taps) {
      await tap();
      found.push(...(await rawKeys(page)).map((k) => `${k} on ${address} after a tap (${who})`));
    }
  };
  const langSheet = async () => {
    const button = page.getByTestId("lang-button").first();
    if (!(await button.count())) return;
    await untilLive(button);
    await button.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  };
  const open = (...testIds: string[]) => async () => {
    const button = page.locator(testIds.map((id) => `[data-testid="${id}"]`).join(", ")).first();
    if (!(await button.count())) return;
    await untilLive(button);
    await button.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
  };
  await see("/", [langSheet, open("filters-open", "more-filters")]);
  await see("/search?q=rajma");
  await see(`/p/${classCode}`, [who === "host" ? async () => {} : open("trial-book")]);
  await see(`/p/${foodCode}`, [who === "parent" ? open("food-order") : async () => {}]);
  await see("/ideas");
  await see("/~offline");
  await see("/this-address-is-not-here");
  if (who === "guest") {
    await see("/signin", [langSheet]);
    await see("/signin/email");
    await see("/terms");
    await see("/privacy");
    return;
  }
  await see("/activities");
  await see("/profile");
  await see("/profile/settings");
  await see("/profile/alerts");
  await see("/updates");
  await see("/saved");
  if (who === "parent") return;
  await see("/host/today");
  await see("/host/attendance");
  await see(`/host/attendance/${batch}/${new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)}`);
  await see("/host/fees");
  await see("/host/message");
  await see("/host/batches");
  await see("/host");
  await see("/host/more");
  await see("/host/poster");
  await see("/host/name");
}

for (const locale of ["en", "hi"] as const) {
  test(`F3-10 · no screen shows a raw key (${locale}): guest, parent and host, with the parts that load on a tap, the not-here and the no-internet screen`, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    const found: string[] = [];
    const guest = await browser.newContext();
    await returning(guest, baseURL!, locale);
    await walk(await guest.newPage(), "guest", found);
    await guest.close();
    for (const [who, person] of [["parent", parent], ["host", host]] as const) {
      await person.context.addCookies([{ name: "NEXT_LOCALE", value: locale, url: baseURL! }]);
      await walk(person.page, who, found);
    }
    expect(found).toEqual([]);
    // The fixture fails this test too if the browser logged MISSING_MESSAGE anywhere on the way.
  });
}

test("F3-11 · 'This screen didn't open' has its words when a tap meets no network (it is drawn outside the page, inside the layout)", async ({ baseURL }) => {
  for (const locale of ["en", "hi"] as const) {
    await parent.context.addCookies([{ name: "NEXT_LOCALE", value: locale, url: baseURL! }]);
    const page = parent.page;
    await page.goto("/");
    await settled(page);
    const save = page.getByTestId("save-heart").first();
    await untilLive(save);
    await parent.context.setOffline(true);
    await save.click();
    const screen = page.getByTestId("error-screen");
    await expect(screen).toBeVisible({ timeout: 15_000 });
    await expect(screen).toContainText(locale === "en" ? en.problemScreen.body : hi.problemScreen.body);
    expect(await rawKeys(page)).toEqual([]);
    await parent.context.setOffline(false);
  }
  await parent.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
});

test("F3-12 · Home sends its own words and not those of other screens; a page behind a link and Today the same", async ({ browser, baseURL }) => {
  const doc = async (page: Page, address: string) => {
    const res = await page.request.get(address, { headers: { accept: "text/html" } });
    expect(res.status()).toBe(200);
    return res.text();
  };
  const guest = await browser.newContext();
  await returning(guest, baseURL!, "en");
  const g = await guest.newPage();
  const home = await doc(g, "/");
  // A sentence of Home's own filter sheet is there (it is read on the phone)…
  expect(home).toContain(leaves(en.discover.filters)[0]!.slice(0, 12));
  // …and the longest sentences of groups that only a host's or an account screen reads are not.
  const foreign = [en.roster, en.extraTools, en.myData, en.setup, en.food].map((group) => leaves(group).filter((s) => !s.includes("{")).sort((a, b) => b.length - a.length)[0]!);
  for (const sentence of foreign) expect(sentence.length).toBeGreaterThan(40);
  for (const sentence of foreign) expect(home, `Home carries a sentence of another screen: "${sentence}"`).not.toContain(sentence.slice(0, 40));
  const link = await doc(g, `/p/${classCode}`);
  // (The page behind a link does read the "food" group: its order sheet.)
  for (const sentence of foreign.slice(0, 4)) expect(link, `the page behind a link carries: "${sentence}"`).not.toContain(sentence.slice(0, 40));
  await guest.close();

  // Sizes. Before 2 Jan 2027 every one of these carried all words: 56 KB (English) or 70 KB (Hindi) compressed, before
  // anything of the screen itself. Each ceiling is well under that, and well over today's size.
  const gz = (s: string) => gzipSync(s, { level: 9 }).length / 1024;
  const sizes: string[] = [];
  for (const locale of ["en", "hi"] as const) {
    const ctx = await browser.newContext();
    await returning(ctx, baseURL!, locale);
    const p = await ctx.newPage();
    const homeKb = gz(await doc(p, "/"));
    const linkKb = gz(await doc(p, `/p/${classCode}`));
    await ctx.close();
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: locale, url: baseURL! }]);
    const todayKb = gz(await doc(host.page, "/host/today"));
    sizes.push(`${locale}: Home ${homeKb.toFixed(1)} KB · page behind a link ${linkKb.toFixed(1)} KB · Today ${todayKb.toFixed(1)} KB (document, gzip -9)`);
    expect(homeKb, `Home's first document (${locale})`).toBeLessThan(40);
    expect(linkKb, `the page behind a link (${locale})`).toBeLessThan(40);
    expect(todayKb, `Today (${locale})`).toBeLessThan(45);
  }
  await host.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
  if (process.env.WORDS_MEASURE) console.log(`\n[first opening]\n${sizes.join("\n")}\n`);
});
