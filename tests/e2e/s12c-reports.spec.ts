import ExcelJS from "exceljs";
import { expect, test, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { digits, expectFits, q, sameUser, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S12c Part A · child-safety report limits (F4), @critical (privacy / permissions), against the LOCAL Supabase:
 *  1. One account: 2 child-safety reports pause 2 pages; the 3rd in 24 h → "call 112" + Grievance Officer link, page live.
 *  2. An account with 2 no-finding closes in 30 days: report filed, page stays live, reporter sees the normal
 *     "we'll check within 6 hours" (never told about the hold); /admin shows it red, "reporter had 2 no-finding reports".
 *  3. The host of a paused page: "Paused while we check a report", never who (screen and Download my data).
 *  4. The limit screen in Hindi + Bigger text at 320 px fits; /admin Reports (English only) fits at 320 px.
 * Database rules: pgTAP s12c_report_limits.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
let host: Person;
let reporter: Person;
let held: Person;
const pages: { id: string; code: string; name: string }[] = [];

async function report(p: Page, code: string, reason = "child_safety", note = "") {
  await p.goto(`/report/${code}`);
  await p.getByTestId(`report-reason-${reason}`).click();
  if (note) await p.getByTestId("report-note").fill(note);
  await p.getByTestId("report-send").click();
}
const status = (id: string) => sql(`select status from public.business where id = '${id}'`);

test.describe("S12c · child-safety report limits", { tag: "@critical" }, () => {
  test("setup: a host with 4 live pages, two reporters", async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    host = await fastSignIn(browser, baseURL!, `Hema${RUN}`, "K", true);
    reporter = await fastSignIn(browser, baseURL!, `Ravi${RUN}`, "M");
    held = await fastSignIn(browser, baseURL!, `Zed${RUN}`, "Q");
    for (const i of [1, 2, 3, 4]) {
      const name = `Hema Dance ${i} ${RUN}`;
      const id = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
                          values ('${host.id}', 'class', 'dance', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Dance for children, every week.', now(), 'live', now()) returning id`));
      pages.push({ id, code: sql(`select page_code from public.business where id = '${id}'`), name });
    }
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${host.id}', 'launch-1', 'en') on conflict do nothing`);
    // Zed's last two child-safety reports this month were closed with no finding (Resumed, No action).
    sql(`insert into public.page_report (business_id, page_name, reporter_id, reason, auto_paused, status, outcome, created_at, respond_by, closed_at)
         select null, 'old page', '${held.id}', 'child_safety', true, 'closed', o, now() - interval '3 days', now() - interval '3 days', now() - interval '2 days'
           from unnest(array['resumed', 'no_action']) o`);
  });

  test("1 · 2 child-safety reports a day: the 3rd says call 112 and leaves the page live", async () => {
    const p = reporter.page;
    await report(p, pages[0]!.code);
    await expect(p.getByTestId("report-done")).toHaveAttribute("data-r", "sentPaused");
    await report(p, pages[1]!.code);
    await expect(p.getByTestId("report-done")).toHaveAttribute("data-r", "sentPaused");
    await report(p, pages[2]!.code);
    const box = p.getByTestId("report-problem");
    await expect(box).toHaveAttribute("data-r", "limit_child");
    await expect(box).toContainText("You've sent 2 child-safety reports today. We're checking them.");
    await expect(p.getByTestId("report-112")).toHaveText("If a child is in danger right now, call 112.");
    await expect(p.getByTestId("report-grievance")).toHaveAttribute("href", "/contact");
    expect(status(pages[0]!.id)).toBe("paused");
    expect(status(pages[1]!.id)).toBe("paused");
    expect(status(pages[2]!.id)).toBe("live");
    expect(sql(`select count(*) from public.page_report where business_id = '${pages[2]!.id}'`)).toBe("0");
  });

  test("2 · reporter on hold: filed, page live, told only 'within 6 hours'", async () => {
    const p = held.page;
    await report(p, pages[2]!.code, "child_safety", "Please look at this");
    await expect(p.getByTestId("report-done")).toHaveAttribute("data-r", "sentChild");
    await expect(p.getByTestId("report-done")).toContainText("We'll check it within 6 hours");
    await expect(p.locator("main")).not.toContainText(/paused|hold/i);
    expect(status(pages[2]!.id)).toBe("live");
    expect(sql(`select pause_skipped || ',' || auto_paused from public.page_report where reporter_id = '${held.id}' and status = 'open'`)).toBe("reporter_hold,false");
  });

  test("3 · the host: paused while we check, never who (screen and my data)", async ({ baseURL }) => {
    const p = host.page;
    await host.context.addCookies([{ name: "aangan_page", value: pages[0]!.id, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
    await p.goto("/host");
    await expect(p.getByTestId("page-paused-report")).toHaveText("Aangan got a report about this page. We look within 6 hours, during reply hours. We never share who reported.");
    for (const who of [`Ravi${RUN}`, `Zed${RUN}`, reporter.mobile.slice(-5), held.mobile.slice(-5)]) await expect(p.locator("main")).not.toContainText(who);
    sql(`update public.profile set last_mode = 'resident' where id = '${host.id}'`);
    await p.goto("/profile/data");
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("data-download").click()]);
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(await download.path());
    const all: string[] = [];
    book.eachSheet((s) => s.eachRow((r) => all.push(JSON.stringify(r.values))));
    const text = all.join("\n");
    for (const who of [`Ravi${RUN}`, `Zed${RUN}`, reporter.id, held.id, "Please look at this", "reporter_hold"]) expect(text).not.toContain(who);
  });

  test("4 · admin: red 'reporter had 2 no-finding reports', overdue past the clock; Hindi + Bigger text fits", async ({ browser, baseURL }, info) => {
    test.setTimeout(150_000);
    const a = await signedIn(browser, baseURL!, `Admin${RUN}`, "S");
    sql(`update public.profile set roles = '{resident,admin}' where id = '${a.id}'`);
    const ap = a.page;
    await ap.goto("/admin");
    const address = `admin-${digits(a.mobile)}@example.com`;
    await ap.getByLabel("Email").fill(address);
    await ap.getByRole("button", { name: "Send a code to this email" }).click();
    await ap.getByLabel("Code from the email").fill(await emailCode(address));
    await ap.getByRole("button", { name: "Add this email" }).click();
    await ap.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await ap.locator("code").innerText()).trim();
    await ap.getByLabel("6-digit code").fill(totp(secret));
    await ap.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(ap.getByTestId("child-reports")).toContainText(pages[2]!.name);
    // Zed's report is past its clock.
    sql(`update public.page_report set respond_by = now() - interval '1 hour' where reporter_id = '${held.id}' and status = 'open'`);
    await ap.goto("/admin/reports");
    const row = ap.getByTestId("report-row").filter({ hasText: pages[2]!.name });
    await expect(row.getByTestId("report-held")).toHaveAttribute("data-skipped", "reporter_hold");
    await expect(row.getByTestId("report-held")).toHaveText("Not paused: reporter had 2 no-finding reports in 30 days.");
    await expect(row.getByTestId("report-overdue")).toHaveText("Overdue");
    await expect(row).not.toContainText(`Zed${RUN}`);
    await expect(ap.getByTestId("report-row").filter({ hasText: pages[0]!.name }).getByTestId("report-overdue")).toHaveCount(0);
    await ap.setViewportSize({ width: 320, height: 760 });
    await expectFits(ap, info, "s12c admin reports 320");
    await a.context.close();

    // The limit screen in Hindi with Bigger text at 320 px.
    const r = await sameUser(browser, baseURL!, reporter, { width: 320, locale: "hi", large: true });
    await r.page.goto(`/report/${pages[2]!.code}?r=limit_child`);
    await expect(r.page.getByTestId("report-112")).toHaveText("अगर अभी किसी बच्चे को ख़तरा है, तो 112 पर कॉल करें।");
    await expectFits(r.page, info, "s12c limit hi 320");
    await r.page.goto(`/report/${pages[2]!.code}?r=sentChild&ref=12`);
    await expect(r.page.getByTestId("report-done")).toContainText("6 घंटे");
    await expectFits(r.page, info, "s12c sent child hi 320");
    await r.context.close();
  });
});
