import ExcelJS from "exceljs";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, noHorizontalOverflow, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, notNearIstMidnight, sameUser, sql, tag, type Person } from "./phone-helpers";
import { BEFORE, MONTH, NAMES, TODAY, dueOf, newBatch, newDue, newJob, newOrder, newPage, newStudent, newTiffin } from "./r2b-seed";

test.afterEach(crossedMidnightCheck);

/**
 * Redesign R2b, part 1 · Fees and payments (docs/plans/redesign/PLAN.md §5, §15, §18, §19b). The money run: every mark is
 * read back from the database, never only from the screen.
 *  1. One fee paid: 3 taps from Today, never one. The right child, month, amount and way; Undo brings back what was there.
 *  2. "Neha says paid" on Today: UPI or cash is asked (part 18, row 2), 0 taps to reach, 2 to finish.
 *  3. A double tap, two fingers, a lost connection, a lost answer: paid once.
 *  4. Two unpaid months, each on its own (row 21).
 *  5. A class page and a kitchen in one list: own UPI ID (row 18), own rules, own Excel; tiffin stays under Paid (row 32).
 *  6. The sums agree between Fees, Today and My page (row 27).
 *  7. Remind all stands above the list (row 10), one parent after another, "opened" and never "sent" (row 1).
 *  8. Another host and a parent see nothing and can change nothing.
 *  9. Add order and Add job keep every typed word, and no name, tower or flat stands in an address.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const DANCE = `Meera dance ${RUN}`;
const KITCHEN = `Meera kitchen ${RUN}`;
let host: Person;
let other: Person;
let neha: Person;
let dance = "";
let food = "";
const kid: Record<string, string> = {};
const phone: Record<string, string> = {};
let far = "";

const toast = (p: Page, text: string | RegExp) => p.locator("[data-sonner-toast]").filter({ hasText: text }).first();
/** A fee line by the child's name and one more word on it. F4: a class fee stands under its batch's name, so `more` may be that heading instead. */
const rowOf = (p: Page, list: string, name: string, more = "") => {
  const rows = (scope: import("@playwright/test").Locator) => scope.getByTestId("fee-row").filter({ has: p.getByText(name, { exact: true }) });
  const onLine = rows(p.getByTestId(list)).filter({ hasText: more });
  return more ? onLine.or(rows(p.getByTestId(list).getByRole("group", { name: more }))) : onLine;
};
const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await l.click(); }, taps: () => taps };
};
const amounts = async (p: Page) => [await p.getByTestId("fees-received").first().innerText(), await p.getByTestId("fees-to-come").first().innerText()];
const open = async (p: Page, path = "/host/fees") => {
  await p.goto(path);
  await untilLive(p.getByTestId("pay-ask").first());
};
async function sheet(p: Page, button: Locator): Promise<(string | number)[][]> {
  const [d] = await Promise.all([p.waitForEvent("download"), button.click()]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile((await d.path())!);
  const out: (string | number)[][] = [];
  wb.worksheets[0]!.eachRow((r, n) => n >= 2 && out.push((r.values as (string | number)[]).slice(1)));
  return out;
}

test.beforeAll(async () => {
  await notNearIstMidnight(15);
});

test("setup: a class page of 3 × 12 and a kitchen, a second host, a parent", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  other = await fastSignIn(browser, baseURL!, "Farida", "Khan", true);
  neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma");
  for (const h of [host, other]) sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${h.id}'`);
  dance = newPage(host.id, "class", "dance", DANCE, "meera@okaxis");
  food = newPage(host.id, "food", "tiffin_meals", KITCHEN, "meerafood@okhdfcbank");
  for (const [k, name] of ["Kathak", "Junior", "Chess"].entries()) {
    const b = newBatch(dance, `${name} ${RUN}`, { fee: 1500 + 500 * k, from: `${15 + k}:00`, to: `${16 + k}:00` });
    for (let i = 0; i < 12; i++) {
      const child = NAMES[i]!;
      const s = newStudent(dance, b, child, k === 0 && child === "Diya" ? { parent: "Neha Sharma", profile: neha.id, phone: neha.mobile } : {});
      if (k === 0) [kid[child], phone[child]] = [s.id, s.phone];
    }
    // The same first name twice in one batch: the parent's name tells them apart.
    if (k === 0) kid.twin = newStudent(dance, b, "Aarav", { parent: "Zeba Khan" }).id;
  }
  sql(`update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = '${kid.Diya}'`);
  newOrder(food, "Kapil", "Dal", 2, 12000, TODAY);
  newOrder(food, "Oldest", "Rajma", 1, 15000, addDays(TODAY, -29));
  newTiffin(food, "Lunch", 260000, ["Ravi", "Leela"]);
  far = newPage(other.id, "class", "chess", `Farida chess ${RUN}`, "farida@okaxis");
  newStudent(far, newBatch(far, `Rook ${RUN}`), "Secretchild", { parent: "Secretparent" });
});

