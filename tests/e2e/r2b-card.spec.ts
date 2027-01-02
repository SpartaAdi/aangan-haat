import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, settled, untilLive, watchRequests } from "./helpers";
import { addDays, crossedMidnightCheck, notNearIstMidnight, sql, tag, type Person } from "./phone-helpers";
import { BEFORE, MONTH, TODAY, dueOf, newBatch, newDue, newPage, newStudent } from "./r2b-seed";

test.afterEach(crossedMidnightCheck);

/**
 * Redesign R2b, part 1 · the student card (★2) and Move to another batch (Aditya, 25 Dec 2026).
 *  1. The same card opens from Students, the batch, Fees and Today.
 *  2. The fee on the card: two months apart, another way, no fee this month; Undo works while the card stands open.
 *  3. Left the class: 3 taps, with Undo. A trial child who leaves is never asked for a fee.
 *  4. Move: attendance and this month's fee stay, nobody pays twice, a full batch asks, the parent's yes stays.
 *  5. Edit: every word typed is saved, also after "no internet". No "Only you see this" beside the discount.
 *  6. The absent child's message has a Copy; the name box says what an empty name means.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const KATHAK = `Kathak ${RUN}`;
const JUNIOR = `Junior ${RUN}`;
const FULL = `Full ${RUN}`;
let host: Person;
let neha: Person;
let page = "";
const batch: Record<string, string> = {};
const kid: Record<string, string> = {};

const toast = (p: Page, text: string | RegExp) => p.locator("[data-sonner-toast]").filter({ hasText: text }).first();
const undo = (p: Page, text: string | RegExp) => toast(p, text).getByRole("button", { name: "Undo" });
const card = (p: Page) => p.getByTestId("student-card");
const ready = (p: Page) => expect(card(p)).toHaveAttribute("data-ready", "yes");
const place = (e: string) => sql(`select concat_ws(' ', b.name, e.status) from public.enrollment e join public.batch b on b.id = e.batch_id where e.id = '${e}'`);
const live = (child: string) => sql(`select string_agg(b.name, ',' order by b.name) from public.enrollment e join public.batch b on b.id = e.batch_id join public.student s on s.id = e.student_id where s.business_id = '${page}' and s.child_first_name = '${child}' and e.status <> 'left'`);
/**
 * After a change the app reads the list again in the background (router.refresh). A test that opens an address at that
 * moment cuts the request off, Next.js then opens the page by itself, and WebKit stops the test ("interrupted by
 * another navigation"). So: `const read = listRead(p)` before the tap that changes something, `await read()` before the
 * next address.
 */
const listRead = watchRequests;
const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await l.click(); }, taps: () => taps };
};
/** Students → the name. */
const openCard = async (p: Page, name: string, b = "") => {
  await p.goto(`/host/students${b ? `?b=${b}` : ""}`);
  await settled(p);
  await p.getByTestId("student-row").filter({ hasText: name }).first().click();
  await ready(p);
};

test.beforeAll(async () => {
  await notNearIstMidnight(15);
});

test("setup: one page, three batches, a parent who joined", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma");
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  sql(`insert into public.profile_feature (profile_id, feature, enabled) values ('${host.id}', 'discounts', true) on conflict do nothing`);
  page = newPage(host.id, "class", "dance", `Meera dance ${RUN}`, "meera@okaxis");
  batch.kathak = newBatch(page, KATHAK, { from: "16:00", to: "17:00", fee: 1500 });
  batch.junior = newBatch(page, JUNIOR, { from: "17:00", to: "18:00", fee: 2000 });
  batch.full = newBatch(page, FULL, { from: "18:00", to: "19:00", fee: 1800, cap: 1 });
  kid.Diya = newStudent(page, batch.kathak, "Diya", { parent: "Neha Sharma", profile: neha.id, phone: neha.mobile }).id;
  for (const n of ["Aanya", "Ishaan", "Kabir", "Zoya"]) kid[n] = newStudent(page, batch.kathak, n).id;
  kid.Omi = newStudent(page, batch.kathak, "Omi", { status: "trial" }).id;
  newStudent(page, batch.full, "Reyansh");
  for (let d = 1; d <= 3; d++) sql(`insert into public.attendance (enrollment_id, student_id, batch_id, session_date, status) select e.id, e.student_id, e.batch_id, '${addDays(TODAY, -d)}', '${d === 2 ? "absent" : "present"}' from public.enrollment e where e.id = '${kid.Diya}'`);
});

