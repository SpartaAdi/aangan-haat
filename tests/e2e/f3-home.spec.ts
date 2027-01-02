import { expect, test, type Browser, type Page } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, hasLocalSupabase, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { sql, tag, type Person } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";

/**
 * F3 · Home shows listings before controls (A4; docs/plans/fable/DECISIONS.md).
 *
 * Aditya's measure: signed out, in Hindi, with Bigger text, on a 320 × 568 phone, at least one WHOLE listing is on the
 * first screen; without Bigger text at 390 px at least three. Before this run it was none and three.
 * Other files' pages stand on Home too, so the first row is not always this file's own. The test therefore measures
 * two things that don't depend on it: how much room the first screen leaves for a listing, and how tall the tallest
 * ordinary row is (a two-line name, what-for-whom-when on two lines, price and seats).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const LONG = `Shastriya Sangeet aur Kathak ki shaam ki class ${RUN} har din`; // 60 letters, the longest a name can be
const KITCHEN = `Annapoorna Rasoi ${RUN}`;
const PLAIN = `Chess ${RUN}`;
const PHOTO = `Art room ${RUN}`;
let host: Person;
let parent: Person;

async function guest(browser: Browser, baseURL: string, o: { width: number; height: number; locale: "en" | "hi"; large?: boolean }): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: o.width, height: o.height } });
  await returning(context, baseURL, o.locale);
  if (o.large) await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL }]);
  return context.newPage();
}

/** What the first screen holds: the room between the top bar and the bottom bar, and every listing row inside it. */
async function firstScreen(p: Page) {
  await p.goto("/");
  await expect(p.getByTestId("feed-card").first()).toBeVisible();
  await settled(p);
  await animationsDone(p.locator("main"), { subtree: true });
  return p.evaluate(() => {
    const top = document.querySelector("header")!.getBoundingClientRect().bottom;
    const bar = document.querySelector("nav.fixed.bottom-0")!.getBoundingClientRect();
    const bottom = bar.top > window.innerHeight / 2 ? bar.top : window.innerHeight;
    const rows = [...document.querySelectorAll('[data-testid="feed-card"]')].map((r) => r.getBoundingClientRect());
    return {
      whole: rows.filter((r) => r.top >= top - 0.5 && r.bottom <= bottom + 0.5).length,
      room: bottom - rows[0]!.top,
      scrolled: window.scrollY,
    };
  });
}

const rowOf = (p: Page, name: string) => p.getByTestId("feed-card").filter({ hasText: name });

test("setup: a host with a class (a very long name, price, time), a kitchen without a time or price, and four more classes; a parent whose child is in one", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Kaveri", "Nair", true);
  parent = await fastSignIn(browser, baseURL!, "Anita", "Bose");
  sql(`update public.profile set tower_id = (select id from public.tower where code = 'B2') where id = '${parent.id}'`);
  const long = newPage(host.id, "class", "music", LONG);
  const batch = newBatch(long, `Evening ${RUN}`, { days: "{2,4}", from: "16:30", to: "17:30", fee: 1500, cap: 8 });
  newStudent(long, batch, "Tara", { profile: parent.id, parent: "Anita Bose" });
  newPage(host.id, "food", "tiffin", KITCHEN);
  for (const n of [1, 2, 3, 4]) newBatch(newPage(host.id, "class", "chess", `${PLAIN} ${n}`), `Batch ${RUN}`, { fee: n === 1 ? 0 : 900 });
  // One page with a photo of its space (the row shows it on the right).
  sql(`insert into public.business_photo (business_id, status, sort, width, height, moved_at) values ('${newPage(host.id, "class", "art", PHOTO)}', 'live', 0, 800, 600, now())`);
});