test("R2b-1 · one fee paid: 3 taps, never one; the right child, month, amount and way; Undo", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/today");
  const job = counted();
  await job.tap(p.getByTestId("tile-fees"));
  await p.waitForURL("**/host/fees");
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Fees and payments");
  // Two children called Aarav: each line says whose.
  await expect(rowOf(p, "fees-due", "Aarav", "Kathak")).toHaveCount(2);
  const line = rowOf(p, "fees-due", "Aarav", "Zeba Khan");
  await untilLive(line.getByTestId("pay-ask"));
  await job.tap(line.getByTestId("pay-ask"));
  await expect(line.getByTestId("pay-how").getByRole("button")).toHaveText(["UPI", "Cash"]);
  expect(dueOf(kid.twin!), "one tap marks nothing").toBe("due 1500");
  await job.tap(line.getByTestId("pay-upi"));
  await expect(p.getByTestId("paid-said")).toHaveText("Aarav · ₹1,500 paid by UPI");
  expect(job.taps()).toBe(3);
  await expect.poll(() => dueOf(kid.twin!)).toBe("paid upi 1500");
  expect(dueOf(kid.Aarav!), "the other Aarav is untouched").toBe("due 1500");
  expect(sql(`select count(*) from public.due where business_id = '${dance}' and status = 'paid'`)).toBe("1");
  expect(sql(`select marked_by = '${host.id}' from public.due where enrollment_id = '${kid.twin}' and period = '${MONTH}'`)).toBe("t");
  await expect(line).toHaveCount(0);
  await p.getByTestId("paid-undo").click();
  await expect.poll(() => dueOf(kid.twin!)).toBe("due 1500");
  expect(sql(`select marked_by is null and marked_at is null from public.due where enrollment_id = '${kid.twin}' and period = '${MONTH}'`)).toBe("t");
  await expect(line).toHaveCount(1);
});

test("R2b-2 · “Neha says paid” on Today: UPI or cash is asked, 2 taps; Undo keeps what she said", { tag: "@critical" }, async () => {
  const q = neha.page;
  await q.goto(`/activities/${kid.Diya}`);
  await q.getByTestId("parent-said").click();
  await expect.poll(() => dueOf(kid.Diya!)).toBe("due 1350 said");
  const p = host.page;
  await p.goto("/host/today");
  const line = p.getByTestId("today-said");
  await expect(line).toHaveCount(1);
  await expect(line).toContainText("Neha says paid");
  await expect(line).toContainText("Diya · ₹1,350");
  await expect(p.getByTestId("today-said-card")).toContainText("Check your UPI app or cash first.");
  await untilLive(line.getByTestId("pay-ask"));
  const job = counted();
  await job.tap(line.getByRole("button", { name: "Yes, received: Diya, ₹1,350" }));
  expect(dueOf(kid.Diya!), "“Yes” alone marks nothing: she says how").toBe("due 1350 said");
  await job.tap(line.getByTestId("pay-cash"));
  expect(job.taps()).toBe(2);
  await expect(p.getByTestId("paid-said")).toHaveText("Diya · ₹1,350 paid in cash");
  await expect.poll(() => dueOf(kid.Diya!)).toBe("paid cash 1350 said");
  await expect(line).toHaveCount(0);
  await p.getByTestId("paid-undo").click();
  await expect.poll(() => dueOf(kid.Diya!)).toBe("due 1350 said");
  await expect(line).toHaveCount(1);
  // First on Fees too, with the same two buttons.
  await open(p);
  const first = p.getByTestId("fee-row").first();
  await expect(p.getByTestId("fees-said").getByTestId("fee-row")).toHaveCount(1);
  await expect(first).toContainText("Diya");
  await expect(first).toContainText("₹1,500 → ₹1,350 · 10% Sibling");
  await first.getByTestId("pay-ask").click();
  await first.getByTestId("pay-upi").click();
  await expect.poll(() => dueOf(kid.Diya!)).toBe("paid upi 1350 said");
  await q.reload();
  await expect(q.getByTestId("parent-due-paid")).toHaveText("Paid · UPI");
});

