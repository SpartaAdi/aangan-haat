import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile } from "./helpers";

/**
 * S7 · Fees + UPI + ledger — against the LOCAL Supabase.
 * Today → Fees: this month's dues with the discount shown · UPI ID (bad one refused, ₹1 self-test link) · parent:
 * Pay by UPI deep link (host's own UPI ID, amount, note) → I've paid → host sees it first → confirms → Collected ·
 * WhatsApp reminder · cash · undo · fee by days a week changes an unpaid due · Excel · month switcher.
 * Rules, cycles, RLS: pgTAP s7_fees.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 26)]).join("");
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
const due = (e: string, col: string) => sql(`select coalesce(${col}::text, '-') from public.due where enrollment_id = '${e}' and period = '${MONTH}-01'`);

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto(asHost ? "/signin/phone?as=host" : "/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, last);
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  await page.waitForLoadState("networkidle");
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  return { context, page, mobile, id };
}

test.describe("S7 · Fees + UPI + ledger", () => {
  test("setup: a class page, a monthly ₹1,500 batch, Aarav (parent linked, 10% sibling) and Bina", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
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

  test("1 · Today → Fees: the month, ₹0 collected, ₹2,850 not paid yet; Aarav's line shows the discount", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await p.getByTestId("tile-fees").click();
    await p.waitForURL("**/host/fees");
    await expect(p.getByTestId("fees-month-name")).toHaveText(new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${MONTH}-01T00:00:00Z`)));
    await expect(p.getByText("Collected").locator("..")).toContainText("₹0");
    await expect(p.getByText("Not paid yet").first().locator("..")).toContainText("₹2,850");
    const a = p.getByTestId("fee-row").filter({ hasText: "Aarav" });
    await expect(a).toContainText("₹1,500 → ₹1,350 · 10% Sibling");
    await expect(p.getByTestId("fees-next")).toHaveAttribute("aria-disabled", "true");
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("2 · UPI ID: a wrong one is refused; priya@okicici saves; the ₹1 test link pays her own ID", async () => {
    const p = host.page;
    await p.getByTestId("upi-input").fill("priya");
    await p.getByTestId("upi-save").click();
    await expect(p.getByTestId("upi-problem")).toContainText("doesn't look like a UPI ID");
    await p.getByTestId("upi-input").fill("priya@okicici");
    await p.getByTestId("upi-save").click();
    await expect(p.getByTestId("upi-id")).toHaveText("priya@okicici");
    await expect(p.getByTestId("upi-test")).toHaveAttribute("href", /^upi:\/\/pay\?pa=priya%40okicici&pn=Test&am=1.00&cu=INR/);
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
    await said.click();
    await expect(p.getByTestId("fee-said")).toBeVisible();
    await p.getByTestId("fee-paid-upi").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Marked paid · ₹1,350" })).toBeVisible();
    await expect.poll(() => due(aarav, "status") + ":" + due(aarav, "paid_method")).toBe("paid:upi");
    await expect(p.getByText("Collected").locator("..")).toContainText("₹1,350");
    await expect(p.getByTestId("fees-paid").getByTestId("fee-status")).toHaveText("Paid · UPI");
  });

  test("5 · Bina: WhatsApp reminder to her parent's number with the amount and UPI ID; cash → ₹0 not paid; undo", async () => {
    const p = host.page;
    await p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Bina" }).click();
    const href = (await p.getByTestId("fee-remind").getAttribute("href"))!;
    expect(href).toContain(`91${binaPhone}`);
    const text = decodeURIComponent(href.split("text=")[1]!);
    expect(text).toContain("Hello Ritu! A gentle reminder: Bina's");
    expect(text).toContain("₹1,500");
    expect(text).toContain("priya@okicici");
    expect(text).toContain("— Priya");
    await p.getByTestId("fee-paid-cash").click();
    await expect(p.getByText("Not paid yet").first().locator("..")).toContainText("₹0");
    await expect(p.getByText("Collected").locator("..")).toContainText("₹2,850");
    await p.getByTestId("fees-paid").getByTestId("fee-row").filter({ hasText: "Bina" }).click();
    await p.getByTestId("fee-undo").click();
    await expect(p.getByText("Not paid yet").first().locator("..")).toContainText("₹1,500");
  });

  test("6 · Parent sees Paid · UPI", async () => {
    const p = parent.page;
    await p.goto(`/activities/${aarav}`);
    await expect(p.getByTestId("parent-due-paid")).toHaveText("Paid · UPI");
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
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("fees-export").click()]);
    expect(download.suggestedFilename()).toBe(`aangan-fees-${MONTH}.xlsx`);
    expect(sql(`select n from public.audit_log where action = 'fees.exported' and target = 'business:${businessId}' order by id desc limit 1`)).toBe("2");
    await p.getByTestId("fees-prev").click();
    await expect(p).toHaveURL(/\/host\/fees\?m=\d{4}-\d{2}$/);
    await expect(p.getByTestId("fees-next")).not.toHaveAttribute("aria-disabled", "true");
    await p.getByTestId("fees-next").click();
    await expect(p.getByTestId("fees-next")).toHaveAttribute("aria-disabled", "true");
  });
});