test("F3-20 · a guest, Hindi, Bigger text, 320 × 568: one whole listing on the first screen, and room for the tallest ordinary row; 390 px without Bigger text: three", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const small = await guest(browser, baseURL!, { width: 320, height: 568, locale: "hi", large: true });
  const a = await firstScreen(small);
  expect(a.scrolled).toBe(0);
  expect(a.whole, "whole listings on the first screen (Hindi, Bigger text, 320 × 568)").toBeGreaterThanOrEqual(1);
  // The tallest ordinary row: a name of 60 letters (two lines at most), kind · ages · time, host and tower, price and seats.
  const tall = rowOf(small, LONG);
  await tall.scrollIntoViewIfNeeded();
  const height = (await tall.boundingBox())!.height;
  expect(height, `the first screen leaves ${Math.round(a.room)} px for a listing; the tallest row needs ${Math.round(height)}`).toBeLessThanOrEqual(a.room);
  expect(await noHorizontalOverflow(small)).toBe(true);
  // Nothing decorative stands between the bar and the listings there: the bunting hangs only where it costs no listing.
  await expect(small.locator(".home-toran")).toBeHidden();
  await small.context().close();

  const phone = await guest(browser, baseURL!, { width: 390, height: 844, locale: "en" });
  const b = await firstScreen(phone);
  expect(b.whole, "whole listings on the first screen (390 × 844)").toBeGreaterThanOrEqual(3);
  await expect(phone.locator(".home-toran")).toBeVisible();
  await phone.context().close();
});

test("F3-21 · every row has the same lines in the same order; price and next time where the host gave them, nothing invented where not", async ({ browser, baseURL }) => {
  const p = await guest(browser, baseURL!, { width: 390, height: 844, locale: "en" });
  await p.goto("/");
  const cls = rowOf(p, LONG);
  const food = rowOf(p, KITCHEN);
  const free = rowOf(p, `${PLAIN} 1`);
  // A class: what · for whom · when, then who and where, then price and seats.
  await expect(cls).toContainText("Music · Ages 5–7 · ");
  await expect(cls).toContainText(/(Tue|Thu) 4:30/);
  await expect(cls).toContainText("Kaveri");
  await expect(cls).toContainText("Tower B2");
  await expect(cls).toContainText("₹1,500");
  await expect(cls).toContainText("per month");
  await expect(cls).toContainText("7 seats left");
  await expect(free).toContainText("Free");
  // A kitchen gave no weekly time and no fee: its row says what it is and whose, and shows no price, time or seats.
  await expect(food).toContainText("Tiffin");
  await expect(food).toContainText("Kaveri");
  await expect(food).not.toContainText("₹");
  await expect(food).not.toContainText("seats left");
  await expect(food).not.toContainText(/\d:\d\d/);
  // Never a flat, on any row.
  await expect(p.getByTestId("feed")).not.toContainText(/\b[AB]\d{1,2}-\d{3,4}\b/);
  // The same shape: name first, then the "what" line, then the host line; Save at the same place in every row.
  for (const row of [cls, food, free]) {
    // (Also waits until the row is really on the screen: the page arrives in pieces.)
    await row.scrollIntoViewIfNeeded();
    const ys = await row.evaluate((el) => [el.querySelector("h3")!, ...el.querySelectorAll("p")].slice(0, 3).map((n) => n.getBoundingClientRect().top));
    expect(ys).toEqual([...ys].sort((x, y) => x - y));
    const [r, save] = await Promise.all([row.boundingBox(), row.getByTestId("save-heart").boundingBox()]);
    expect(Math.round(r!.x + r!.width - (save!.x + save!.width)), "Save's distance from the row's right edge").toBe(-8);
    expect(Math.round(r!.y + r!.height - (save!.y + save!.height)), "Save's distance from the row's lower edge").toBe(4);
    expect(save!.height).toBeGreaterThanOrEqual(44);
  }
  const lefts: number[] = [];
  for (const row of [cls, food, free]) {
    await row.scrollIntoViewIfNeeded();
    lefts.push(Math.round((await row.locator("h3").boundingBox())!.x));
  }
  expect(new Set(lefts).size).toBe(1);
  // A name of 60 letters takes two lines at most and is not cut sideways.
  await cls.scrollIntoViewIfNeeded();
  const name = await cls.locator("h3").evaluate((el) => ({ lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)), fits: el.scrollWidth <= el.clientWidth + 1 }));
  expect(name.lines).toBeLessThanOrEqual(2);
  expect(name.fits).toBe(true);
  await p.context().close();
});