test("R2b-3 · a double tap, UPI and Cash together, a lost connection, a lost answer: paid once", { tag: "@critical" }, async () => {
  const p = host.page;
  const posts: string[] = [];
  const count = (r: import("@playwright/test").Request) => r.method() === "POST" && r.url().includes("/host/fees") && posts.push(r.url());
  p.on("request", count);
  await open(p);
  // Both buttons in the same moment: the first one counts.
  let line = rowOf(p, "fees-due", "Ishaan", "Kathak");
  await line.getByTestId("pay-ask").click();
  await line.getByTestId("pay-how").evaluate((el) => {
    const [upi, cash] = [...el.querySelectorAll("button")];
    upi!.click();
    upi!.click();
    cash!.click();
  });
  await expect.poll(() => dueOf(kid.Ishaan!)).toBe("paid upi 1500");
  await expect(line).toHaveCount(0);
  expect(posts).toHaveLength(1);
  p.off("request", count);

  // No connection: nothing saved, and it says so. Again = paid.
  line = rowOf(p, "fees-due", "Kabir", "Kathak");
  await line.getByTestId("pay-ask").click();
  await p.route("**/host/fees**", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await line.getByTestId("pay-cash").click();
  await expect(toast(p, "Couldn't save. Check your internet")).toBeVisible();
  expect(dueOf(kid.Kabir!)).toBe("due 1500");
  await p.unroute("**/host/fees**");
  await line.getByTestId("pay-cash").click();
  await expect.poll(() => dueOf(kid.Kabir!)).toBe("paid cash 1500");

  // Saved, but the answer never arrived. She taps Cash this time: it stays what it was, and the app says so.
  line = rowOf(p, "fees-due", "Myra", "Kathak");
  await line.getByTestId("pay-ask").click();
  let lost!: () => void;
  const gone = new Promise<void>((d) => (lost = d));
  await p.route("**/host/fees**", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    await r.fetch();
    await r.abort();
    lost();
  });
  await line.getByTestId("pay-upi").click();
  await gone;
  await expect.poll(() => dueOf(kid.Myra!)).toBe("paid upi 1500");
  await p.unroute("**/host/fees**");
  const at = sql(`select marked_at from public.due where enrollment_id = '${kid.Myra}' and period = '${MONTH}'`);
  await expect(line.getByTestId("pay-cash")).toBeEnabled();
  await line.getByTestId("pay-cash").click();
  await expect(toast(p, "Myra was already marked: Paid · UPI")).toBeVisible();
  expect(dueOf(kid.Myra!)).toBe("paid upi 1500");
  expect(sql(`select marked_at from public.due where enrollment_id = '${kid.Myra}' and period = '${MONTH}'`)).toBe(at);
});

test("R2b-4 · the fee changed meanwhile: nothing is marked, the new amount is said", { tag: "@critical" }, async () => {
  const p = host.page;
  await open(p);
  const line = rowOf(p, "fees-due", "Tara", "Kathak");
  sql(`update public.enrollment set discount_pct = 20, discount_reason = 'other' where id = '${kid.Tara}'`);
  await line.getByTestId("pay-ask").click();
  await line.getByTestId("pay-upi").click();
  await expect(toast(p, "Tara: the amount is now ₹1,200")).toBeVisible();
  expect(dueOf(kid.Tara!)).toBe("due 1200");
  await expect(line).toContainText("₹1,200");
});

