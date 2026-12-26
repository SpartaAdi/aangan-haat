import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, returning, settled } from "./helpers";
import { crossedMidnightCheck, layoutProblems, notNearIstMidnight, sameUser, sql, tag, type Person } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";

test.afterEach(crossedMidnightCheck);

/**
 * Redesign R3a, part 1 · a new weekly time is true everywhere (Aditya, 26 Dec 2026). The host changes "every week"; until
 * next Monday the class still runs at the old time. Home's card, the filter by time, the poster and the sentence after
 * Move must not send anyone at the wrong hour. The days themselves (the Sunday before, the Monday, different times on
 * different days) are walked with a controlled clock in src/lib/discovery/discovery.test.ts and
 * supabase/tests/database/r3a_true_times.test.sql: here the server's own clock decides, so any day has to be right.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const PAGE = `Early Kathak ${RUN}`;
const MOVED = `Moves ${RUN}`;
const OTHER = `Stays ${RUN}`;
let host: Person;
/** A neighbour who saved the page. */
let neha: Person;
let page = "";
let code = "";
let monday = "";
/** "From Mon, 28 Dec" as the app writes it. */
let from = "";
const as = (uid: string, query: string) => sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${query}`).split("\n").at(-1)!;

test.beforeAll(async () => {
  await notNearIstMidnight(15);
});
test.afterAll(() => {
  if (page) sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${page}'`);
});

test("setup: a class every day at 11:30 PM; from next Monday at 6 AM", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  sql(`insert into public.profile_feature (profile_id, feature, enabled) values ('${host.id}', 'poster', true) on conflict do nothing`);
  page = newPage(host.id, "class", "dance", PAGE);
  code = sql(`select page_code from public.business where id = '${page}'`);
  const moved = newBatch(page, MOVED, { from: "23:30", to: "23:59" });
  as(host.id, `select public.batch_time_weekly('${moved}', null, '06:00', '07:00')`);
  monday = sql(`select times_before ->> 'until' from public.batch where id = '${moved}'`);
  expect(sql(`select extract(isodow from '${monday}'::date)`)).toBe("1");
  from = `From ${new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${monday}T00:00:00Z`))}`;
});

test("R3a-20 · Home: the card names tonight's class at the old time and says the new one from Monday; Search and Saved too", async ({ browser, baseURL }) => {
  const g = await browser.newContext();
  await returning(g, baseURL!);
  const p = await g.newPage();
  await p.goto("/");
  const card = p.locator(`#c-${code}`);
  await expect(card).toContainText("11:30 PM");
  await expect(card.getByTestId("card-from")).toHaveText(`${from}: Every day · 6–7 AM`);
  await expect(card).not.toContainText(/(Today|Tomorrow)[^·]*6 AM/);
  await p.goto(`/search?q=${encodeURIComponent(PAGE)}`);
  await expect(p.getByTestId("card-from").first()).toContainText(from);
  await g.close();
  neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma");
  sql(`insert into public.saved_listing (profile_id, business_id) values ('${neha.id}', '${page}')`);
  await neha.page.goto("/saved");
  await expect(neha.page.getByTestId("card-from").first()).toContainText(from);
});

test("R3a-21 · the filter by time finds the class under its new time, and the card says from when", async ({ browser, baseURL }) => {
  const g = await browser.newContext();
  await returning(g, baseURL!);
  const p = await g.newPage();
  await p.goto("/?c=learn&time=morning");
  await expect(p.locator(`#c-${code}`).getByTestId("card-from")).toContainText(from);
  await p.goto("/?c=learn&time=evening");
  await expect(p.getByTestId("view-summary")).toBeVisible();
  await expect(p.locator(`#c-${code}`)).toHaveCount(0);
  await g.close();
});

/** The printed poster names no times at all; the ready-made texts under it do. */
test("R3a-22 · the poster's texts and the sentence after Move say from when", async () => {
  const p = host.page;
  await p.goto("/host/poster?lang=en");
  await expect(p.getByTestId("poster")).not.toContainText("6–7 AM");
  await expect(p.getByTestId("ai-prompts")).toContainText(`Every day · 6–7 AM · ${from}`);
  await p.goto("/host/poster?lang=hi");
  await expect(p.getByTestId("ai-prompts")).toContainText(`सोम, ${Number(monday.slice(8))} `);

  const other = newBatch(page, OTHER, { from: "17:00", to: "18:00" });
  newStudent(page, other, "Diya", { parent: "Neha Sharma" });
  await p.goto(`/host/students?b=${other}`);
  await settled(p);
  await p.getByTestId("student-row").filter({ hasText: "Diya" }).first().click();
  await expect(p.getByTestId("student-card")).toHaveAttribute("data-ready", "yes");
  await p.getByTestId("card-move").click();
  await p.getByTestId("move-to").filter({ hasText: MOVED }).click();
  await p.getByTestId("move-yes").click();
  await expect(p.getByTestId("move-done")).toBeVisible();
  const text = decodeURIComponent((await p.getByTestId("move-tell-wa").getAttribute("href"))!).replace(/\+/g, " ");
  expect(text).toContain(MOVED);
  expect(text).toContain(`6–7 AM · ${from}`);
});

test("R3a-23 · the longer card fits: 320 px, Hindi, Bigger text", async ({ browser, baseURL }) => {
  for (const o of [{ width: 320, locale: "hi", large: true }, { width: 390, locale: "hi", large: false }, { width: 320, locale: "en", large: true }] as const) {
    const s = await sameUser(browser, baseURL!, neha, o);
    await s.page.goto("/saved");
    await expect(s.page.getByTestId("card-from").first()).toBeVisible();
    expect((await layoutProblems(s.page, { narrow: o.width < 360 })).errors, JSON.stringify(o)).toEqual([]);
    await s.context.close();
  }
});
