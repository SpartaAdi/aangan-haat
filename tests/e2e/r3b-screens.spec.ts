import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { animationsDone, cantCome, hasLocalSupabase, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, notNearIstMidnight, sameUser, sql, tag, type Person } from "./phone-helpers";
import { BEFORE, MONTH, TODAY, newBatch, newDue, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R3b · My classes, Updates, Profile and the old addresses (PLAN.md 3d, 5b, 7, 9). Each test makes its own people.
 *  1. Updates: what the parent has to do first; "present" one line per day; a cancelled class, a new time and a host's
 *     message always stand open.
 *  2. Questions on My classes come one at a time, in full.
 *  3. Profile has eight rows; the old Settings address opens Alerts.
 *  4. Every old address from an alert on somebody's phone still opens its screen.
 *  5. "My orders" for someone who has only orders.
 *  6. The longest names the database takes, in Hindi with Bigger text at 320 px: nothing cut, nothing wider than the phone.
 *  7. What waits behind an admin switch that is Off is not named anywhere on these screens.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.afterEach(crossedMidnightCheck);

const NOW = { from: "00:00", to: "23:59" };
const closeAll = (...who: Person[]) => Promise.all(who.map((w) => w.context.close()));
async function hostAndParent(browser: Browser, baseURL: string, o: { page?: string; first?: string } = {}) {
  await notNearIstMidnight(10);
  const run = tag();
  const host = await fastSignIn(browser, baseURL, o.first ?? "Meera", "Iyer", true);
  const neha = await fastSignIn(browser, baseURL, "Neha", "Gupta");
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = newPage(host.id, "class", "dance", o.page ?? `Kathak ${run}`, "meera@okaxis");
  return { run, host, neha, biz, p: neha.page };
}
const present = (hostId: string, enrollment: string, days: number[]) => {
  sql(`insert into public.class_day (business_id, batch_id, session_date) select b.business_id, b.id, '${TODAY}'::date - i from public.enrollment e join public.batch b on b.id = e.batch_id, unnest('{${days.join(",")}}'::int[]) i where e.id = '${enrollment}' on conflict do nothing`);
  sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by) select e.batch_id, e.id, e.student_id, '${TODAY}'::date - i, 'present', '${hostId}' from public.enrollment e, unnest('{${days.join(",")}}'::int[]) i where e.id = '${enrollment}'`);
};
/** Top to bottom, of those that are there. */
const order = (p: Page, ids: string[]) =>
  p.evaluate((list) => list.map((id) => ({ id, el: document.querySelector(`[data-testid="${id}"]`) })).filter((x) => x.el).sort((a, b) => a.el!.getBoundingClientRect().top - b.el!.getBoundingClientRect().top).map((x) => x.id), ids);

test("R3b-12 · Updates: to do first, then news, then “present” by day; a cancelled class, a new time and the host's message are never folded", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const [a, b] = [newBatch(f.biz, `Kathak ${f.run}`, NOW), newBatch(f.biz, `Tabla ${f.run}`, { from: "09:00", to: "10:00" })];
  const riya = newStudent(f.biz, a, "Riya", { parent: "Neha", profile: f.neha.id, phone: f.neha.mobile }).id;
  const tabla = sql(`insert into public.enrollment (batch_id, student_id, joined_on, status) select '${b}', student_id, joined_on, 'active' from public.enrollment where id = '${riya}' returning id`);
  newDue(f.biz, riya, MONTH, 1500);
  present(f.host.id, riya, [1, 2, 3, 4, 5, 6]);
  present(f.host.id, tabla, [1]);
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${b}', '${addDays(TODAY, 1)}')`);
  sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${a}', '${addDays(TODAY, 2)}', '18:00', '19:00')`);
  sql(`with m as (insert into public.host_message (business_id, batch_id, kind, body, created_by, own_to_all) values ('${f.biz}', '${a}', 'custom', 'Bring ghungroos ${f.run}', '${f.host.id}', true) returning id)
       insert into public.host_message_to (message_id, enrollment_id, parent_profile_id) select id, '${riya}', '${f.neha.id}' from m`);
  const p = f.p;
  await p.goto("/updates");
  await expect(p.getByTestId("updates-todo").getByTestId("day-fee").first()).toBeVisible();
  await settled(p);
  expect(await order(p, ["updates-present", "updates-list", "updates-todo"])).toEqual(["updates-todo", "updates-list", "updates-present"]);
  // The three kinds of news: each on its own line, readable without a tap.
  for (const [kind, words] of [["cancel", `Tabla ${f.run}`], ["time", "6–7 PM"], ["message", `Bring ghungroos ${f.run}`]] as const) {
    const line = p.locator(`[data-testid="updates-list"] [data-testid="update-item"][data-kind="${kind}"]`);
    await expect(line, kind).toHaveCount(1);
    await expect(line, kind).toBeVisible();
    await expect(line, kind).toContainText(words);
  }
  await expect(p.locator('[data-testid="updates-list"] [data-kind="present"]')).toHaveCount(0);
  // Yesterday had two marks: one line that opens. Older days wait behind one more.
  const yesterday = p.locator(`[data-testid="present-day"][data-day="${addDays(TODAY, -1)}"]`);
  await expect(yesterday).toHaveCount(1);
  await expect(yesterday.locator("summary")).toContainText("Riya marked present · 2 classes");
  await expect(yesterday.getByTestId("update-item").first()).toBeHidden();
  await yesterday.locator("summary").click();
  await expect(yesterday.getByTestId("update-item")).toHaveCount(2);
  await expect(yesterday.getByTestId("update-item").first()).toBeVisible();
  const old = p.getByTestId("present-older");
  await expect(old.locator("summary").first()).toContainText("Older");
  await expect(old.getByTestId("update-item").first()).toBeHidden();
  await old.locator("summary").first().click();
  await expect(old.getByTestId("update-item")).toHaveCount(3); // six days, three stood open
  await closeAll(f.host, f.neha);
});

