import { expect, test } from "./fixtures";
import type { Locator, Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, noHorizontalOverflow, randomMobile, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

test.afterEach(crossedMidnightCheck);

/**
 * Redesign R2a · Today and Students (docs/plans/redesign/PLAN.md §2, §7, §15, §19b).
 *  1. The second tab says what the host works with: Students, Orders, Jobs or People; always four tabs.
 *  2–4. Mark attendance: everyone came = 2 taps, two absent = 4, a later class = 2. A child whose parent wrote "absent"
 *     is never marked present by the big button.
 *  5. Two kinds of page: both show on Today, whichever page is in use.
 *  6. Find a student: 2 taps from Today, 3 with the find box; only her own students are ever sent to the phone.
 *  7. My page: numbers in 1 tap, the share button in 2, the neighbour side in 1. An order collected in 1, paid in 2.
 *  8. Letters typed before the screen's code has loaded are there and are saved.
 *  9. Lines that must not get lost on Today and Students (part 19b).
 * 10. Old addresses land on the new screens.
 * Every job counts its taps, so nobody can quietly add one later.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const EVERY = "{1,2,3,4,5,6,7}";
const KATHAK = `Kathak ${RUN}`;
const JUNIOR = `Junior ${RUN}`;
const CHESS = `Chess ${RUN}`;
const NAMES = ["Aarav", "Aanya", "Diya", "Ishaan", "Kabir", "Myra", "Reyansh", "Saanvi", "Tara", "Vihaan", "Zoya", "Advik"];

let host: Person; // classes: three batches of twelve, and a kitchen from test 5 on
let cook: Person;
let tailor: Person;
let other: Person;
let neha: Person;
const ids: Record<string, string> = {};

const page = (owner: string, type: string, category: string, name: string) =>
  uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at, offers_trial${type === "food" ? ", fssai_no, fssai_status" : ""})
         values ('${owner}', '${type}', '${category}', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{everyone}', 'Small groups of five to eight.', 'After 5 PM', now(), 'live', now(), ${type === "class"}${type === "food" ? ", '12345678901234', 'checked'" : ""}) returning id`),
  );
const batch = (biz: string, name: string, days: string, from: string, to: string, cap = 14) =>
  uuid(
    sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
         values ('${biz}', ${q(name)}, '${days}', '${from}', '${to}', '5-7', ${cap}, 1500, 'monthly') returning id`),
  );
const student = (biz: string, bid: string, child: string, parent = "Neha Sharma") =>
  uuid(
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
           values ('${biz}', '${randomMobile()}', ${q(parent)}, ${q(child)}, '5-7') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${bid}', s.id, '${addDays(TODAY, -40)}' from s returning id`),
  );
const marks = (bid: string) => sql(`select status || ':' || count(*) from public.attendance where batch_id = '${bid}' and session_date = '${TODAY}' group by status order by status`).split("\n").filter(Boolean);
const statusOf = (enr: string) => sql(`select coalesce((select status from public.attendance where enrollment_id = '${enr}' and session_date = '${TODAY}'), 'none')`);

/** Counts the taps a job takes, from the moment Today stands there. */
const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await l.click(); }, taps: () => taps };
};
/** Holds the page's own code back, lets the test type, then lets it start (a slow phone). */
async function typedEarly(p: Page, path: string, type: () => Promise<void>) {
  let go!: () => void;
  const gate = new Promise<void>((done) => (go = done));
  await p.route("**/_next/static/chunks/**", async (route) => {
    await gate;
    await route.continue();
  });
  await p.goto(path, { waitUntil: "domcontentloaded" });
  await type();
  go();
  await settled(p);
  await p.unroute("**/_next/static/chunks/**");
}

test.beforeAll(async () => {
  await notNearIstMidnight(10);
});

