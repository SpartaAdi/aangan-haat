import type { Page } from "@playwright/test";
import en from "../../messages/en.json";
import { CLASS_CONSENT_VERSION } from "../../src/lib/consent/child-versions";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { cantCome, hasLocalSupabase, returning, settled, untilLive } from "./helpers";
import { extraTool } from "./extra-tools";
import { excel, hostOf, openConsole } from "./journey-helpers";
import { addDays, crossedMidnightCheck, digits, notNearIstMidnight, q, sql, tag, uuid } from "./phone-helpers";
import { dueOf, MONTH, newBatch, newPage, newStudent, TODAY } from "./r2b-seed";
import { answerStates, checkAndSend, next, onStep, sendFlat, twoPhotos } from "./setup-helpers";

/** R5a, part A · rows of docs/plans/redesign/TEST-MAP.md that no test proved, money, attendance and consent first. */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.beforeEach(() => notNearIstMidnight(10));
test.afterEach(crossedMidnightCheck);

const YESTERDAY = addDays(TODAY, -1);
const copied = async (p: Page, button: string, browserName: string) => {
  if (browserName !== "chromium") return null; // Playwright's WebKit can't hand out the clipboard.
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await untilLive(p.getByTestId(button).first());
  await p.getByTestId(button).first().click();
  await expect.poll(() => p.evaluate(() => navigator.clipboard.readText())).not.toBe("");
  return p.evaluate(() => navigator.clipboard.readText());
};

test("R5-2 · two classes of yesterday not marked, both with class today: the line opens yesterday's sheet of the first, then of the second, then goes", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const [early, late] = [newBatch(biz, `Early ${RUN}`, { from: "07:00", to: "08:00" }), newBatch(biz, `Late ${RUN}`, { from: "18:00", to: "19:00" })];
  for (const b of [early, late]) newStudent(biz, b, "Aarav");
  const p = h.page;
  const line = p.getByTestId("not-marked-yesterday");
  const marked = (batch: string, day: string) => sql(`select count(*) from public.attendance where batch_id = '${batch}' and session_date = '${day}'`);
  await p.goto("/host/today");
  await expect(line).toHaveText(`Not marked yesterday: Early ${RUN} +1`);
  for (const [batch, name] of [[early, `Early ${RUN}`], [late, `Late ${RUN}`]] as const) {
    await expect(line).toContainText(name);
    await line.click();
    await p.waitForURL(`**/host/attendance/${batch}/${YESTERDAY}`);
    await untilLive(p.getByTestId("all-present"));
    await p.getByTestId("all-present").click();
    await expect.poll(() => marked(batch, YESTERDAY)).toBe("1");
    expect(marked(batch, TODAY), "today's own sheet stays empty").toBe("0");
    await p.goto("/host/today");
  }
  await expect(p.getByTestId("mark-another")).toBeVisible();
  await expect(line).toHaveCount(0);
  await h.context.close();
});

