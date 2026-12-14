import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile, untilLive } from "./helpers";

/**
 * S6d · Class time changes — against the LOCAL Supabase.
 * Edit batch → a different time on one weekday → the batch, Your page and the public page show both times ·
 * Change time for one day → Tell parents (WhatsApp with no number, Copy) and it is listed · today's change shows on
 * Today and in the Mark attendance header · the parent's class screen lists the changes · Remove → back to usual ·
 * a date past 60 days is refused. Rules, RLS and the notice window: pgTAP s6d_class_times.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const isoDow = (date: string) => {
  const js = new Date(`${date}T00:00:00Z`).getUTCDay();
  return js === 0 ? 7 : js;
};
const TODAY = iso(new Date(Date.now() + 330 * 60_000));
const TOMORROW = addDays(TODAY, 1);

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
const PAGE = `Priya's Kathak ${RUN}`;
const BATCH = `Kathak ${RUN}`;
let businessId = "";
let code = "";
let batchId = "";
let enrollmentId = "";

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto(asHost ? "/signin/phone?as=host" : "/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, last);
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  await page.waitForLoadState("networkidle");
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  return { context, page, mobile, id };
}

test.describe("S6d · Class time changes", () => {
  test("setup: a live class page, one batch every day 5–6 PM, a parent with one child", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    parent = await person(browser, baseURL!, "Neha", "Gupta", false);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', '${PAGE.replace(/'/g, "''")}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week, in the clubhouse.') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', '${BATCH}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -10)}' from s`);
    enrollmentId = uuid(sql(`select id from public.enrollment where batch_id = '${batchId}'`));
  });

  test("1 · Edit batch → a later time on tomorrow's weekday → batch, Your page and public page show both times", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/edit`);
    await p.getByTestId("split-times").click();
    await expect(p.getByTestId("day-time-row")).toHaveCount(7);
    const dow = isoDow(TOMORROW);
    await p.getByTestId(`day-from-${dow}`).selectOption("18:30");
    await expect(p.getByTestId(`day-to-${dow}`)).toHaveValue("19:30"); // ends an hour later by itself
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.getByTestId("save-batch").click();
    await p.waitForURL(`**/host/batches/${batchId}`);
    await expect.poll(() => sql(`select day_times::text from public.batch where id = '${batchId}'`)).toBe(`{"${dow}": ["18:30", "19:30"]}`);
    const header = p.locator("main header").first();
    await expect(header).toContainText("5–6 PM");
    await expect(header).toContainText("6:30–7:30 PM");
    await p.goto("/host");
    await expect(p.locator("body")).toContainText("6:30–7:30 PM");
    await p.goto(`/p/${code}`);
    await expect(p.locator("body")).toContainText("6:30–7:30 PM");
    await expect(p.locator("body")).toContainText("5–6 PM");
  });

  test("2 · Change time for one day (day after tomorrow) → Message step 2 (S8): the usual time in the text", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await p.getByTestId("change-time-link").click();
    await p.waitForURL(`**/host/batches/${batchId}/time`);
    await expect(p.getByTestId("time-none")).toBeVisible();
    await p.getByTestId("time-date-chip").nth(2).click();
    await expect(p.getByTestId("time-usual")).toHaveText("Usually 5–6 PM");
    await p.getByTestId("time-from").selectOption("19:00");
    await expect(p.getByTestId("time-to")).toHaveValue("20:00");
    await p.getByTestId("time-save").click();
    // S8 replaced the Tell parents card: Save goes to Message step 2 with the text filled (Share/Copy there: s8-message).
    await p.waitForURL("**/host/message?**");
    const text = await p.getByTestId("msg-text").inputValue();
    expect(text).toContain(BATCH);
    expect(text).toContain("7–8 PM (usually 5–6 PM)");
    expect(text).toContain(PAGE);
    await expect
      .poll(() => sql(`select start_time || '-' || end_time from public.batch_time_change where batch_id = '${batchId}' and session_date = '${addDays(TODAY, 2)}'`))
      .toBe("19:00-20:00");
    await p.goto(`/host/batches/${batchId}/time`);
    await expect(p.getByTestId("time-item")).toHaveCount(1);
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("3 · Today's class moved → Today shows “Time changed today”; Mark attendance header shows the new time", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/time`);
    await p.getByTestId("time-date-chip").first().click();
    await p.getByTestId("time-from").selectOption("20:00");
    await p.getByTestId("time-save").click();
    await p.waitForURL("**/host/message?**");
    await expect(p.getByTestId("msg-text")).toBeVisible(); // Message has loaded (WebKit: a goto during it gets cut off)
    await p.goto(`/host/batches/${batchId}/time`);
    await expect(p.getByTestId("time-item")).toHaveCount(2);
    await p.goto("/host/today");
    await expect(p.getByTestId("today-time-changed")).toHaveText("Time changed today");
    // S10d: the time now leads the title ("8–9 PM · Batch"); the old second line is gone with one page.
    await expect(p.getByTestId("today-batch-title")).toHaveText(/^8–9 PM · /);
    await p.goto(`/host/attendance/${batchId}/${TODAY}`);
    await expect(p.locator("body")).toContainText("8–9 PM · time changed");
  });

  test("4 · Parent: the class screen lists the changes with the usual time; the days line shows both weekday times", async () => {
    const p = parent.page;
    await p.goto(`/activities/${enrollmentId}`);
    await expect(p.getByTestId("class-days")).toContainText("6:30–7:30 PM");
    const changes = p.getByTestId("class-time-change");
    await expect(changes).toHaveCount(2);
    await expect(changes.first()).toContainText("8–9 PM (usually 5–6 PM)");
    await expect(changes.nth(1)).toContainText("7–8 PM (usually 5–6 PM)");
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("5 · Remove today's change → back-to-usual message; a date past 60 days is refused", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/time`);
    await p.getByTestId("time-remove").first().click();
    await expect.poll(() => sql(`select count(*) from public.batch_time_change where batch_id = '${batchId}' and session_date = '${TODAY}'`)).toBe("0");
    await expect(p.getByTestId("time-item")).toHaveCount(1);
    // S8: "Tell parents" now opens Message step 2 with the back-to-usual text.
    await p.getByTestId("time-tell-after-remove").click();
    await p.waitForURL("**/host/message?**");
    await expect(p.getByTestId("msg-text")).toHaveValue(/back at the usual time, 5–6 PM/);
    await p.goto(`/host/batches/${batchId}/time`);
    await untilLive(p.getByTestId("time-date")); // WebKit wipes a date typed before the screen is live
    await p.getByTestId("time-date").fill(addDays(TODAY, 61));
    await expect(p.getByTestId("time-problem")).toHaveText("Pick a date from today up to 60 days ahead.");
  });
});