test("setup: a class host with 3 batches × 12, a cook, a tailor, another class host, a parent", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  cook = await fastSignIn(browser, baseURL!, "Kavita", "Rao", true);
  tailor = await fastSignIn(browser, baseURL!, "Sunita", "Devi", true);
  other = await fastSignIn(browser, baseURL!, "Farida", "Khan", true);
  neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma");
  for (const h of [host, cook, tailor, other]) sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${h.id}'`);
  ids.dance = page(host.id, "class", "dance", `Meera dance ${RUN}`);
  ids.food = page(cook.id, "food", "tiffin_meals", `Kavita kitchen ${RUN}`);
  ids.sew = page(tailor.id, "service", "tailoring", `Sunita sewing ${RUN}`);
  ids.far = page(other.id, "class", "chess", `Farida chess ${RUN}`);
  // The clock can't be moved, so the classes stand where "next" and "later" hold at any hour: one all day, two at night.
  ids.kathak = batch(ids.dance, KATHAK, EVERY, "00:05", "23:40");
  ids.junior = batch(ids.dance, JUNIOR, EVERY, "23:45", "23:50");
  ids.chess = batch(ids.dance, CHESS, EVERY, "23:52", "23:57");
  for (const [b, k] of [["kathak", 0], ["junior", 4], ["chess", 8]] as const)
    for (let i = 0; i < 12; i++) {
      const child = NAMES[(i + k) % 12]!;
      const e = student(ids.dance, ids[b]!, child, child === "Diya" ? "Pooja Rao" : `Parent ${child}`);
      if (b === "kathak") ids[child] = e;
    }
  ids.farBatch = batch(ids.far, `Rook ${RUN}`, EVERY, "17:00", "18:00");
  student(ids.far, ids.farBatch, "Secretchild", "Secretparent Khan");
});

test("R2a-1 · four tabs on every host's bar; the second one says Students, Orders or Jobs", async () => {
  for (const [who, word, path] of [[host, "Students", "/host/students"], [cook, "Orders", "/host/food/orders"], [tailor, "Jobs", "/host/catalog/jobs"]] as const) {
    const p = who.page;
    await p.goto("/host/today");
    const tabs = p.getByTestId("host-nav").getByRole("link");
    await expect(tabs).toHaveText(["Today", word, "My page", "More"]);
    await expect(p.getByTestId("host-tab-people")).toHaveAttribute("href", path);
    await p.getByTestId("host-tab-people").click();
    await p.waitForURL(`**${path}`);
    await expect(p.getByTestId("host-tab-people")).toHaveAttribute("aria-current", "page");
    await expect(p.getByRole("heading", { level: 1 })).toHaveText(word);
  }
});