test("R5-3 · a trial in a class that is full: how many it would be, in both languages, and Add anyway enrols", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(biz, `Kathak ${RUN}`, { cap: 2 });
  for (const n of ["Aarav", "Diya"]) newStudent(biz, batch, n);
  sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status)
       values ('${biz}', '${batch}', '${YESTERDAY}', '17:00', '18:00', '${uuid(neha.id)}', false, 'Riya', '5-7', 'riya', 'accepted')`);
  const p = h.page;
  await p.goto("/host/trials");
  await untilLive(p.getByTestId("trial-enrol"));
  await p.getByTestId("trial-enrol").click();
  await expect(p.getByTestId("trial-enrol-anyway")).toBeVisible();
  const said = p.getByTestId("trial-request");
  await expect(said).toContainText("This makes 3 for 2 seats");
  expect(sql(`select count(*) from public.enrollment where batch_id = '${batch}' and status = 'active'`)).toBe("2");
  await p.getByTestId("trial-enrol-anyway").click();
  await expect(p.getByTestId("trial-request-done")).toHaveAttribute("data-done", "enrolled");
  expect(sql(`select count(*) from public.enrollment where batch_id = '${batch}' and status = 'active'`)).toBe("3");
  await Promise.all([h.context.close(), neha.context.close()]);
});

test("R5-4 · a host with classes only: “not paid yet” is the number of rows on Fees, the UPI ID stands on My page and in the ₹1 test, Copy gives the parent's own words", { tag: "@critical" }, async ({ browser, baseURL, browserName }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`, `asha${RUN}@okaxis`);
  const batch = newBatch(biz, `Kathak ${RUN}`, { fee: 1500 });
  const kids = ["Aarav", "Diya", "Kabir", "Myra"].map((n) => newStudent(biz, batch, n));
  const p = h.page;
  await p.goto("/host/fees"); // the month's dues are written when somebody looks
  await expect(p.getByTestId("fees-due").getByTestId("fee-row")).toHaveCount(4);
  sql(`update public.due set status = 'paid', paid_method = 'cash', marked_at = now() where enrollment_id = '${kids[0]!.id}' and period = '${MONTH}'`);
  await p.goto("/host/today");
  await expect(p.getByTestId("tile-fees")).toContainText("3 not paid yet");
  await p.getByTestId("tile-fees").click();
  await p.waitForURL("**/host/fees**");
  await expect(p.getByTestId("fees-due").getByTestId("fee-row")).toHaveCount(3);

  await p.goto("/host");
  await expect(p.getByTestId("edit-upi")).toContainText(`asha${RUN}@okaxis`);
  await p.getByTestId("edit-upi").click();
  await untilLive(p.getByTestId("upi-open").first());
  if (!(await p.getByTestId("upi-test").count())) await p.getByTestId("upi-open").first().click();
  const test1 = new URL((await p.getByTestId("upi-test").getAttribute("href"))!);
  expect([test1.protocol, test1.searchParams.get("pa"), test1.searchParams.get("am")]).toEqual(["upi:", `asha${RUN}@okaxis`, "1.00"]);

  // Copy on the student card: the same words WhatsApp gets.
  await p.goto("/host/students");
  await p.getByRole("button", { name: /Diya/ }).first().click();
  const wa = new URL((await p.getByTestId("fee-remind-wa").getAttribute("href"))!);
  expect(wa.pathname).toBe(`/91${digits(kids[1]!.phone)}`);
  const text = await copied(p, "fee-remind-copy", browserName);
  if (text) expect(wa.searchParams.get("text")).toBe(text);
  expect(dueOf(kids[1]!.id)).toMatch(/^due 1500/);
  await h.context.close();
});