test("R3b-13 · My classes asks one question at a time, in full, before anything else; Home has one line for all of them", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const batch = newBatch(f.biz, `Kathak ${f.run}`, NOW);
  newStudent(f.biz, batch, "Riya", { parent: "Neha", profile: f.neha.id, phone: f.neha.mobile }); // linked, her card is still open
  newStudent(f.biz, batch, "Kabir", { parent: "Neha", phone: f.neha.mobile }); // typed by the host
  const p = f.p;
  await p.goto("/");
  await expect(p.getByTestId("day-asks")).toContainText("2 questions about a class");
  await p.getByTestId("day-asks").click();
  await p.waitForURL("**/activities");
  await settled(p);
  // First: is Kabir yours? The other card waits its turn.
  await expect(p.getByTestId("match-card")).toHaveCount(1);
  await expect(p.getByTestId("ask-of").first()).toHaveText("1 of 2");
  await expect(p.getByTestId("consent-card")).toHaveCount(0);
  expect((await order(p, ["child-day", "match-card"]))[0]).toBe("match-card");
  await untilLive(p.getByTestId("match-no"));
  await p.getByTestId("match-no").click();
  await expect(p.getByTestId("match-card")).toHaveCount(0);
  // Then the consent card, whole: its sentence, its own tick, nothing ticked for them.
  await expect(p.getByTestId("consent-card")).toHaveCount(1);
  await expect(p.getByTestId("consent-card")).toContainText("Riya");
  await expect(p.getByTestId("consent-card").getByRole("checkbox")).not.toBeChecked();
  await closeAll(f.host, f.neha);
});

test("R3b-14 · Profile: eight rows in one order; Privacy & data opens in place; no tab is called Saved or Settings", async ({ browser, baseURL }) => {
  await notNearIstMidnight(10);
  const asha = await fastSignIn(browser, baseURL!, "Asha", "Menon");
  const p = asha.page;
  await p.goto("/profile");
  await settled(p);
  const rows = ["profile-you", "flat-row", "settings-row", "ideas-card", "need-help", "help-row", "privacy-door"];
  expect(await order(p, rows)).toEqual(rows);
  await expect(p.locator("main ul.lines > li")).toHaveCount(8); // these seven and Bigger text
  await expect(p.getByTestId("settings-row")).toContainText("Alerts");
  await expect(p.getByTestId("privacy-group")).toBeHidden();
  await untilLive(p.getByTestId("privacy-door").locator("summary"));
  await p.getByTestId("privacy-door").locator("summary").click();
  for (const id of ["data-row", "consents-row", "delete-row", "legal-profile-row"]) await expect(p.getByTestId(id), id).toBeVisible();
  await expect(p.locator('nav[aria-label="Main"] a')).toHaveText(["Home", "My classes", "Profile"]);
  await p.getByTestId("settings-row").click();
  await p.waitForURL("**/profile/settings");
  await expect(p.getByRole("heading", { name: "Alerts" }).first()).toBeVisible();
  await closeAll(asha);
});

test("R3b-15 · addresses in alerts already on people's phones open the right screen", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const f = await hostAndParent(browser, baseURL!);
  const riya = newStudent(f.biz, newBatch(f.biz, `Kathak ${f.run}`, NOW), "Riya", { parent: "Neha", profile: f.neha.id, phone: f.neha.mobile }).id;
  for (const [path, title] of [["/activities", "My classes"], ["/updates", "Updates"], ["/saved", "Saved"], ["/profile/settings", "Alerts"], [`/activities/${riya}`, "Class"]] as const) {
    const r = await f.p.goto(path);
    expect(r!.status(), path).toBe(200);
    expect(new URL(f.p.url()).pathname, path).toBe(path);
    await expect(f.p.locator("header").getByText(title, { exact: true }), path).toBeVisible();
  }
  await expect(f.p.getByTestId("class-name")).toHaveText(`Kathak ${f.run}`);
  await closeAll(f.host, f.neha);
});