test("R2a-2 · everyone came: 2 taps; the child whose parent wrote “absent” is not marked present", { tag: "@critical" }, async () => {
  sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason)
       select '${ids.dance}', '${ids.kathak}', e.id, e.student_id, 'absent', '${TODAY}', '${TODAY}', 'sick' from public.enrollment e where e.id = '${ids.Diya}'`);
  const p = host.page;
  await p.goto("/host/today");
  const lead = p.locator('[data-lead="1"]');
  await expect(lead).toContainText(KATHAK);
  await expect(lead).toContainText("12 students");
  await expect(lead.getByTestId("parent-notice-text")).toHaveText("Diya · Absent today · Sick"); // known before the first tap
  await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
  const job = counted();
  await job.tap(p.getByTestId("tile-attendance"));
  await p.waitForURL(`**/host/attendance/${ids.kathak}/${TODAY}`);
  await expect(p.getByTestId("att-row")).toHaveCount(12);
  await untilLive(p.getByTestId("all-present"));
  await job.tap(p.getByTestId("all-present"));
  await expect.poll(() => marks(ids.kathak!)).toContain("present:11");
  expect(statusOf(ids.Diya!), "never present: her parent wrote that she isn't coming").not.toBe("present");
  expect(job.taps()).toBe(2);
});

test("R2a-3 · two absent: 4 taps, nothing to scroll for", { tag: "@critical" }, async () => {
  sql(`delete from public.attendance where batch_id = '${ids.kathak}'; delete from public.attendance_notice where batch_id = '${ids.kathak}'`);
  const p = host.page;
  await p.goto("/host/today");
  const job = counted();
  await job.tap(p.getByTestId("tile-attendance"));
  await p.waitForURL(`**/host/attendance/${ids.kathak}/${TODAY}`);
  const name = (n: string) => p.getByTestId("att-row").filter({ hasText: n }).getByRole("button").first();
  await untilLive(name("Aarav"));
  await job.tap(name("Aarav"));
  await job.tap(name("Zoya"));
  await expect.poll(() => [statusOf(ids.Aarav!), statusOf(ids.Zoya!)]).toEqual(["absent", "absent"]);
  await job.tap(p.getByTestId("all-present"));
  await expect.poll(() => marks(ids.kathak!)).toEqual(["absent:2", "present:10"]);
  expect(job.taps()).toBe(4);
});

test("R2a-4 · a later class: 2 taps from Today", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/today");
  // Kathak is marked, so the next class is on the first card now, and the one after it has its own Mark button.
  await expect(p.locator('[data-lead="1"]')).toContainText(JUNIOR);
  const job = counted();
  await job.tap(p.getByTestId("today-batch").filter({ hasText: CHESS }).getByTestId("mark-later"));
  await p.waitForURL(`**/host/attendance/${ids.chess}/${TODAY}`);
  await untilLive(p.getByTestId("all-present"));
  await job.tap(p.getByTestId("all-present"));
  await expect.poll(() => marks(ids.chess!)).toEqual(["present:12"]);
  expect(marks(ids.junior!)).toEqual([]);
  expect(job.taps()).toBe(2);
});

test("R2a-5 · an order: what to make in 0 taps, collected in 1, paid in 2; the tally follows", async () => {
  const dish = uuid(sql(`insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens) values ('${ids.food}', 'Dal and rice', 12000, 'plate', 'veg', '{milk}') returning id`));
  const order = (who: string, qty: number, at: string) => {
    const o = uuid(sql(`insert into public.food_order (business_id, customer_name, tower_id, customer_flat, pickup_on, pickup_note) values ('${ids.food}', '${who}', (select id from public.tower where code = 'B2'), '102', '${TODAY}', '${at}') returning id`));
    sql(`insert into public.food_order_line (order_id, menu_item_id, item_name, price_paise, qty) values ('${o}', '${dish}', 'Dal and rice', 12000, ${qty})`);
    return o;
  };
  const rohan = order("Rohan", 2, "1 PM");
  const kiran = order("Kiran", 1, "1 PM");
  const p = cook.page;
  await p.goto("/host/today");
  await expect(p.getByTestId("lead-make")).toHaveText("3 ×Dal and rice");
  const row = (n: string) => p.getByTestId("order-row").filter({ hasText: n });
  await expect(row("Rohan")).toContainText("B2-102");
  await expect(p.getByTestId("tile-payments")).toContainText("2 not paid yet");
  const got = counted();
  await got.tap(row("Rohan").getByTestId("order-collected"));
  await expect.poll(() => sql(`select status from public.food_order where id = '${rohan}'`)).toBe("collected");
  expect(got.taps()).toBe(1);
  await expect(p.getByTestId("lead-make")).toHaveText("1 ×Dal and rice"); // two of the three are gone
  const paid = counted();
  await paid.tap(row("Kiran").getByTestId("order-row-open"));
  await paid.tap(row("Kiran").getByTestId("order-paid-upi"));
  await expect.poll(() => sql(`select coalesce(paid_method, '') from public.food_order where id = '${kiran}'`)).toBe("upi");
  expect(paid.taps()).toBe(2);
  await expect(p.getByTestId("tile-payments")).toContainText("1 not paid yet");
});

test("R2a-6 · classes and a kitchen: People; both on Today in 0 taps; Fees says both numbers; 1 tap switches (Aditya's answer 4)", async ({ baseURL }) => {
  ids.food2 = page(host.id, "food", "tiffin_meals", `Meera kitchen ${RUN}`);
  const dish = uuid(sql(`insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens) values ('${ids.food2}', 'Rajma', 14000, 'plate', 'veg', '{milk}') returning id`));
  const o = uuid(sql(`insert into public.food_order (business_id, customer_name, tower_id, pickup_on, pickup_note) values ('${ids.food2}', 'Sana', (select id from public.tower where code = 'A3'), '${TODAY}', '8 PM') returning id`));
  sql(`insert into public.food_order_line (order_id, menu_item_id, item_name, price_paise, qty) values ('${o}', '${dish}', 'Rajma', 14000, 4)`);
  const p = host.page;
  for (const chosen of [ids.dance!, ids.food2]) {
    await host.context.addCookies([{ name: "aangan_page", value: chosen, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
    await p.goto("/host/today");
    await expect(p.locator('[data-lead="1"]')).toContainText(JUNIOR);
    await expect(p.getByTestId("order-row").filter({ hasText: "Sana" })).toContainText("4 × Rajma");
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await expect(p.getByTestId("tile-fees")).toContainText("36 fees, 1 food payment not paid yet");
  }
  await expect(p.getByTestId("host-nav").getByRole("link")).toHaveText(["Today", "People", "My page", "More"]);
  // People: her students and her orders, one tap apart.
  await p.getByTestId("host-tab-people").click();
  await p.waitForURL("**/host/students");
  await p.getByTestId("door-switch").getByRole("link", { name: "Orders" }).click();
  await expect(p.getByTestId("order-row").filter({ hasText: "Sana" })).toBeVisible();
  // Fees is one list with a chip per page (R2b); Message still has the other one on top.
  await p.goto("/host/today");
  await p.getByTestId("tile-fees").click();
  await p.waitForURL("**/host/fees");
  await expect(p.getByTestId("fees-due").first()).toBeVisible();
  await expect(p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Sana" })).toBeVisible();
  await p.locator(`[data-testid="page-chip"][href*="p="]`).last().click();
  await expect(p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Sana" })).toBeVisible();
  await p.goto("/host/today");
  await p.getByTestId("tile-message").click();
  await p.waitForURL("**/host/message");
  await expect(p.getByTestId("door-switch")).toContainText("Parents");
  await p.getByTestId("door-switch").getByRole("link", { name: "Today's menu" }).click();
  await p.waitForURL("**/host/food/message");
});

test("R2a-7 · find a student: 2 taps, 3 with the find box, by child or parent; one batch in 1 tap", async () => {
  const p = host.page;
  await p.goto("/host/today");
  const list = counted();
  await list.tap(p.getByTestId("host-tab-people"));
  await p.waitForURL("**/host/students");
  await expect(p.getByTestId("student-count")).toHaveText("36 students");
  await untilLive(p.getByTestId("student-row").first());
  await list.tap(p.getByTestId("student-row").filter({ hasText: "Aanya" }).first());
  await expect(p.getByRole("dialog")).toContainText("Aanya");
  expect(list.taps()).toBe(2);

  await p.goto("/host/today");
  const find = counted();
  await find.tap(p.getByTestId("host-tab-people"));
  await untilLive(p.getByTestId("find-student"));
  await find.tap(p.getByTestId("find-student"));
  await p.keyboard.type("pooja"); // the parent's name
  await expect(p.getByTestId("student-row")).toHaveCount(3); // Diya, once in each batch
  await expect(p.getByTestId("student-row").first()).toContainText("Parent: Pooja");
  await find.tap(p.getByTestId("student-row").first());
  await expect(p.getByRole("dialog")).toContainText("Diya");
  expect(find.taps()).toBe(3);

  // The empty find box shows everyone again; a batch's chip shows its strip and its twelve.
  await p.goto("/host/students");
  await untilLive(p.getByTestId("batch-chip").first());
  await p.getByTestId("batch-chip").filter({ hasText: CHESS }).click();
  await expect(p.getByTestId("batch-card")).toContainText(CHESS);
  await expect(p.getByTestId("batch-card")).toContainText("12 of 14 seats taken");
  await expect(p.getByTestId("student-count")).toHaveText("12 students");
  await expect(p.getByTestId("add-students")).toHaveAttribute("href", `/host/batches/${ids.chess}/add`);
  await p.getByTestId("find-student").fill("zzzz");
  await expect(p.getByTestId("find-nobody")).toHaveText("Nobody with this name.");
});

test("R2a-8 · Students: only her own are ever sent to the phone; a parent, a guest and another host get nothing", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const secret = [KATHAK, JUNIOR, CHESS, "Pooja Rao"];
  const mine = await (await host.page.request.get("/host/students")).text();
  expect(mine).toContain(KATHAK);
  for (const x of ["Secretchild", "Secretparent", `Rook ${RUN}`]) expect(mine).not.toContain(x);
  const guest = await browser.newContext({ baseURL: baseURL! });
  for (const [who, ctx] of [["another host", other.context], ["a parent", neha.context], ["a guest", guest]] as const)
    for (const path of ["/host/students", `/host/students?b=${ids.kathak}`, `/host/batches/${ids.kathak}`]) {
      const body = await (await ctx.request.get(path)).text();
      for (const x of secret) expect(body, `${who} · ${path}`).not.toContain(x);
    }
  await guest.close();
});

test("R2a-9 · My page: this month's numbers in 1 tap, WhatsApp share in 2; the neighbour side in 1", async () => {
  const p = host.page;
  await p.goto("/host/today");
  const see = counted();
  await see.tap(p.getByTestId("host-tab-page"));
  await p.waitForURL((u) => u.pathname === "/host");
  await p.getByTestId("page-chip").or(p.getByTestId("page-switch-name")).filter({ hasText: `Meera dance ${RUN}` }).click({ force: true });
  await expect(p.getByTestId("page-switch-name")).toHaveText(`Meera dance ${RUN}`);
  await expect(p.getByTestId("month-students")).toHaveText("36");
  expect(see.taps()).toBe(1);
  const url = new URL((await p.getByTestId("share-whatsapp").getAttribute("href"))!); // the second tap
  expect(url.hostname).toBe("wa.me");
  expect(url.searchParams.get("text")).toContain("/p/");
  await p.goto("/host/today");
  const turn = counted();
  await turn.tap(p.getByTestId("mode-pill"));
  await p.waitForURL((u) => u.pathname === "/");
  expect(turn.taps()).toBe(1);
  sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
});

test("R2a-10 · letters typed before the screen's code has loaded: the batch form, Add students and the find box keep them, and Save saves them", async () => {
  test.setTimeout(90_000);
  const p = host.page;
  const slow = `Slow batch ${RUN}`;
  await typedEarly(p, "/host/batches/new", async () => {
    await p.getByTestId("batch-name").fill(slow);
  });
  await expect(p.getByTestId("batch-name")).toHaveValue(slow);
  await p.getByTestId("days-weekends").click(); // React's next change must not wipe the box
  await p.getByTestId("start-chip").first().click();
  await p.getByRole("radiogroup", { name: "Age group" }).getByRole("radio").first().click();
  await p.getByRole("radiogroup", { name: /seats/i }).getByRole("radio").first().click();
  await p.getByRole("radiogroup", { name: /fee/i }).getByRole("radio").first().click();
  await expect(p.getByTestId("batch-name")).toHaveValue(slow);
  await p.getByTestId("save-batch").click();
  await p.waitForURL((u) => /^\/host\/batches\/[0-9a-f-]{36}$/.test(u.pathname));
  const slowId = uuid(sql(`select id from public.batch where name = ${q(slow)}`));

  const mobile = randomMobile().replace(/\D/g, "").slice(-10);
  await typedEarly(p, `/host/batches/${slowId}/add`, async () => {
    await p.getByTestId("paste-box").fill(`Ira ${mobile}`);
  });
  await expect(p.getByTestId("paste-box")).toHaveValue(`Ira ${mobile}`);
  await p.getByTestId("add-pasted").click();
  await expect.poll(() => sql(`select s.parent_name from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${slowId}'`)).toBe("Ira");
  sql(`update public.batch set active = false, archived_at = now() where id = '${slowId}'`);

  await typedEarly(p, "/host/students", async () => {
    await p.getByTestId("find-student").fill("pooja");
  });
  await expect(p.getByTestId("find-student")).toHaveValue("pooja");
  await expect(p.getByTestId("student-row")).toHaveCount(3); // and it has already searched
});

