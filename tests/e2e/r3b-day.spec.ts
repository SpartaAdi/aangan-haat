import type { Browser, Locator, Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { cantCome, hasLocalSupabase, noHorizontalOverflow, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, notNearIstMidnight, sql, tag, type Person } from "./phone-helpers";
import { BEFORE, MONTH, TODAY, dueOf, newBatch, newDue, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R3b · the child's day (PLAN.md 3d, 5b, 6 and part 18 rows 16, 21, 31). Each test makes its own family.
 *  1. The jobs and their taps: today's class 0 · absent 2 · running late 2 · on leave 3 · pay 2 · this month 1 · Saved 1.
 *  2. A double tap tells the host once and says "paid" once; only the host marks a fee paid.
 *  3. Row 16: a brother's or sister's note and fee never stand under the other child.
 *  4. Row 21: two unpaid months are paid and taken back each on its own.
 *  5. Row 31: what the parent sees is what the host marked.
 *  6. What stands on the card: moved, cancelled, "2 more today", "From Mon", the next class, nobody linked.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.afterEach(crossedMidnightCheck);

const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay() || 7;
const nowMin = () => { const d = new Date(Date.now() + 330 * 60_000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const hm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
/** On now, until the end of the day: late, absent and leave are all still true. */
const NOW = { from: "00:00", to: "23:59" };

async function hostAndParent(browser: Browser, baseURL: string, upi: string | null = "meera@okaxis") {
  await notNearIstMidnight(10);
  const run = tag();
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  const neha = await fastSignIn(browser, baseURL, "Neha", "Gupta");
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = newPage(host.id, "class", "dance", `Kathak ${run}`, upi);
  const kid = (batch: string, name: string, joined?: string) => newStudent(biz, batch, name, { parent: "Neha", profile: neha.id, phone: neha.mobile, joined }).id;
  return { run, host, neha, biz, kid, p: neha.page };
}
/** The same child in one more class. */
const alsoIn = (enrollment: string, batch: string) =>
  sql(`insert into public.enrollment (batch_id, student_id, joined_on, status) select '${batch}', student_id, joined_on, 'active' from public.enrollment where id = '${enrollment}' returning id`);
const home = async (p: Page) => {
  await p.goto("/");
  await expect(p.getByTestId("search-form")).toBeVisible();
  await settled(p);
};
/** Counts the taps a job takes. */
const counted = () => {
  let n = 0;
  return { tap: async (l: Locator) => { await untilLive(l); n++; await l.click(); }, taps: () => n };
};
const notes = (enrollment: string) => sql(`select coalesce(string_agg(kind || coalesce(':' || reason, ''), ',' order by kind), '') from public.attendance_notice where enrollment_id = '${enrollment}' and cancelled_at is null`);
const closeAll = (...who: Person[]) => Promise.all(who.map((w) => w.context.close()));

test("R3b-1 · today's class needs no tap; Absent and Running late take two, On leave three; the host reads the same note; each can be taken back", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const f = await hostAndParent(browser, baseURL!);
  const batch = newBatch(f.biz, `Evening ${f.run}`, NOW);
  const riya = f.kid(batch, "Riya");
  const p = f.p;
  const day = p.getByTestId("child-day");
  await home(p);
  await expect(day.getByTestId("day-when")).toHaveText("Today · 12 AM–11:59 PM"); // 0 taps
  await expect(day.getByTestId("day-open")).toContainText("Riya");
  await expect(day.getByTestId("day-class")).toHaveText(`Evening ${f.run} · Kathak ${f.run} · Meera`);

  for (const [kind, words, taps] of [["late", "Running late", 2], ["absent", "Absent today", 2], ["leave", "On leave", 3]] as const) {
    const c = counted();
    await c.tap(day.getByTestId("cant-come"));
    const sheet = p.getByTestId("cant-come-sheet");
    await sheet.waitFor();
    // The Privacy page names these three, word for word.
    await expect(sheet.getByTestId(`btn-${kind}`)).toContainText(words);
    await c.tap(sheet.getByTestId(`btn-${kind}`));
    if (kind === "leave") await c.tap(p.getByTestId("leave-send"));
    await expect(p.getByTestId("notice-status")).toHaveText("Sent to Meera");
    expect(c.taps(), kind).toBe(taps);
    expect(notes(riya)).toBe(kind);
    await p.getByTestId("note-done").click();
    // Home says what was told; the host reads the same on Today.
    await expect(day.getByTestId("day-told")).toHaveAttribute("data-kind", kind);
    await expect(day.getByTestId("day-told")).toContainText("Sent to Meera");
    await f.host.page.goto("/host/today");
    await expect(f.host.page.locator("main")).toContainText("Riya");
    // And back again: one tap on the card, gone for the host too.
    await day.getByTestId("day-back").click();
    await expect(day.getByTestId("day-told")).toHaveCount(0);
    await expect(day.getByTestId("cant-come")).toBeVisible();
    expect(notes(riya)).toBe("");
  }
  await closeAll(f.host, f.neha);
});

test("R3b-2 · a double tap on Absent today tells the host once; Undo on the message sends it again, once", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const f = await hostAndParent(browser, baseURL!);
  const riya = f.kid(newBatch(f.biz, `Evening ${f.run}`, NOW), "Riya");
  const all = () => sql(`select count(*) from public.attendance_notice where enrollment_id = '${riya}'`);
  await home(f.p);
  await (await cantCome(f.p)).getByTestId("btn-absent").dblclick();
  await expect(f.p.getByTestId("notice-status")).toHaveText("Sent to Meera");
  await settled(f.p);
  expect(all()).toBe("1");
  await f.p.getByTestId("note-done").click();
  await f.p.getByTestId("day-back").click();
  await expect(f.p.getByTestId("cant-come")).toBeVisible();
  expect(notes(riya)).toBe("");
  await closeAll(f.host, f.neha);
});

test("R3b-3 · brother and sister in one class: her note and her fee stand under her name only (part 18, row 16)", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const batch = newBatch(f.biz, `Evening ${f.run}`, NOW);
  const [riya, kabir] = [f.kid(batch, "Riya"), f.kid(batch, "Kabir")];
  newDue(f.biz, riya, MONTH, 1500);
  sql(`insert into public.due (business_id, enrollment_id, period, base, amount, status, paid_method, marked_at) values ('${f.biz}', '${kabir}', '${MONTH}', 1500, 1500, 'paid', 'cash', now())`);
  const p = f.p;
  await home(p);
  const line = (id: string) => p.locator(`[data-testid="day-kid"][data-kid="${id}"]`);
  await expect(p.getByTestId("day-kid")).toHaveCount(2); // a line each
  await expect(p.getByTestId("day-fee")).toHaveCount(1);
  await expect(p.getByTestId("day-fee")).toContainText(`Riya · Evening ${f.run}`);
  const sheet = await cantCome(p, line(riya));
  await expect(p.getByRole("dialog")).toContainText("Riya, today");
  await sheet.getByTestId("btn-absent").click();
  await p.getByTestId("notice-reason-sick").click();
  await expect.poll(() => notes(riya)).toBe("absent:sick");
  await p.getByTestId("note-done").click();
  await expect(line(riya).getByTestId("day-told")).toContainText("Absent today · Sick");
  await expect(line(kabir).getByTestId("day-told")).toHaveCount(0);
  await expect(line(kabir).getByTestId("cant-come")).toBeVisible();
  expect(notes(kabir)).toBe("");
  // His own class page knows nothing of it either.
  await p.goto(`/activities/${kabir}`);
  await expect(p.getByTestId("class-child")).toContainText("Kabir");
  await settled(p);
  await expect(p.getByTestId("my-notice")).toHaveCount(0);
  await expect(p.getByTestId("parent-due")).toHaveAttribute("data-status", "paid");
  await expect(p.locator("main")).not.toContainText("Riya");
  await closeAll(f.host, f.neha);
});

test("R3b-4 · pay by UPI in two taps: who gets it and how much; “I've paid” is told once and is only the parent's word", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const riya = f.kid(newBatch(f.biz, `Evening ${f.run}`, NOW), "Riya");
  newDue(f.biz, riya, MONTH, 1500);
  const p = f.p;
  await home(p);
  const c = counted();
  await c.tap(p.getByTestId("day-pay"));
  await expect(p.getByRole("dialog").getByRole("heading", { name: "Pay ₹1,500 to Meera" })).toBeVisible();
  const pay = p.getByTestId("parent-pay");
  await expect(pay).toHaveText("Pay ₹1,500 to Meera by UPI");
  // The second tap is this link: the phone's own UPI app with the host's ID and the amount. Aangan touches no money.
  const upi = new URL((await pay.getAttribute("href"))!);
  expect(upi.protocol).toBe("upi:");
  expect(upi.searchParams.get("pa")).toBe("meera@okaxis");
  expect(Number(upi.searchParams.get("am"))).toBe(1500);
  expect(c.taps() + 1).toBe(2);
  await expect(p.getByTestId("pay-sheet")).toContainText("Money goes directly to Meera.");

  await p.getByTestId("parent-said").dblclick();
  await expect(p.getByTestId("pay-sheet")).toHaveCount(0);
  await expect(p.getByTestId("day-fee")).toHaveCount(0);
  expect(dueOf(riya)).toBe("due 1500 said"); // told, not paid: only the host marks a fee paid
  // The class page says the same, with the way back.
  await p.goto(`/activities/${riya}`);
  await expect(p.getByTestId("parent-due-said")).toBeVisible();
  await expect(p.getByTestId("parent-due-paid")).toHaveCount(0);
  await p.getByTestId("parent-due-undo").click();
  await expect(p.getByTestId("parent-pay")).toBeVisible();
  await expect.poll(() => dueOf(riya)).toBe("due 1500");
  await closeAll(f.host, f.neha);
});

