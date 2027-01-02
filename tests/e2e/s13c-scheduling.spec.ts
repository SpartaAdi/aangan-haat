import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { openMessage, otherTime, pickDay, tellParents } from "./tell-helpers";
import { addDays, crossedMidnightCheck, digits, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { extraOn, extraTool } from "./extra-tools";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S13c · Scheduling, run 1: a second class on a day that has one, and a class for chosen students only
 * (docs/PHONE-TESTS.md 106 … 108), against the LOCAL Supabase. The database rules (who sees what, fees, overlaps,
 * clean-up, take-back) are in pgTAP s13c_scheduling; this file is what the host and the parents see and tap.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const js = new Date(`${TODAY}T00:00:00Z`).getUTCDay();
const DOW = js === 0 ? 7 : js;
const batchName = `Kathak ${RUN}`;

let host: Person;
let neha: Person;
let kavita: Person;
let businessId = "";
let batchId = "";
let eAarav = "";
let eKabir = "";
let second = "";
let show = "";

const marks = (table: string, where: string) => sql(`select coalesce(string_agg(s.child_first_name || ':' || a.status, ',' order by s.child_first_name), '') from public.${table} a join public.student s on s.id = a.student_id where ${where}`);
const normalMarks = () => marks("attendance", `a.batch_id = '${batchId}' and a.session_date = '${TODAY}'`);
const slotMarks = (slot: string) => marks("attendance_extra", `a.slot_id = '${slot}'`);
const word = (p: Page, child: string) => p.getByTestId("att-row").filter({ hasText: child }).getByTestId("att-word");
/** Whose parents the host's newest message went to. */
const toldBy = () =>
  sql(`select string_agg(s.child_first_name, ',' order by s.child_first_name) from public.host_message_to t join public.enrollment e on e.id = t.enrollment_id join public.student s on s.id = e.student_id
       where t.message_id = (select id from public.host_message where business_id = '${businessId}' order by created_at desc limit 1)`);
const slotUrl = (slot: string) => `/host/attendance/${batchId}/${TODAY}/class/${slot}`;

function enrol(child: string, parent: Person): string {
  const s = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
                      values ('${businessId}', '${digits(parent.mobile)}', 'Parent ${child}', ${q(child)}, '5-7', '${parent.id}', 'parent_confirmed') returning id`));
  return uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batchId}', '${s}', '${addDays(TODAY, -40)}') returning id`));
}