test("R2a-11 · nothing got lost: cancelled, moved, extra, leave, an accepted trial, a trial outside the age group", async () => {
  const p = host.page;
  sql(`delete from public.attendance where batch_id in ('${ids.kathak}', '${ids.chess}')`);
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${ids.junior}', '${TODAY}')`);
  sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason)
       select '${ids.dance}', '${ids.kathak}', e.id, e.student_id, 'leave', '${addDays(TODAY, 1)}', '${addDays(TODAY, 3)}', 'travel' from public.enrollment e where e.id = '${ids.Tara}'`);
  const trial = (child: string | null, band: string, state: string) =>
    sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status)
         values ('${ids.dance}', '${ids.kathak}', '${addDays(TODAY, 1)}', '00:05', '23:40', '${neha.id}', ${!child}, ${child ? q(child) : "null"}, '${band}', md5(random()::text), '${state}')`);
  trial("Om", "2-4", "requested");
  trial("Ved", "5-7", "accepted");
  await p.goto("/host/today");
  const line = (b: string) => p.getByTestId("today-batch").filter({ hasText: b });
  await expect(line(JUNIOR)).toContainText("Cancelled");
  await expect(p.getByTestId("today-trials")).toContainText("Trial requests (1)");
  await expect(p.getByTestId("today-trials")).toContainText("Om");
  await expect(p.getByTestId("today-trials"), "a child outside the class's ages").toContainText("Age group 2–4 · class is 5–7");
  await expect(p.getByTestId("today-trials")).not.toContainText("Neha Sharma");
  await expect(p.getByTestId("today-trials-accepted")).toContainText("Accepted: Ved");
  await expect(p.getByTestId("from-parents")).toContainText("Tara");
  await expect(p.getByTestId("from-parents")).toContainText("Travel");
  await expect(p.getByText(/^Alerts: /)).toBeVisible(); // what an alert shows on a locked phone
  // The cancelled class still opens, and can be put back on.
  await line(JUNIOR).getByTestId("today-batch-open").click();
  await p.waitForURL(`**/host/attendance/${ids.junior}/${TODAY}`);
  await expect(p.getByTestId("att-cancelled-undo")).toBeVisible();
  // Students: what the file holds, what neighbours see, a second way to a new batch.
  await p.goto("/host/students");
  await expect(p.getByText("The file has parents' numbers", { exact: false })).toBeVisible();
  await expect(p.getByTestId("export")).toBeVisible();
  await expect(p.getByText("Neighbours see only how many seats are left, never names or numbers.")).toBeVisible();
  await expect(p.getByTestId("add-batch").first()).toBeVisible();
  await p.getByTestId("batch-chip").filter({ hasText: JUNIOR }).click();
  await expect(p.getByTestId("batch-coming")).toContainText("no class");
  sql(`delete from public.batch_cancel where batch_id = '${ids.junior}'`);
});