test("R2b-5 · two unpaid months: paid and taken back one by one", { tag: "@critical" }, async () => {
  newDue(dance, kid.Zoya!, BEFORE, 1500);
  const p = host.page;
  await open(p);
  const now = rowOf(p, "fees-due", "Zoya", "Kathak");
  const old = rowOf(p, "fees-earlier", "Zoya");
  await expect(p.getByTestId("fees-earlier")).toContainText("Earlier months · not paid yet 1");
  const total = await amounts(p);
  await old.getByTestId("pay-ask").click();
  await old.getByTestId("pay-cash").click();
  await expect.poll(() => dueOf(kid.Zoya!, BEFORE)).toBe("paid cash 1500");
  expect(dueOf(kid.Zoya!), "this month stays unpaid").toBe("due 1500");
  await expect(p.getByTestId("fees-earlier")).toHaveCount(0);
  expect(await amounts(p), "an earlier month is not in this month's sums").toEqual(total);
  await expect(p.getByTestId("paid-said")).toContainText("Zoya");
  await p.getByTestId("paid-undo").click();
  await expect.poll(() => dueOf(kid.Zoya!, BEFORE)).toBe("due 1500");
  await now.getByTestId("pay-ask").click();
  await now.getByTestId("pay-upi").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("paid upi 1500");
  expect(dueOf(kid.Zoya!, BEFORE)).toBe("due 1500");
  await expect(old).toHaveCount(1);
  // Taken back later: Paid → the name → Mark as not paid.
  await p.getByTestId("fees-paid").locator("summary").click();
  await rowOf(p, "fees-paid", "Zoya").getByTestId("fee-open").click();
  await expect(p.getByTestId("card-fee")).toHaveAttribute("data-status", "paid");
  await p.getByTestId("card-fee").getByTestId("pay-back").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("due 1500");
  expect(dueOf(kid.Zoya!, BEFORE)).toBe("due 1500");
});