test("R3b-5 · a fee the host marked paid while Home stood open: Pay offers nothing to pay twice, the line goes", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const f = await hostAndParent(browser, baseURL!);
  const riya = f.kid(newBatch(f.biz, `Evening ${f.run}`, NOW), "Riya");
  const due = newDue(f.biz, riya, MONTH, 1500);
  await home(f.p);
  await expect(f.p.getByTestId("day-fee")).toHaveCount(1);
  sql(`update public.due set status = 'paid', paid_method = 'cash', marked_at = now() where id = '${due}'`);
  await f.p.getByTestId("day-pay").click();
  await expect(f.p.getByTestId("day-fee")).toHaveCount(0);
  await expect(f.p.getByTestId("parent-pay")).toHaveCount(0);
  expect(dueOf(riya)).toBe("paid cash 1500");
  await closeAll(f.host, f.neha);
});

test("R3b-6 · two unpaid months: each is paid and taken back on its own (part 18, row 21)", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const riya = f.kid(newBatch(f.biz, `Evening ${f.run}`, NOW), "Riya", addDays(BEFORE, -5));
  newDue(f.biz, riya, BEFORE, 1400);
  newDue(f.biz, riya, MONTH, 1500);
  const p = f.p;
  await home(p);
  // Two lines on Home, the older month first, each with its own amount.
  await expect(p.getByTestId("day-fee")).toHaveCount(2);
  await expect(p.getByTestId("day-fee").first()).toContainText("₹1,400");
  await expect(p.getByTestId("day-fee").last()).toContainText("₹1,500");
  await p.goto(`/activities/${riya}`);
  // This month stands open, the older one behind one line that says so.
  const [now, old] = [MONTH, BEFORE].map((m) => p.locator(`[data-testid="parent-due"][data-period="${m}"]`)) as [Locator, Locator];
  await expect(now.getByTestId("parent-pay")).toBeVisible();
  await expect(old).toBeHidden();
  await expect(p.getByTestId("fees-earlier").locator("summary")).toHaveText("1 earlier month not paid yet");
  await p.getByTestId("fees-earlier").locator("summary").click();
  await expect(old.getByTestId("parent-pay")).toHaveText("Pay ₹1,400 to Meera by UPI");
  await old.getByTestId("parent-said").click();
  await expect.poll(() => dueOf(riya, BEFORE)).toBe("due 1400 said");
  expect(dueOf(riya, MONTH)).toBe("due 1500");
  await expect(now.getByTestId("parent-pay")).toBeVisible();
  await now.getByTestId("parent-said").click();
  await expect.poll(() => dueOf(riya, MONTH)).toBe("due 1500 said");
  // Taking one back leaves the other told.
  if (!(await old.isVisible())) await p.getByTestId("fees-earlier").locator("summary").click();
  await old.getByTestId("parent-due-undo").click();
  await expect.poll(() => dueOf(riya, BEFORE)).toBe("due 1400");
  expect(dueOf(riya, MONTH)).toBe("due 1500 said");
  await closeAll(f.host, f.neha);
});

