import { execFileSync } from "node:child_process";
import ExcelJS from "exceljs";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, randomMobile, untilLive } from "./helpers";
import { crossedMidnightCheck, notNearIstMidnight } from "./phone-helpers";
import { fastSignIn } from "./fast-signin";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S7 · Fees + UPI + ledger — against the LOCAL Supabase.
 * Today → Fees: this month's dues with the discount shown · UPI ID (bad one refused, ₹1 self-test link) · parent:
 * Pay by UPI deep link (host's own UPI ID, amount, note) → I've paid → host sees it first → confirms → Collected ·
 * WhatsApp reminder · cash · undo · fee by days a week changes an unpaid due · Excel · month switcher.
 * S7c: Copy on the host's UPI card · parent sees the UPI ID + Copy UPI ID under Pay · a waived month exports ₹0 and
 * shows ₹0 to the parent · a second class page: both on Fees with headings, totals summed, one Excel with a Page column.
 * Rules, cycles, RLS: pgTAP s7_fees, s7c_fees_all_pages.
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
const iso = (d: Date) => d.toISOString().slice(0, 10);
const TODAY = iso(new Date(Date.now() + 330 * 60_000));
const MONTH = TODAY.slice(0, 7);
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
const PAGE = `Priya's Kathak ${RUN}`;
const BATCH = `Kathak ${RUN}`;
let businessId = "";
let batchId = "";
let aarav = "";
let binaPhone = "";
/** The downloaded workbook's rows from row 2 (headings) down, as plain values. */
async function sheet(path: string): Promise<(string | number)[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path);
  const out: (string | number)[][] = [];
  wb.worksheets[0]!.eachRow((row, n) => {
    if (n >= 2) out.push((row.values as (string | number)[]).slice(1));
  });
  return out;
}
const due = (e: string, col: string) => sql(`select coalesce(${col}::text, '-') from public.due where enrollment_id = '${e}' and period = '${MONTH}-01'`);

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, last, asHost);
}