test("R5-5 · Mark attendance: two names beside each other, one below the other from 13 or with a long name; the month on the child's card; who hasn't joined; the Excel cells", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(biz, `Kathak ${RUN}`);
  const twelve = ["Aarav", "Aanya", "Diya", "Ishaan", "Kabir", "Myra", "Reyansh", "Saanvi", "Tara", "Vihaan", "Zoya"].map((n) => newStudent(biz, batch, n));
  const riya = newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile) });
  const p = h.page;
  const list = p.getByTestId("att-list");
  const sheet = `/host/attendance/${batch}/${TODAY}`;
  /** Where the second name stands: beside the first (same height) or below it. Only once the list can be seen: until the
   *  page is shown, every name stands at 0. */
  const beside = async () => {
    await expect(p.getByTestId("att-name").nth(1)).toBeVisible();
    return p.getByTestId("att-name").evaluateAll((all) => Math.abs(all[0]!.getBoundingClientRect().top - all[1]!.getBoundingClientRect().top) < 20);
  };
  await p.goto(sheet);
  await expect(p.getByTestId("att-row")).toHaveCount(12);
  await settled(p);
  expect(await beside(), "12 short names: two beside each other").toBe(true);
  newStudent(biz, batch, "Advik");
  await p.goto(sheet);
  await expect(p.getByTestId("att-row")).toHaveCount(13);
  await expect(list).toHaveAttribute("data-one", "true");
  expect(await beside(), "13 names: one below the other").toBe(false);
  sql(`update public.enrollment set status = 'left', left_on = '${TODAY}' where batch_id = '${batch}' and student_id in (select id from public.student where business_id = '${biz}' and child_first_name in ('Advik', 'Zoya'));
       update public.student set child_first_name = 'Venkataramani' where business_id = '${biz}' and child_first_name = 'Vihaan'`);
  await p.goto(sheet);
  await expect(list).toHaveAttribute("data-one", "true");
  expect(await beside(), "a long name: one below the other").toBe(false);

  // The month on Diya's card: two marked, one of them there.
  const inMonth = TODAY.slice(8) === "01" ? [TODAY] : [TODAY, YESTERDAY];
  for (const [i, day] of inMonth.entries())
    sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) select '${batch}', id, student_id, '${day}', '${i ? "absent" : "present"}' from public.enrollment where id = '${twelve[2]!.id}'`);
  await p.goto("/host/students");
  // On the list: who hasn't joined, and nothing beside the one who has. "Active" is on nobody.
  const row = (name: string) => p.getByRole("button", { name: new RegExp(name) }).first();
  // F4 (A11): said once for the batch, with the names behind one tap; a row carries only what is special about that child.
  await expect(row("Diya")).not.toContainText("hasn't joined");
  await expect(p.getByTestId("not-joined")).toHaveCount(1);
  await expect(p.getByTestId("not-joined")).toContainText(/\d+ parents haven't joined/);
  await p.getByTestId("not-joined").locator("summary").click();
  await expect(p.getByTestId("not-joined")).toContainText("Diya");
  await expect(p.getByTestId("not-joined")).not.toContainText("Riya");
  await p.getByTestId("not-joined").locator("summary").click();
  await expect(row("Riya")).not.toContainText(/hasn't joined|Active/);
  await expect(p.locator("main")).not.toContainText(/\bActive\b/);
  await untilLive(row("Diya"));
  await row("Diya").click();
  await expect(p.getByTestId("card-month")).toContainText(`This month: 1 of ${inMonth.length} class`);
  sql(`update public.student set consent_state = 'host_only', parent_profile_id = null where id = (select student_id from public.enrollment where id = '${riya.id}')`);

  // Excel: every column holds what its heading says.
  await p.goto("/host/students");
  const rows = await excel(p, p.getByTestId("export"));
  const head = rows.findIndex((r) => r.includes(en.roster.exportHead.phone));
  const cell = (r: (string | number)[], h: keyof typeof en.roster.exportHead) => String(r[rows[head]!.indexOf(en.roster.exportHead[h])] ?? "");
  const diya = rows.find((r) => r.includes("Diya"))!;
  expect([cell(diya, "batch"), cell(diya, "child"), cell(diya, "parent"), cell(diya, "age")]).toEqual([`Kathak ${RUN}`, "Diya", "Parent Diya", "5–7"]);
  expect(cell(diya, "phone").replace(/\D/g, "")).toBe(`91${digits(twelve[2]!.phone)}`);
  const guest = await browser.newContext();
  const answer = await guest.request.post("/host/batches/export", { headers: { origin: baseURL! } });
  expect(answer.status(), "signed out: no file").toBe(401);
  await Promise.all([guest.close(), h.context.close(), neha.context.close()]);
});

test("R5-6 · “Running late” reaches the host's Today and the attendance sheet, which marks the child as here", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(biz, `Kathak ${RUN}`, { from: "00:05", to: "23:55" }); // on now, whatever the hour
  newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile) });
  newStudent(biz, batch, "Kabir");
  await neha.page.goto("/");
  const sheet = await cantCome(neha.page);
  await sheet.getByTestId("btn-late").click();
  await expect.poll(() => sql(`select kind from public.attendance_notice where batch_id = '${batch}' and cancelled_at is null`)).toBe("late");
  await h.page.goto("/host/today");
  await expect(h.page.locator("main")).toContainText(/Riya · Running late/);
  await h.page.goto(`/host/attendance/${batch}/${TODAY}`);
  await expect(h.page.getByTestId("att-row").first()).toContainText("Riya");
  await expect(h.page.getByTestId("att-row").first()).toContainText("Parent: running late");
  await Promise.all([h.context.close(), neha.context.close()]);
});

test("R5-7 · the question about a child: Confirm without the tick saves nothing; with it, the yes is stored in this wording", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(biz, `Kathak ${RUN}`);
  newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile) });
  const yeses = () => sql(`select coalesce(string_agg(granted || ' ' || text_version, ', '), 'none') from public.consent where profile_id = '${uuid(neha.id)}' and purpose = 'child_data'`);
  const p = neha.page;
  await p.goto("/activities");
  await expect(p.getByTestId("consent-card")).toContainText("Riya");
  await expect(p.getByTestId("consent-card-box")).not.toBeChecked();
  await untilLive(p.getByTestId("consent-card-yes"));
  await p.getByTestId("consent-card-yes").click();
  await expect(p.getByTestId("consent-card").getByRole("alert")).toBeVisible();
  expect(yeses()).toBe("none");
  await p.getByTestId("consent-card-box").check();
  await p.getByTestId("consent-card-yes").click();
  await expect(p.getByTestId("consent-card")).toHaveCount(0);
  await expect.poll(yeses).toBe(`true ${CLASS_CONSENT_VERSION}`);
  await p.reload();
  await settled(p);
  await expect(p.getByTestId("consent-card")).toHaveCount(0);
  await Promise.all([h.context.close(), neha.context.close()]);
});

test("R5-8 · kitchen: the server refuses the declaration when one line is missing; today's menu message holds only what can be ordered; a guest signs in to order", { tag: "@critical" }, async ({ browser, baseURL, browserName }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const biz = newPage(h.id, "food", "home_food", `Kitchen ${RUN}`);
  const item = (name: string, paise: number, on: boolean, limit: number | null) =>
    sql(`insert into public.menu_item (business_id, name, price_paise, is_on, max_per_day, veg_mark, allergens) values ('${biz}', ${q(name)}, ${paise}, ${on}, ${limit ?? "null"}, 'veg', '{none}')`);
  item("Rajma rice", 14000, true, 5);
  item("Poha", 6000, true, null);
  item("Dhokla", 8000, false, null);
  const p = h.page;
  await p.goto("/host/food/declaration");
  await untilLive(p.getByTestId("decl-form"));
  for (const n of [1, 2, 3, 4, 5, 6]) await expect(p.getByTestId(`decl-${n}`)).not.toBeChecked();
  for (const n of [1, 2, 3, 5, 6]) await p.getByTestId(`decl-${n}`).check();
  // Past the browser's own check: only the server stands in the way.
  await p.getByTestId("decl-form").evaluate((f: HTMLFormElement) => f.setAttribute("novalidate", ""));
  await p.getByTestId("decl-accept").click();
  await p.waitForURL("**/host/food/declaration?e=ticks");
  expect(sql(`select count(*) from public.food_declaration where business_id = '${biz}'`)).toBe("0");

  await p.goto("/host/food/message");
  const text = p.getByTestId("food-msg-text");
  await expect(text).toContainText("• Rajma rice — ₹140 · 5 left today");
  await expect(text).toContainText("• Poha — ₹60");
  await expect(text).not.toContainText("Dhokla");
  const code = sql(`select page_code from public.business where id = '${biz}'`);
  await expect(text).toContainText(`/p/${code}`);
  const words = await text.innerText();
  expect(new URL((await p.getByTestId("food-msg-wa").getAttribute("href"))!).searchParams.get("text")!.trim()).toBe(words.trim());
  const got = await copied(p, "food-msg-copy", browserName);
  if (got) expect(got.trim()).toBe(words.trim());

  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  await g.goto(`/p/${code}`);
  await expect(g.locator("main")).toContainText("Rajma rice");
  await g.getByTestId("signin-to-order").click();
  await g.waitForURL("**/signin**");
  expect(new URL(g.url()).searchParams.get("next")).toContain(`/p/${code}`);
  await Promise.all([guest.close(), h.context.close()]);
});

test("R5-9 · ★10: a host who is a parent sees her own child's class on Today, never another family's; it goes when the class is off or the child isn't coming", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const kavita = await fastSignIn(browser, baseURL!, "Kavita", "Rao", true);
  newBatch(newPage(h.id, "class", "dance", `Dance ${RUN}`), `Dance ${RUN}`);
  const chess = newPage(kavita.id, "class", "chess", `Chess ${RUN}`);
  const late = newBatch(chess, `Late ${RUN}`, { from: "00:01", to: "23:58" });
  const mine = newStudent(chess, late, "Riya", { parent: "Meera Iyer", profile: h.id, phone: digits(h.mobile) });
  newStudent(chess, late, "Zoya"); // another family, the same class
  const left = newStudent(chess, late, "Unasked", { parent: "Meera Iyer", profile: h.id, phone: digits(h.mobile) });
  sql(`update public.enrollment set status = 'left', left_on = '${addDays(TODAY, -3)}' where id = '${left.id}'`);
  const p = h.page;
  const line = p.getByTestId("your-child");
  const today = async () => {
    await p.goto("/host/today");
    await settled(p);
  };
  await today();
  await expect(line).toContainText(`Riya · Late ${RUN}`);
  for (const other of ["Zoya", "Unasked"]) expect(await p.content()).not.toContain(other);
  const note = uuid(sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, created_by)
                         select '${chess}', '${late}', id, student_id, 'absent', '${TODAY}', '${TODAY}', '${h.id}' from public.enrollment where id = '${mine.id}' returning id`));
  await today();
  await expect(line).toHaveCount(0);
  sql(`update public.attendance_notice set cancelled_at = now() where id = '${note}'`);
  await today();
  await expect(line).toBeVisible();
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${late}', '${TODAY}')`);
  await today();
  await expect(line).toHaveCount(0);
  await Promise.all([h.context.close(), kavita.context.close()]);
});