test.describe("S13c · Scheduling", () => {
  test("setup: a live class that runs today at 5 PM, two children of two parents", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    kavita = await fastSignIn(browser, baseURL!, "Kavita", "Rao");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
    businessId = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
                           values ('${host.id}', 'class', 'dance', ${q(`Meena's Kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.',
                                   'Every week · evening') returning id`));
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    batchId = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                        values ('${businessId}', ${q(batchName)}, '{${DOW}}', '17:00', '18:00', '5-7', 10, 250, 'per_session') returning id`));
    eAarav = enrol("Aarav", neha);
    eKabir = enrol("Kabir", kavita);
  });

  test("S13c-1 · Second class is Off by default: Extra class has no choice and today isn't offered; On is one tap on Extra tools", { tag: "@critical" }, async () => {
    const p = host.page;
    await p.goto("/host/today/extra");
    await expect(p.getByTestId("extra-batch-name")).toHaveText(batchName);
    await expect(p.getByTestId("extra-who")).toHaveCount(0);
    await expect(p.getByTestId("extra-people")).toHaveCount(0);
    for (const v of await p.getByTestId("day-chip").locator("input").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))) expect(v).not.toBe(TODAY);
    await p.goto("/host/more/tools");
    // R4b: a tool of its own. F4: a switch turns it on and she stays on the list; "Open it now" opens Extra class with the choice.
    const row = p.getByTestId("tool-second_class");
    await expect(row).toHaveAttribute("data-on", "false");
    await untilLive(row.getByTestId("tool-turn-on"));
    await row.getByTestId("tool-turn-on").click();
    await row.getByTestId("tool-first").click();
    await p.waitForURL((u) => u.pathname === "/host/today/extra");
    await expect(p.getByTestId("extra-who")).toBeVisible();
    expect(extraOn(host.id, "second_class")).toBe("true");
    await p.goto("/host/more/tools");
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    await p.goto("/host/more");
    await expect(p.getByTestId("more-tools")).toContainText("2 on"); // + per-class fees, on by itself because this batch charges per class
  });

  test("S13c-2 · a 2nd class today: an overlapping time is refused, a later one is saved and told; Today lists both", { tag: "@critical" }, async () => {
    const p = host.page;
    await p.goto(`/host/today/extra?d=${TODAY}`);
    await expect(p.getByTestId("extra-people")).toHaveCount(0);
    await expect(p.locator("label").filter({ hasText: "2nd class" }).first()).toContainText("Today");
    await untilLive(p.getByTestId("msg-send"));
    await expect(p.getByTestId("time-chip").first()).toHaveText("6–7 PM"); // right after the usual class
    await otherTime(p, "17:30");
    await p.getByTestId("msg-send").click();
    await expect(p.getByText("This time overlaps another class of this batch that day.")).toBeVisible();
    expect(sql(`select count(*) from public.batch_extra_slot where batch_id = '${batchId}'`)).toBe("0");
    await p.getByTestId("time-from").selectOption("18:30");
    await p.getByTestId("time-to").selectOption("19:30");
    await expect(p.getByTestId("msg-send")).toHaveText("Save and tell 2 parents"); // the whole class
    await tellParents(p);
    await expect(p.getByTestId("msg-body")).toHaveText(/Extra class: .*6:30/);
    expect(toldBy()).toBe("Aarav,Kabir");
    second = uuid(sql(`select id from public.batch_extra_slot where batch_id = '${batchId}' and not picked_only`));
    await p.goto("/host/today");
    await expect(p.getByTestId("today-batch")).toHaveCount(2);
    await expect(p.getByTestId("today-slot")).toHaveText("2nd class");
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
  });

  test("S13c-3 · marks in two classes on one day stay separate: Present in one, Absent in the other, Undo and All present touch only their own", { tag: "@critical" }, async () => {
    const p = host.page;
    await p.goto(`/host/attendance/${batchId}/${TODAY}`);
    await untilLive(p.getByTestId("all-present"));
    await p.getByTestId("all-present").click();
    await expect.poll(normalMarks).toBe("Aarav:present,Kabir:present");
    expect(slotMarks(second)).toBe("");
    // The link to the 2nd class, then Absent there.
    await p.getByTestId("att-day-class").click();
    await p.waitForURL((u) => u.pathname === slotUrl(second));
    await expect(p.getByTestId("att-slot")).toHaveText("2nd class");
    await expect(p.getByTestId("add-makeup")).toHaveCount(0);
    await expect(word(p, "Aarav")).not.toHaveText("Present"); // the first class's marks don't show here
    await untilLive(p.getByTestId("all-present"));
    await p.getByTestId("att-row").filter({ hasText: "Aarav" }).getByRole("button").first().click(); // first tap = Absent
    await expect.poll(() => slotMarks(second)).toBe("Aarav:absent");
    expect(normalMarks()).toBe("Aarav:present,Kabir:present");
    await p.getByRole("button", { name: "Undo" }).first().click();
    await expect.poll(() => slotMarks(second)).toBe("");
    expect(normalMarks()).toBe("Aarav:present,Kabir:present");
    // Mark again; then switch back to the first class and change it there.
    await p.getByTestId("att-row").filter({ hasText: "Aarav" }).getByRole("button").first().click();
    await expect.poll(() => slotMarks(second)).toBe("Aarav:absent");
    await p.getByTestId("att-day-class").click();
    await p.waitForURL((u) => u.pathname === `/host/attendance/${batchId}/${TODAY}`);
    await expect(word(p, "Aarav")).toHaveText("Present");
    await untilLive(p.getByTestId("att-row").filter({ hasText: "Kabir" }).getByRole("button").first());
    await p.getByTestId("att-row").filter({ hasText: "Kabir" }).getByRole("button").first().click(); // Present → Absent
    await expect.poll(normalMarks).toBe("Aarav:present,Kabir:absent");
    expect(slotMarks(second)).toBe("Aarav:absent");
  });

  test("S13c-4 · Tell parents from the 2nd class lists only who was absent there, and the message says its time", async () => {
    const p = host.page;
    await p.goto(slotUrl(second));
    await untilLive(p.getByTestId("tell-parents"));
    await p.getByTestId("tell-parents").click();
    await p.waitForURL((u) => u.pathname === `${slotUrl(second)}/tell`);
    await expect(p.getByText("Aarav", { exact: true })).toBeVisible();
    await expect(p.getByText("Kabir", { exact: true })).toHaveCount(0);
    const href = await p.locator('a[href*="wa.me"], a[href*="whatsapp"]').first().getAttribute("href");
    expect(decodeURIComponent(href!)).toContain("6:30");
  });

  test("S13c-5 · a per-class fee counts both marks; the parent sees two lines for today, each with its time", { tag: "@critical" }, async () => {
    // Present in both classes = 2 × ₹250.
    sql(`update public.attendance_extra set status = 'present' where slot_id = '${second}'`);
    const fee = () => sql(`select sessions || ' ' || amount from private.fee_for('${eAarav}', date_trunc('month', date '${TODAY}')::date)`);
    expect(fee()).toBe("2 500");
    const p = neha.page;
    await p.goto(`/activities/${eAarav}`);
    const rows = p.getByTestId("history-row");
    await expect(rows.first()).toContainText("2nd class");
    await expect(rows.first()).toContainText("6:30");
    await expect(rows.nth(1)).toContainText("5–6 PM");
    await expect(p.getByTestId("class-time-change").filter({ hasText: "2nd class" })).toContainText("6:30");
    await p.goto("/updates");
    await expect(p.getByText(/2nd class|6:30/).first()).toBeVisible();
  });

  test("S13c-6 · chosen students: only they are on the list, only their parents see it, and only they are messaged", { tag: "@critical" }, async () => {
    const p = host.page;
    await p.goto(`/host/today/extra?d=${TODAY}`);
    await untilLive(p.getByTestId("msg-send"));
    await p.getByTestId("extra-who").locator("label").filter({ hasText: "Chosen students" }).click();
    await expect(p.getByTestId("extra-people")).toBeVisible();
    await expect(p.getByTestId("msg-person")).toHaveCount(2);
    await expect(p.getByTestId("time-chip").first()).toHaveText("7:30–8:30 PM"); // after the 2nd class
    await otherTime(p, "20:00", "21:00");
    await p.getByTestId("msg-send").click(); // nobody ticked
    await expect(p.getByTestId("msg-problem")).toHaveText("Tick at least one student.");
    await expect(p.getByTestId("extra-people")).toBeVisible(); // the choice is kept
    await expect(p.getByTestId("time-from")).toHaveValue("20:00");
    await p.getByTestId("extra-people").locator("label").filter({ hasText: "Aarav" }).click();
    await expect(p.getByTestId("msg-send")).toHaveText("Save and tell 1 parent");
    await tellParents(p);
    expect(toldBy()).toBe("Aarav");
    show = uuid(sql(`select id from public.batch_extra_slot where batch_id = '${batchId}' and picked_only`));
    await p.goto(slotUrl(show));
    await expect(p.getByTestId("att-slot")).toContainText("Chosen students");
    await expect(p.getByTestId("att-row")).toHaveCount(1);
    await expect(p.getByTestId("att-row")).toContainText("Aarav");
    await neha.page.goto(`/activities/${eAarav}`);
    await expect(neha.page.getByTestId("class-time-change").filter({ hasText: "8–9 PM" })).toHaveCount(1);
    const k = kavita.page;
    for (const url of [`/activities/${eKabir}`, "/activities", "/updates"]) {
      await k.goto(url);
      await settled(k);
      expect(await k.content(), url).not.toContain("8–9 PM");
    }
  });

  test("S13c-7 · Coming up: a marked class can't be removed, an unmarked one can, and only its parents are told", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/time`);
    const items = p.locator('li[data-undo="soff"]');
    await expect(items).toHaveCount(2);
    await items.filter({ hasText: "6:30" }).getByTestId("time-remove").click();
    await p.waitForURL((u) => u.search !== ""); // the screen it leaves has a Save button too
    await untilLive(p.getByTestId("msg-send"));
    await p.getByTestId("msg-send").click();
    await expect(p.getByTestId("msg-problem")).toContainText("Someone is already marked for that day");
    expect(sql(`select count(*) from public.batch_extra_slot where id = '${second}'`)).toBe("1");
    await p.goto(`/host/batches/${batchId}/time`);
    await items.filter({ hasText: "8–9 PM" }).getByTestId("time-remove").click();
    await expect(p.getByTestId("msg-reach")).toHaveText("Only the chosen students' parents hear about it.");
    await expect(p.getByTestId("msg-ready")).toHaveText(/8–9 PM is cancelled/);
    await tellParents(p);
    await expect.poll(() => sql(`select count(*) from public.batch_extra_slot where id = '${show}'`)).toBe("0");
    await expect(p.getByTestId("msg-body")).toHaveText(/8–9 PM is cancelled/);
    expect(toldBy()).toBe("Aarav");
    await p.goto(`/host/batches/${batchId}/time`);
    await expect(items).toHaveCount(1);
  });

  test("S13c-8 · Second class Off again: nothing new can be made, but the saved 2nd class still shows to host and parent", async () => {
    extraTool(host.id, "second_class", false);
    const p = host.page;
    await p.goto("/host/today/extra");
    await expect(p.getByTestId("extra-who")).toHaveCount(0);
    await p.goto("/host/today");
    await expect(p.getByTestId("today-slot")).toHaveText("2nd class");
    await neha.page.goto(`/activities/${eAarav}`);
    await expect(neha.page.getByTestId("history-row").first()).toContainText("2nd class");
    extraTool(host.id, "second_class", true);
  });

  test("S13c-10 · cancelling the usual class keeps the 2nd one on and says so; a holiday removes that day's extra classes and says how many", async () => {
    const p = host.page;
    const [d1, d2] = [addDays(TODAY, 7), addDays(TODAY, 14)];
    for (const d of [d1, d2]) sql(`insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, created_by) values ('${batchId}', '${d}', '18:30', '19:30', '${host.id}')`);
    await p.goto(`/host/message?kind=cancel&batch=${batchId}`);
    await pickDay(p, d1);
    await tellParents(p);
    await expect(p.getByTestId("msg-still")).toHaveText("Class cancelled. The 6:30–7:30 PM class is still on.");
    await expect(p.getByTestId("msg-body")).toHaveText(/the 5–6 PM class is cancelled\. The 6:30–7:30 PM class is still on\./);
    expect(sql(`select count(*) from public.batch_extra_slot where batch_id = '${batchId}' and session_date = '${d1}'`)).toBe("1");
    await openMessage(p, "hol");
    await p.getByTestId("msg-from").fill(d2);
    await p.getByTestId("msg-to-date").fill(d2);
    await tellParents(p);
    await expect(p.getByTestId("msg-holiday-slots")).toHaveText("1 extra class on those days is removed too. Undoing the holiday won't bring them back.");
    expect(sql(`select count(*) from public.batch_extra_slot where batch_id = '${batchId}' and session_date = '${d2}'`)).toBe("0");
    expect(slotMarks(second)).toBe("Aarav:present"); // today's marked class is untouched
  });

  test("S13c-9 · changed screens fit 320 px in Hindi with Bigger text", async ({ browser, baseURL }, info) => {
    test.setTimeout(120_000);
    const h = await sameUser(browser, baseURL!, host, { width: 320, locale: "hi", large: true });
    const n = await sameUser(browser, baseURL!, neha, { width: 320, locale: "hi", large: true });
    for (const [who, url] of [
      [h, "/host/more/tools"],
      [h, `/host/today/extra?d=${TODAY}&w=some`],
      [h, "/host/today"],
      [h, "/host/attendance?pick=1"],
      [h, slotUrl(second)],
      [h, `/host/batches/${batchId}/time`],
      [n, `/activities/${eAarav}`],
    ] as const) {
      await who.page.goto(url);
      await settled(who.page);
      expect(await noHorizontalOverflow(who.page), url).toBe(true);
      await expectFits(who.page, info, url);
    }
  });
});
