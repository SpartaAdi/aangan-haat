import { expect, test, type Page } from "./fixtures";
import { animationsDone, hasLocalSupabase, noHorizontalOverflow } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, istToday, crossedMidnightCheck, notNearIstMidnight, q, sql, tag, uuid, type Person } from "./phone-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * Phone steps for Fees (docs/PHONE-TESTS-MAP.md): F1 (trial students not counted) F4 F5 (the UPI links, not the apps)
 * F7 (both totals move) F9 (reminder + Paid · cash) F11 (No fee this month) R5 (Copy UPI ID) U3 (row layout).
 * The rest of S7 is in fees.spec.ts.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
let TODAY = "";
let MONTH = "";
const PAGE = `Priya's Kathak ${RUN}`;
let host: Person;
let businessId = "";
const ids: Record<string, string> = {};
const phones: Record<string, string> = {};

/** R2b: "₹0 received · ₹4,350 to come", the same two sums that stood beside "Collected" and "Not paid yet". */
const total = (p: Page, label: "Collected" | "Not paid yet") => p.getByTestId(label === "Collected" ? "fees-received" : "fees-to-come");
const row = (p: Page, name: string) => p.getByTestId("fee-row").filter({ hasText: name });
const dueOf = (child: string, col: string) => sql(`select coalesce(${col}::text, '-') from public.due where enrollment_id = '${ids[child]}' and period = '${MONTH}-01'`);