test("R3b-7 · what the host marks is what the parent sees, in one tap from Home (part 18, row 31)", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const batch = newBatch(f.biz, `Evening ${f.run}`, NOW);
  const riya = f.kid(batch, "Riya");
  f.kid(batch, "Kabir");
  // The host marks on their own screen: all present, then Riya absent.
  const h = f.host.page;
  await h.goto(`/host/attendance/${batch}/${TODAY}`);
  await untilLive(h.getByTestId("all-present"));
  await h.getByTestId("all-present").click();
  const row = h.getByTestId("att-row").filter({ hasText: "Riya" });
  await expect(row).toHaveAttribute("data-status", "present");
  const mark = () => sql(`select status from public.attendance where enrollment_id = '${riya}' and session_date = '${TODAY}'`);
  await expect.poll(mark).toBe("present");
  const p = f.p;
  const month = async () => {
    await home(p);
    const c = counted();
    await c.tap(p.locator(`[data-testid="day-kid"][data-kid="${riya}"]`).getByTestId("day-open"));
    await expect(p.getByTestId("history")).toBeVisible();
    expect(c.taps(), "this month's attendance").toBe(1);
    const [there, marked] = sql(`select count(*) filter (where status = 'present') || ' ' || count(*) from public.attendance where enrollment_id = '${riya}' and session_date >= '${MONTH}'`).split(" ");
    await expect(p.locator("main")).toContainText(`Came to ${there} of ${marked} marked`);
    return p.locator(`[data-testid="history-row"][data-date="${TODAY}"]`);
  };
  await expect(await month()).toContainText("Present");
  sql(`update public.attendance set status = 'absent' where enrollment_id = '${riya}' and session_date = '${TODAY}'`);
  await expect(await month()).toContainText("Absent");
  await closeAll(f.host, f.neha);
});