test.describe("S7 · Fees + UPI + ledger", { tag: "@critical" }, () => {
  test("setup: a class page, a monthly ₹1,500 batch, Aarav (parent linked, 10% sibling) and Bina", { tag: "@smoke" }, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    await notNearIstMidnight(20); // S-INFRA: "today" / "this month" must not change half-way through this file
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    parent = await person(browser, baseURL!, "Neha", "Gupta", false);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', '${PAGE.replace(/'/g, "''")}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week, in the clubhouse.') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', '${BATCH}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    binaPhone = randomMobile();
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed'),
                  ('${businessId}', '${binaPhone}', 'Ritu', 'Bina', '5-7', null, 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -40)}' from s`);
    aarav = uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = 'Aarav'`));
    sql(`update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = '${aarav}'`);
  });

  test("1 · Today → Fees: the month, ₹0 collected, ₹2,850 not paid yet; Aarav's line shows the discount", { tag: "@smoke" }, async () => {
    const p = host.page;
    await p.goto("/host/today");
    await p.getByTestId("tile-fees").click();
    await p.waitForURL("**/host/fees");
    await expect(p.getByTestId("fees-month-name")).toHaveText(new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${MONTH}-01T00:00:00Z`)));
    await expect(p.getByTestId("fees-received")).toContainText("₹0");
    await expect(p.getByTestId("fees-to-come")).toContainText("₹2,850");
    const a = p.getByTestId("fee-row").filter({ hasText: "Aarav" });
    await expect(a).toContainText("₹1,500 → ₹1,350 · 10% Sibling");
    await expect(p.getByTestId("fees-next")).toHaveAttribute("aria-disabled", "true");
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("2 · UPI ID: a wrong one is refused; priya@okicici saves; the ₹1 test link pays her own ID", async () => {
    const p = host.page;
    await p.getByTestId("upi-open").click();
    await p.getByTestId("upi-input").fill("priya");
    await p.getByTestId("upi-save").click();
    await expect(p.getByTestId("upi-problem")).toContainText("doesn't look like a UPI ID");
    await p.getByTestId("upi-input").fill("priya@okicici");
    await p.getByTestId("upi-save").click();
    await expect(p.getByTestId("upi-id")).toHaveText("priya@okicici");
    await p.getByTestId("upi-open").click();
    await expect(p.getByTestId("upi-test")).toHaveAttribute("href", /^upi:\/\/pay\?pa=priya%40okicici&pn=Test&am=1.00&cu=INR/);
    await p.getByTestId("upi-copy").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Copied" })).toBeVisible();
  });

  test("3 · Parent: Pay ₹1,350 to Priya by UPI (her ID, amount, note) → I've paid → waiting for Priya", async () => {
    const p = parent.page;
    await p.goto(`/activities/${aarav}`);
    const d = p.getByTestId("parent-due");
    await expect(d.getByTestId("parent-due-line")).toHaveText("₹1,500 → ₹1,350 · 10% Sibling");
    const pay = d.getByTestId("parent-pay");
    await expect(pay).toHaveText("Pay ₹1,350 to Priya by UPI");
    const href = (await pay.getAttribute("href"))!;
    expect(href).toMatch(/^upi:\/\/pay\?pa=priya%40okicici&pn=Priya&am=1350.00&cu=INR&tn=/);
    expect(decodeURIComponent(href.split("tn=")[1]!)).toContain("Aarav");
    // S7c: iPhone may open an app she doesn't use, so the ID + Copy UPI ID sit under Pay on every phone.
    await expect(d.getByTestId("parent-upi-id")).toHaveText("priya@okicici");
    await expect(d.getByTestId("parent-upi")).toContainText("pay ₹1,350 in any UPI app");
    const copy = d.getByTestId("parent-copy-upi");
    await expect(copy).toHaveText("Copy UPI ID");
    await expect(copy).toBeVisible();
    expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await copy.click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Copied" })).toBeVisible();
    await d.getByTestId("parent-said").click();
    await expect(d.getByTestId("parent-due-said")).toContainText("Waiting for Priya to confirm");
    await expect.poll(() => due(aarav, "parent_said_at") !== "-").toBe(true);
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("4 · Host: Aarav is first under “Parents say paid” → confirm UPI → ₹1,350 collected", async () => {
    const p = host.page;
    await p.goto("/host/fees");
    const said = p.getByTestId("fees-said").getByTestId("fee-row");
    await expect(said).toHaveCount(1);
    await expect(said).toContainText("Aarav");
    await said.getByTestId("fee-open").click();
    await expect(p.getByTestId("card-said")).toBeVisible();
    await p.getByTestId("card-fee").getByTestId("pay-ask").click();
    await p.getByTestId("card-fee").getByTestId("pay-upi").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Aarav · ₹1,350 paid by UPI" })).toBeVisible();
    await expect.poll(() => due(aarav, "status") + ":" + due(aarav, "paid_method")).toBe("paid:upi");
    await expect(p.getByTestId("fees-received")).toContainText("₹1,350");
    await p.keyboard.press("Escape"); // R2b: the student card stays open after paying
    await p.getByTestId("fees-paid").locator("summary").click();
    await expect(p.getByTestId("fees-paid").getByTestId("fee-status")).toHaveText("Paid · UPI");
  });

  test("5 · Bina: WhatsApp reminder to her parent's number with the amount and UPI ID; cash → ₹0 not paid; undo", async () => {
    const p = host.page;
    await p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Bina" }).getByTestId("fee-open").click();
    const href = (await p.getByTestId("fee-remind-wa").getAttribute("href"))!;
    expect(href).toContain(`91${binaPhone}`);
    const text = decodeURIComponent(href.split("text=")[1]!);
    expect(text).toContain("Hello Ritu! A gentle reminder: Bina's");
    expect(text).toContain("₹1,500");
    expect(text).toContain("priya@okicici");
    expect(text).toContain("— Priya");
    await p.getByTestId("card-fee").getByTestId("pay-ask").click();
    await p.getByTestId("card-fee").getByTestId("pay-cash").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Bina · ₹1,500 paid in cash" })).toBeVisible();
    await expect(p.getByTestId("fees-to-come")).toContainText("₹0");
    await expect(p.getByTestId("fees-received")).toContainText("₹2,850");
    await p.keyboard.press("Escape");
    // "Paid" is a closed line at the end; it may still be open from the step before.
    if ((await p.getByTestId("fees-paid").getAttribute("open")) === null) await p.getByTestId("fees-paid").locator("summary").click();
    await p.getByTestId("fees-paid").getByTestId("fee-row").filter({ hasText: "Bina" }).getByTestId("fee-open").click();
    await p.getByTestId("card-fee").getByTestId("pay-back").click();
    await expect(p.getByTestId("fees-to-come")).toContainText("₹1,500");
  });

  test("6 · Parent sees Paid · UPI", async () => {
    const p = parent.page;
    await p.goto(`/activities/${aarav}`);
    await expect(p.getByTestId("parent-due-paid")).toHaveText("Paid · UPI");
    await expect(p.getByTestId("parent-upi")).toHaveCount(0);
  });

  test("7 · Fee by days a week: 7 days ₹1,400 → the batch shows it; Bina's unpaid fee follows, Aarav's paid one doesn't", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/edit`);
    await p.getByTestId("fee-plans").click();
    await expect(p.getByTestId("fee-plan-7")).toBeVisible();
    await p.getByTestId("fee-plan-7").fill("1400");
    await p.getByTestId("save-batch").click();
    await p.waitForURL(`**/host/batches/${batchId}`);
    await expect(p.getByTestId("fee-plans-line")).toHaveText("7 days ₹1,400");
    await p.goto("/host/fees");
    await expect(p.getByTestId("fee-row").filter({ hasText: "Bina" })).toContainText("₹1,400");
    await expect(p.getByTestId("fee-row").filter({ hasText: "Aarav" })).toContainText("₹1,350");
  });

  test("8 · Excel download; audit keeps the count only; the month switcher goes back and forward", async () => {
    const p = host.page;
    // S7c bug: a waived ("No fee this month") row exported its stored amount; now Amount = 0, Fee = the usual fee.
    await p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Bina" }).getByTestId("fee-open").click();
    await p.getByTestId("card-fee").getByTestId("pay-waive").click();
    await expect(p.getByTestId("fees-waived").getByTestId("fee-row").filter({ hasText: "Bina" })).toContainText("₹0");
    await p.keyboard.press("Escape");
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("fees-export").click()]);
    expect(download.suggestedFilename()).toBe(`aangan-fees-${MONTH}.xlsx`);
    const rows = await sheet((await download.path())!);
    expect(rows[0]).toEqual(["Batch", "Child", "Parent", "Phone", "Fee", "Amount (₹)", "Status"]);
    const bina = rows.find((r) => r[1] === "Bina")!;
    expect(bina[4]).toBe("₹1,400");
    expect(bina[5]).toBe(0);
    expect(rows.find((r) => r[1] === "Aarav")![5]).toBe(1350);
    expect(sql(`select n from public.audit_log where action = 'fees.exported' and target = 'business:${businessId}' order by id desc limit 1`)).toBe("2");
    await p.getByTestId("fees-prev").click();
    await expect(p).toHaveURL(/\/host\/fees\?m=\d{4}-\d{2}$/);
    await expect(p.getByTestId("fees-next")).not.toHaveAttribute("aria-disabled", "true");
    await p.getByTestId("fees-next").click();
    await expect(p.getByTestId("fees-next")).toHaveAttribute("aria-disabled", "true");
  });

  test("9 · Parent: a waived month shows ₹0, the usual fee in the small line, and No fee this month", async () => {
    sql(`update public.due set status = 'waived', paid_method = null where enrollment_id = '${aarav}' and period = '${MONTH}-01'`);
    const p = parent.page;
    await p.goto(`/activities/${aarav}`);
    const d = p.getByTestId("parent-due").filter({ has: p.getByTestId("parent-due-waived") });
    await expect(d).toContainText("₹0");
    await expect(d.getByTestId("parent-due-line")).toHaveText("₹1,500 → ₹1,350 · 10% Sibling");
    await expect(d.getByTestId("parent-due-waived")).toHaveText("No fee this month.");
    await expect(d.getByTestId("parent-pay")).toHaveCount(0);
    await expect(d.getByTestId("parent-upi")).toHaveCount(0);
  });

  test("10 · A second class page: Fees shows both with headings and summed totals; one Excel with a Page column", async () => {
    const PAGE2 = `Art Corner ${RUN}`;
    const second = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'art_craft', '${PAGE2}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Drawing and craft for children, every week.') returning id`),
    );
    const b2 = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${second}', 'Art ${RUN}', '{1,2,3,4,5,6,7}', '10:00', '11:00', '5-7', 10, 800, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
           values ('${second}', '${randomMobile()}', 'Asha', 'Chirag', '5-7', 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${b2}', s.id, '${addDays(TODAY, -40)}' from s`);
    const p = host.page;
    await p.goto("/host/fees");
    // R2b: one list with a chip per page; each page's own group and its own UPI line stand in it.
    const groups = p.getByTestId("upi-line");
    const due2 = p.locator(`[data-testid="fees-due"][data-page="${second}"]`);
    await expect(groups).toHaveCount(2);
    await expect(p.getByTestId("page-chip")).toHaveText(["All", PAGE, PAGE2]);
    await expect(due2).toContainText(PAGE2);
    // Page 1: Aarav waived (₹0), Bina waived (₹0) → nothing collected, nothing pending; page 2: Chirag ₹800 pending.
    await expect(p.getByTestId("fees-to-come")).toContainText("₹800");
    await expect(due2.getByTestId("fee-row").filter({ hasText: "Chirag" })).toContainText("₹800");
    await expect(groups.nth(0).getByTestId("upi-id")).toHaveText("priya@okicici");
    // The second page has no UPI ID yet: its own card asks for one, and saves it to that page only.
    // On WebKit a tap or text before the screen has started up is lost (same class as the S3a flat box): wait until
    // the Save button is live, and check the value before saving.
    await untilLive(groups.nth(1).getByTestId("upi-open"));
    await groups.nth(1).getByTestId("upi-open").click();
    await p.getByTestId("upi-input").fill("artcorner@okaxis");
    await expect(p.getByTestId("upi-input")).toHaveValue("artcorner@okaxis");
    await p.getByTestId("upi-save").click();
    await expect(groups.nth(1).getByTestId("upi-id")).toHaveText("artcorner@okaxis");
    expect(sql(`select upi_id from public.business where id = '${second}'`)).toBe("artcorner@okaxis");
    expect(sql(`select upi_id from public.business where id = '${businessId}'`)).toBe("priya@okicici");
    // The reminder for Chirag asks for the second page's UPI ID.
    await due2.getByTestId("fee-row").filter({ hasText: "Chirag" }).getByTestId("fee-open").click();
    expect(decodeURIComponent((await p.getByTestId("fee-remind-wa").getAttribute("href"))!.split("text=")[1]!)).toContain("artcorner@okaxis");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.keyboard.press("Escape");
    const before = Number(sql(`select coalesce(sum(hits), 0) from private.rate_hit where bucket = 'fees_export' and key_hash = md5('${host.id}')`));
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("fees-export").click()]);
    const rows = await sheet((await download.path())!);
    expect(rows[0]![0]).toBe("Page");
    expect(rows.find((r) => r[2] === "Chirag")).toEqual(expect.arrayContaining([PAGE2, 800]));
    expect(rows.find((r) => r[2] === "Bina")![0]).toBe(PAGE);
    // One download counts once against the 30-a-day limit, however many pages.
    expect(Number(sql(`select coalesce(sum(hits), 0) from private.rate_hit where bucket = 'fees_export' and key_hash = md5('${host.id}')`))).toBe(before + 1);
  });
});
