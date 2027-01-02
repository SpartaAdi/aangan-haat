import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { cantCome, hasLocalSupabase, noHorizontalOverflow, randomMobile, returning, settled, speedBound } from "./helpers";
import { crossedMidnightCheck, notNearIstMidnight } from "./phone-helpers";
import { fastSignIn } from "./fast-signin";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * S6b · Parent side of attendance — against the LOCAL Supabase. Aditya's §6 list:
 * parent Absent + Sick → host Today → Mark attendance row → All present marks Absent · Sick (reason from parent) ·
 * WhatsApp link with the host's number + text (no reason), no reload · "Seen ✓" after the host opens Today ·
 * cancel → gone from Today, host's mark unchanged · leave 3 days "Covers 3 classes", only on those dates ·
 * Running late hidden after the class ends · real offline "Not sent · Retry" · parent reason on a host absence,
 * never over a host reason · own child only · 90 rows < 1 s · make-up add → label → over-seats question → remove,
 * public seats unchanged · Undo message at the bottom, above both buttons. RLS + rules: pgTAP s6b_parent_attendance.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");

const istNow = () => new Date(Date.now() + 330 * 60_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const isoDow = (date: string) => {
  const js = new Date(`${date}T00:00:00Z`).getUTCDay();
  return js === 0 ? 7 : js;
};
const TODAY = iso(istNow());
const hm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
const nowMin = () => istNow().getUTCHours() * 60 + istNow().getUTCMinutes();

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
let businessId = "";
let code = "";
let batchId = "";
const batchName = `Kathak ${RUN} · every day`;
const others = { Bina: randomMobile(), Chirag: randomMobile() };
const enrol = (child: string) => uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = '${child}'`));
const statusOf = (child: string, date = TODAY) =>
  sql(`select coalesce((select a.status || coalesce(':' || a.absent_reason || ':' || a.reason_by, '') from public.attendance a where a.enrollment_id = '${enrol(child)}' and a.session_date = '${date}'), 'none')`);
const sheetUrl = (date = TODAY) => `/host/attendance/${batchId}/${date}`;
const parentUrl = (child: string) => `/activities/${enrol(child)}`;

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, last, asHost);
}

test.describe("S6b · Parent side of attendance", { tag: "@critical" }, () => {
  test("setup: a live class running now (3 seats); a parent with Aarav + Diya; Bina; Chirag on another weekday only", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(20); // S-INFRA: "today" / "this month" must not change half-way through this file
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    parent = await person(browser, baseURL!, "Neha", "Gupta", false);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', 'Priya''s Kathak ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.', 'Every day · evening') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    const m = Math.max(nowMin() - 10, 0);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', '${batchName}', '{1,2,3,4,5,6,7}', '${hm(m)}', '${hm(Math.min(m + 60, 23 * 60 + 59))}', '5-7', 3, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed'),
                  ('${businessId}', '${parent.mobile}', 'Neha', 'Diya', '5-7', '${parent.id}', 'parent_confirmed'),
                  ('${businessId}', '${others.Bina}', 'Ritu Kapoor', 'Bina', '5-7', null, 'host_only'),
                  ('${businessId}', '${others.Chirag}', 'Sunita Rao', 'Chirag', '5-7', null, 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -100)}' from s`);
    // Chirag comes only on another weekday → not on today's list (the make-up candidate).
    sql(`update public.enrollment_days set days = '{${(isoDow(TODAY) % 7) + 1}}' where enrollment_id = '${enrol("Chirag")}'`);
    // Aarav's last 89 days, marked by the host: present, but absent 2 days ago (no reason) and 3 days ago (host: Travel).
    sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, absent_reason, reason_by, marked_by)
         select '${batchId}', e.id, e.student_id, d::date,
                case when d::date in ('${addDays(TODAY, -2)}', '${addDays(TODAY, -3)}') then 'absent' else 'present' end,
                case when d::date = '${addDays(TODAY, -3)}' then 'travel' end,
                case when d::date = '${addDays(TODAY, -3)}' then 'host' end,
                '${host.id}'
           from public.enrollment e, generate_series('${addDays(TODAY, -89)}'::date, '${addDays(TODAY, -1)}'::date, interval '1 day') d
          where e.id = '${enrol("Aarav")}'`);
  });

  test("1 · My classes → the class opens; Running late, Absent today and On leave are offered", async () => {
    const p = parent.page;
    await p.goto("/activities");
    await expect(p.getByTestId("open-class")).toHaveCount(2); // one card per child
    await p.goto(parentUrl("Aarav"));
    await expect(p.getByTestId("class-name")).toHaveText(batchName);
    await expect(p.getByTestId("class-child")).toHaveText("For Aarav");
    const sheet = await cantCome(p); // R3b: the three answers stand in one sheet, "Can't come?"
    for (const k of ["btn-late", "btn-absent", "btn-leave"]) await expect(sheet.getByTestId(k)).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("2 · Absent today + Sick → “Sent to Priya”; WhatsApp link has Priya's number and text (no reason), no reload", async () => {
    const p = parent.page;
    await p.getByTestId("btn-absent").click();
    // R3b: the sheet itself says it, with why and WhatsApp; the page behind lists the note.
    const n = p.locator('[data-testid="note-sent"][data-kind="absent"]');
    await expect(n.getByTestId("notice-status")).toHaveText("Sent to Priya");
    const listed = p.locator('[data-testid="my-notice"][data-kind="absent"]');
    await expect(listed).toHaveCount(1);
    await expect(listed.getByTestId("notice-status")).toHaveText("Sent to Priya");
    await expect(p.getByTestId("btn-absent")).toHaveCount(0);
    await n.getByTestId("notice-reason-sick").click();
    await expect.poll(() => sql(`select kind || ':' || coalesce(reason, '-') from public.attendance_notice where enrollment_id = '${enrol("Aarav")}' and cancelled_at is null`)).toBe("absent:sick");
    const href = (await n.getByTestId("also-wa").getAttribute("href"))!;
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe(`https://wa.me/91${host.mobile}`);
    expect(url.searchParams.get("text")).toBe(`Namaste Priya, Aarav won't come to ${batchName} today. — Neha`);
    await parent.context.route("https://wa.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "WhatsApp" }));
    await p.evaluate(() => ((window as unknown as { __stay: number }).__stay = 1));
    const [chat] = await Promise.all([parent.context.waitForEvent("page"), n.getByTestId("also-wa").click()]);
    expect(chat.url()).toContain(`wa.me/91${host.mobile}`);
    await chat.close();
    expect(await p.evaluate(() => (window as unknown as { __stay?: number }).__stay)).toBe(1);
    // Sending Absent again replaces it (one live notice).
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${enrol("Aarav")}'`)).toBe("1");
  });

  test("3 · host Today: “From parents” → tap → Mark attendance row → All present marks Aarav Absent · Sick (from parent)", async () => {
    const p = host.page;
    await p.goto("/host/today");
    const item = p.getByTestId("parent-notice").filter({ hasText: "Aarav" });
    await expect(item.getByTestId("parent-notice-text")).toHaveText("Aarav · Absent today · Sick");
    await expect.poll(() => sql(`select count(*) from public.attendance_notice where enrollment_id = '${enrol("Aarav")}' and seen_at is not null`)).toBe("1");
    await item.click();
    await p.waitForURL(`**${sheetUrl()}`);
    const aarav = p.getByTestId("att-row").filter({ hasText: "Aarav" });
    await expect(aarav.getByTestId("att-notice")).toHaveText("Parent: absent · Sick");
    await expect(p.getByTestId("att-name")).not.toContainText(["Chirag"]);
    await p.getByTestId("all-present").click();
    await expect(aarav).toHaveAttribute("data-status", "absent");
    await expect(aarav.getByTestId("reason-sick")).toHaveAttribute("aria-pressed", "true");
    await expect(aarav.getByTestId("reason-from-parent")).toBeVisible();
    await expect.poll(() => statusOf("Aarav")).toBe("absent:sick:parent");
    await expect.poll(() => statusOf("Bina")).toBe("present");
    // F4: the last change and its Undo stand in the button bar itself; no message floats over the list.
    const [said, bar] = [(await p.getByTestId("att-said").boundingBox())!, (await p.getByTestId("att-bar").boundingBox())!];
    expect(said.y).toBeGreaterThanOrEqual(bar.y);
    await expect(p.getByRole("button", { name: /^Undo: \d+ marked present$/ })).toBeVisible();
    await expect(p.locator("[data-sonner-toast]")).toHaveCount(0);
  });

  test("4 · parent sees “Seen ✓”; “I'm coming after all” → gone from host Today; host's mark unchanged", async () => {
    const p = parent.page;
    await p.reload();
    const n = p.locator('[data-testid="my-notice"][data-kind="absent"]');
    await expect(n.getByTestId("notice-seen")).toHaveText("Seen ✓");
    await n.getByTestId("notice-cancel").click();
    await expect(n).toHaveCount(0);
    await expect.poll(() => sql(`select count(*) from public.attendance_notice where enrollment_id = '${enrol("Aarav")}' and cancelled_at is null`)).toBe("0");
    await host.page.goto("/host/today");
    await expect(host.page.getByTestId("parent-notice").filter({ hasText: "Aarav" })).toHaveCount(0);
    expect(statusOf("Aarav")).toBe("absent:sick:parent"); // a notice never changes the host's mark
  });

  test("5 · Diya on leave today → +2: “Covers 3 classes”; host sees it today, not on yesterday's sheet", async () => {
    const p = parent.page;
    await p.goto(parentUrl("Diya"));
    await expect(p.getByTestId("class-child")).toHaveText("For Diya");
    await (await cantCome(p)).getByTestId("btn-leave").click();
    await p.getByTestId("leave-from").fill(TODAY);
    await p.getByTestId("leave-to").fill(addDays(TODAY, 2));
    await expect(p.getByTestId("leave-covers")).toHaveText("Covers 3 classes");
    await p.getByTestId("leave-reason-travel").click();
    await p.getByTestId("leave-send").click();
    await expect(p.locator('[data-testid="my-notice"][data-kind="leave"]')).toHaveCount(1);
    expect(sql(`select date_from || ' ' || date_to || ' ' || reason from public.attendance_notice where enrollment_id = '${enrol("Diya")}' and cancelled_at is null`)).toBe(
      `${TODAY} ${addDays(TODAY, 2)} travel`,
    );
    const h = host.page;
    await h.goto(sheetUrl());
    await expect(h.getByTestId("att-row").filter({ hasText: "Diya" }).getByTestId("att-notice")).toHaveText("Parent: on leave · Travel");
    await h.goto(sheetUrl(addDays(TODAY, -1)));
    await expect(h.getByTestId("att-row").filter({ hasText: "Diya" }).getByTestId("att-notice")).toHaveCount(0);
  });

  test("6 · Running late offline → “Not sent · Retry”; back online, Retry sends it", async () => {
    const p = parent.page;
    await p.goto(parentUrl("Aarav"));
    await cantCome(p);
    await parent.context.setOffline(true);
    await p.getByTestId("btn-late").click();
    await expect(p.getByTestId("notice-retry")).toHaveText("Not sent · Retry");
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${enrol("Aarav")}' and kind = 'late'`)).toBe("0");
    await parent.context.setOffline(false);
    await p.getByTestId("notice-retry").click();
    await expect(p.locator('[data-testid="my-notice"][data-kind="late"]')).toHaveCount(1);
    await expect(p.getByTestId("notice-retry")).toHaveCount(0);
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${enrol("Aarav")}' and kind = 'late' and cancelled_at is null`)).toBe("1");
  });

  test("7 · after the class ends (seen on coming back to the app): buttons gone with a line saying why; leave keeps today", async () => {
    test.skip(nowMin() < 3, "just after midnight India time — no earlier class time to move to");
    const before = sql(`select start_time || '|' || end_time from public.batch where id = '${batchId}'`);
    const p = parent.page;
    await p.getByTestId("note-done").click();
    const first = await cantCome(p);
    await expect(first.getByTestId("btn-late")).toHaveCount(0); // late already sent (step 6)
    await expect(p.getByTestId("class-over")).toHaveCount(0);
    await p.keyboard.press("Escape");
    await expect(first).toHaveCount(0);
    const oldTime = (await p.getByTestId("class-days").textContent())!;
    const n = nowMin();
    sql(`update public.batch set start_time = '${hm(Math.max(n - 2, 0))}', end_time = '${hm(n - 1)}' where id = '${batchId}'`);
    // No reload: the parent switches to WhatsApp and back → the screen fetches itself again.
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(p.getByTestId("class-days")).not.toHaveText(oldTime); // the new class time
    const sheet = await cantCome(p);
    await expect(sheet.getByTestId("class-over")).toHaveText("Today's class is over. You can send “Running late” or “Absent today” again on the next class day.");
    await expect(sheet.getByTestId("btn-leave")).toBeVisible();
    await expect(p.getByTestId("btn-late")).toHaveCount(0);
    await expect(p.getByTestId("btn-absent")).toHaveCount(0);
    await expect(p.locator('[data-testid="my-notice"][data-kind="late"]').getByTestId("notice-cancel")).toHaveCount(0); // too late to cancel
    // Diya's leave (today → +2): Cancel leave keeps today, whose class has passed.
    await p.goto(parentUrl("Diya"));
    await p.locator('[data-testid="my-notice"][data-kind="leave"]').getByTestId("notice-cancel").click();
    await expect.poll(() => sql(`select date_to || ':' || (cancelled_at is null) from public.attendance_notice where enrollment_id = '${enrol("Diya")}' and kind = 'leave'`)).toBe(`${TODAY}:true`);
    await p.reload();
    await expect(p.locator('[data-testid="my-notice"][data-kind="leave"]').getByTestId("notice-cancel")).toHaveCount(0); // only today left
    const [s, e] = before.split("|");
    sql(`update public.batch set start_time = '${s}', end_time = '${e}' where id = '${batchId}'`);
  });

  test("8 · 90 days newest first in < 1 s; parent reason on a host absence; a host reason can't be changed", async () => {
    const p = parent.page;
    await p.goto(parentUrl("Aarav"));
    const rows = p.getByTestId("history-row");
    await expect(rows).toHaveCount(90);
    const ms = await p.evaluate(() => performance.now() - (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).responseStart);
    speedBound(ms, 1000, "90 days on screen");
    await expect(rows.first()).toHaveAttribute("data-date", TODAY);
    await expect(rows.nth(1)).toHaveAttribute("data-date", addDays(TODAY, -1));
    await expect(p.getByTestId("month-summary")).toHaveText(/^(Came to \d+ of \d+ marked classes|No classes marked yet)/);
    const hostReason = p.locator(`[data-testid="history-row"][data-date="${addDays(TODAY, -3)}"]`);
    await expect(hostReason.getByTestId("history-word")).toHaveText("Absent · Travel");
    await expect(hostReason.getByTestId("reason-by-host")).toHaveText("Set by Priya");
    await expect(hostReason.getByTestId("row-reason-sick")).toHaveCount(0);
    const mine = p.locator(`[data-testid="history-row"][data-date="${addDays(TODAY, -2)}"]`);
    // R3b: in the first days of a month the day stands under "Older months".
    if (!(await mine.isVisible())) await p.getByTestId("history-older").locator("summary").first().click();
    await mine.getByTestId("row-reason-travel").click();
    await expect.poll(() => statusOf("Aarav", addDays(TODAY, -2))).toBe("absent:travel:parent");
    expect(statusOf("Aarav", addDays(TODAY, -3))).toBe("absent:travel:host");
    // The host sees whose reason it is.
    await host.page.goto(sheetUrl(addDays(TODAY, -2)));
    await expect(host.page.getByTestId("att-row").filter({ hasText: "Aarav" }).getByTestId("reason-from-parent")).toBeVisible();
  });

  test("9 · the parent sees only their own child: no other names, numbers or totals in the page or network", async () => {
    const ctx = parent.context;
    const page = await ctx.newPage();
    const bodies: string[] = [];
    page.on("response", async (r) => {
      try {
        if (/html|json|x-component/.test(r.headers()["content-type"] ?? "")) bodies.push(await r.text());
      } catch {
        // Redirects have no body.
      }
    });
    await page.goto(parentUrl("Aarav"));
    await expect(page.getByTestId("history-row").first()).toBeVisible();
    await settled(page);
    bodies.push(await page.content());
    const all = bodies.join("\n");
    for (const s of ["Bina", "Chirag", "Ritu Kapoor", "Sunita Rao", others.Bina, others.Chirag, "Diya"]) expect(all).not.toContain(s);
    expect(all).not.toMatch(/\d+ present · \d+ absent/);
    await page.close();
  });

  test("10 · make-up: Chirag → “full … (3 of 3). Add anyway?” → Make-up label; public seats unchanged; remove", async ({ browser, baseURL }) => {
    const seats = async () => {
      const ctx = await browser.newContext();
      await returning(ctx, baseURL!);
      const pg = await ctx.newPage();
      await pg.goto(`/p/${code}`);
      const txt = (await pg.getByTestId("public-seats").first().textContent()) ?? "";
      await ctx.close();
      return txt;
    };
    const seatsBefore = await seats();
    const p = host.page;
    await p.goto(sheetUrl());
    await expect(p.getByTestId("att-row")).toHaveCount(3);
    await p.getByTestId("add-makeup").click();
    await p.getByTestId("makeup-list").getByTestId("makeup-pick").filter({ hasText: "Chirag" }).click();
    await expect(p.getByText(new RegExp(`${batchName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} is full on .+ \\(3 of 3\\)\\. Add anyway\\?`))).toBeVisible();
    await p.getByTestId("makeup-anyway").click();
    const chirag = p.getByTestId("att-row").filter({ hasText: "Chirag" });
    await expect(chirag.getByTestId("att-makeup")).toHaveText("Make-up");
    await expect(chirag).toHaveAttribute("data-status", "present");
    await expect.poll(() => sql(`select status || ':' || is_makeup from public.attendance where enrollment_id = '${enrol("Chirag")}' and session_date = '${TODAY}'`)).toBe("present:true");
    expect(await seats()).toBe(seatsBefore);
    // The row cycles like any other.
    await chirag.getByRole("button", { name: /^Chirag\b.*(Present|Absent|Not marked)/ }).click();
    await expect.poll(() => statusOf("Chirag")).toBe("absent");
    await chirag.getByTestId("remove-makeup").click();
    await expect(p.getByTestId("att-row").filter({ hasText: "Chirag" })).toHaveCount(0);
    await expect.poll(() => sql(`select count(*) from public.attendance where enrollment_id = '${enrol("Chirag")}'`)).toBe("0");
    // F4: said in the button bar, with its Undo; no message floats over the list.
    await expect(p.getByTestId("att-said")).toContainText("Make-up removed");
    await expect(p.getByTestId("att-bar").getByRole("button", { name: "Undo: Make-up removed" })).toBeVisible();
    await expect(p.locator("[data-sonner-toast]")).toHaveCount(0);
  });

  test("10b · make-up for the parent's own child on a day the child doesn't come → student sheet and parent see “Make-ups this month: 1”", async () => {
    const day = addDays(TODAY, -1);
    test.skip(day.slice(0, 7) !== TODAY.slice(0, 7), "first of the month — yesterday is last month");
    sql(`update public.enrollment_days set days = '{${isoDow(TODAY)}}' where enrollment_id = '${enrol("Diya")}'`);
    const p = host.page;
    await p.goto(sheetUrl(day));
    await expect(p.getByTestId("att-name")).not.toContainText(["Diya"]);
    await p.getByTestId("add-makeup").click();
    await p.getByTestId("makeup-list").getByTestId("makeup-pick").filter({ hasText: "Diya" }).click();
    const diya = p.getByTestId("att-row").filter({ hasText: "Diya" });
    await expect(diya.getByTestId("att-makeup")).toHaveText("Make-up");
    await expect.poll(() => statusOf("Diya", day)).toBe("present");
    await p.goto(`/host/batches/${batchId}`);
    await p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Diya" }).click();
    await expect(p.getByTestId("makeups-month")).toHaveText("Make-ups this month: 1");
    const q = parent.page;
    await q.goto(parentUrl("Diya"));
    await expect(q.getByTestId("makeups-month")).toHaveText("Make-ups this month: 1");
    await expect(q.locator(`[data-testid="history-row"][data-date="${day}"]`).getByTestId("history-makeup")).toHaveText("Make-up");
  });

  test("13 · someone not linked: My classes doesn't show the child; the class address shows nothing of it", async ({ browser, baseURL }) => {
    const other = await person(browser, baseURL!, "Kavita", "Jain", false);
    await other.page.goto("/activities");
    await expect(other.page.getByTestId("open-class")).toHaveCount(0);
    await other.page.goto(parentUrl("Aarav")); // notFound() (a streamed page keeps HTTP 200; the not-found screen shows)
    await expect(other.page.getByTestId("class-name")).toHaveCount(0);
    await settled(other.page);
    const html = await other.page.content();
    for (const s of ["Aarav", batchName, "Neha"]) expect(html).not.toContain(s);
    await other.context.close();
  });

  test("class times live on the batch: My page's one row for them opens Students; public page has no old When line", async ({ browser, baseURL }) => {
    // R5b (Aditya's yes, 31 Dec 2026): the old note has words no class time can contain. It said "6:30–7:30 PM", and this
    // file's class starts ten minutes before the test: set up at 5:40 or 6:40, the check met the real class time (#435).
    const oldNote = "Weekday evenings after the temple bell";
    sql(`update public.business set timings_note = '${oldNote}', timings = null where id = '${businessId}'`);
    const p = host.page;
    await p.goto("/host");
    const row = p.getByTestId("batches-card");
    await expect(row).toContainText("Batches, times and fees");
    await expect(p.getByTestId("edit-when")).toHaveCount(0);
    await expect(row).toContainText(batchName);
    await expect(p.locator("main")).not.toContainText(oldNote);
    await row.click();
    await p.waitForURL("**/host/students");
    await p.getByTestId("batch-open").click();
    await p.waitForURL(`**/host/batches/${batchId}`);
    await p.getByTestId("batch-more").click(); // F4: three actions on the card, the rest under "More"
    await expect(p.getByRole("link", { name: "Edit batch" })).toBeVisible();
    const ctx = await browser.newContext();
    await returning(ctx, baseURL!);
    const guest = await ctx.newPage();
    await guest.goto(`/p/${code}`);
    await expect(guest.getByTestId("public-seats").first()).toBeVisible();
    await expect(guest.getByTestId("public-when")).toHaveCount(0);
    expect(await guest.content()).not.toContain(oldNote);
    await ctx.close();
  });

  test("a batch name the app made before (“Dance · Mon Tue Wed · 3:30”) is shortened to “Dance” on edit; a typed name is kept", async () => {
    const old = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', 'Dance · Mon Tue Wed · 3:30', '{1,2,3,4,5}', '18:30', '19:00', '5-7', 10, 250, 'monthly') returning id`),
    );
    const p = host.page;
    await p.goto(`/host/batches/${old}/edit`);
    await expect(p.getByTestId("batch-name")).toHaveValue("Dance");
    await expect(p.getByTestId("name-hint")).toHaveText("Days and time are no longer part of the name — they show beside it. Save to keep this.");
    await p.getByTestId("save-batch").click();
    await p.waitForURL(`**/host/batches/${old}`); // Save opens the batch; let it finish before going on
    await expect.poll(() => sql(`select name from public.batch where id = '${old}'`)).toBe("Dance");
    await p.goto(`/host/batches/${batchId}/edit`);
    await expect(p.getByTestId("batch-name")).toHaveValue(batchName); // typed by the host: never changed
    await expect(p.getByTestId("name-hint")).toHaveText("Filled in for you — change it if you like.");
    sql(`update public.batch set active = false, archived_at = now() where id = '${old}'`);
  });

  test("11 · हिंदी: the class screen fits at this width", async ({ baseURL }) => {
    const p = parent.page;
    await parent.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
    await p.goto(parentUrl("Aarav"));
    await expect(p.getByTestId("history-row").first()).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
    await parent.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
  });
});
