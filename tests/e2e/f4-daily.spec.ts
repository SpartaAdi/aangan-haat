import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, untilLive } from "./helpers";
import { crossedMidnightCheck, digits, notNearIstMidnight, sql, tag, type Person } from "./phone-helpers";
import { MONTH, TODAY, dueOf, newBatch, newOrder, newPage, newStudent } from "./r2b-seed";

test.afterEach(crossedMidnightCheck);

/**
 * F4 · Build run 3 of 4: the host's daily work (docs/plans/fable/PLAN.md part 14). What would hurt if it broke:
 *  1. Attendance: one Undo, in the button bar, on no name; it brings back exactly what was there, also after
 *     "All present" and after Back; the stamp never says "done" while a mark isn't saved.
 *  2. Fees: class fees stand batch by batch; one tap never marks anything paid; the payment note holds the saved amount,
 *     way and month, is never called a receipt, and is gone after Undo; "Remind all" leaves out who has just paid and
 *     goes to one parent at a time, never to a group.
 *  3. Students: "N parents haven't joined" once per batch; the link goes to that one parent.
 *  4. Message: opens on the five choices; the class group is offered after a message to a whole batch and never after
 *     one to a single parent.
 *  5. Orders: "Collected" and "Paid" on one row; Paid asks how; each has its own way back.
 *  6. "Your child" on Today: a link for that parent alone.
 *  7. Extra tools: a switch that stays on the list. Batch card: three actions, the rest under "More".
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const DANCE = `Meera dance ${RUN}`;
const KITCHEN = `Meera kitchen ${RUN}`;
const [KATHAK, JUNIOR, SOLO] = [`Kathak ${RUN}`, `Junior ${RUN}`, `Solo ${RUN}`];
let host: Person;
let other: Person;
let dance = "";
let food = "";
let order = "";
let tara = "";
const batch: Record<string, string> = {};
const kid: Record<string, { id: string; phone: string }> = {};

const month = new Date(`${MONTH}T12:00:00+05:30`).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const mark = (child: string) =>
  sql(`select coalesce((select a.status from public.attendance a where a.enrollment_id = '${kid[child]!.id}' and a.session_date = '${TODAY}'), 'none')`);
const marks = () => ["Aarav", "Diya", "Kabir"].map(mark).join(" ");
const row = (p: Page, child: string) => p.getByTestId("att-row").filter({ hasText: child });
const feeRow = (p: Page, child: string) => p.getByTestId("fees-due").getByTestId("fee-row").filter({ has: p.getByText(child, { exact: true }) });
const orderIs = () => sql(`select status || ' ' || coalesce(paid_method, '-') from public.food_order where id = '${order}'`);
const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await l.click(); }, taps: () => taps };
};
const waText = async (link: Locator) => decodeURIComponent((await link.getAttribute("href"))!);

test.beforeAll(async () => {
  await notNearIstMidnight(15);
});

test("setup: a class page with three batches, a kitchen with one order, a second host whose class the first host's child is in", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  other = await fastSignIn(browser, baseURL!, "Farida", "Khan", true);
  for (const h of [host, other]) sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${h.id}'`);
  dance = newPage(host.id, "class", "dance", DANCE, "meera@okaxis");
  food = newPage(host.id, "food", "tiffin_meals", KITCHEN, "meerafood@okhdfcbank");
  batch.kathak = newBatch(dance, KATHAK, { fee: 1500, from: "15:00", to: "16:00" });
  batch.junior = newBatch(dance, JUNIOR, { fee: 2000, from: "16:00", to: "17:00" });
  batch.solo = newBatch(dance, SOLO, { fee: 2500, from: "17:00", to: "18:00" });
  for (const c of ["Aarav", "Diya", "Kabir"]) kid[c] = newStudent(dance, batch.kathak, c);
  for (const c of ["Myra", "Zoya"]) kid[c] = newStudent(dance, batch.junior, c);
  kid.Ishaan = newStudent(dance, batch.solo, "Ishaan");
  order = newOrder(food, "Kapil", "Dal", 2, 12000, TODAY);
  const far = newPage(other.id, "class", "chess", `Farida chess ${RUN}`, "farida@okaxis");
  const rook = newBatch(far, `Rook ${RUN}`, { from: "00:01", to: "23:58" }); // all day: the line shows a class of today, whenever the test runs
  newStudent(far, rook, "Secretchild", { parent: "Secretparent" });
  tara = newStudent(far, rook, "Tara", { parent: "Meera Iyer", profile: host.id, phone: digits(host.mobile) }).id;
  await host.context.route("https://wa.me/**", (r) => r.fulfill({ body: "WhatsApp" }));
});

test("F4-1 · attendance: the last change and its one Undo stand in the button bar; Undo after “All present” and after Back brings back exactly what was there", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto(`/host/attendance/${batch.kathak}/${TODAY}`);
  await untilLive(p.getByTestId("all-present"));
  // Not marked: each row shows the child's initial in a circle.
  await expect(row(p, "Aarav").getByTestId("att-name")).toContainText("A");
  // The line's place is kept from the start (empty), so the bar doesn't grow over the name she has just tapped.
  await expect(p.getByTestId("att-said")).toHaveText("");
  await expect(p.getByTestId("att-undo")).toHaveCount(0);
  const barTop = async () => Math.round((await p.getByTestId("att-bar").boundingBox())!.y);
  const before = await barTop();
  await row(p, "Aarav").getByTestId("att-name").click();
  await expect(row(p, "Aarav")).toHaveAttribute("data-status", "absent");
  await expect(p.getByTestId("att-said")).toContainText("Aarav · absent");
  await expect(p.getByTestId("att-undo")).toBeVisible();
  // The line with Undo took no room from the list: the bar is taller only by the button "Tell absent parents (1)".
  const tell = (await p.getByTestId("tell-parents").boundingBox())!;
  expect(before - (await barTop()), "the Undo line itself adds nothing").toBeLessThanOrEqual(Math.round(tell.height) + 12); // the button and the gap above it
  await expect(p.getByTestId("att-stamp"), "two children are not marked yet").toHaveCount(0);
  await expect.poll(marks).toBe("absent none none");

  await p.getByTestId("all-present").click();
  await expect(p.getByTestId("att-stamp")).toBeVisible();
  await expect(p.getByTestId("att-said")).toContainText("Everyone is marked");
  await expect(p.getByTestId("att-said")).toContainText("2 marked present");
  await expect(p.getByTestId("tell-parents"), "the next step").toBeVisible();
  await expect.poll(marks).toBe("absent present present");
  // One Undo, inside the bar, never over a name.
  await expect(p.getByTestId("att-undo")).toHaveCount(1);
  const [bar, undo, last] = await Promise.all([p.getByTestId("att-bar").boundingBox(), p.getByTestId("att-undo").boundingBox(), row(p, "Kabir").getByTestId("att-name").boundingBox()]);
  expect(undo!.y).toBeGreaterThanOrEqual(bar!.y);
  expect(last!.y + last!.height, "the bar covers no name at the end of the list").toBeLessThanOrEqual(bar!.y + 1);
  await expect(p.locator("[data-sonner-toast]")).toHaveCount(0);

  // She leaves and comes back with the phone's Back: the Undo is still there and still exact.
  // (Inside the app, as she does it: a tap on the Today tab, then Back. The phone shows its kept copy of the screen.)
  await p.getByTestId("host-nav").getByRole("link", { name: "Today" }).click();
  await p.waitForURL((u) => u.pathname === "/host/today");
  await expect(p.getByTestId("host-today")).toBeVisible();
  await p.goBack();
  await p.waitForURL(`**/host/attendance/${batch.kathak}/${TODAY}`);
  await untilLive(p.getByTestId("att-undo"));
  await p.getByTestId("att-undo").click();
  await expect.poll(marks, "Aarav's own mark stays; the two that “All present” marked are unmarked again").toBe("absent none none");
  await expect(row(p, "Aarav")).toHaveAttribute("data-status", "absent");
  await expect(row(p, "Diya")).not.toHaveAttribute("data-status", "present");
  await expect(p.getByTestId("att-stamp")).toHaveCount(0);
  await expect(p.getByTestId("att-said")).toContainText("Undone");
  await expect(p.getByTestId("att-undo"), "nothing left to take back").toHaveCount(0);
});

test("F4-2 · the stamp never says “done” while a mark isn't saved", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto(`/host/attendance/${batch.kathak}/${TODAY}`);
  await untilLive(p.getByTestId("all-present"));
  await host.context.setOffline(true);
  await p.getByTestId("all-present").click();
  await expect(p.getByTestId("att-retry").first()).toHaveText("Not saved · Retry");
  await expect(p.getByTestId("att-stamp"), "every row shows a mark, but two are not saved").toHaveCount(0);
  await expect(p.getByTestId("att-said")).not.toContainText("Everyone is marked");
  await expect(p.getByTestId("att-done")).toHaveCount(0);
  expect(marks()).toBe("absent none none");
  await host.context.setOffline(false);
  for (const c of ["Diya", "Kabir"]) await row(p, c).getByTestId("att-retry").click();
  await expect.poll(marks).toBe("absent present present");
  await expect(p.getByTestId("att-stamp")).toBeVisible();
  await expect(p.getByTestId("att-said")).toContainText("Everyone is marked");
});

test("F4-3 · Fees stand batch by batch; one tap marks nothing; the payment note has the saved amount, way and month, is no receipt, and goes with Undo", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  // Three batches, each with its own line; "Remind all" for the page is still one button above them.
  await expect(p.getByTestId("fees-batch").locator("h3")).toHaveText([`${KATHAK} · 3 not paid yet`, `${JUNIOR} · 2 not paid yet`, `${SOLO} · 1 not paid yet`]);
  await expect(p.getByTestId("remind-all")).toHaveText("Remind all 6");
  await expect(p.getByTestId("remind-batch")).toHaveText(["Remind 3", "Remind 2"]);
  // Under its batch a row doesn't repeat the batch's name.
  await expect(feeRow(p, "Kabir")).not.toContainText(KATHAK);

  const job = counted();
  await job.tap(feeRow(p, "Kabir").getByTestId("pay-ask"));
  await expect(p.getByTestId("pay-how").getByRole("button")).toHaveText(["UPI", "Cash"]);
  expect(dueOf(kid.Kabir!.id), "one tap marks nothing").toBe("due 1500");
  await expect(p.getByTestId("paid-bar")).toHaveCount(0);
  await job.tap(p.getByTestId("pay-cash"));
  await expect(p.getByTestId("paid-said")).toHaveText("Kabir · ₹1,500 paid in cash");
  expect(job.taps(), "a fee paid in cash from Fees: as many taps as before").toBe(2);
  await expect.poll(() => dueOf(kid.Kabir!.id)).toBe("paid cash 1500");

  // The note: her own WhatsApp message to that parent, with what was saved.
  const note = p.getByTestId("paid-note-wa");
  await expect(note).toHaveText("Send a note on WhatsApp");
  const text = await waText(note);
  expect(text).toContain(`wa.me/91${kid.Kabir!.phone}`);
  expect(text).toContain(`Received ₹1,500 in cash for Kabir, ${month}.`);
  expect(text, "never a receipt").not.toMatch(/receipt|रसीद/i);
  await expect(p.getByTestId("paid-bar")).not.toContainText(/receipt/i);
  await expect(p.getByTestId("paid-note-copy")).toBeVisible(); // locked rule 3: Copy beside WhatsApp

  // “Remind all” now: five parents, Kabir's is not among them; one parent at a time, never a group.
  await expect(p.getByTestId("remind-all")).toHaveText("Remind all 5");
  await p.getByTestId("remind-all").click();
  const own = new Set(["Aarav", "Diya", "Myra", "Zoya", "Ishaan"].map((c) => kid[c]!.phone));
  const seen = new Set<string>();
  for (let i = 1; i <= 5; i++) {
    await expect(p.getByTestId("remind")).toHaveAttribute("data-at", String(i));
    const href = await waText(p.getByTestId("remind-next"));
    expect(href, "to one parent's own number, never a group link").toMatch(/^https:\/\/wa\.me\/91\d{10}\?/);
    const to = /wa\.me\/91(\d{10})/.exec(href)![1]!;
    expect(to, "who has just paid gets no reminder").not.toBe(kid.Kabir!.phone);
    expect(own.has(to)).toBe(true);
    seen.add(to);
    const [tab] = await Promise.all([host.context.waitForEvent("page"), p.getByTestId("remind-next").click()]);
    await tab.close();
  }
  expect(seen.size).toBe(5);
  await expect(p.getByTestId("remind-done")).toBeVisible();

  // Undo: the fee is due again, and the note can't be sent any more.
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  await expect(p.getByTestId("paid-bar"), "a fresh screen holds no old note").toHaveCount(0);
  await feeRow(p, "Diya").getByTestId("pay-ask").click();
  await p.getByTestId("pay-upi").click();
  await expect(p.getByTestId("paid-said")).toHaveText("Diya · ₹1,500 paid by UPI");
  expect(await waText(p.getByTestId("paid-note-wa"))).toContain(`Received ₹1,500 by UPI for Diya, ${month}.`);
  await p.getByTestId("paid-undo").click();
  await expect(p.getByTestId("paid-bar")).toHaveCount(0);
  await expect(p.getByTestId("paid-note-wa")).toHaveCount(0);
  await expect.poll(() => dueOf(kid.Diya!.id)).toBe("due 1500");
  await expect(feeRow(p, "Diya")).toHaveCount(1);
});

test("F4-4 · the note is on the child's card later, for a paid month only", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/students");
  await untilLive(p.getByTestId("student-row").first());
  await p.getByTestId("student-row").filter({ hasText: "Kabir" }).click();
  const note = p.getByTestId("card-note-wa");
  await expect(note).toBeVisible();
  const text = await waText(note);
  expect(text).toContain(`wa.me/91${kid.Kabir!.phone}`);
  expect(text).toContain(`Received ₹1,500 in cash for Kabir, ${month}.`);
  await p.goto("/host/students");
  await untilLive(p.getByTestId("student-row").first());
  await p.getByTestId("student-row").filter({ hasText: "Diya" }).click();
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.getByTestId("card-note-wa"), "not paid: no note").toHaveCount(0);
});

test("F4-5 · Students: “parents haven't joined” once per batch, not on every row; the link goes to that one parent", async () => {
  const p = host.page;
  await p.goto("/host/students");
  await untilLive(p.getByTestId("student-row").first());
  const groups = p.getByTestId("students-batch");
  await expect(groups.locator("h3")).toHaveText([`${KATHAK} 3`, `${JUNIOR} 2`, `${SOLO} 1`]);
  await expect(groups.nth(0).getByTestId("not-joined")).toContainText("3 parents haven't joined");
  await expect(groups.nth(2).getByTestId("not-joined")).toContainText("1 parent hasn't joined");
  await expect(p.getByTestId("student-row").first()).not.toContainText("hasn't joined");
  await expect(p.getByTestId("student-row").getByText(KATHAK).filter({ visible: true }), "under its batch a row doesn't name the batch").toHaveCount(0);
  // One person: the button is right there. It opens WhatsApp to that parent, with their own link.
  await groups.nth(2).getByTestId("send-link").click();
  await p.waitForURL(/wa\.me/);
  const url = decodeURIComponent(p.url());
  expect(url).toContain(`wa.me/91${kid.Ishaan!.phone}`);
  expect(url).toMatch(/\/join\/[\w-]+/);
  expect(sql(`select count(*) from public.roster_invite i join public.enrollment e on e.student_id = i.student_id where e.id = '${kid.Ishaan!.id}'`), "one invite, for that child").toBe("1");
  await p.goBack();
  // Several: one tap opens the names, each with its own button.
  await untilLive(p.getByTestId("student-row").first());
  await p.getByTestId("students-batch").nth(0).getByTestId("not-joined").locator("summary").click();
  await expect(p.getByTestId("students-batch").nth(0).getByTestId("send-link")).toHaveCount(3);
});

test("F4-6 · Message opens on the five choices; after a whole batch the class group comes first; a message to one parent never offers the group", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/today");
  const job = counted();
  await untilLive(p.getByTestId("tile-message"));
  await job.tap(p.getByTestId("tile-message"));
  await p.waitForURL("**/host/message");
  await untilLive(p.getByTestId("msg-kinds"));
  await expect(p.getByTestId("msg-start")).toBeVisible();
  await expect(p.getByTestId("msg-kinds").locator("li")).toHaveCount(5);
  await expect(p.getByTestId("msg-kinds").locator("li .text-body-strong")).toHaveText(["No class", "New time", "Extra class", "Holiday", "Write my own"]);
  await expect(p.getByTestId("msg-send"), "nothing to send before she has said what it is about").toHaveCount(0);
  // "No class, tell everyone": Message, No class, the button. 3 taps (4 with another day).
  await job.tap(p.getByTestId("msg-kind-no"));
  await untilLive(p.getByTestId("msg-send"));
  await expect(p.getByTestId("msg-send")).toContainText("Cancel class and tell");
  expect(job.taps() + 1).toBeLessThanOrEqual(4);
  // An address that names a choice still opens right there.
  await p.goto("/host/message?kind=holiday");
  await expect(p.getByTestId("msg-start")).toHaveCount(0);
  await expect(p.getByTestId("msg-kind-hol")).toBeChecked();

  // To the whole batch, in her own words.
  await p.goto(`/host/message?kind=own&batch=${batch.kathak}`);
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("msg-text").fill(`Bring water bottles. ${RUN}`);
  await p.getByTestId("msg-send").click();
  await p.waitForURL((u) => u.pathname === "/host/message/sent");
  const group = p.getByTestId("msg-group");
  await expect(group.getByTestId("msg-share-wa")).toHaveText("Share to the class group");
  const shared = await waText(group.getByTestId("msg-share-wa"));
  expect(shared, "no number: she picks the group herself").toMatch(/^https:\/\/wa\.me\/\?text=/);
  // Nothing meant for a group holds a child's name, a fee or a flat: it is her words and nothing else.
  expect(shared.replace(/^[^=]*=/, "").trim()).toBe(`Bring water bottles. ${RUN}`);
  expect((await group.boundingBox())!.y, "the group first, single parents second").toBeLessThan((await p.getByTestId("msg-wa").boundingBox())!.y);
  await expect(p.getByTestId("msg-wa-row")).toHaveCount(3);

  // To one parent.
  await p.goto(`/host/message?kind=own&batch=${batch.kathak}`);
  await untilLive(p.getByTestId("msg-send"));
  await p.getByRole("button", { name: "One", exact: true }).click();
  await p.getByTestId("msg-people").getByText("Aarav").click();
  await p.getByTestId("msg-text").fill(`Aarav forgot his bag. ${RUN}`);
  await p.getByTestId("msg-send").click();
  await p.waitForURL((u) => u.pathname === "/host/message/sent");
  await expect(p.getByTestId("msg-did")).toBeVisible();
  await expect(p.getByTestId("msg-group")).toHaveCount(0);
  await expect(p.getByTestId("msg-sent")).not.toContainText(/class group/i);
  await expect(p.getByTestId("msg-wa-row")).toHaveCount(1);
  await expect(p.getByTestId("msg-share-wa"), "Copy and WhatsApp stay, after the one parent").toBeVisible();
  expect((await p.getByTestId("msg-wa").boundingBox())!.y).toBeLessThan((await p.getByTestId("msg-share-wa").boundingBox())!.y);
});

test("F4-7 · an order on Today: “Collected” and “Paid” on one row; Paid asks how and marks nothing by itself; each goes back on its own; paid before collected", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/today");
  const line = p.getByTestId("order-row").filter({ hasText: "Kapil" });
  await untilLive(line.getByTestId("order-collected"));
  const [a, b] = await Promise.all([line.getByTestId("order-collected").boundingBox(), line.getByTestId("order-pay").boundingBox()]);
  expect(Math.abs(a!.y - b!.y), "one row").toBeLessThan(2);
  await line.getByTestId("order-pay").click();
  await expect(line.getByTestId("order-how")).toContainText("How did they pay?");
  expect(orderIs(), "one tap marks nothing paid").toBe("open -");
  await line.getByTestId("order-paid-cash").click();
  await expect.poll(orderIs, "paid before it is collected").toBe("open cash");
  await expect(line).toHaveAttribute("data-paid", "1");
  await line.getByTestId("order-collected").click();
  await expect.poll(orderIs).toBe("collected cash");
  await expect(line).toHaveAttribute("data-status", "collected"); // the row knows it now: the same button takes it back
  // Each has its own way back.
  await line.getByTestId("order-collected").click();
  await expect.poll(orderIs, "not collected, still paid").toBe("ready cash");
  await expect(line).toHaveAttribute("data-status", "ready");
  if (!(await line.getByTestId("order-unpaid").isVisible())) await line.getByTestId("order-pay").click();
  await line.getByTestId("order-unpaid").click();
  await expect.poll(orderIs, "not paid; the order itself is as it was").toBe("ready -");
  await expect(line).toHaveAttribute("data-paid", "0");
});

test("F4-8 · “Your child” on Today is a link to that child's class, Back returns to Today, and only that parent sees it", { tag: "@critical" }, async () => {
  const p = host.page;
  await p.goto("/host/today");
  const link = p.getByTestId("your-child-link");
  await expect(link).toHaveCount(1);
  await expect(link).toContainText("Tara · ");
  await expect(p.getByTestId("your-child")).toContainText("Your child:");
  await expect(p.getByTestId("host-today")).not.toContainText("Secretchild");
  await expect.poll(async () => (await link.boundingBox())?.height ?? 0, "a finger-sized target").toBeGreaterThanOrEqual(44);
  await link.click();
  await p.waitForURL(`**/activities/${tara}?from=today`);
  await expect(p.getByTestId("class-now")).toBeVisible();
  await expect(p.getByTestId("host-nav"), "still the host view").toBeVisible();
  await p.getByTestId("back").click();
  await p.waitForURL("**/host/today");
  // The other host has no child anywhere: no line. And nobody else's class opens for her.
  const o = other.page;
  await o.goto("/host/today");
  await expect(o.getByTestId("host-today")).toBeVisible();
  await expect(o.getByTestId("your-child")).toHaveCount(0);
  await expect(o.getByTestId("host-today")).not.toContainText("Tara");
  // (She is that class's teacher and knows Tara from her own list; the parent's screen of the child is still not hers.)
  await o.goto(`/activities/${tara}?from=today`);
  await expect(o.getByTestId("class-now"), "the parent's screen of another family's child never opens").toHaveCount(0);
  await expect(o.getByTestId("history")).toHaveCount(0);
  await expect(o.locator("body")).not.toContainText("Can't come");
});

test("F4-9 · Extra tools: always a switch; she stays on the list, the row says where the tool is, its first step is one tap away", async () => {
  const p = host.page;
  await p.goto("/host/more/tools");
  const tool = p.getByTestId("tool-waitlist");
  await untilLive(tool.getByRole("switch"));
  await expect(p.getByTestId("tools-list").getByRole("switch")).toHaveCount(await p.getByTestId("tools-list").locator("> li").count());
  await expect(p.locator("main")).not.toContainText(/locked|unlock|upgrade/i);
  await expect(tool.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  await tool.getByRole("switch").click();
  await expect(tool).toHaveAttribute("data-on", "true");
  await expect(tool).toHaveAttribute("data-saved", "true");
  expect(new URL(p.url()).pathname, "a switch never jumps to another screen").toBe("/host/more/tools");
  await expect(tool.getByTestId("tool-note")).toHaveText("On the batch");
  await expect(tool.getByTestId("tool-first")).toHaveText("Open it now");
  expect(sql(`select is_on::text from public.host_extra where profile_id = '${host.id}' and tool = 'waitlist'`)).toBe("true");
  await tool.getByRole("switch").click();
  await expect(tool).toHaveAttribute("data-on", "false");
  await expect(tool.getByTestId("tool-first")).toHaveCount(0);
});

test("F4-10 · the batch card: three actions, the rest under “More”", async () => {
  const p = host.page;
  await p.goto(`/host/batches/${batch.solo}`);
  const actions = p.getByTestId("batch-actions");
  await expect(actions.locator("> a")).toHaveCount(3);
  await expect(actions.locator("> a")).toHaveText(["Mark attendance", "Message", "No class"]);
  await expect(p.getByTestId("edit-batch-link")).toBeHidden();
  await p.getByTestId("batch-more").click();
  await expect(p.getByTestId("batch-more-actions").locator("a")).toHaveText(["Change time", "Extra class", "Edit batch"]);
  await p.goto("/host/students");
  const card = p.getByTestId("batch-card").first();
  if (await card.count()) await expect(card.getByTestId("batch-actions").locator("> a")).toHaveCount(3);
});