test("R2b-20 · one card, the same from Students, the batch, Fees and Today", async () => {
  const p = host.page;
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  sql(`update public.due set parent_said_at = now() where enrollment_id = '${kid.Diya}' and period = '${MONTH}'`);
  const facts = async () => {
    await ready(p);
    await expect(p.getByRole("dialog")).toContainText("Diya");
    await expect(card(p).getByTestId("card-fee")).toHaveAttribute("data-status", "said");
    await expect(card(p).getByTestId("card-fee")).toContainText("₹1,500");
    await expect(card(p).getByTestId("card-parent")).toContainText("Neha Sharma");
    await expect(card(p).getByTestId("card-wa")).toHaveAttribute("href", new RegExp(`91${neha.mobile}`));
    await expect(card(p).getByTestId("confirmed-note")).toBeVisible();
    for (const act of ["card-edit", "card-move", "card-left", "remove-student"]) await expect(card(p).getByTestId(act)).toBeVisible();
    await p.keyboard.press("Escape");
    await expect(card(p)).toHaveCount(0);
  };
  await openCard(p, "Diya");
  await facts();
  await p.goto(`/host/batches/${batch.kathak}`);
  await settled(p);
  await p.getByTestId("student-row").filter({ hasText: "Diya" }).click();
  await facts();
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  await p.getByTestId("fees-said").getByTestId("fee-open").click();
  await facts();
  await p.goto("/host/today");
  await untilLive(p.getByTestId("today-said").getByTestId("pay-ask"));
  await p.getByTestId("today-said-open").click();
  await facts();
});

test("R2b-21 · the card's fee: UPI or Cash, Undo while the card is open, another way, no fee this month, two months apart", { tag: "@critical" }, async () => {
  newDue(page, kid.Zoya!, BEFORE, 1500);
  const p = host.page;
  await openCard(p, "Zoya");
  const fee = card(p).getByTestId("card-fee");
  const other = card(p).getByTestId("card-other");
  await expect(fee).toHaveAttribute("data-period", MONTH);
  await expect(other).toHaveAttribute("data-period", BEFORE);
  // A parent who hasn't joined: why the link is sent, and what they see before signing in.
  await expect(card(p).getByTestId("card-parent")).toContainText("Ask the parent to confirm");
  await expect(card(p).getByTestId("card-parent")).toContainText("Before signing in they see only your class name and your first name.");
  await fee.getByTestId("pay-ask").click();
  expect(dueOf(kid.Zoya!)).toBe("due 1500");
  await fee.getByTestId("pay-upi").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("paid upi 1500");
  expect(dueOf(kid.Zoya!, BEFORE), "the earlier month is its own").toBe("due 1500");
  await expect(fee).toHaveAttribute("data-status", "paid");
  // The card stays open; F4: what was paid and its Undo stand in the card itself, with the note for the parent.
  await expect(card(p).getByTestId("paid-said")).toContainText("Zoya · ₹1,500 paid by UPI");
  await expect(card(p).getByTestId("paid-note-wa")).toBeVisible();
  await card(p).getByTestId("paid-undo").click();
  await expect(card(p).getByTestId("paid-said")).toHaveCount(0);
  await expect(card(p).getByTestId("paid-note-wa")).toHaveCount(0);
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("due 1500");
  await expect(fee).toHaveAttribute("data-status", "due");
  await expect(card(p)).toBeVisible();
  await other.getByTestId("pay-ask").click();
  await other.getByTestId("pay-cash").click();
  await expect.poll(() => dueOf(kid.Zoya!, BEFORE)).toBe("paid cash 1500");
  expect(dueOf(kid.Zoya!)).toBe("due 1500");
  await fee.getByTestId("pay-other").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("paid other 1500");
  await fee.getByTestId("pay-back").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("due 1500");
  await fee.getByTestId("pay-waive").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("waived 1500");
  await expect(card(p).getByTestId("card-state")).toBeVisible();
  await fee.getByTestId("pay-back").click();
  await expect.poll(() => dueOf(kid.Zoya!)).toBe("due 1500");
  // A reminder with Copy, for the right parent and the page's UPI ID.
  await fee.getByTestId("fee-remind-copy").click();
  await expect(toast(p, "Copied")).toBeVisible();
  expect(decodeURIComponent((await fee.getByTestId("fee-remind-wa").getAttribute("href"))!)).toContain("meera@okaxis");
});

