import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, randomMobile, returning, settled, speedBound } from "./helpers";
import { crossedMidnightCheck, notNearIstMidnight } from "./phone-helpers";
import { fastSignIn } from "./fast-signin";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * S6a · Today + attendance (host side) — against the LOCAL Supabase. Aditya's §6 list:
 * 8 of 9 present in ≤ 3 taps · undo restores · reason chips save and clear · past date edit · "Mon only" student
 * not listed on a Wednesday (still on an earlier one) · public page per-day seats with no names in page or network ·
 * WhatsApp link with the right number + text and no page reload before it · Fees / Message can't be tapped ·
 * "Not saved · Retry" · 30 students render < 1 s. Retention + RLS: pgTAP s6a_attendance.test.sql.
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

// India dates, computed the same way as the app (never the test machine's timezone).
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
const dMMM = (date: string, locale = "en-IN") => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));

const CHILDREN = ["Aarav", "Bina", "Chirag", "Diya", "Esha", "Farhan", "Gauri", "Harsh", "Isha"];
const PARENTS = ["Neha Gupta", "Ritu", "Sunita", "Kavita", "Meera", "Anjali", "Pooja", "Rekha", "Lata Rao"];

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let businessId = "";
let code = "";
let batchId = "";
let bigBatchId = "";
const phones = CHILDREN.map(() => randomMobile());
const batchName = `Kathak ${RUN} · every day`;
const sheetUrl = () => `/host/attendance/${batchId}/${TODAY}`;
const enrol = (child: string) => uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = '${child}'`));
const statusOf = (child: string, date = TODAY) =>
  sql(`select coalesce((select a.status || coalesce(':' || a.absent_reason, '') from public.attendance a where a.enrollment_id = '${enrol(child)}' and a.session_date = '${date}'), 'none')`);
const present = () => sql(`select count(*) from public.attendance where batch_id = '${batchId}' and session_date = '${TODAY}' and status = 'present'`);

async function newHost(browser: Browser, baseURL: string): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, "Priya", "Sharma", true);
}

/** Adds students straight to a batch (as the database would after a paste), joined 40 days ago. */
function seedStudents(batch: string, rows: { child: string; parent: string; phone: string }[]) {
  const values = rows.map((r) => `('${r.phone}', '${r.parent}', '${r.child}')`).join(",");
  sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
         select '${businessId}', v.p, v.n, v.c, '5-7' from (values ${values}) v(p, n, c) returning id)
       insert into public.enrollment (batch_id, student_id, joined_on) select '${batch}', s.id, '${addDays(TODAY, -40)}' from s`);
}

/** Starts the batch 10 minutes ago (India), so it is "running now". */
function runningTimes(): { start: string; end: string } {
  const n = istNow();
  const m = Math.max(n.getUTCHours() * 60 + n.getUTCMinutes() - 10, 0);
  const e = Math.min(m + 60, 23 * 60 + 59);
  const hm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
  return { start: hm(m), end: hm(e) };
}

