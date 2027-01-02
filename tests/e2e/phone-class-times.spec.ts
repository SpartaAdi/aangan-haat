import { expect, test } from "./fixtures";
import { batchAction, cantCome, hasLocalSupabase, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { otherTime, pickDay, tellParents } from "./tell-helpers";
import { addDays, istToday, crossedMidnightCheck, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * Phone steps T3–T6, T9, T10 (S6d · Class time changes) that class-times.spec.ts doesn't check in full.
 * Local Supabase. "Today" is the server's India date; T9 moves only the parent's browser clock, within that date.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const PAGE = `Priya's Kathak ${RUN}`;
const BATCH = `Kathak ${RUN}`;
const isoDow = (date: string) => {
  const js = new Date(`${date}T00:00:00Z`).getUTCDay();
  return js === 0 ? 7 : js;
};
/** The app's own "Sun, 13 Dec" (src/lib/attendance/format.ts dayDate, English). */
const dayDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));

let host: Person;
let parent: Person;
let TODAY = "";
let batchId = "";
let enrollmentId = "";

test.describe("Phone steps · class time changes", () => {
  test.beforeAll(async () => {
    await notNearIstMidnight(10);
    TODAY = istToday();
  });

  test("setup: a live class page, one batch every day 5–6 PM, a parent with one child", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await fastSignIn(browser, baseURL!, "Priya", "Sharma", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    const businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week, in the clubhouse.') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', ${q(BATCH)}, '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -10)}' from s`);
    enrollmentId = uuid(sql(`select id from public.enrollment where batch_id = '${batchId}'`));
  });

  test("T3 · Edit batch: a later time on one day, then that day back to the usual time → the batch shows a single time again", async () => {
    const p = host.page;
    const dow = isoDow(addDays(TODAY, 1));
    await p.goto(`/host/batches/${batchId}/edit`);
    await p.getByTestId("split-times").click();
    await p.getByTestId(`day-from-${dow}`).selectOption("18:30");
    await p.getByTestId("save-batch").click();
    await p.waitForURL(`**/host/batches/${batchId}`);
    const header = p.locator("main header").first();
    await expect(header).toContainText("6:30–7:30 PM");

    await p.goto(`/host/batches/${batchId}/edit`);
    if ((await p.getByTestId("day-time-row").count()) === 0) await p.getByTestId("split-times").click();
    // The times stand open at once here: a choice made before the page has started jumps back (R5a, listed in STATE).
    await untilLive(p.getByTestId(`day-from-${dow}`));
    await p.getByTestId(`day-from-${dow}`).selectOption("17:00"); // an earlier start leaves the end alone,
    await p.getByTestId(`day-to-${dow}`).selectOption("18:00"); // so the end goes back by hand too
    await p.getByTestId("save-batch").click();
    await p.waitForURL(`**/host/batches/${batchId}`);
    await expect(header).toContainText("5–6 PM");
    await expect(header).not.toContainText("6:30");
    await p.goto("/host");
    await expect(p.locator("body")).not.toContainText("6:30–7:30 PM");
  });

  test("T4 T5 T6 · Change time for one day: “Usually …” first; the message has the date, new and usual time before the one tap (R2b); after it, WhatsApp with no number; Copy → Copied; Coming up lists it with Remove", async ({ browserName }) => {
    const p = host.page;
    const day = addDays(TODAY, 2);
    await p.goto(`/host/batches/${batchId}`);
    await batchAction(p, "change-time-link");
    await p.waitForURL(`**/host/batches/${batchId}/time`);
    await pickDay(p, day);
    await expect(p.getByTestId("time-usual")).toHaveText("Usually 5–6 PM"); // T4: before saving
    await otherTime(p, "19:00");

    // T4: the text has the date, the new time and the usual time.
    const expected = `Hello! ${BATCH} on ${dayDate(day)} will be at 7–8 PM (usually 5–6 PM). See you then! — ${PAGE}`;
    await expect(p.getByTestId("msg-ready")).toHaveText(expected);
    await tellParents(p);
    await expect(p.getByTestId("msg-body")).toHaveText(expected);
    await expect(p.getByTestId("msg-sent-app")).toBeVisible();

    // T5: Share to WhatsApp has no number, the message ready. (The WhatsApp app opening stays on the Android day.)
    const href = (await p.getByTestId("msg-share-wa").getAttribute("href"))!;
    expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(new URL(href).searchParams.get("text")).toBe(expected);
    if (browserName === "chromium") await host.context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.getByTestId("msg-share-copy").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Copied" })).toBeVisible();
    // Playwright WebKit can't grant clipboard reads; there the "Copied" message is the check.
    if (browserName === "chromium") expect(await p.evaluate(() => navigator.clipboard.readText())).toBe(expected);

    await p.goto(`/host/batches/${batchId}/time`);
    // T6: Coming up lists that date with the new time and a Remove button.
    const item = p.getByTestId("time-item").filter({ hasText: dayDate(day) });
    await expect(item).toHaveCount(1);
    await expect(item).toContainText("7–8 PM");
    await expect(item.getByTestId("time-remove")).toBeVisible();
    await expect(item.getByTestId("time-remove")).toHaveText("Remove");
  });

  test("T9 · today's class moved later: Running late / Absent today stay open after the usual end, until the new end", async ({ browser, baseURL }) => {
    // Today 5–6 PM moved to 6–7 PM (the host's own screen for this: class-times › 3).
    sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time, created_by)
         values ('${batchId}', '${TODAY}', '18:00', '19:00', '${host.id}')`);
    const { context, page: p } = await sameUser(browser, baseURL!, parent, { width: 390, locale: "en", large: false });
    try {
      // The parent's phone says 6:30 PM today (India): after the usual end (6 PM), before the new end (7 PM).
      await context.clock.install({ time: new Date(`${TODAY}T18:30:00+05:30`) });
      await p.goto(`/activities/${enrollmentId}`);
      await expect(p.getByTestId("class-time-change").filter({ hasText: "6–7 PM (usually 5–6 PM)" })).toHaveCount(1);
      await cantCome(p); // R3b: the answers stand in the sheet, which follows the clock while it is open
      // The sheet re-reads the clock every 15 s, once it is running: tick until it has (no fixed wait).
      await expect(async () => {
        await context.clock.runFor(31_000);
        await expect(p.getByTestId("btn-late")).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 10_000 });
      await expect(p.getByTestId("btn-absent")).toBeVisible();
      await expect(p.getByTestId("class-over")).toHaveCount(0);

      // 7:01 PM: the new end has passed → both close.
      await context.clock.setSystemTime(new Date(`${TODAY}T19:01:00+05:30`));
      // Same as above: tick until the re-read has run (if the server's real time is 6–7 PM India, the buttons
      // show before the screen's timer starts, so one tick could land before it; CI at 18:21 IST hit that).
      await expect(async () => {
        await context.clock.runFor(31_000);
        await expect(p.getByTestId("btn-late")).toHaveCount(0, { timeout: 500 });
      }).toPass({ timeout: 10_000 });
      await expect(p.getByTestId("btn-absent")).toHaveCount(0);
      await expect(p.getByTestId("class-over")).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("T10 · Remove a change → the message says “back at the usual time”, one tap does both (R2b); the parent's class screen no longer lists it", async () => {
    const day = addDays(TODAY, 2);
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/time`);
    await p.getByTestId("time-item").filter({ hasText: dayDate(day) }).getByTestId("time-remove").click();
    await tellParents(p);
    await expect(p.getByTestId("msg-body")).toHaveText(`Hello! ${BATCH} on ${dayDate(day)} is back at the usual time, 5–6 PM. See you then! — ${PAGE}`);

    const pp = parent.page;
    await pp.goto(`/activities/${enrollmentId}`);
    const changes = pp.getByTestId("class-time-change");
    await expect(changes).toHaveCount(1); // only today's (T9) is left
    await expect(changes).not.toContainText(dayDate(day));
    await expect(changes.first()).toContainText("6–7 PM (usually 5–6 PM)");
  });
});