test("R3b-16 · someone who has only a tiffin reads “My orders”; the tab keeps its name", async ({ browser, baseURL }) => {
  await notNearIstMidnight(10);
  const cook = await fastSignIn(browser, baseURL!, "Sunita", "Rao", true);
  const ravi = await fastSignIn(browser, baseURL!, "Ravi", "Nair");
  const run = tag();
  const biz = newPage(cook.id, "food", "tiffin", `Tiffin ${run}`);
  const plan = sql(`insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('${biz}', 'Lunch', 1, '{1,2,3,4,5}', 300000) returning id`);
  sql(`insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, start_on, linked_profile_id) values ('${plan}', '${biz}', 'Ravi', (select id from public.tower where code = 'B7'), '${MONTH}', '${ravi.id}')`);
  const p = ravi.page;
  await p.goto("/activities");
  await expect(p.getByRole("heading", { level: 1, name: "My orders" })).toHaveCount(1);
  await expect(p.locator("main")).toContainText(`Tiffin ${run}`);
  await expect(p.locator('nav[aria-label="Main"] a[href="/activities"]')).toHaveText("My classes");
  await expect(p.getByTestId("child-day")).toHaveCount(0);
  await p.goto("/");
  await expect(p.getByTestId("search-form")).toBeVisible();
  await expect(p.getByTestId("child-day")).toHaveCount(0);
  await closeAll(cook, ravi);
});

test("R3b-17 · the longest names: Home, the sheets, My classes, the class page, Updates and Profile fit 320 px in English, Hindi and Bigger text; no axe problems", async ({ browser, baseURL }, info) => {
  test.setTimeout(170_000);
  const LONG = "Venkatanarasimharajuvaripeta Music and Movement Academy 1234"; // 60, the most a page name takes
  const f = await hostAndParent(browser, baseURL!, { page: LONG, first: "Venkatalakshminarasimhan" });
  const [a, b] = [newBatch(f.biz, "Advanced Bharatanatyam Weekend Morning", NOW), newBatch(f.biz, "Little Artists", NOW)];
  const phone = { parent: "Neha", profile: f.neha.id, phone: f.neha.mobile };
  const riya = newStudent(f.biz, a, "Anantapadmanabhan Subrahmanya", { ...phone, joined: addDays(BEFORE, -10) }).id;
  newStudent(f.biz, b, "Kabir", phone);
  newDue(f.biz, riya, BEFORE, 12500);
  newDue(f.biz, riya, MONTH, 12500);
  present(f.host.id, riya, [1, 2, 3, 4, 33]);
  sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${b}', '${TODAY}', '00:00', '23:58')`);
  for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
    const { context, page: p } = await sameUser(browser, baseURL!, f.neha, { width: 320, ...o });
    const fits = async (name: string) => {
      await animationsDone(p.locator("body"));
      if (label === "en") expect((await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160)}`), name).toEqual([]);
      await expectFits(p, info, `${label} ${name}`);
    };
    const see = async (path: string, ready: string, name: string) => {
      await p.goto(path);
      await expect(p.getByTestId(ready).first()).toBeVisible();
      await settled(p);
      await fits(name);
    };
    await see("/", "day-kid", "home");
    const sheet = await cantCome(p);
    await fits("can't come");
    await sheet.getByTestId("btn-leave").click();
    await expect(p.getByTestId("leave-send")).toBeVisible();
    await fits("leave");
    await p.goto("/");
    await untilLive(p.getByTestId("day-pay").first());
    await p.getByTestId("day-pay").first().click();
    await expect(p.getByTestId("parent-pay")).toBeVisible();
    await fits("pay");
    await see("/activities", "my-class", "my classes");
    await see(`/activities/${riya}`, "class-now", "class");
    for (const s of await p.locator("main details > summary").all()) if (await s.isVisible()) await s.click();
    await fits("class, all open");
    await see("/updates", "updates-present", "updates");
    await see("/profile", "profile-you", "profile");
    await p.getByTestId("privacy-door").locator("summary").click();
    await fits("profile, privacy open");
    await context.close();
  }
  await closeAll(f.host, f.neha);
});

test("R3b-18 · with every admin switch Off nothing that waits is named on the parent's screens", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  // Other files turn a switch On for a while: this test speaks only when all are Off, as on Production today.
  const off = () => sql(`select count(*) from private.app_setting where key in ('ratings', 'recommendations', 'events', 'competitions', 'levels_badges', 'families_campaigns') and value <> 'off'`) === "0";
  await expect.poll(off, { timeout: 40_000 }).toBe(true);
  const f = await hostAndParent(browser, baseURL!);
  const riya = newStudent(f.biz, newBatch(f.biz, `Kathak ${f.run}`, NOW), "Riya", { parent: "Neha", profile: f.neha.id, phone: f.neha.mobile }).id;
  present(f.host.id, riya, [1, 2, 3]);
  for (const path of ["/activities", `/activities/${riya}`, "/updates", "/profile"]) {
    await f.p.goto(path);
    await settled(f.p);
    if (path === "/profile") await f.p.getByTestId("privacy-door").locator("summary").click();
    await expect(f.p.locator("main"), path).not.toContainText(/\b(rating|rate|progress|badge|level|event|competition|recommend)/i);
  }
  await closeAll(f.host, f.neha);
});