test("R2a-12 · old addresses land on the new screens; 320 px, Hindi, Bigger text: nothing sideways", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const p = host.page;
  for (const [from, to] of [["/host/batches", "/host/students"], ["/host/today/add", "/host/today/extra"]] as const) {
    await p.goto(from);
    await p.waitForURL((u) => u.pathname === to);
    await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
  }
  const small = await sameUser(browser, baseURL!, host, { width: 320, height: 640, locale: "hi", large: true });
  for (const path of ["/host/today", "/host/students", `/host/students?b=${ids.kathak}`, `/host/batches/${ids.kathak}`, `/host/attendance/${ids.kathak}/${TODAY}`, "/host", "/host/more", "/host/food/orders"]) {
    await small.page.goto(path);
    await settled(small.page);
    expect(await noHorizontalOverflow(small.page), path).toBe(true);
  }
  await small.context.close();
});

test("R2a-13 · taps: a regular's order 3, a new person's 5, accept a trial 2, Add students 2 taps away", async () => {
  const p = cook.page;
  const orders = () => sql(`select customer_name || ':' || coalesce((select sum(qty) from public.food_order_line l where l.order_id = o.id), 0) from public.food_order o where business_id = '${ids.food}' and created_at > now() - interval '1 minute' and customer_name in ('Leela', 'Rohan') and status = 'open' order by created_at desc limit 1`);
  await p.goto("/host/today");
  const fresh = counted();
  await fresh.tap(p.getByTestId("tile-orders"));
  await p.waitForURL("**/host/food/orders/new**");
  await fresh.tap(p.locator("#name"));
  await p.keyboard.type("Leela");
  await p.locator("#tower").selectOption("A3"); // the phone's own list: one tap to open it
  await fresh.tap(p.getByTestId("order-qty").first());
  await p.keyboard.type("2");
  await fresh.tap(p.getByTestId("save-order"));
  await expect.poll(orders).toBe("Leela:2");
  expect(fresh.taps() + 1).toBe(5);
  // Whoever ordered at least twice is offered by name: Rohan had one more order yesterday.
  sql(`insert into public.food_order (business_id, customer_name, tower_id, customer_flat, pickup_on, status, created_at) values ('${ids.food}', 'Rohan', (select id from public.tower where code = 'B2'), '102', '${addDays(TODAY, -1)}', 'collected', now() - interval '1 day')`);
  await p.goto("/host/today");
  const known = counted();
  await known.tap(p.getByTestId("tile-orders"));
  await known.tap(p.getByTestId("regular").filter({ hasText: "Rohan" }));
  await expect(p.locator("#name")).toHaveValue("Rohan");
  await known.tap(p.getByTestId("save-order"));
  await expect.poll(orders).toBe("Rohan:2"); // as last time
  expect(known.taps()).toBe(3);

  const h = host.page;
  await h.goto("/host/today");
  const yes = counted();
  await yes.tap(h.getByTestId("today-trials"));
  await h.waitForURL("**/host/trials");
  await yes.tap(h.getByTestId("trial-request").filter({ hasText: "Om" }).getByTestId("trial-accept"));
  await expect.poll(() => sql(`select status from public.trial_request where business_id = '${ids.dance}' and child_first_name = 'Om'`)).toBe("accepted");
  expect(yes.taps()).toBe(2);
  await h.goto("/host/today");
  const add = counted();
  await add.tap(h.getByTestId("lead-batch"));
  await h.waitForURL(`**/host/batches/${ids.kathak}`);
  await add.tap(h.getByTestId("add-students"));
  await h.waitForURL(`**/host/batches/${ids.kathak}/add`);
  expect(add.taps()).toBe(2);
});
