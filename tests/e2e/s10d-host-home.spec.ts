import { expect, test, type Page } from "./fixtures";
import { batchAction, hasLocalSupabase, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { pickDay, saveAlone } from "./tell-helpers";
import { addDays, digits, expectFits, istToday, crossedMidnightCheck, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { extraOn } from "./extra-tools";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S10d · host home "two taps" (docs/PHONE-TESTS-MAP.md S10d-1 … 10), against the LOCAL Supabase. Every test waits for
 * the real screen (a testid only the loaded screen has). Rules in the database: pgTAP s10d_advanced, s10d_age_range.
 * Trial Enrol on Today: s10-trials S10-6 (edited in S10d). Bar + keyboard on every task screen: host-bar.spec.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const dow = (date: string) => {
  const js = new Date(`${date}T00:00:00Z`).getUTCDay();
  return js === 0 ? 7 : js;
};
const TODAY_DOW = dow(TODAY);
const OTHER = (TODAY_DOW % 7) + 1;
const pageA = `Meena's Kathak ${RUN}`;
const pageB = `Meena's Chess ${RUN}`;

let host: Person;
let parent: Person;
let pageAId = "";
let pageBId = "";
let kathak = "";
let chess = "";
let eAarav = "";

function enrol(business: string, batch: string, child: string, phone: string, linkTo?: string): string {
  const s = uuid(
    sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band ${linkTo ? ", parent_profile_id, consent_state" : ""})
         values ('${business}', '${phone}', 'Parent ${child}', ${q(child)}, '5-7' ${linkTo ? `, '${linkTo}', 'parent_confirmed'` : ""}) returning id`),
  );
  return uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batch}', '${s}', '${addDays(TODAY, -80)}') returning id`));
}
const rnd = () => `98${Math.floor(1e7 + Math.random() * 9e7)}`;

/** A batch's chip on Students. */
const chip = (p: Page, name: string) => p.getByTestId("batch-chip").filter({ hasText: name });