test("R2b-22 · left the class: 3 taps, with Undo; a trial child who leaves is never asked for a fee", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/today");
  await settled(p);
  const job = counted();
  await job.tap(p.getByTestId("host-tab-people"));
  await p.waitForURL("**/host/students");
  await settled(p);
  await job.tap(p.getByTestId("student-row").filter({ hasText: "Ishaan" }));
  await ready(p);
  const back = listRead(p); // from here, so the reading after "Left the class" counts too
  await job.tap(card(p).getByTestId("card-left"));
  expect(job.taps()).toBe(3);
  await expect.poll(() => place(kid.Ishaan!)).toBe(`${KATHAK} left`);
  await undo(p, "Ishaan is off the list").click();
  await expect.poll(() => place(kid.Ishaan!)).toBe(`${KATHAK} active`);
  expect(dueOf(kid.Ishaan!)).toBe("due 1500");
  await back();
  await settled(p);

  await openCard(p, "Omi");
  await expect(card(p).getByTestId("card-trial")).toBeVisible();
  await expect(card(p).getByTestId("card-fee")).toHaveCount(0);
  const gone = listRead(p);
  await card(p).getByTestId("card-left").click();
  await expect.poll(() => place(kid.Omi!)).toBe(`${KATHAK} left`);
  await expect(toast(p, "Omi is off the list")).toBeVisible();
  await gone();
  await settled(p);
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  await expect(p.getByTestId("fees-due")).not.toContainText("Omi");
  expect(sql(`select count(*) from public.due where enrollment_id = '${kid.Omi}' and status = 'due'`)).toBe("0");
});