test("R5-10 · a fee per class and a one-time fee are chosen on the batch form and saved so; Copy gives an absent child's message and the page's link; the class page opens the host's WhatsApp", { tag: "@critical" }, async ({ browser, baseURL, browserName }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  extraTool(h.id, "fee_types", true);
  const p = h.page;
  for (const [cycle, word, fee] of [["Per class", "per class", 250], ["One-time", "one-time", 900]] as const) {
    await p.goto("/host/batches/new");
    await untilLive(p.getByTestId("save-batch"));
    await p.getByRole("group", { name: "Which days?" }).getByRole("button", { name: "Mon", exact: true }).click();
    await p.getByRole("button", { name: "4:30 PM", exact: true }).click();
    await p.getByRole("radiogroup", { name: "Age group" }).getByRole("radio", { name: "5–7" }).click();
    await p.getByRole("radiogroup", { name: "How many seats?" }).getByRole("radio", { name: "10", exact: true }).click();
    await p.getByLabel("Other amount (₹)").fill(String(fee));
    await p.getByTestId("fee-cycle").getByRole("radio", { name: cycle }).click();
    await p.getByTestId("batch-name").fill(`${cycle} ${RUN}`);
    await p.getByTestId("save-batch").click();
    await p.waitForURL(/\/host\/batches\/[0-9a-f-]{36}$/);
    await expect(p.locator("main")).toContainText(word);
    expect(sql(`select fee_amount || ' ' || fee_cycle from public.batch where id = '${p.url().split("/").pop()}'`)).toBe(`${fee} ${cycle === "Per class" ? "per_session" : "one_time"}`);
  }

  // Marked absent: Copy holds the same words as WhatsApp, to this child's parent.
  const daily = newBatch(biz, `Daily ${RUN}`, { from: "00:01", to: "00:02" });
  const aarav = newStudent(biz, daily, "Aarav", { profile: neha.id });
  sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by) select '${daily}', id, student_id, '${TODAY}', 'absent', '${h.id}' from public.enrollment where id = '${aarav.id}'`);
  await p.goto(`/host/attendance/${daily}/${TODAY}/tell`);
  const wa = new URL((await p.getByTestId("tell-wa").getAttribute("href"))!);
  expect(wa.pathname).toBe(`/91${digits(aarav.phone)}`);
  expect(wa.searchParams.get("text")).toContain("Aarav");
  const words = await copied(p, "tell-copy", browserName);
  if (words) expect(wa.searchParams.get("text")).toBe(words);

  // The page's own link, on My page: opens for a guest.
  const code = sql(`select page_code from public.business where id = '${biz}'`);
  await p.goto("/host");
  await untilLive(p.getByTestId("share-copy").first());
  if (words) await p.evaluate(() => navigator.clipboard.writeText("")); // what the last Copy left there
  const link = await copied(p, "share-copy", browserName);
  if (link) expect(new URL(link).pathname).toContain(`/p/${code}`);

  // The parent's way to the host, from the class. Her number is fetched on the tap, never in the page.
  const n = neha.page;
  let opened = "";
  await neha.context.route("https://wa.me/**", async (route) => {
    opened = route.request().url();
    await route.fulfill({ status: 200, body: "ok" });
  });
  await n.goto(`/activities/${aarav.id}`);
  await untilLive(n.getByTestId("whatsapp-host"));
  expect(await n.content()).not.toContain(digits(h.mobile));
  await n.getByTestId("whatsapp-host").click();
  await expect.poll(() => opened).toContain(`https://wa.me/91${digits(h.mobile)}?text=`);
  await Promise.all([h.context.close(), neha.context.close()]);
});