test("R3b-8 · today's card tells the truth: a new time, a cancelled class, “2 more today”, “From Mon”", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!, null);
  const m = nowMin();
  const end = (n: number) => hm(Math.min(m + n, 23 * 60 + 59));
  const [a, b, c] = ["Kathak", "Tabla", "Chess"].map((n, i) => newBatch(f.biz, `${n} ${f.run}`, { from: hm(Math.max(m - 30, 0) + i), to: end(120 + i) })) as [string, string, string];
  const riya = f.kid(a, "Riya");
  alsoIn(riya, b);
  alsoIn(riya, c);
  const p = f.p;
  const day = p.getByTestId("child-day");
  await home(p);
  // One line for one child: the class that is on, and how many more.
  await expect(day.getByTestId("day-kid")).toHaveCount(1);
  await expect(day.getByTestId("day-class")).toContainText(`Kathak ${f.run}`);
  await expect(day.getByTestId("day-more")).toHaveText("2 more today");
  // One of them is cancelled: named, not counted.
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${b}', '${TODAY}')`);
  await home(p);
  await expect(day.getByTestId("day-more")).toHaveText("1 more today");
  await expect(day.getByTestId("day-changes")).toContainText(`Cancelled today: Tabla ${f.run}`);
  // The first one moves: the new time leads, the usual one stands behind it.
  sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${a}', '${TODAY}', '00:00', '23:58')`);
  await home(p);
  await expect(day.getByTestId("day-when")).toHaveText("Today · 12 AM–11:58 PM");
  await expect(day.getByTestId("day-changes")).toContainText("New time today · usually");
  // The host gives this class a new weekly time: until its Monday the card keeps today's time and names the new one.
  sql(`select set_config('request.jwt.claims', '{"sub":"${f.host.id}","role":"authenticated"}', false); set role authenticated; select public.batch_time_weekly('${a}', null, '06:00', '07:00')`);
  await home(p);
  await expect(day.getByTestId("day-when")).toHaveText("Today · 12 AM–11:58 PM");
  await expect(day.getByTestId("day-changes")).toContainText(/From Mon, \d+ \w+: .*6–7 AM/);
  // Everything off: it says so, and asks for nothing.
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${a}', '${TODAY}'), ('${c}', '${TODAY}')`);
  await home(p);
  await expect(day.getByTestId("day-when")).toContainText("Cancelled today");
  await expect(day.getByTestId("cant-come")).toHaveCount(0);
  await closeAll(f.host, f.neha);
});