test("R2b-6 · a class page and a kitchen in one list: own chip, own UPI ID, own rules, own Excel", { tag: "@critical" }, async () => {
  const p = host.page;
  await open(p);
  await expect(p.getByTestId("page-chip")).toHaveText(["All", DANCE, KITCHEN]);
  await expect(p.getByTestId("fees-due")).toHaveAttribute("data-page", dance);
  await expect(p.getByTestId("sales-due")).toHaveAttribute("data-page", food);
  // The reminder names the page's own ID, never the other one.
  await rowOf(p, "fees-due", "Vihaan", "Kathak").getByTestId("fee-open").click();
  const card = p.getByTestId("student-card");
  await expect(card).toHaveAttribute("data-ready", "yes");
  const fee = decodeURIComponent((await card.getByTestId("fee-remind-wa").getAttribute("href"))!);
  expect(fee).toContain(`91${phone.Vihaan}`);
  expect(fee).toContain("meera@okaxis");
  expect(fee).not.toContain("meerafood");
  await p.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  const kapil = p.getByTestId("sales-due").getByTestId("fee-row").filter({ hasText: "Kapil" });
  await kapil.getByTestId("fee-open").click();
  const order = decodeURIComponent((await p.getByTestId("pay-sheet").getByTestId("ask-wa").getAttribute("href"))!);
  expect(order).toContain("meerafood@okhdfcbank");
  expect(order).not.toContain("meera@okaxis");
  expect(order).toContain("₹240");
  await p.keyboard.press("Escape");

  // One chip: only that page. The address keeps it, and the old Payments links land on it.
  await p.getByTestId("page-chip").filter({ hasText: KITCHEN }).click();
  await expect(p).toHaveURL(new RegExp(`/host/fees\\?p=${food}$`));
  await expect(p.getByTestId("fees-due")).toHaveCount(0);
  await expect(p.getByTestId("upi-id")).toHaveText("meerafood@okhdfcbank");
  await p.goto("/host/food/payments");
  await expect(p).toHaveURL(new RegExp(`/host/fees\\?p=${food}$`));
  await expect(p.getByTestId("fees-summary")).toContainText("The last 30 days");
  await expect(p.getByTestId("page-chip").filter({ hasText: KITCHEN }), "the chosen chip isn't cut off").toBeInViewport({ ratio: 0.95 });
  await expect(p.getByTestId("unpaid-list").getByTestId("fee-row")).toHaveCount(2); // 29 days old still counts
  await expect(p.getByTestId("dues").getByTestId("fee-row")).toHaveCount(2);

  await expect(p.getByTestId("fees-open")).toHaveText("4 not paid yet");

  // Tiffin money marked paid stays, counted and listed under Paid (part 18, row 32).
  const [got, open1] = await amounts(p);
  expect([got, open1]).toEqual(["₹0", "₹5,590"]);
  const ravi = p.getByTestId("dues").getByTestId("fee-row").filter({ hasText: "Ravi" });
  await untilLive(ravi.getByTestId("pay-ask"));
  await ravi.getByTestId("pay-ask").click();
  await ravi.getByTestId("pay-upi").click();
  await expect.poll(() => sql(`select concat_ws(' ', d.paid_method, d.amount_paise) from public.tiffin_due d join public.tiffin_subscriber s on s.id = d.subscriber_id where s.business_id = '${food}' and s.first_name = 'Ravi'`)).toBe("upi 260000");
  await expect.poll(() => amounts(p)).toEqual(["₹2,600", "₹2,990"]);
  await expect(p.getByTestId("fees-open")).toHaveText("3 not paid yet");
  await p.getByTestId("fees-paid").locator("summary").click();
  await expect(p.getByTestId("fees-paid").getByTestId("fee-row")).toContainText(["Ravi"]);

  // The Excel is this page's, orders and tiffin in one list; the class page's holds no customer.
  const rows = await sheet(p, p.getByTestId("sales-export"));
  expect(rows.map((r) => r[1])).toEqual(expect.arrayContaining(["Kapil", "Oldest", "Ravi", "Leela"]));
  const line = rows.find((r) => r[1] === "Ravi")!;
  expect(line).toEqual(expect.arrayContaining([MONTH.slice(0, 7), 2600, "UPI"]));
  expect(String(line[4])).toMatch(/^Tiffin Lunch, /);
  await open(p);
  const fees = await sheet(p, p.getByTestId("fees-export"));
  expect(fees.flat()).not.toContain("Kapil");
  expect(await noHorizontalOverflow(p)).toBe(true);
});

test("R2b-7 · the sums agree: Fees, Today and My page", { tag: "@critical" }, async () => {
  const p = host.page;
  await open(p);
  const [received, toCome] = await amounts(p);
  const sum = (state: string) => Number(sql(`select coalesce(sum(amount), 0) from public.due where business_id = '${dance}' and period = '${MONTH}' and status = '${state}'`));
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  expect([received, toCome]).toEqual([inr(sum("paid")), inr(sum("due"))]);
  const rows = (await p.getByTestId("fees-due").getByTestId("fee-row").count()) + (await p.getByTestId("fees-said").getByTestId("fee-row").count());
  const sales = await p.getByTestId("sales-due").getByTestId("fee-row").count();
  await expect(p.getByTestId("fees-open")).toHaveText(`${rows + sales} not paid yet`);
  await p.goto("/host/today");
  await expect(p.getByTestId("tile-fees")).toContainText(`${rows} fees, ${sales} food payments not paid yet`);
  // My page → See the whole month: the same two numbers.
  await p.goto(`/host/go/page/${dance}?to=page`);
  await settled(p);
  await p.goto("/host/insights");
  await expect(p.getByTestId("insights-page-name")).toHaveText(DANCE);
  await expect(p.getByTestId("insight-fees").getByTestId("insight-number")).toHaveText(received!);
  await expect(p.getByTestId("insight-fees")).toContainText(`of ${inr(sum("paid") + sum("due"))} due`);
});