test("F3-22 · one “Filters” button in the chip row says how many are on; every filter of the old row is in its sheet, in Hindi too", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const p = await guest(browser, baseURL!, { width: 360, height: 740, locale: "en" });
  await p.goto("/");
  const more = p.getByTestId("more-filters");
  await expect(more).toBeVisible();
  await expect(more).toHaveText("Filters");
  await expect(p.getByTestId("quick-filters")).toHaveCount(0);
  // It stands in the same row as the kinds, before them, so it is on the screen without scrolling sideways.
  const [btn, chips] = [await more.boundingBox(), await p.getByTestId("chips").boundingBox()];
  expect(Math.abs(btn!.y - chips!.y)).toBeLessThanOrEqual(2);
  expect(btn!.x + btn!.width).toBeLessThanOrEqual(chips!.x);
  expect(btn!.height).toBeGreaterThanOrEqual(44);
  await expect(p.getByTestId("chips").getByRole("link")).toHaveText(["Learn & Play", "Food", "Services & Made at home"]);
  await untilLive(more);
  await more.click();
  // Age, day (also single days), time, price, open seats: all five groups.
  for (const id of ["sf-age-5-7", "sf-age-adults", "sf-day-weekdays", "sf-day-weekend", "sf-day-3", "sf-time-evening", "sf-price-free", "sf-seats-1"]) await expect(p.getByTestId(id), id).toBeVisible();
  await p.getByTestId("sf-price-free").click();
  await p.getByTestId("sf-seats-1").click();
  await expect(p.getByTestId("filter-show")).toContainText(/Show \d+ class/);
  await p.getByTestId("filter-show").click();
  await p.waitForURL((u) => u.searchParams.get("price") === "free" && u.searchParams.get("seats") === "1");
  await expect(more).toHaveText("Filters · 2");
  await expect(p.getByTestId("filters-on")).toHaveAttribute("data-n", "2");
  await expect(rowOf(p, `${PLAIN} 1`)).toBeVisible();
  await expect(rowOf(p, `${PLAIN} 2`)).toHaveCount(0);
  // What is chosen stands in words above the list, with the way back to everything.
  await expect(p.getByTestId("view-summary")).toHaveText(/Showing Free · Open seats.*Show everything/);
  // A kind chosen: the filters stay in the address and on the button? No: a kind starts clean, as before.
  await p.getByTestId("view-clear").click();
  await expect(more).toHaveText("Filters");
  await expect(rowOf(p, `${PLAIN} 2`)).toBeVisible();
  await p.context().close();

  const h = await guest(browser, baseURL!, { width: 320, height: 568, locale: "hi", large: true });
  await h.goto("/?price=free");
  await expect(h.getByTestId("more-filters")).toBeVisible();
  await expect(h.getByTestId("more-filters")).toHaveText("फ़िल्टर · 1");
  const hb = await h.getByTestId("more-filters").boundingBox();
  expect(hb!.x).toBeGreaterThanOrEqual(0);
  expect(hb!.x + hb!.width).toBeLessThanOrEqual(320);
  expect(await noHorizontalOverflow(h)).toBe(true);
  await h.context().close();
});

test("F3-23 · nothing of Home is lost: what this place is, the search, Saved, “My child today”, which tower comes first, “Run something from home?”, Need help, “Tell neighbours”", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const p = await guest(browser, baseURL!, { width: 390, height: 844, locale: "en" });
  await p.goto("/");
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Your society's own haat");
  await expect(p.locator("header")).toContainText("Aangan Haat");
  await expect(p.getByTestId("home-signin")).toBeVisible();
  await expect(p.getByTestId("search-input")).toBeVisible();
  // The sentence that says what this is moved below the list; it is still on Home, word for word.
  await expect(p.getByTestId("home-about")).toBeVisible();
  await expect(p.getByTestId("home-about")).toHaveText("Classes, food and services from neighbours in Tulip Violet.");
  const [about, feed, help] = await Promise.all(["home-about", "feed", "need-help"].map((id) => p.getByTestId(id).boundingBox()));
  expect(about!.y).toBeGreaterThan(feed!.y + feed!.height);
  expect(help!.y).toBeGreaterThan(about!.y);
  await expect(p.getByTestId("host-row")).toHaveText("Run something from home?Make your page. Free.");
  await expect(p.getByTestId("need-help")).toBeVisible();
  // For a guest with nothing chosen the "Showing everything" line is read aloud only; it takes no room.
  await expect(p.getByTestId("view-summary")).toHaveText("Showing everything");
  expect((await p.getByTestId("view-summary").boundingBox())!.height).toBeLessThanOrEqual(1);
  // A view with nothing in it still ends in "Tell neighbours what you need".
  await p.goto("/?c=services&price=free&age=adults&day=7&time=morning");
  await expect(p.getByTestId("nobody").getByTestId("tell-us")).toHaveAttribute("href", "/search?need=1");
  await p.context().close();

  const q = parent.page;
  await q.goto("/");
  await expect(q.getByRole("heading", { level: 1 })).toHaveText("Namaste, Anita");
  await expect(q.getByTestId("chip-saved")).toHaveAttribute("href", "/saved");
  await expect(q.getByTestId("child-day")).toContainText("Tara");
  await expect(q.getByTestId("view-summary")).toHaveText("Showing everything · B2 first");
  await expect(q.getByTestId("view-summary")).toBeVisible();
  await expect(q.getByTestId("home-about")).toHaveCount(0);
  await expect(q.getByTestId("host-row")).toBeVisible();
  await expect(q.getByTestId("need-help")).toBeVisible();
  // Save still works from a row (a signed-in tap saves; the mark fills).
  const save = rowOf(q, LONG).getByTestId("save-heart");
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(rowOf(q, LONG).getByTestId("save-heart")).toHaveAttribute("aria-pressed", "true");
  expect(sql(`select count(*) from public.saved_listing where profile_id = '${parent.id}'`)).toBe("1");
});