test("R5-11 · a page Aditya drafted from a flyer: claimed, filled in where it is empty, sent for checking, and it waits on his list", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const RUN = tag();
  const PAGE = `Flyer Art ${RUN}`;
  const desk = await openConsole(browser, baseURL!);
  const a = desk.page;
  const host = await fastSignIn(browser, baseURL!, `Mira${RUN}`, "Sen");
  await a.goto("/admin/drafts/new");
  await a.getByLabel("Business name (as on the flyer)").fill(PAGE);
  await a.getByLabel("Type").selectOption("class");
  await a.locator('select[name="category"]').selectOption("art_craft");
  await a.getByLabel("Tower").selectOption("B2");
  await a.getByLabel("Mobile number").fill(host.mobile);
  await a.getByTestId("save-draft").click();
  await a.waitForURL(/\/admin\/drafts\/[0-9a-f-]{36}/);
  const popup = a.waitForEvent("popup").catch(() => null);
  await a.getByRole("button", { name: "Make claim link and send on WhatsApp" }).click();
  await (await popup)?.close().catch(() => undefined);
  const link = /\/claim\/[A-Za-z0-9_-]{32}/.exec(await a.getByTestId("wa-message").innerText())![0];

  const p = host.page;
  await p.goto(link);
  await p.getByTestId("claim-yes").click();
  await p.getByTestId("claim-carry-on").click();
  await p.waitForURL("**/onboarding/setup**");
  await onStep(p, "first");
  await expect(p.getByTestId("page-so-far")).toContainText(PAGE);
  for (const d of [1, 3]) await p.locator('[data-need="days"] button').nth(d - 1).click();
  await p.locator('[data-need="start"] button').nth(1).click();
  await p.locator('[data-need="ages"] button').nth(1).click();
  await p.locator('[data-need="fee"] input').fill("1200");
  await next(p);
  await onStep(p, "photos");
  await p.getByTestId("photo-input").setInputFiles(await twoPhotos(p));
  await expect(p.getByTestId("photo-item")).toHaveCount(2, { timeout: 20_000 });
  await next(p);
  await onStep(p, "states");
  await answerStates(p);
  await next(p);
  await sendFlat(p);
  await checkAndSend(p);
  const id = uuid(sql(`select id from public.business where name = ${q(PAGE)}`));
  expect(sql(`select owner_id || ' ' || status || ' ' || (sent_at is not null) || ' ' || (page_ok_at is null) from public.business where id = '${id}'`)).toBe(`${host.id} draft true true`);
  expect(sql(`select fee_amount || ' ' || array_length(days, 1) from public.batch where business_id = '${id}'`)).toBe("1200 2");
  await a.goto("/admin/pages");
  await expect(a.getByTestId("page-check").filter({ hasText: PAGE })).toBeVisible();
  await Promise.all([desk.context.close(), host.context.close()]);
});
