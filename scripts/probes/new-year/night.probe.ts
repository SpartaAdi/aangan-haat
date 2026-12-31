import "./clock";
import { fastSignIn } from "../../../tests/e2e/fast-signin";
import { expect, test } from "../../../tests/e2e/fixtures";
import { settled } from "../../../tests/e2e/helpers";
import { hostOf } from "../../../tests/e2e/journey-helpers";
import { digits, sql, tag } from "../../../tests/e2e/phone-helpers";
import { newBatch, newJob, newOrder, newPage, newStudent, newTiffin } from "../../../tests/e2e/r2b-seed";

/** R5b · the daily screens R5a didn't name, left open over midnight. Run it like new-year.probe.ts, shift.sh at "2026-12-31 23:58:55 +0530". */
const toMidnight = () => 86_400_000 - ((Date.now() + 330 * 60_000) % 86_400_000);
const OLD = "2026-12-31", NEW = "2027-01-01";

test("the forms and lists of every day: the next morning none of them still offers yesterday", async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  const make = browser.newContext.bind(browser);
  browser.newContext = async (...a: Parameters<typeof make>) => {
    const c = await make(...a);
    await c.clock.install({ time: Date.now() });
    return c;
  };
  const run = tag();
  const [host, neha] = await Promise.all([hostOf(browser, baseURL!, "Asha", "Menon"), fastSignIn(browser, baseURL!, "Neha", "Gupta")]);
  const biz = newPage(host.id, "class", "dance", `Kathak ${run}`, `asha${run}@okaxis`);
  const kitchen = newPage(host.id, "food", "tiffin", `Kitchen ${run}`, `asha${run}@okaxis`);
  const tailor = newPage(host.id, "service", "tailoring", `Tailor ${run}`, `asha${run}@okaxis`);
  const batch = newBatch(biz, `Kathak ${run}`, { from: "07:00", to: "08:00" });
  const riya = newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile), joined: "2026-12-05" });
  sql(`insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens) values ('${kitchen}', 'Rajma rice', 14000, 'plate', 'veg', '{milk}')`);
  sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit) values ('${tailor}', 'service', 'Blouse', 50000, 'piece')`);
  newOrder(kitchen, "Sana", "Rajma rice", 2, 14000, OLD);
  newJob(tailor, "Kavita", "Blouse", 1, 50000, OLD);
  newTiffin(kitchen, "Lunch", 300000, ["Meera"]);
  const paths = {
    "add a student": `/host/batches/${batch}/add`, "new order": `/host/food/orders/new?page=${kitchen}`, "new job": `/host/catalog/jobs/new?page=${tailor}`,
    "tiffin list": `/host/food/tiffin?page=${kitchen}`, orders: `/host/food/orders?page=${kitchen}`, jobs: `/host/catalog/jobs?page=${tailor}`,
    message: "/host/message?kind=cancel", "extra class": `/host/today/extra?batch=${batch}`, away: `/host/catalog/away?page=${tailor}`,
  };
  const pages = await Promise.all(Object.entries(paths).map(async ([name, path]) => {
    const p = await host.context.newPage();
    await p.goto(path);
    await settled(p);
    return [name, p] as const;
  }));
  const leave = neha.page;
  await leave.goto(`/activities/${riya.id}`);
  await settled(leave);
  const read = (p: typeof leave) => p.evaluate(() => ({
    dates: [...document.querySelectorAll<HTMLInputElement>('input[type="date"], input[type="radio"]:checked')].filter((i) => i.type === "date" || /^\d{4}-/.test(i.value)).map((i) => i.value).join(" "),
    says: (document.querySelector("main")?.innerText.match(/(Today|Tomorrow|Yesterday)[^\n]{0,24}|[A-Z][a-z]{2}, \d{1,2} [A-Z][a-z]{2}/g) ?? []).slice(0, 5).join(" | "),
  }));
  const all = [...pages, ["parent's class", leave] as const];
  const before = Object.fromEntries(await Promise.all(all.map(async ([n, p]) => [n, await read(p)] as const)));
  expect(toMidnight(), "start shift.sh again at 23:58:55").toBeLessThan(120_000);
  await new Promise((r) => setTimeout(r, toMidnight() + 5000));
  // One after the other, as she opens them; each gets the time a slow answer may need.
  for (const [n, p] of all) {
    await p.bringToFront();
    await p.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
    if (before[n]!.dates.includes(OLD)) await expect.poll(async () => (await read(p)).dates.includes(OLD), { timeout: 12_000 }).toBe(false).catch(() => {});
    else await p.waitForTimeout(1500);
  }
  const still: string[] = [];
  for (const [n, p] of all) {
    const now = await read(p);
    console.log(`${n}\n   evening: ${before[n]!.dates} · ${before[n]!.says}\n   morning: ${now.dates} · ${now.says}`);
    if (before[n]!.dates.includes(OLD) && now.dates.includes(OLD)) still.push(n);
  }
  expect(sql("select private.india_today()"), "the database is in the new day too").toBe(NEW);
  expect(still, "still offers yesterday").toEqual([]);
});