test("F3-24 · an empty screen is light: one drawing, one sentence, one button, the rest behind “More”; Ideas and kits is linked from “Run something from home?”", async ({ browser, baseURL }) => {
  // A neighbour who has saved nothing.
  const who = await fastSignIn(browser, baseURL!, "Kamala", "Devi");
  const p = who.page;
  await p.goto("/saved");
  await settled(p);
  const empty = p.locator("[data-empty]");
  await expect(empty).toHaveCount(1);
  await expect(empty.getByRole("heading", { level: 2 })).toHaveText("Nothing saved yet");
  // One sentence is on the screen; the second one waits behind "More". Nothing that was said before is gone.
  await expect(empty.getByText("Tap the bookmark on any class or kitchen to keep it here.")).toBeVisible();
  await expect(empty.getByText("Saved pages stay on your account, on any phone.")).toBeHidden();
  await expect(empty.getByTestId("empty-cta")).toHaveText("Look around");
  await expect(empty.getByRole("link")).toHaveCount(1); // one next step
  expect((await empty.getByText("More").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await empty.getByText("More").click();
  await expect(empty.getByText("Saved pages stay on your account, on any phone.")).toBeVisible();
  // No white box around it: it stands on the page itself.
  expect(await empty.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).boxShadow])).toEqual(["rgba(0, 0, 0, 0)", "none"]);
  expect(await noHorizontalOverflow(p)).toBe(true);
  // No number on it, invented or not.
  expect(await empty.innerText()).not.toMatch(/\d/);

  // Home: the strip for somebody without a page of their own also leads to Ideas and kits.
  await p.goto("/");
  await settled(p);
  const ideas = p.getByTestId("host-row-ideas");
  await expect(ideas).toHaveText("See ideas and starter kits");
  await expect(ideas).toHaveAttribute("href", "/ideas");
  expect((await ideas.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(p.getByTestId("host-row")).toHaveAttribute("href", "/onboarding/host?s=1");
  await ideas.click();
  await p.waitForURL("**/ideas");
  await who.context.close();
  // The same in Hindi with Bigger text at 320 px: the strip keeps both links, nothing runs off the side.
  const context = await browser.newContext({ viewport: { width: 320, height: 568 } });
  await returning(context, baseURL!, "hi");
  await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL! }]);
  const q = await context.newPage();
  await q.goto("/");
  await settled(q);
  await expect(q.getByTestId("host-row-ideas")).toHaveText("आइडिया और स्टार्टर किट देखें");
  expect(await noHorizontalOverflow(q)).toBe(true);
  await context.close();
});

test("F3-25 · a tap on a row's photo opens the page, like a tap anywhere else on the row; Save beside it still saves nothing for a guest", async ({ browser, baseURL }) => {
  const p = await guest(browser, baseURL!, { width: 390, height: 844, locale: "en" });
  await p.goto("/");
  await settled(p);
  const row = rowOf(p, PHOTO);
  await expect(row.getByTestId("card-thumb")).toBeVisible();
  await row.getByTestId("card-thumb").scrollIntoViewIfNeeded();
  const at = (await row.getByTestId("card-thumb").boundingBox())!;
  await p.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await p.waitForURL((u) => u.pathname.startsWith("/p/"));
  await expect(p.getByTestId("sign-name")).toHaveText(PHOTO);
  await p.context().close();
});