test("R2b-23 · Move: this month's fee and the attendance stay, nobody pays twice, the parent's yes stays", { tag: "@critical" }, async () => {
  const p = host.page;
  // The parent's "I've paid" is this test's own: a pull request runs only the @critical tests, so R2b-20 may not have run.
  await p.goto("/host/fees"); // opening Fees writes this month's fees
  await untilLive(p.getByTestId("pay-ask").first());
  sql(`update public.due set parent_said_at = now() where enrollment_id = '${kid.Diya}' and period = '${MONTH}'`);
  expect(dueOf(kid.Diya!), "the parent's word is there before the move").toBe("due 1500 said");
  const yes = sql(`select concat_ws('|', s.consent_state, s.parent_profile_id, (select count(*) from public.consent where profile_id in ('${neha.id}', '${host.id}'))) from public.student s join public.enrollment e on e.student_id = s.id where e.id = '${kid.Diya}'`);
  await openCard(p, "Diya");
  await card(p).getByTestId("card-move").click();
  await expect(p.getByTestId("move-to")).toHaveCount(2);
  const go = p.getByTestId("move-to").filter({ hasText: JUNIOR });
  await expect(go).toContainText("0 of 14 seats taken");
  await go.click();
  await expect(p.getByTestId("move-fee")).toHaveAttribute("data-fee", "next");
  await expect(p.getByTestId("move-fee")).toContainText(`This month's fee stays with ${KATHAK}.`);
  expect(live("Diya"), "looking is not moving").toBe(KATHAK);
  // Two taps in one moment move once.
  await p.getByTestId("move-yes").evaluate((b: HTMLButtonElement) => (b.click(), b.click()));
  await expect(p.getByTestId("move-done")).toBeVisible();
  expect(live("Diya")).toBe(JUNIOR);
  expect(place(kid.Diya!)).toBe(`${KATHAK} left`);
  const fresh = sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where s.child_first_name = 'Diya' and e.batch_id = '${batch.junior}'`);
  expect(fresh).toMatch(/^[0-9a-f-]{36}$/); // one place, not two
  expect(dueOf(kid.Diya!), "this month stays with the old batch").toBe("due 1500 said");
  expect(sql(`select count(*) from public.attendance where enrollment_id = '${kid.Diya}'`)).toBe("3");
  expect(sql(`select concat_ws('|', s.consent_state, s.parent_profile_id, (select count(*) from public.consent where profile_id in ('${neha.id}', '${host.id}'))) from public.student s join public.enrollment e on e.student_id = s.id where e.id = '${fresh}'`)).toBe(yes);
  // The parent hears it with one tap, or by Copy.
  expect(decodeURIComponent((await p.getByTestId("move-tell-wa").getAttribute("href"))!)).toContain(JUNIOR);
  await p.getByTestId("move-tell-copy").click();
  await expect(toast(p, "Copied")).toBeVisible();
  await p.getByTestId("move-close").click();

  // Students: one line, where Diya is now. The old batch says where to.
  await expect(p.getByTestId("student-row").filter({ hasText: "Diya" })).toHaveCount(1);
  await expect(p.getByTestId("student-row").filter({ hasText: "Diya" })).toContainText(JUNIOR);
  await p.getByTestId("batch-chip").filter({ hasText: KATHAK }).click();
  await expect(p.getByTestId("student-row").filter({ hasText: "Diya" })).toContainText(`Now in ${JUNIOR}`);

  // Fees asks once: the old batch's month. The new one stands under "no fee this month".
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  await expect(p.getByTestId("fee-row").filter({ hasText: "Diya" }).filter({ has: p.getByTestId("pay-ask") })).toHaveCount(1);
  expect(sql(`select status from public.due where enrollment_id = '${fresh}' and period = '${MONTH}'`)).toBe("waived");
  // Next month: only the new batch's fee.
  expect(sql(`select coalesce(sum(f.amount), 0) from public.enrollment e cross join lateral private.fee_for(e.id, ('${MONTH}'::date + interval '1 month')::date) f where e.id = '${kid.Diya}'`)).toBe("0");
  // The parent finds the new batch.
  await neha.page.goto("/activities");
  await expect(neha.page.locator("main")).toContainText(JUNIOR);
});

test("R2b-24 · Move into a full batch asks first; nothing is moved before the yes", { tag: "@critical" }, async () => {
  const p = host.page;
  await openCard(p, "Kabir");
  await card(p).getByTestId("card-move").click();
  await p.getByTestId("move-to").filter({ hasText: FULL }).click();
  await p.getByTestId("move-yes").click();
  await expect(p.getByTestId("move-over")).toContainText("2 for 1 seats");
  expect(live("Kabir")).toBe(KATHAK);
  await p.getByTestId("move-other").click();
  await p.getByTestId("move-to").filter({ hasText: FULL }).click();
  await p.getByTestId("move-yes").click();
  const moved = listRead(p);
  await p.getByTestId("move-yes").filter({ hasText: "Move anyway" }).click();
  await expect(p.getByTestId("move-done")).toBeVisible();
  expect(live("Kabir")).toBe(FULL);
  await moved(); // the next test opens another address on this phone
});

test("R2b-25 · Edit: every typed word is saved, also after “no internet”; the discount has no false promise", { tag: "@critical" }, async () => {
  const p = host.page;
  await openCard(p, "Aanya");
  await card(p).getByTestId("card-edit").click();
  const save = p.getByTestId("save-student");
  await expect(save).toBeVisible();
  await expect(p.getByRole("dialog")).not.toContainText("Only you see");
  const boxes = p.getByRole("dialog");
  await boxes.getByRole("textbox").nth(0).fill("Sunita Rao");
  await boxes.getByRole("textbox").nth(1).fill("Aanya R");
  await p.getByTestId("pct-10").click();
  await p.getByTestId("reason-sibling").click();
  await expect(p.getByTestId("fee-preview")).toContainText("₹1,350");
  await p.route("**/host/students**", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await save.click();
  await expect(p.getByTestId("student-problem")).toHaveText("Couldn't save. Try again.");
  await expect(boxes.getByRole("textbox").nth(0)).toHaveValue("Sunita Rao");
  await expect(boxes.getByRole("textbox").nth(1)).toHaveValue("Aanya R");
  await p.unroute("**/host/students**");
  const saved = listRead(p);
  await save.click();
  await expect(toast(p, "Saved")).toBeVisible();
  await expect(p.getByRole("dialog")).toHaveCount(0); // back to the list
  expect(sql(`select concat_ws('|', s.parent_name, s.child_first_name, e.discount_pct, e.discount_reason) from public.enrollment e join public.student s on s.id = e.student_id where e.id = '${kid.Aanya}'`)).toBe("Sunita Rao|Aanya R|10|sibling");
  await saved();
  await settled(p);
  await openCard(p, "Aanya R");
  await expect(card(p).getByTestId("card-fee")).toContainText("₹1,350");
  await expect(card(p).getByTestId("card-why")).toHaveText("₹1,500 → ₹1,350 · 10% Sibling");
});

test("R2b-26 · Copy beside WhatsApp for an absent child's parent; the name box says what a blank name means", async () => {
  sql(`insert into public.attendance (enrollment_id, student_id, batch_id, session_date, status) select e.id, e.student_id, e.batch_id, '${TODAY}', 'absent' from public.enrollment e where e.id = '${kid.Zoya}'`);
  const p = host.page;
  await p.goto(`/host/attendance/${batch.kathak}/${TODAY}/tell`);
  await settled(p);
  await expect(p.getByTestId("tell-copy")).toHaveCount(1);
  await p.getByTestId("tell-copy").click();
  await expect(toast(p, "Copied")).toBeVisible();
  await p.goto(`/host/batches/${batch.kathak}/add`);
  await settled(p);
  await p.getByTestId("tab-one").click();
  await expect(p.getByTestId("child-blank")).toHaveText("Leave the name blank. The parent fills it in when they join.");
  // Lost signal while adding: what she typed stays, and "Add" works again.
  const typed = { parent: "Farah Ali", phone: "9811000077" };
  await p.getByTestId("one-name").fill(typed.parent);
  await p.getByTestId("one-phone").fill(typed.phone);
  await p.getByRole("radio", { name: "5–7" }).click();
  await p.route("**/add", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await p.getByTestId("add-one").click();
  await expect(p.getByRole("alert").filter({ hasText: "Couldn't" })).toBeVisible();
  await expect(p.getByTestId("one-name")).toHaveValue(typed.parent);
  await expect(p.getByTestId("one-phone")).toHaveValue(typed.phone);
  await p.unroute("**/add");
  await p.getByTestId("add-one").click();
  await expect.poll(() => sql(`select count(*) from public.student where business_id = '${page}' and parent_name = 'Farah Ali'`)).toBe("1");
});