test("R2b-8 · Remind all: above the list, one parent after another, “opened” and never “sent”; Copy", { tag: "@critical" }, async () => {
  // Six left to remind, so the taps can be counted: 1 tile, 1 Remind all, 6 times WhatsApp.
  sql(`update public.due set status = 'paid', paid_method = 'cash', marked_at = now() where business_id = '${dance}' and period = '${MONTH}' and status = 'due' and id not in (select id from public.due where business_id = '${dance}' and period = '${MONTH}' and status = 'due' order by id limit 6)`);
  const p = host.page;
  await host.context.route("https://wa.me/**", (r) => r.fulfill({ body: "WhatsApp" }));
  await p.goto("/host/today");
  const job = counted();
  await job.tap(p.getByTestId("tile-fees"));
  await p.waitForURL("**/host/fees");
  const all = p.getByTestId("remind-all");
  await expect(all).toHaveText("Remind all 6");
  await untilLive(all);
  expect((await all.boundingBox())!.y, "above the names").toBeLessThan((await p.getByTestId("fees-due").getByTestId("fee-row").first().boundingBox())!.y);
  await job.tap(all);
  const own = new Set(sql(`select s.parent_phone from public.student s where s.business_id = '${dance}'`).split("\n"));
  const seen = new Set<string>();
  for (let i = 1; i <= 6; i++) {
    const at = p.getByTestId("remind");
    await expect(at).toHaveAttribute("data-at", String(i));
    const link = p.getByTestId("remind-next");
    const href = decodeURIComponent((await link.getAttribute("href"))!);
    const to = /91(\d{10})/.exec(href)![1]!;
    expect(own.has(to), "a parent of this page").toBe(true);
    seen.add(to);
    expect(href).toContain("meera@okaxis");
    if (i === 2) {
      await expect(p.getByTestId("remind-opened")).toContainText("opened");
      await p.getByTestId("remind-copy").click();
      await expect(toast(p, "Copied")).toBeVisible();
      await expect(at).toHaveAttribute("data-at", "2");
    }
    const [tab] = await Promise.all([host.context.waitForEvent("page"), job.tap(link)]);
    await tab.close();
  }
  expect(job.taps()).toBe(8);
  expect(seen.size, "six different parents").toBe(6);
  await expect(p.getByTestId("remind-done")).toBeVisible();
  await expect(p.getByRole("dialog")).not.toContainText(/\bsent\b/i);
  // Opened again: nobody is asked twice by accident, and she can still start over. Where she stopped is remembered: r2b-message.spec.ts.
  await p.getByTestId("remind-close").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await all.click();
  await expect(p.getByTestId("remind-today")).toContainText("already opened for 6 parents today");
  await p.getByTestId("remind-again").click();
  await expect(p.getByTestId("remind")).toHaveAttribute("data-at", "1");
  // R2b-a (Aditya's yes, 25 Dec 2026): what stays is today's date and the ids of these fees, never a name, number or amount.
  const stored = await p.evaluate(() => Object.entries(window.localStorage).filter(([k]) => /remind|opened|told/i.test(k)));
  expect(stored, "Start again empties it").toEqual([]);
  // Nobody is marked paid by a reminder.
  expect(sql(`select count(*) from public.due where business_id = '${dance}' and period = '${MONTH}' and status = 'due'`)).toBe("6");
});