test.describe("S10d · host home two taps", () => {
  test("setup: a host with 2 class pages (Kathak today, Chess tomorrow), 3 children; the host is also a parent elsewhere", async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
    const page = (name: string, cat: string) =>
      uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
                values ('${host.id}', 'class', '${cat}', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Classes for children, every week.') returning id`));
    pageAId = page(pageA, "dance");
    pageBId = page(pageB, "chess");
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id in ('${pageAId}', '${pageBId}')`);
    kathak = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                       values ('${pageAId}', ${q(`Kathak ${RUN}`)}, '{${TODAY_DOW}}', '23:55', '23:59', '5-7', 10, 1500, 'monthly') returning id`));
    chess = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                      values ('${pageBId}', ${q(`Chess ${RUN}`)}, '{${OTHER}}', '07:00', '08:30', '5-7', 10, 1000, 'monthly') returning id`));
    eAarav = enrol(pageAId, kathak, "Aarav", digits(parent.mobile), parent.id);
    enrol(pageAId, kathak, "Diya", rnd());
    const eKabir = enrol(pageAId, kathak, "Kabir", rnd());
    sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to)
         select '${pageAId}', '${kathak}', e.id, e.student_id, 'absent', '${TODAY}', '${TODAY}' from public.enrollment e where e.id = '${eKabir}'`);
    // Aarav's history, on class days (the parent's list shows class days): a week ago, and 7 weeks ago (always an earlier month than 14 days back).
    for (const d of [addDays(TODAY, -7), addDays(TODAY, -49)]) {
      sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
           select '${kathak}', e.id, e.student_id, '${d}', 'present' from public.enrollment e where e.id = '${eAarav}'`);
    }
    // The host is also a parent: her son in another host's class (a third person's, so Neha stays a parent only).
    const artHost = await fastSignIn(browser, baseURL!, "Ravi", "Menon");
    await artHost.context.close();
    const other = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id) values ('${artHost.id}', 'class', 'art_craft', ${q(`Art ${RUN}`)}, 'tower', (select id from public.tower where code = 'A1')) returning id`));
    sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
         values ('${other}', '${digits(host.mobile)}', 'Meena', 'Ishaan', '5-7', '${host.id}', 'parent_confirmed')`);
  });

  test("S10d-1 · Students (R2a: was “Your classes” on Today): every page's batches with page name; batch and Edit in 1 tap; Today still 3 tiles", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await p.getByTestId("host-tab-people").click(); // tap 1: Students, all pages together
    await p.waitForURL("**/host/students");
    await expect(p.getByTestId("batch-chip")).toHaveCount(3); // All + the two batches
    await untilLive(p.getByTestId("batch-chip").first());
    await chip(p, `Chess ${RUN}`).click(); // tap 2
    const card = p.getByTestId("batch-card");
    await expect(card).toHaveAttribute("data-batch", chess);
    await expect(card).toContainText("7–8:30 AM");
    await expect(card).toContainText(pageB);
    // The Chess batch's own screen, though Kathak's page was in use.
    await card.getByTestId("batch-open").click();
    await p.waitForURL(`**/host/batches/${chess}`);
    await p.getByTestId("batch-more").click();
    await expect(p.getByTestId("extra-class-link")).toBeVisible();
    await p.goto(`/host/students?b=${kathak}`);
    await batchAction(p.getByTestId("batch-card"), "edit-batch-link");
    await p.waitForURL(`**/host/batches/${kathak}/edit`);
    await expect(p.getByTestId("save-batch")).toBeVisible();
  });

  test("S10d-2 · Extra class from a batch card: 60 days ahead saves; 61 is refused", async () => {
    const p = host.page;
    await p.goto(`/host/students?b=${chess}`);
    await batchAction(p.getByTestId("batch-card"), "extra-class-link");
    await p.waitForURL((u) => u.pathname === "/host/today/extra" && u.searchParams.get("batch") === chess);
    const later = p.getByTestId("day-other");
    await expect(later).toHaveAttribute("max", addDays(TODAY, 60));
    await pickDay(p, addDays(TODAY, 60));
    await saveAlone(p); // nobody in this batch yet
    expect(sql(`select count(*) from public.batch_extra_session where batch_id = '${chess}' and session_date = '${addDays(TODAY, 60)}'`)).toBe("1");
    await p.goto(`/host/today/extra?batch=${chess}`);
    await untilLive(later);
    await later.evaluate((el, v) => ((el as HTMLInputElement).max = v), addDays(TODAY, 61));
    await later.fill(addDays(TODAY, 61));
    await p.getByTestId("msg-send").click();
    await expect(p.getByTestId("msg-problem")).toHaveText("Pick a date from today up to 60 days ahead.");
    expect(sql(`select count(*) from public.batch_extra_session where batch_id = '${chess}' and session_date = '${addDays(TODAY, 61)}'`)).toBe("0");
  });

  test("S10d-3 · Message has Extra class too; the batch screen links to it", async () => {
    const p = host.page;
    await p.goto("/host/message");
    await p.getByTestId("msg-kind-extra").click();
    await p.waitForURL((u) => u.pathname === "/host/today/extra");
    // Kathak is on the host's other page: go the way a host does (Students › the batch).
    await p.goto(`/host/students?b=${kathak}`);
    await p.getByTestId("batch-open").click();
    await p.waitForURL((u) => u.pathname === `/host/batches/${kathak}`);
    await expect(p.getByTestId("extra-class-link")).toHaveAttribute("href", `/host/today/extra?batch=${kathak}&from=batch`);
  });

  test("S10d-4 · the bar stays on Mark attendance and steps aside while typing (Add students)", async () => {
    const p = host.page;
    await p.goto(`/host/attendance/${kathak}/${TODAY}`);
    await expect(p.getByTestId("att-list")).toBeVisible();
    await expect(p.getByTestId("host-nav")).toBeVisible();
    await p.goto(`/host/batches/${kathak}/add`);
    await untilLive(p.getByTestId("host-nav"));
    const field = p.locator("main textarea, main input[type=text], main input:not([type])").first();
    await untilLive(field);
    await field.focus();
    await expect(p.getByTestId("host-nav")).toBeHidden();
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(p.getByTestId("host-nav")).toBeVisible();
  });

  // R1 (PLAN.md §6): the pill names the other side and goes there in one tap; before, it opened the switch in Profile.
  test("S10d-5 · Host / Resident pill: names the other side; one tap goes there and is remembered; a parent has none", async () => {
    const p = host.page;
    await p.goto("/host/today");
    const pill = p.getByTestId("mode-pill");
    await expect(pill).toHaveAttribute("data-to", "resident");
    await expect(pill).toHaveText("Resident");
    await pill.click();
    await p.waitForURL((u) => u.pathname === "/");
    await expect.poll(() => sql(`select last_mode from public.profile where id = '${host.id}'`)).toBe("resident");
    await expect(pill).toHaveText("Host");
    await pill.click();
    await p.waitForURL((u) => u.pathname === "/host/today");
    await expect.poll(() => sql(`select last_mode from public.profile where id = '${host.id}'`)).toBe("host");
    // A parent who isn't a host: no pill.
    await parent.page.goto("/activities");
    await expect(parent.page.getByTestId("open-class").or(parent.page.getByTestId("my-classes")).first()).toBeVisible();
    await expect(parent.page.getByTestId("mode-pill")).toHaveCount(0);
  });

  test("S10d-6 · Mark attendance: the child with a parent's note is on top, not marked; “Mark other 2 present”", async () => {
    const p = host.page;
    await p.goto(`/host/attendance/${kathak}/${TODAY}`);
    const rows = p.getByTestId("att-row");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText("Kabir");
    await expect(rows.first()).toHaveAttribute("data-status", "none");
    await expect(p.getByTestId("all-present")).toHaveText("Mark other 2 present");
    await p.getByTestId("all-present").click();
    await expect(rows.filter({ hasText: "Aarav" })).toHaveAttribute("data-status", "present");
    await expect(rows.filter({ hasText: "Kabir" })).toHaveAttribute("data-status", "absent");
  });

  test("S10d-7 · parent's 90 days: by month, the newest days open, the rest of the month and older months one tap away", async () => {
    const pp = parent.page;
    await pp.goto(`/activities/${eAarav}`);
    await expect(pp.getByTestId("history")).toBeVisible();
    const old = addDays(TODAY, -49);
    // Every month before the one 14 days back is folded (each class day is listed, so there can be more than one).
    const oldRow = pp.locator(`[data-testid="history-row"][data-date="${old}"]`);
    const older = pp.getByTestId("history-older").filter({ has: oldRow }); // R3b: older months stand behind one line
    await expect(older).toHaveCount(1);
    await expect(oldRow).toBeHidden();
    await older.locator("summary").click();
    await expect(oldRow).toBeVisible();
    await expect(pp.getByTestId("history-row").first()).toBeVisible();
    const week = pp.locator(`[data-testid="history-row"][data-date="${addDays(TODAY, -7)}"]`);
    if (!(await week.isVisible())) await pp.getByTestId("history-rest").filter({ has: week }).locator("summary").click();
    await expect(week).toBeVisible();
  });

  test("S10d-8 · Extra tools: Off for a new host (no poster, no fee types, no discount); On shows them; Off deletes nothing", async () => {
    const p = host.page;
    await p.goto("/host/more/tools");
    const card = p.getByTestId("tools-list");
    for (const k of ["discounts", "fee_types", "poster"]) await expect(card.getByTestId(`tool-${k}`)).toHaveAttribute("data-on", "false");
    await p.goto("/host");
    await expect(p.getByTestId("share-row")).toBeVisible();
    await expect(p.getByTestId("poster-link")).toHaveCount(0);
    await p.goto("/host/batches/new");
    await expect(p.getByTestId("save-batch")).toBeVisible();
    await expect(p.getByTestId("fee-cycle")).toHaveCount(0);
    await p.goto(`/host/batches/${kathak}`);
    await p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Diya" }).click();
    await p.getByTestId("card-edit").click();
    await expect(p.getByTestId("save-student")).toBeVisible();
    await expect(p.getByTestId("discount-part")).toHaveCount(0);
    // Turn Discounts and Poster on.
    await p.goto("/host/more/tools");
    await untilLive(card.getByTestId("tool-discounts").getByTestId("tool-turn-on"));
    await card.getByTestId("tool-discounts").getByTestId("tool-turn-on").click();
    await expect(card.getByTestId("tool-discounts")).toHaveAttribute("data-on", "true"); // it waits on a student's card: she stays here
    await expect.poll(() => extraOn(host.id, "discounts")).toBe("true");
    await card.getByTestId("tool-poster").getByTestId("tool-turn-on").click();
    await card.getByTestId("tool-poster").getByTestId("tool-first").click(); // F4: she stays on the list; its first step is one tap away
    await p.waitForURL((u) => u.pathname === "/host/poster");
    await expect.poll(() => sql(`select count(*) from public.profile_feature where profile_id = '${host.id}' and enabled`)).toBe("2");
    await p.goto(`/host/batches/${kathak}`);
    await p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Diya" }).click();
    await p.getByTestId("card-edit").click();
    await expect(p.getByTestId("discount-part")).toBeVisible();
    await p.goto("/host");
    await expect(p.getByTestId("poster-link")).toBeVisible();
    // Existing users keep their tools: a per-class batch means fee types are On without any choice saved.
    sql(`update public.batch set fee_cycle = 'per_session' where id = '${chess}'`);
    await p.goto("/host/more/tools");
    await expect(p.getByTestId("tool-fee_types")).toHaveAttribute("data-on", "true");
    // Off never deletes: turning fee types Off keeps the batch's per-class fee.
    await untilLive(p.getByTestId("tool-fee_types").getByRole("switch"));
    await p.getByTestId("tool-fee_types").getByRole("switch").click();
    await expect.poll(() => sql(`select enabled::text from public.profile_feature where profile_id = '${host.id}' and feature = 'fee_types'`)).toBe("false");
    expect(sql(`select fee_cycle from public.batch where id = '${chess}'`)).toBe("per_session");
    sql(`update public.batch set fee_cycle = 'monthly' where id = '${chess}'`);
  });

  test("S10d-9 · age range: Edit batch “Up to 8–10” → saved; Students and the public page say Ages 5–10", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${kathak}/edit`);
    const to = p.getByTestId("age-to");
    await untilLive(to.getByRole("radio", { name: "5–10" }));
    await to.getByRole("radio", { name: "5–10" }).click();
    await p.getByTestId("save-batch").click();
    await expect.poll(() => sql(`select coalesce(age_band_to, '-') from public.batch where id = '${kathak}'`)).toBe("8-10");
    // Save goes back to the batch screen; wait for that before moving on, or the two page loads collide.
    await p.waitForURL((u) => u.pathname === `/host/batches/${kathak}`);
    await p.goto(`/host/students?b=${kathak}`);
    await expect(p.getByTestId("batch-card").getByText(/Ages 5–10/)).toBeVisible();
    const code = sql(`select page_code from public.business where id = '${pageAId}'`);
    await parent.page.goto(`/p/${code}`);
    // R3a: the host's page writes the ages beside the batch's name, "5–10 yrs", as the cards do.
    await expect(parent.page.getByTestId("public-batch").filter({ hasText: "Kathak" }).getByText("5–10 yrs")).toBeVisible();
  });

  test("S10d-10 · Hindi + Bigger text at 320 px: Today, Extra tools, Edit batch, Mark attendance, the parent's class page", async ({ browser, baseURL }, info) => {
    test.setTimeout(150_000);
    const h = await sameUser(browser, baseURL!, host, { width: 320, height: 640, locale: "hi", large: true });
    for (const [url, ready] of [
      ["/host/today", "today-batch"],
      ["/host/students", "students"],
      ["/host/more/tools", "tools-list"],
      [`/host/batches/${kathak}/edit`, "age-to"],
      [`/host/attendance/${kathak}/${TODAY}`, "att-list"],
    ] as const) {
      await h.page.goto(url);
      await expect(h.page.getByTestId(ready)).toBeVisible();
      await expectFits(h.page, info, `S10d-10 hi large 320 ${url}`);
    }
    const pp = await sameUser(browser, baseURL!, parent, { width: 320, height: 640, locale: "hi", large: true });
    await pp.page.goto(`/activities/${eAarav}`);
    await expect(pp.page.getByTestId("history")).toBeVisible();
    await expectFits(pp.page, info, "S10d-10 hi large 320 parent class");
    await h.context.close();
    await pp.context.close();
  });
});