test.describe("S6a · Today + attendance", { tag: "@critical" }, () => {
  test("setup: a live class page in host view, a batch every day (10 seats), 9 students", { tag: "@smoke" }, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    await notNearIstMidnight(20); // S-INFRA: "today" / "this month" must not change half-way through this file
    host = await newHost(browser, baseURL!);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', 'Priya''s Kathak ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.', 'Every day · evening') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    const { start, end } = runningTimes();
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', '${batchName}', '{1,2,3,4,5,6,7}', '${start}', '${end}', '5-7', 10, 1500, 'monthly') returning id`),
    );
    seedStudents(batchId, CHILDREN.map((c, i) => ({ child: c, parent: PARENTS[i]!, phone: phones[i]! })));
    expect(sql(`select count(*) from public.enrollment_days d join public.enrollment e on e.id = d.enrollment_id where e.batch_id = '${batchId}'`)).toBe("9");
  });

  test("1 · open the app → Today: 3 tiles; Fees (S7) and Message (S8) are live", { tag: "@smoke" }, async () => {
    const p = host.page;
    await p.goto("/");
    await p.waitForURL("**/host/today");
    await expect(p.getByTestId("tile-attendance")).toHaveText(/Mark attendance/);
    await expect(p.getByTestId("tile-fees")).toHaveAttribute("href", "/host/fees");
    await expect(p.getByTestId("tile-message")).toHaveAttribute("href", "/host/message");
    await expect(p).toHaveURL(/\/host\/today$/);
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await expect(p.getByTestId("host-nav")).toBeVisible();
    // 2 · today's batch, not marked yet.
    await expect(p.getByTestId("today-batch").filter({ hasText: batchName }).getByTestId("today-batch-status")).toHaveText("Not marked");
  });

  test("3–4 · Mark attendance opens on the running batch, today, 9 children → 8 of 9 present in 3 taps", { tag: "@smoke" }, async () => {
    const p = host.page;
    let taps = 0;
    await p.getByTestId("tile-attendance").click();
    taps++;
    await p.waitForURL(`**${sheetUrl()}`);
    await expect(p.getByTestId("batch-switch")).toContainText(batchName);
    await expect(p.getByTestId("date-text")).toContainText("Today");
    await expect(p.getByTestId("att-row")).toHaveCount(9);
    await expect(p.getByTestId("att-name")).toHaveText(CHILDREN); // sorted by name
    await p.getByTestId("all-present").click();
    taps++;
    await p.getByTestId("att-row").filter({ hasText: "Isha" }).getByRole("button", { name: /^Isha\b.*(Present|Absent|Not marked)/ }).click();
    taps++;
    expect(taps).toBeLessThanOrEqual(3);
    await expect(p.getByTestId("att-counter")).toHaveText("8 present · 1 absent · 0 not marked");
    await expect(p.getByTestId("att-row").filter({ hasText: "Isha" })).toHaveAttribute("data-status", "absent");
    await expect(p.getByTestId("att-row").filter({ hasText: "Isha" }).getByTestId("att-word")).toHaveText("Absent");
    await expect.poll(() => statusOf("Isha")).toBe("absent");
    await expect.poll(present).toBe("8");
    expect(sql(`select count(distinct marked_by) || ':' || min(marked_by::text) from public.attendance where batch_id = '${batchId}'`)).toBe(`1:${host.id}`);
  });

  test("5 · Undo in the button bar → that child goes back to present; mark absent again", async () => {
    const p = host.page;
    // Everyone is marked, so the line is the stamp's; the one Undo still names the last change.
    await expect(p.getByTestId("att-said")).toContainText("Everyone is marked");
    await expect(p.getByRole("button", { name: "Undo: Isha · absent" })).toBeVisible();
    await p.getByTestId("att-undo").click();
    await expect(p.getByTestId("att-row").filter({ hasText: "Isha" })).toHaveAttribute("data-status", "present");
    await expect(p.getByTestId("att-counter")).toHaveText("9 present · 0 absent · 0 not marked");
    await expect.poll(() => statusOf("Isha")).toBe("present");
    await p.getByRole("button", { name: /^Isha\b.*(Present|Absent|Not marked)/ }).click();
    await expect.poll(() => statusOf("Isha")).toBe("absent");
  });

  test("Undo after “All present” takes every one of them back to not marked", async () => {
    const p = host.page;
    await p.goto(`/host/attendance/${batchId}/${addDays(TODAY, -2)}`);
    await expect(p.getByTestId("att-counter")).toHaveText("0 present · 0 absent · 9 not marked");
    await p.getByTestId("all-present").click();
    await expect(p.getByTestId("att-counter")).toHaveText("9 present · 0 absent · 0 not marked");
    await expect.poll(() => sql(`select count(*) from public.attendance where batch_id = '${batchId}' and session_date = '${addDays(TODAY, -2)}'`)).toBe("9");
    await expect(p.getByTestId("att-said")).toContainText("Everyone is marked");
    await expect(p.getByRole("button", { name: "Undo: 9 marked present" })).toBeVisible();
    await p.getByTestId("att-undo").click();
    await expect(p.getByTestId("att-counter")).toHaveText("0 present · 0 absent · 9 not marked");
    await expect.poll(() => sql(`select count(*) from public.attendance where batch_id = '${batchId}' and session_date = '${addDays(TODAY, -2)}'`)).toBe("0");
  });

  test("F4 · the last change and its Undo stand in the button bar, on no name; no message floats over the list; the mark stays", async () => {
    const p = host.page;
    const day = addDays(TODAY, -2);
    await p.getByTestId("all-present").click();
    await p.getByTestId("att-row").filter({ hasText: "Isha" }).getByRole("button", { name: /^Isha\b.*(Present|Absent|Not marked)/ }).click();
    const said = p.getByTestId("att-said");
    await expect(said).toContainText("Isha · absent");
    // The line is a part of the pinned bar: inside its box, so it lies on no name. Nothing floats over the list.
    const [box, bar] = [await said.boundingBox(), await p.getByTestId("att-bar").boundingBox()];
    expect(box!.y).toBeGreaterThanOrEqual(bar!.y - 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y + bar!.height + 1);
    await expect(p.locator("[data-sonner-toast]")).toHaveCount(0);
    await expect(p.getByTestId("att-undo")).toBeVisible();
    await expect(p.getByTestId("att-counter")).toHaveText("8 present · 1 absent · 0 not marked");
    await expect.poll(() => statusOf("Isha", day)).toBe("absent");
    // Leave that day as it was: nothing marked.
    sql(`delete from public.attendance where batch_id = '${batchId}' and session_date = '${day}'`);
  });

  test("6 · Sick stays after reopening; tap again → cleared", async () => {
    const p = host.page;
    await p.goto(sheetUrl());
    const isha = p.getByTestId("att-row").filter({ hasText: "Isha" });
    await isha.getByTestId("reason-sick").click();
    await expect.poll(() => statusOf("Isha")).toBe("absent:sick");
    await p.reload();
    await expect(p.getByTestId("att-row").filter({ hasText: "Isha" }).getByTestId("reason-sick")).toHaveAttribute("aria-pressed", "true");
    await p.getByTestId("att-row").filter({ hasText: "Isha" }).getByTestId("reason-sick").click();
    await expect.poll(() => statusOf("Isha")).toBe("absent");
    await expect(p.getByTestId("att-row").filter({ hasText: "Aarav" }).getByTestId("reason-sick")).toHaveCount(0); // present rows: no chips
  });

  test("7 · back on Today → “Marked · 8 of 9”", async () => {
    const p = host.page;
    await p.getByTestId("back").click();
    await p.waitForURL("**/host/today");
    await expect(p.getByTestId("today-batch").filter({ hasText: batchName }).getByTestId("today-batch-status")).toHaveText("Marked · 8 of 9");
  });

  test("8 · a past date: change a mark → kept; the switcher never offers tomorrow", async () => {
    const p = host.page;
    const yesterday = addDays(TODAY, -1);
    await p.goto(sheetUrl());
    await p.getByTestId("date-switch").click();
    const list = p.getByTestId("date-list");
    await expect(list.locator("a[data-date]")).toHaveCount(31);
    await expect(list.locator(`a[data-date="${addDays(TODAY, 1)}"]`)).toHaveCount(0);
    await list.locator(`a[data-date="${yesterday}"]`).click();
    await p.waitForURL(`**/host/attendance/${batchId}/${yesterday}`);
    await p.getByRole("button", { name: /^Bina\b.*(Present|Absent|Not marked)/ }).click(); // first tap on an unmarked row = Absent
    await expect.poll(() => statusOf("Bina", yesterday)).toBe("absent");
    await p.reload();
    await expect(p.getByTestId("att-row").filter({ hasText: "Bina" })).toHaveAttribute("data-status", "absent");
    // A future date in the address bar goes back to today.
    await p.goto(`/host/attendance/${batchId}/${addDays(TODAY, 1)}`);
    await p.waitForURL(`**${sheetUrl()}`);
  });

  test("9–10 · Days → Mon only: “Applies from today”, roster “Mon only”; not listed on a later Wednesday, still on an earlier one", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Aarav" }).click();
    await p.getByTestId("card-edit").click(); // R2b: the name opens the card, Edit the changes
    await expect(p.getByTestId("days-note")).toHaveText("Applies from today. Past attendance doesn't change.");
    for (const d of [2, 3, 4, 5, 6, 7]) await p.getByTestId(`day-${d}`).click();
    await expect(p.getByTestId("day-1")).toHaveAttribute("aria-pressed", "true");
    await p.getByTestId("save-student").click(); // S7d: one Save for the whole student screen
    await expect(p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Aarav" }).getByTestId("days-chip")).toHaveText("Mon only");
    expect(sql(`select days::text || ' ' || effective_from from public.enrollment_days where enrollment_id = '${enrol("Aarav")}' order by effective_from desc limit 1`)).toBe(`{1} ${TODAY}`);
    // Only past dates can be opened, so move "from today" back 6 days: the Wednesday in those 6 days is after the
    // change, the Wednesday a week before is not.
    sql(`update public.enrollment_days set effective_from = '${addDays(TODAY, -6)}' where enrollment_id = '${enrol("Aarav")}' and effective_from = '${TODAY}'`);
    let wed = TODAY;
    while (isoDow(wed) !== 3) wed = addDays(wed, -1);
    await p.goto(`/host/attendance/${batchId}/${wed}`);
    await expect(p.getByTestId("att-row")).toHaveCount(8);
    await expect(p.getByTestId("att-name")).not.toContainText(["Aarav"]);
    await p.goto(`/host/attendance/${batchId}/${addDays(wed, -7)}`);
    await expect(p.getByTestId("att-row")).toHaveCount(9);
    await expect(p.getByTestId("att-name").first()).toHaveText("Aarav");
  });

  test("11 · 2 more Mon only → logged-out page shows “1 seat left” (Mon = 9), no names or days in page or network", async ({ browser, baseURL }) => {
    // (The Days chips were tested in step 9; here 2 more go "Mon only" from today, straight in the database.)
    for (const c of ["Bina", "Chirag"]) sql(`insert into public.enrollment_days (enrollment_id, days, effective_from) values ('${enrol(c)}', '{1}', '${TODAY}')`);
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const page = await context.newPage();
    const bodies: string[] = [];
    const data: string[] = []; // page + data only (the app's code itself contains words like "sick")
    page.on("response", async (r) => {
      try {
        const type = r.headers()["content-type"] ?? "";
        if (/text|json|javascript|x-component/.test(type)) bodies.push(await r.text());
        if (/html|json|x-component/.test(type)) data.push(await r.text());
      } catch {
        // Redirects have no body.
      }
    });
    await page.goto(`/p/${code}`);
    await expect(page.getByTestId("public-seats").first()).toHaveText("1 seat left");
    await settled(page);
    bodies.push(await page.content());
    data.push(await page.content());
    const all = bodies.join("\n");
    for (const c of CHILDREN) expect(all).not.toContain(c);
    for (const n of PARENTS) expect(all).not.toContain(n);
    for (const m of phones) expect(all).not.toContain(m);
    expect(data.join("\n")).not.toMatch(/Mon only|session_date|absent_reason|enrollment_days|"status":"(present|absent)"/);
    await context.close();
  });

  test("12 · Tell absent parents (1) → one WhatsApp chat, right number and English text, no reload before it; “Opened ✓”", async () => {
    const p = host.page;
    await p.goto(sheetUrl());
    await expect(p.getByTestId("tell-parents")).toHaveText(/Tell absent parents \(1\)/);
    await p.getByTestId("tell-parents").click();
    await p.waitForURL(`**${sheetUrl()}/tell`);
    await expect(p.getByTestId("tell-row")).toHaveCount(1);
    const href = (await p.getByTestId("tell-wa").getAttribute("href"))!;
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe(`https://wa.me/91${phones[8]}`);
    expect(url.searchParams.get("text")).toBe(`Namaste Lata, Isha wasn't at ${batchName} today (${dMMM(TODAY)}). All OK? — Priya`);
    await host.context.route("https://wa.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "WhatsApp" }));
    await p.evaluate(() => ((window as unknown as { __stay: number }).__stay = 1));
    const [chat] = await Promise.all([host.context.waitForEvent("page"), p.getByTestId("tell-wa").click()]);
    expect(chat.url()).toContain(`wa.me/91${phones[8]}`);
    await chat.close();
    expect(await p.evaluate(() => (window as unknown as { __stay?: number }).__stay)).toBe(1); // no reload / navigation
    await expect(p).toHaveURL(new RegExp(`${sheetUrl()}/tell$`));
    await expect(p.getByTestId("tell-opened")).toHaveText("Opened ✓");
    await p.reload();
    await expect(p.getByTestId("tell-opened")).toHaveText("Opened ✓"); // kept on this phone
  });

  test("13 · हिंदी: Today and attendance in Hindi; the WhatsApp message is in Hindi; nothing sideways at this width", async ({ baseURL }) => {
    const p = host.page;
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
    await p.goto("/host/today");
    await expect(p.getByTestId("tile-attendance")).toHaveText(/हाज़िरी लगाएँ/);
    await expect(p.getByTestId("tile-message")).toContainText("मैसेज");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.goto(sheetUrl());
    await expect(p.getByTestId("att-counter")).toHaveText(/^\d+ आए · 1 नहीं आए · 0 बाकी$/); // Mon-only children aren't expected on other days
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.goto(`${sheetUrl()}/tell`);
    const text = new URL((await p.getByTestId("tell-wa").getAttribute("href"))!).searchParams.get("text");
    expect(text).toBe(`नमस्ते Lata जी, Isha आज (${dMMM(TODAY, "hi-IN")}) ${batchName} में नहीं थे। सब ठीक है? — Priya`);
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
  });

  test("14 · a failed save shows “Not saved · Retry” and Retry saves it", async () => {
    const p = host.page;
    await p.goto(sheetUrl());
    await host.context.setOffline(true); // airplane mode (step 14)
    await p.getByRole("button", { name: /^Harsh\b.*(Present|Absent|Not marked)/ }).click();
    const harsh = p.getByTestId("att-row").filter({ hasText: "Harsh" });
    await expect(harsh.getByTestId("att-retry")).toHaveText("Not saved · Retry");
    await expect(harsh).toHaveAttribute("data-status", "absent"); // the tap is still shown, not lost
    expect(statusOf("Harsh")).toBe("present");
    await host.context.setOffline(false);
    await harsh.getByTestId("att-retry").click();
    await expect.poll(() => statusOf("Harsh")).toBe("absent");
    await expect(harsh.getByTestId("att-retry")).toHaveCount(0);
  });

  test("a 30-student batch renders in under 1 s", async () => {
    const p = host.page;
    bigBatchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', 'Big group ${RUN}', '{1,2,3,4,5,6,7}', '06:00', '07:00', '5-7', 40, 1000, 'monthly') returning id`),
    );
    seedStudents(bigBatchId, Array.from({ length: 30 }, (_, i) => ({ child: `Kid${String(i).padStart(2, "0")}`, parent: `Parent ${i}`, phone: randomMobile() })));
    await p.goto(`/host/attendance/${bigBatchId}/${TODAY}`);
    await expect(p.getByTestId("att-row")).toHaveCount(30);
    // From the first byte of the page to 30 rows on screen (the phone's own work).
    const ms = await p.evaluate(() => performance.now() - (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).responseStart);
    speedBound(ms, 1000, "30 rows on screen");
  });
});