test("R2b-9 · another host and a parent see nothing and change nothing", { tag: "@critical" }, async () => {
  const p = host.page;
  await open(p);
  const line = p.getByTestId("fees-due").getByTestId("fee-row").first();
  await line.getByTestId("pay-ask").click();
  const [sent] = await Promise.all([p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/host/fees")), line.getByTestId("pay-upi").click()]);
  await expect.poll(() => sql(`select count(*) from public.due where business_id = '${dance}' and period = '${MONTH}' and status = 'due'`)).toBe("5");
  const id = /[0-9a-f]{8}-[0-9a-f-]{27}/.exec(sent.postData()!)![0];
  await expect(p.getByTestId("paid-said")).toContainText("paid by UPI");
  await p.getByTestId("paid-undo").click();
  await expect.poll(() => sql(`select status from public.due where id = '${id}'`)).toBe("due");
  // The very same tap, sent by someone else.
  const headers = Object.fromEntries(Object.entries(await sent.allHeaders()).filter(([k]) => /^(next-|accept$|content-type$|origin$)/.test(k)));
  for (const who of [other, neha]) {
    await who.context.request.post(sent.url(), { headers, data: sent.postData()! });
    expect(sql(`select status from public.due where id = '${id}'`)).toBe("due");
  }
  await other.page.goto("/host/fees");
  await expect(other.page.getByTestId("fee-row")).toHaveCount(1);
  await expect(other.page.locator("main")).toContainText("Secretchild");
  const shows = async (q: Page, word: string) => (await q.content()).includes(word);
  for (const word of [DANCE, `Kathak ${RUN}`, "Neha", "Zeba"]) expect(await shows(other.page, word), word).toBe(false);
  // Somebody else's page in the address: her own list, nothing of the other's.
  await other.page.goto(`/host/fees?p=${dance}`);
  expect(await shows(other.page, "Zeba")).toBe(false);
  await neha.page.goto("/host/fees");
  await settled(neha.page); // no page of her own: she is forwarded, and only then is there a screen to read
  expect(await shows(neha.page, "Zeba")).toBe(false);
  await p.goto("/host/fees");
  expect(await shows(p, "Secret")).toBe(false);
});

test("R2b-10 · Add order keeps every typed word when it can't be saved; nothing private in an address", { tag: "@critical" }, async () => {
  sql(`insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens) values ('${food}', 'Dal ${RUN}', 12000, 'bowl', 'veg', '{none}')`);
  const p = host.page;
  const urls: string[] = [];
  p.on("request", (r) => urls.push(r.url()));
  p.on("framenavigated", (f) => urls.push(f.url()));
  const typed = { "#name": "Kirtana", "#flat": "1203", "#pickup_note": "7 PM sharp" };
  for (const early of [false, true]) {
    let go!: () => void;
    const gate = new Promise<void>((d) => (go = d));
    if (early) await p.route("**/_next/static/chunks/**", async (r) => (await gate, r.continue()));
    await p.goto("/host/food/orders/new", { waitUntil: early ? "domcontentloaded" : "load" });
    if (!early) await settled(p);
    for (const [box, v] of Object.entries(typed)) await p.locator(box).fill(v);
    await p.locator("#tower").selectOption("B4");
    if (early) {
      go();
      await settled(p);
      await p.unroute("**/_next/static/chunks/**");
    }
    await p.getByTestId("save-order").click();
    await expect(p.getByTestId("food-error")).toBeVisible();
    for (const [box, v] of Object.entries(typed)) await expect(p.locator(box)).toHaveValue(v);
    await expect(p.locator("#tower")).toHaveValue("B4");
    expect(new URL(p.url()).search).toBe("");
  }
  await p.getByTestId("order-qty").first().fill("3");
  await p.getByTestId("save-order").click();
  await p.waitForURL(/\/host\/food\/orders\?d=/);
  expect(sql(`select concat_ws('|', o.customer_name, w.code, o.customer_flat, o.pickup_note, l.qty) from public.food_order o join public.tower w on w.id = o.tower_id join public.food_order_line l on l.order_id = o.id where o.business_id = '${food}' and o.customer_name = 'Kirtana'`)).toBe("Kirtana|B4|1203|7 PM sharp|3");
  expect(urls.filter((u) => /Kirtana|1203|B4/.test(decodeURIComponent(u)))).toEqual([]);
});

test("R2b-11 · Add job keeps every typed word too; the made-at-home page has its chip and its payment", { tag: "@critical" }, async () => {
  const made = newPage(other.id, "made", "art_decor", `Farida makes ${RUN}`, "faridamakes@okaxis");
  sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit, stock) values ('${made}', 'made', 'Diya lamp', 25000, 'piece', 2)`);
  newJob(made, "Meena", "Diya lamp", 2, 25000, TODAY);
  const p = other.page;
  await p.goto("/host/catalog/jobs/new");
  await settled(p);
  await p.locator("#name").fill("Lalita");
  await p.locator("#tower").selectOption("A2");
  await p.locator("#flat").fill("905");
  await p.locator("#note").fill("Gift wrap please");
  await p.locator('[name^="qty_"]').first().fill("5");
  await p.getByTestId("save-job").click();
  await expect(p.getByTestId("food-error")).toContainText("Only 2 in stock"); // the database says no, the words stay
  await expect(p.locator("#name")).toHaveValue("Lalita");
  await expect(p.locator("#tower")).toHaveValue("A2");
  await expect(p.locator("#flat")).toHaveValue("905");
  await expect(p.locator("#note")).toHaveValue("Gift wrap please");
  await expect(p.locator('[name^="qty_"]').first()).toHaveValue("5");
  expect(new URL(p.url()).search).toBe("");
  await p.locator('[name^="qty_"]').first().fill("1");
  await p.getByTestId("save-job").click();
  await p.waitForURL(/\/host\/catalog\/jobs\?/);
  expect(sql(`select concat_ws('|', j.customer_name, w.code, j.customer_flat, j.note) from public.catalog_job j join public.tower w on w.id = j.tower_id where j.business_id = '${made}' and j.customer_name = 'Lalita'`)).toBe("Lalita|A2|905|Gift wrap please");
  await p.goto("/host/catalog/payments");
  await expect(p).toHaveURL(new RegExp(`/host/fees\\?p=${made}$`));
  const meena = p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Meena" });
  await untilLive(meena.getByTestId("pay-ask"));
  await meena.getByTestId("pay-ask").click();
  await meena.getByTestId("pay-cash").click();
  await expect.poll(() => sql(`select paid_method from public.catalog_job where business_id = '${made}' and customer_name = 'Meena'`)).toBe("cash");
  await expect(p.getByTestId("paid-said")).toHaveText("Meena · ₹500 paid in cash");
  await p.getByTestId("paid-undo").click();
  await expect.poll(() => sql(`select coalesce(paid_method, 'none') from public.catalog_job where business_id = '${made}' and customer_name = 'Meena'`)).toBe("none");
});

test("R2b-12 · the longest names the database takes, Hindi with Bigger text at 320 px: nothing is wider than the phone", async ({ browser, baseURL }) => {
  const h = await fastSignIn(browser, baseURL!, "Lakshmi", "Iyer", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${h.id}'`);
  const long = newPage(h.id, "class", "dance", "Srinivasa Ramanujan Mathematics and Olympiad Coaching Centre", "lakshmivenkataraman.subrahmanyaiyer.classes@okhdfcbank");
  const kitchen = newPage(h.id, "food", "tiffin_meals", "Thiruvananthapuramspecialsadhyakitchen");
  const b = newBatch(long, "Advanced Bharatanatyam and Carnatic theory, weekend evenings", { fee: 99999 });
  newStudent(long, b, "Thiruvananthapuramkrishnaswamy", { parent: "Lakshmi Venkataraman Subrahmanya-Krishnamurthy Iyer Chandras" });
  newStudent(long, b, "O", { parent: null });
  newOrder(kitchen, "Annapoorna Balasubramaniam-Krishnamurthy", "Special Kerala sadhya with eleven curries and two payasams", 99, 999900, TODAY);
  const { page: p, context } = await sameUser(browser, baseURL!, h, { width: 320, height: 640, locale: "hi", large: true });
  await open(p);
  const fits = async (what: string) => expect(await noHorizontalOverflow(p), what).toBe(true);
  await fits("the list");
  const box = async (id: string) => (await p.getByTestId(id).boundingBox())!;
  const [line, chips] = [await box("fees-open"), await box("page-chips")];
  expect(line.y + line.height, "the total stands above the chips, not behind them").toBeLessThanOrEqual(chips.y + 1);
  await p.getByTestId("fees-due").getByTestId("fee-open").first().click();
  await expect(p.getByTestId("student-card")).toHaveAttribute("data-ready", "yes");
  await fits("the student card");
  await p.keyboard.press("Escape");
  await expect(p.getByTestId("student-card")).toHaveCount(0);
  await p.getByTestId("remind-all").click();
  await expect(p.getByTestId("remind-text")).toBeVisible();
  await fits("Remind all");
  await p.keyboard.press("Escape");
  await expect(p.getByTestId("remind-text")).toHaveCount(0);
  await p.getByTestId("sales-due").getByTestId("fee-open").click();
  await expect(p.getByTestId("pay-sheet")).toBeVisible();
  await fits("an order");
  await context.close();
});