test.describe("Phone steps · Fees", { tag: "@critical" }, () => {
  test.beforeAll(async () => {
    await notNearIstMidnight(); // "this month" must not change half-way (31st, 23:59 IST)
    TODAY = istToday();
    MONTH = TODAY.slice(0, 7);
  });

  test("setup: a ₹1,500 monthly batch; Aarav 10% sibling, Bina, Esha (no discount), Chirag on trial", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    host = await fastSignIn(browser, baseURL!, "Priya", "Sharma", true);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week, in the clubhouse.') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    const batch = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', 'Kathak ${RUN}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    for (const [child, parent] of [["Aarav", "Neha"], ["Bina", "Ritu"], ["Esha", "Kavya"], ["Chirag", "Asha"]] as const) {
      phones[child] = String(9800000000 + Math.floor(Math.random() * 1e8));
      ids[child] = uuid(
        sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
               values ('${businessId}', '${phones[child]}', '${parent}', '${child}', '5-7', 'host_only') returning id)
             insert into public.enrollment (batch_id, student_id, joined_on) select '${batch}', s.id, '${addDays(TODAY, -40)}' from s returning id`),
      );
    }
    sql(`update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = '${ids.Aarav}'`);
    sql(`update public.enrollment set status = 'trial' where id = '${ids.Chirag}'`);
  });

  test("F1 · Fees opens this month: Collected ₹0, Not paid yet = the sum of the fees (₹4,350), the trial student not counted", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await p.getByTestId("tile-fees").click();
    await p.waitForURL("**/host/fees");
    await expect(total(p, "Collected")).toContainText("₹0");
    await expect(total(p, "Not paid yet")).toContainText("₹4,350"); // 1,350 + 1,500 + 1,500
    await expect(row(p, "Chirag")).toHaveCount(0);
  });

  test("U3 · each row: the child's name on its own line; amount and its chip below it; no amount shown twice", async () => {
    const p = host.page;
    // Measure the screen at rest: while it still slides in (220 ms), WebKit's rounding turns the 1 px below into 1.0004.
    await animationsDone(p.locator("body"));
    for (const child of ["Aarav", "Bina"]) {
      const r = row(p, child);
      const shape = await r.evaluate((el) => {
        const text = el.querySelector('[data-testid="fee-open"]')!; // the row's text block
        const title = text.querySelector("span")!;
        const amount = text.querySelector("span.num-value")!; // V2b: the amount is .num-value (Baloo) now
        const chip = el.querySelector('[data-testid="pay-ask"]')!; // R2b: an open fee's state is its button, "Mark paid"
        const [t, a, c, block] = [title, amount, chip, text].map((x) => x.getBoundingClientRect());
        return { title: title.textContent, titleBottom: t!.bottom, titleWidth: t!.width, blockWidth: block!.width, amountTop: a!.top, amountBottom: a!.bottom, chipTop: c!.top, chipBottom: c!.bottom, all: el.textContent ?? "" };
      });
      expect(shape.title).toBe(child);
      expect(shape.titleWidth).toBeGreaterThanOrEqual(shape.blockWidth - 1); // the full width: nothing beside the name
      expect(shape.amountTop).toBeGreaterThanOrEqual(shape.titleBottom - 1); // amount below the name
      expect(shape.chipTop).toBeLessThan(shape.amountBottom); // chip on the amount's line
      expect(shape.chipBottom).toBeGreaterThan(shape.amountTop);
      if (child === "Bina") expect(shape.all.split("₹1,500").length - 1).toBe(1); // no discount: the amount once
    }
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("F4 R5 · UPI card: the ₹1 test link pays the host's own ID (pa, am, tn); Copy puts the UPI ID on the clipboard", async ({ browserName }) => {
    const p = host.page;
    await p.getByTestId("upi-open").click();
    await p.getByTestId("upi-input").fill("priya@okicici");
    await p.getByTestId("upi-save").click();
    await expect(p.getByTestId("upi-id")).toHaveText("priya@okicici");
    await p.getByTestId("upi-open").click();
    const href = new URL((await p.getByTestId("upi-test").getAttribute("href"))!.replace("upi://pay", "upi://x/pay"));
    expect(href.searchParams.get("pa")).toBe("priya@okicici");
    expect(href.searchParams.get("am")).toBe("1.00");
    expect(href.searchParams.get("tn")).toBeTruthy();
    if (browserName === "chromium") await host.context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.getByTestId("upi-copy").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Copied" })).toBeVisible();
    // Playwright WebKit can't grant clipboard reads; there the "Copied" message is the check.
    if (browserName === "chromium") expect(await p.evaluate(() => navigator.clipboard.readText())).toBe("priya@okicici");
  });

  test("F7 · a parent says paid → host confirms by UPI → Collected up and Not paid yet down by ₹1,350", async () => {
    const p = host.page;
    sql(`update public.due set parent_said_at = now() where enrollment_id = '${ids.Aarav}' and period = '${MONTH}-01'`);
    await p.goto("/host/fees");
    await expect(total(p, "Not paid yet")).toContainText("₹4,350");
    const said = p.getByTestId("fees-said").getByTestId("fee-row");
    await expect(said).toHaveCount(1);
    await expect(said).toContainText("Aarav");
    await said.getByTestId("pay-ask").click();
    await said.getByTestId("pay-upi").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Aarav · ₹1,350 paid by UPI" })).toBeVisible();
    await expect(total(p, "Collected")).toContainText("₹1,350");
    await expect(total(p, "Not paid yet")).toContainText("₹3,000");
    await expect.poll(() => dueOf("Aarav", "status") + ":" + dueOf("Aarav", "paid_method")).toBe("paid:upi");
  });

  test("F9 · reminder: that parent's chat, the amount and the UPI ID; Paid in cash → the row moves to Paid · cash", async () => {
    const p = host.page;
    await p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Bina" }).getByTestId("fee-open").click();
    const href = (await p.getByTestId("fee-remind-wa").getAttribute("href"))!;
    expect(href).toMatch(new RegExp(`^https://wa\\.me/91${phones.Bina}\\?text=`));
    const text = decodeURIComponent(href.split("text=")[1]!);
    expect(text).toContain("₹1,500");
    expect(text).toContain("priya@okicici");
    await p.getByTestId("card-fee").getByTestId("pay-ask").click();
    await p.getByTestId("card-fee").getByTestId("pay-cash").click();
    await p.keyboard.press("Escape");
    await p.getByTestId("fees-paid").locator("summary").click(); // R2b: "Paid · 2" is one closed line
    const paid = p.getByTestId("fees-paid").getByTestId("fee-row").filter({ hasText: "Bina" });
    await expect(paid.getByTestId("fee-status")).toHaveText("Paid · cash");
    await expect(p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Bina" })).toHaveCount(0);
    await expect(total(p, "Not paid yet")).toContainText("₹1,500");
  });

  test("F11 · No fee this month: the row moves there and shows ₹0 with the usual fee in the small line; Not paid yet drops by it", async () => {
    const p = host.page;
    await p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Esha" }).getByTestId("fee-open").click();
    await p.getByTestId("card-fee").getByTestId("pay-waive").click();
    const waived = p.getByTestId("fees-waived").getByTestId("fee-row").filter({ hasText: "Esha" });
    await expect(waived).toBeVisible();
    await expect(waived.locator("span.num-value")).toHaveText("₹0");
    await expect(waived).toContainText("₹1,500"); // the usual fee, in the small line
    await expect(p.getByTestId("fees-due").getByTestId("fee-row")).toHaveCount(0);
    await expect(total(p, "Not paid yet")).toContainText("₹0");
    expect(dueOf("Esha", "status")).toBe("waived");
  });

  test.afterAll(async () => {
    await host?.context.close();
  });
});
