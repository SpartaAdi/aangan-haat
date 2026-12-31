import { expect, test, type Locator, type Page } from "@playwright/test";
import { settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, q, sql, tag, uuid } from "./phone-helpers";
import { newPage, TODAY } from "./r2b-seed";

/** R5b · the small forms without a network: they say so, keep what was typed and picked, and the same tap works later. */
async function halfway(page: Page, send: Locator, says: string, kept: () => Promise<void>) {
  await untilLive(send);
  await page.context().setOffline(true);
  await send.click();
  await expect(page.getByTestId("food-error")).toHaveText(says);
  await expect(page.getByTestId("error-screen")).toHaveCount(0);
  await kept();
  await page.context().setOffline(false);
  await send.click();
}

test("R5b-6 · without a network a report, a tiffin notice and a question to neighbours keep every word", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const t = tag();
  const cook = await fastSignIn(browser, baseURL!, "Asha", "Menon", true);
  const r = await fastSignIn(browser, baseURL!, "Meera", "Iyer");
  const food = newPage(cook.id, "food", "tiffin", `Kitchen ${t}`);
  const code = sql(`select page_code from public.business where id = '${food}'`);
  const plan = uuid(sql(`insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('${food}', 'Lunch', 1, '{1,2,3,4,5,6,7}', 300000) returning id`));
  const sub = uuid(sql(`insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, start_on, linked_profile_id)
         values ('${plan}', '${food}', 'Meera', (select id from public.tower where code = 'A2'), '${TODAY}', '${r.id}') returning id`));
  const p = r.page;

  await p.goto(`/report/${code}`);
  await settled(p);
  await p.getByTestId("report-reason-misleading").click();
  await p.getByTestId("report-note").fill("The price on the page is an old one.");
  await halfway(p, p.getByTestId("report-send"), "We couldn't send that. Check your internet and try again.", async () => {
    await expect(p.getByTestId("report-note")).toHaveValue("The price on the page is an old one.");
    await expect(p.getByTestId("report-reason-misleading").locator("input")).toBeChecked();
  });
  await expect(p.getByTestId("report-done")).toBeVisible();
  expect(sql(`select count(*) from public.page_report where business_id = '${food}'`), "one report").toBe("1");

  await p.goto("/activities");
  await settled(p);
  await p.getByTestId("tiffin-notice-open").click();
  await p.getByTestId("notice-pause").check();
  const [from, to] = ["from", "to"].map((n) => p.getByTestId("notice-form").locator(`input[name="${n}"]`)) as [Locator, Locator];
  await from.fill(addDays(TODAY, 2));
  await to.fill(addDays(TODAY, 6));
  await halfway(p, p.getByTestId("notice-save"), "Couldn't save. Check your internet and try again.", async () => {
    await expect(p.getByTestId("notice-pause")).toBeChecked();
    await expect(from).toHaveValue(addDays(TODAY, 2));
    await expect(to).toHaveValue(addDays(TODAY, 6));
  });
  await expect(p.getByTestId("tiffin-sent")).toBeVisible();
  expect(sql(`select count(*) from public.tiffin_notice where subscriber_id = '${sub}'`), "one notice").toBe("1");

  await p.goto(`/search?q=${encodeURIComponent(`xylophone${t}`)}`);
  await settled(p);
  await halfway(p, p.getByTestId("demand-send"), "Couldn't send. Try again.", async () => {
    await expect(p.getByTestId("demand-box")).toContainText(`xylophone${t}`);
  });
  await expect(p.getByTestId("demand-thanks")).toBeVisible();
  await cook.context.close();
  await r.context.close();
});

test("R5b-7 · without a network the away date stays picked, and Turn on works once it is back", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const t = tag();
  const h = await fastSignIn(browser, baseURL!, "Sunita", "Rao", true);
  const work = newPage(h.id, "service", "tailoring", `Tailor ${t}`);
  sql(`update public.profile set last_mode = 'host' where id = ${q(h.id)}`);
  const p = h.page;
  await p.goto("/host/catalog/away");
  await settled(p);
  const day = p.locator('input[name="until"]');
  await day.fill(sql("select ((now() at time zone 'Asia/Kolkata')::date + 5)::text"));
  const picked = await day.inputValue();
  await halfway(p, p.getByTestId("away-save"), "Couldn't save. Check your internet and try again.", async () => {
    await expect(day).toHaveValue(picked);
  });
  await p.waitForURL(/\/host\/catalog\?away=1$/);
  expect(sql(`select away_until from public.business where id = '${work}'`)).toBe(picked);
  await h.context.close();
});