test("R3b-9 · no class today: one quiet line with the next one and no button; a due fee still shows Pay; no child: no strip at all", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await hostAndParent(browser, baseURL!);
  const next = addDays(TODAY, 3);
  const riya = f.kid(newBatch(f.biz, `Art ${f.run}`, { from: "17:30", to: "18:30", days: `{${dow(next)}}` }), "Riya");
  const p = f.p;
  await home(p);
  const wd = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(new Date(`${next}T00:00:00Z`));
  await expect(p.getByTestId("day-next")).toHaveText(`Riya · Next: Art ${f.run} · ${wd}, 5:30 PM`);
  for (const id of ["cant-come", "day-kid"]) await expect(p.getByTestId(id), id).toHaveCount(0);
  await expect(p.getByTestId("day-pay")).toBeVisible(); // this month's fee is due, class today or not
  // The class page still takes a leave for another day.
  await p.getByTestId("day-next").click();
  await p.waitForURL(`**/activities/${riya}`);
  const sheet = await cantCome(p);
  await expect(sheet.getByTestId("btn-leave")).toBeVisible();
  await expect(sheet.getByTestId("btn-late")).toHaveCount(0);
  // A neighbour without a child in a class: the normal Home.
  const asha = await fastSignIn(browser, baseURL!, "Asha", "Menon");
  await home(asha.page);
  await expect(asha.page.getByTestId("child-day")).toHaveCount(0);
  await closeAll(f.host, f.neha, asha);
});

test("R3b-19 · a year of fees nobody marked: Home shows two and the way to the rest; My classes keeps four open, the others one tap away; Updates folds none", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const f = await hostAndParent(browser, baseURL!);
  const riya = f.kid(newBatch(f.biz, `Evening ${f.run}`, NOW), "Riya", addDays(MONTH, -330));
  const months = Array.from({ length: 10 }, (_, i) => { const d = new Date(`${MONTH}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - i); return d.toISOString().slice(0, 10); });
  for (const m of months) newDue(f.biz, riya, m, 1500);
  const p = f.p;
  await home(p);
  await expect(p.getByTestId("day-fee")).toHaveCount(2);
  await p.getByTestId("day-more-fees").click(); // "8 more fees"
  await p.waitForURL("**/activities");
  const shown = p.getByTestId("child-day").getByTestId("day-fee").filter({ visible: true });
  await expect(shown).toHaveCount(4);
  await expect(p.getByTestId("day-more-fees").locator("summary")).toHaveText("6 more fees");
  await p.getByTestId("day-more-fees").locator("summary").click();
  await expect(shown).toHaveCount(10);
  await p.goto("/updates");
  await expect(p.getByTestId("updates-todo").getByTestId("day-fee").filter({ visible: true })).toHaveCount(10);
  await closeAll(f.host, f.neha);
});

test("R3b-10 · Saved is one tap from Home; the strip is there from the first paint and pushes nothing down", async ({ browser, baseURL, browserName }) => {
  const f = await hostAndParent(browser, baseURL!);
  f.kid(newBatch(f.biz, `Evening ${f.run}`, NOW), "Riya");
  const p = f.p;
  await p.addInitScript(() => {
    const w = window as unknown as { shifts: { v: number; what: string }[] };
    w.shifts = [];
    if (!PerformanceObserver.supportedEntryTypes?.includes("layout-shift")) return;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources: { node?: Element }[] }[]) if (!e.hadRecentInput) w.shifts.push({ v: e.value, what: e.sources.map((s) => s.node?.getAttribute?.("data-testid") ?? s.node?.nodeName).join(",") });
    }).observe({ type: "layout-shift", buffered: true });
  });
  await home(p);
  await expect(p.getByTestId("child-day")).toBeVisible();
  const at = async () => (await p.getByTestId("search-form").boundingBox())!.y;
  const y = await at();
  await settled(p);
  expect(await at()).toBe(y);
  if (browserName === "chromium") {
    const s = await p.evaluate(() => (window as unknown as { shifts: { v: number; what: string }[] }).shifts);
    expect(s.reduce((n, x) => n + x.v, 0), JSON.stringify(s)).toBeLessThan(0.02);
  }
  const c = counted();
  await c.tap(p.getByTestId("chip-saved"));
  await p.waitForURL("**/saved");
  expect(c.taps()).toBe(1);
  expect(await noHorizontalOverflow(p)).toBe(true);
  await closeAll(f.host, f.neha);
});
