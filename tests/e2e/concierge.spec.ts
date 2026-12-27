import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, settled, signInWithMobile } from "./helpers";
import { totp } from "./totp";
import { fastSignIn } from "./fast-signin";

/**
 * S3b · concierge tools, against the LOCAL Supabase. Aditya's test list, end to end:
 * import (SAMPLE + 2 rows, 1 bad) → failure report · create by hand → claim link on WhatsApp ·
 * host signs in from the link → "Is this your business?" → Yes → her checklist; link again → used ·
 * other number → Ask Aangan to confirm → requests inbox · Ask Aangan for help → done ·
 * complaint → reference → 24 h timer → acknowledge · dashboard = database · audit rows.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error("bad uuid");
  return v;
};
/** Letters only, unique per run (the local database keeps earlier runs). */
const tag = () => Array.from({ length: 6 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const RUN = tag();

async function person(browser: Browser, baseURL: string, first: string, locale: "en" | "hi" = "en") {
  const context = await browser.newContext();
  await returning(context, baseURL, locale);
  const page = await context.newPage();
  const mobile = randomMobile();
  return { context, page, mobile };
}

let admin: Page;
let hostPage: Page;
let hostMobile = "";
let claimUrl = "";
const hostName = `Priya${RUN}`;
const handDraft = `Art Class ${RUN}`;

/** Opens the claim panel's WhatsApp message (a new tab opens; we read the message on the page). */
async function makeClaimLink(page: Page): Promise<string> {
  const popup = page.waitForEvent("popup").catch(() => null);
  await page.getByRole("button", { name: /Make (claim link and send on WhatsApp|a new link and send it)/ }).click();
  (await popup)?.close().catch(() => undefined);
  const msg = page.getByTestId("wa-message");
  await expect(msg).toBeVisible();
  const text = await msg.innerText();
  const m = /(https?:\/\/[^\s]+\/claim\/[A-Za-z0-9_-]{32})/.exec(text);
  if (!m) throw new Error("no claim link in the message");
  return m[1]!;
}

test.describe("S3b · concierge tools", () => {
  test("admin: import SAMPLE + 2 rows (1 bad) → preview, failure report, 4 drafts; extra columns refused", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const a = await person(browser, baseURL!, "Aditya");
    admin = a.page;
    await admin.setViewportSize({ width: 1280, height: 900 });
    await admin.goto("/signin/phone");
    await signInWithMobile(admin, a.mobile);
    await nameAndConsent(admin, "Aditya", "S");
    await admin.waitForURL((u) => u.pathname === "/");
    const id = uuid(sql(`select id from public.profile where phone = '91${digits(a.mobile)}'`));
    sql(`update public.profile set roles = '{resident,admin}' where id = '${id}'`);
    await admin.goto("/admin");
    const address = `admin-${a.mobile}@example.com`;
    await admin.getByLabel("Email").fill(address);
    await admin.getByRole("button", { name: "Send a code to this email" }).click();
    await admin.getByLabel("Code from the email").fill(await emailCode(address));
    await admin.getByRole("button", { name: "Add this email" }).click();
    await admin.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await admin.locator("code").innerText()).trim();
    await admin.getByLabel("6-digit code").fill(totp(secret));
    await admin.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(admin.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    await expect(admin.getByText("Counts only. Every number comes from the database.")).toBeVisible();

    // Downloads: both templates are admin-only files.
    await admin.goto("/admin/import");
    const xlsx = await admin.request.get("/admin/import/template?format=xlsx&sample=1");
    expect(xlsx.ok()).toBe(true);
    expect(xlsx.headers()["content-disposition"]).toContain("aangan-import-SAMPLE.xlsx");
    const sample = await admin.request.get("/admin/import/template?format=csv&sample=1");
    let csv = (await sample.text()).replace(/^﻿/, "");
    expect(csv.split(/\r\n/)[0]).toBe("business_name,type,category,tower,contact_phone,contact_name,timings_note,claim_language,seen_on,admin_note");
    expect(csv).toContain("SAMPLE Kathak with Asha");

    // Unique per run: fresh names + numbers on the 3 SAMPLE rows, then 1 good + 1 bad row of our own.
    csv = csv.replace(/SAMPLE /g, `SAMPLE ${RUN} `).replace(/9000000003|90000-00002|'?\+91 90000 00001/g, () => randomMobile());
    csv += `Yoga ${RUN},class,Yoga,A2,${randomMobile()},Neha,Tue/Thu 7 am,en,25-11-2026,\r\n`;
    csv += `Bad ${RUN},class,Dance,B30,9.81E+09,,,,31-02-2026,\r\n`;
    await admin.locator('input[type="file"]').setInputFiles({ name: "noticeboard.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await admin.getByRole("button", { name: "Check the file" }).click();
    await expect(admin.getByTestId("import-preview")).toBeVisible();
    await expect(admin.getByTestId("ok-count")).toHaveText("4 rows ready");
    await expect(admin.getByTestId("failed-count")).toHaveText("1 row failed");
    const problems = admin.getByTestId("problem-row");
    await expect(problems.filter({ hasText: "tower" })).toContainText("Not a tower (A1–A6, B1–B24)");
    await expect(problems.filter({ hasText: "contact_phone" })).toContainText("Excel shortened this number");
    await expect(problems.filter({ hasText: "seen_on" })).toContainText("Use DD-MM-YYYY");
    await expect(problems.first()).toContainText("6"); // sheet row 6 = the bad row
    const [download] = await Promise.all([admin.waitForEvent("download"), admin.getByTestId("failure-report").click()]);
    const report = readFileSync((await download.path())!, "utf8");
    expect(report).toContain("row,field,reason");
    expect(report).toContain(`6,tower,"Not a tower (A1–A6, B1–B24)"`);
    await admin.getByTestId("create-drafts").click();
    await expect(admin.getByTestId("import-done")).toContainText("4 drafts created.");
    expect(Number(sql(`select count(*) from public.business where name like '%${RUN}%' and owner_id is null and source = 'noticeboard'`))).toBe(4);

    // Importing the same file again: all 4 are duplicates (skipped), nothing to create.
    await admin.getByRole("button", { name: "Import another file" }).click();
    await admin.locator('input[type="file"]').setInputFiles({ name: "noticeboard.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await admin.getByRole("button", { name: "Check the file" }).click();
    await expect(admin.getByTestId("skipped-count")).toHaveText("4 duplicates skipped");
    await expect(admin.getByText("No rows to create.")).toBeVisible();

    // Extra columns (a flat number) are refused by name.
    await admin.locator('input[type="file"]').setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from(csv.replace("admin_note\r\n", "admin_note,flat_no\r\n")) });
    await admin.getByRole("button", { name: "Check the file" }).click();
    await expect(admin.locator("main").getByRole("alert")).toContainText("Extra columns aren't allowed: flat_no");
  });

  test("admin: create a draft by hand → claim link message in Hindi, phone opening logged", async ({ browser, baseURL }) => {
    const h = await person(browser, baseURL!, hostName);
    hostPage = h.page;
    hostMobile = h.mobile;
    await admin.goto("/admin/drafts/new");
    await expect(admin.getByText("Coming later")).toBeVisible();
    await admin.getByLabel("Business name (as on the flyer)").fill(handDraft);
    await admin.getByLabel("Type").selectOption("class");
    await admin.locator('select[name="category"]').selectOption("art_craft");
    await admin.getByLabel("Tower").selectOption("B2");
    await admin.getByLabel("Mobile number").fill(`+91 ${hostMobile.slice(0, 5)} ${hostMobile.slice(5)}`);
    await admin.getByLabel("First name (optional)").fill(hostName);
    await admin.getByLabel("Claim message language").selectOption("hi");
    await admin.getByLabel("Timings from the flyer (optional)").fill("Sat 11 am");
    await admin.getByLabel("Admin note (only you see this)").fill(`secret note ${RUN}`);
    await admin.getByTestId("save-draft").click();
    await admin.waitForURL(/\/admin\/drafts\/[0-9a-f-]{36}/);
    await expect(admin.getByTestId("link-state")).toHaveText("No link yet");
    // Until the admin opens it (logged), the page never holds the full number: only "…" + last 4.
    expect(await admin.content()).not.toContain(hostMobile);
    await expect(admin.getByLabel("Mobile number")).toHaveAttribute("placeholder", `…${hostMobile.slice(-4)}`);
    claimUrl = await makeClaimLink(admin);
    const msg = await admin.getByTestId("wa-message").innerText();
    expect(msg).toContain(`नमस्ते ${hostName}!`);
    expect(msg).toContain(handDraft);
    const href = (await admin.getByTestId("wa-link").getAttribute("href"))!;
    expect(href).toContain(`https://wa.me/91${hostMobile}?text=`);
  });

  test("host: claim link signed out → sign in → Is this your business? → Yes → her checklist; again → Link already used", async () => {
    test.setTimeout(90_000);
    const path = new URL(claimUrl).pathname;
    await hostPage.goto(path);
    await expect(hostPage.getByRole("heading", { name: "Your page is waiting" })).toBeVisible();
    // Nothing about the business before sign-in.
    await expect(hostPage.getByText(handDraft)).toHaveCount(0);
    await hostPage.getByRole("link", { name: "Sign in to see it" }).click();
    await signInWithMobile(hostPage, hostMobile);
    await nameAndConsent(hostPage, hostName, "Sharma");
    await hostPage.waitForURL((u) => u.pathname === path);
    await expect(hostPage.getByRole("heading", { name: `${hostName}, we drafted your page from your flyer — check it` })).toBeVisible();
    await expect(hostPage.getByText(handDraft)).toBeVisible();
    await expect(hostPage.getByText("Sat 11 am")).toBeVisible();
    await expect(hostPage.getByText(`secret note ${RUN}`)).toHaveCount(0);
    await hostPage.getByTestId("claim-yes").click();
    await expect(hostPage.getByRole("heading", { name: "It's yours" })).toBeVisible();
    // R4a: one tap goes on where her page still needs something; My page lists all of it.
    await hostPage.getByTestId("claim-carry-on").click();
    await hostPage.waitForURL("**/onboarding/setup**");
    await expect(hostPage.getByTestId("page-so-far")).toContainText(handDraft);
    await hostPage.goto("/host");
    await expect(hostPage.getByTestId("draft-state")).toHaveAttribute("data-state", "draft");
    await expect(hostPage.getByTestId("draft-state")).toContainText(handDraft);
    await expect(hostPage.getByTestId("whats-left")).toBeVisible();

    await hostPage.goto(path);
    await expect(hostPage.getByRole("heading", { name: "Link already used" })).toBeVisible();
    await expect(hostPage.getByText("This page is already in your account.")).toBeVisible();
    expect(sql(`select (contact_phone is null)::text from public.draft_contact c join public.business b on b.id = c.business_id where b.name = '${handDraft}'`)).toBe("true");
  });

  test("other number: Ask Aangan to confirm → requests inbox → approve", async () => {
    await admin.goto("/admin/drafts/new");
    const other = `Tiffin ${RUN}`;
    await admin.getByLabel("Business name (as on the flyer)").fill(other);
    await admin.getByLabel("Type").selectOption("food");
    await admin.locator('select[name="category"]').selectOption("tiffin");
    await admin.getByLabel("Tower").selectOption("A3");
    await admin.getByLabel("Mobile number").fill(randomMobile());
    await admin.getByTestId("save-draft").click();
    await admin.waitForURL(/\/admin\/drafts\/[0-9a-f-]{36}/);
    const link = new URL(await makeClaimLink(admin)).pathname;

    await hostPage.goto(link);
    await expect(hostPage.getByText(other)).toBeVisible();
    await hostPage.getByTestId("claim-yes").click();
    await expect(hostPage.getByRole("heading", { name: "This page was made for a different mobile number" })).toBeVisible();
    await hostPage.getByRole("button", { name: "Ask Aangan to confirm" }).click();
    await expect(hostPage.getByRole("heading", { name: "Sent to Aangan" })).toBeVisible();

    await admin.goto("/admin/requests");
    const row = admin.getByTestId("request-row").filter({ hasText: other });
    await expect(row).toContainText("Ask Aangan to confirm (claim)");
    await expect(row).toContainText(`${hostName} Sharma`);
    await expect(row).toContainText("does not match");
    await row.getByRole("button", { name: "Approve claim" }).click();
    await expect(admin.getByTestId("request-done").filter({ hasText: `${hostName} Sharma` }).first()).toContainText("Claim approved");
  });

  test("host: Ask Aangan for help → inbox → mark done → host sees Done", async () => {
    await hostPage.goto("/host");
    await settled(hostPage); // hydrated: the help button opens its sheet
    await hostPage.getByTestId("need-help").click();
    await hostPage.getByTestId("ask-aangan").click();
    await hostPage.waitForURL("**/profile/help#ask");
    await hostPage.getByRole("button", { name: "Fix my details" }).click();
    await hostPage.getByLabel("Anything to add? (optional)").fill(`Change timings ${RUN}`);
    await hostPage.getByTestId("ask-send").click();
    await expect(hostPage.getByText("Sent. Aditya will reply on WhatsApp.")).toBeVisible();

    await admin.goto("/admin/requests");
    const row = admin.getByTestId("request-row").filter({ hasText: `Change timings ${RUN}` });
    await expect(row).toContainText("Fix my details");
    // WhatsApp the host: message in her language, phone opening logged.
    const popup = admin.waitForEvent("popup").catch(() => null);
    await row.getByRole("button", { name: "WhatsApp" }).click();
    (await popup)?.close().catch(() => undefined);
    await expect(row.getByTestId("wa-message")).toContainText(`Hi ${hostName}, this is Aditya from Aangan Haat, about your request “Fix my details”`);
    await row.getByTestId("mark-done").click();
    await expect(admin.getByTestId("request-row").filter({ hasText: `Change timings ${RUN}` })).toHaveCount(0);

    await hostPage.reload();
    await expect(hostPage.getByTestId("my-requests")).toContainText("Done");
  });

  test("host: Raise a complaint → reference → admin sees the 24 h timer → acknowledge; overdue shows in red on /admin", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    await hostPage.goto("/profile");
    await hostPage.getByTestId("help-row").click();
    await hostPage.getByLabel("What went wrong?").fill(`Page shows the wrong tower ${RUN}`);
    await hostPage.getByRole("button", { name: "The app", exact: true }).click();
    await hostPage.getByTestId("complaint-send").click();
    await expect(hostPage.getByTestId("complaint-sent")).toContainText("Complaint sent");
    await expect(hostPage.getByTestId("complaint-sent")).toContainText("We reply within 24 hours.");
    const ref = (await hostPage.getByTestId("complaint-ref").innerText()).match(/G-\d{4,}/)![0];

    await admin.goto("/admin/grievances");
    const row = admin.getByTestId("grievance-row").filter({ hasText: ref });
    await expect(row).toContainText(`Page shows the wrong tower ${RUN}`);
    await expect(row.getByTestId("timer")).toContainText(/Acknowledge by .*\((23|24) h left\)/);
    await row.getByLabel("Reply note (the person sees it)").fill("Thanks, fixing it today.");
    await row.getByTestId("acknowledge").click();
    await expect(admin.getByTestId("grievance-row").filter({ hasText: ref })).toContainText("Acknowledged");
    await expect(admin.getByTestId("grievance-row").filter({ hasText: ref }).getByTestId("timer")).toContainText(/Resolve by .*left/);

    await hostPage.reload();
    const mine = hostPage.getByTestId("my-complaints");
    await expect(mine).toContainText(ref);
    await expect(mine).toContainText("Seen by Aangan");
    await expect(mine).toContainText("Thanks, fixing it today.");

    // A second complaint left unanswered past 24 h → red at the top of /admin.
    // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
    const late = await fastSignIn(browser, baseURL!, `Late${RUN}`, "K");
    // Regression (slow phones): text typed before the page finishes loading must survive.
    await late.page.goto("/profile/help", { waitUntil: "domcontentloaded" });
    await late.page.getByLabel("What went wrong?").fill(`No reply yet ${RUN}`);
    await settled(late.page);
    await expect(late.page.getByLabel("What went wrong?")).toHaveValue(`No reply yet ${RUN}`);
    await late.page.getByTestId("complaint-send").click();
    const lateRef = (await late.page.getByTestId("complaint-ref").innerText()).match(/G-(\d{4,})/)![1]!;
    sql(`update public.grievance set ack_due_at = now() - interval '2 hours', created_at = now() - interval '26 hours' where ref = ${Number(lateRef)}`);
    await late.context.close();
    await admin.goto("/admin");
    await expect(admin.getByTestId("overdue")).toContainText(`G-${lateRef}: not acknowledged, 2 h late`);
  });

  test("dashboard numbers match the database; audit log has every step", async () => {
    // Both phone projects run at once against one database: the page's number must sit between
    // the database count just before and just after the page loaded.
    const checks: [string, string, string][] = [
      ["dash-drafts", "Imported, not claimed", "select count(*) from public.business where created_by_admin and owner_id is null and source = 'noticeboard'"],
      ["dash-drafts", "Made by hand, not claimed", "select count(*) from public.business where created_by_admin and owner_id is null and source = 'concierge'"],
      ["dash-drafts", "Claimed", "select count(*) from public.business where created_by_admin and owner_id is not null"],
      ["dash-inboxes", "Requests open", "select count(*) from public.help_request where status = 'open'"],
      ["dash-inboxes", "Complaints open", "select count(*) from public.grievance where status <> 'resolved'"],
      ["dash-people", "Accounts", "select count(*) from public.profile"],
      ["dash-signins", "Mobile code", "select coalesce(sum(n), 0) from private.auth_event_count where event = 'signin_phone' and day > current_date - 7"],
    ];
    const before = checks.map(([, , q]) => Number(sql(q)));
    await admin.goto("/admin");
    const shown: number[] = [];
    for (const [testId, label] of checks) {
      shown.push(Number((await admin.getByTestId(testId).getByText(label, { exact: true }).locator("xpath=preceding-sibling::p[1]").innerText()).replace(/,/g, "")));
    }
    const after = checks.map(([, , q]) => Number(sql(q)));
    checks.forEach(([, label], i) => {
      const lo = Math.min(before[i]!, after[i]!);
      const hi = Math.max(before[i]!, after[i]!);
      expect(shown[i], label).toBeGreaterThanOrEqual(lo);
      expect(shown[i], label).toBeLessThanOrEqual(hi);
    });

    await admin.goto("/admin/audit");
    const table = admin.getByTestId("audit-table");
    for (const action of ["import.batch_created", "draft.created", "claim.link_created", "contact.phone_opened", "claim.accepted", "claim.confirm_asked", "claim.approved", "request.closed", "grievance.acknowledged", "grievance.replied"]) {
      await expect(table.getByText(action, { exact: true }).first()).toBeVisible();
    }
  });

  test("Hindi: claim states and Help read in Hindi without sideways scroll; guests get sign-in", async ({ browser, baseURL }) => {
    const g = await person(browser, baseURL!, "Guest", "hi");
    await g.page.goto("/profile/help");
    await expect(g.page.getByRole("heading", { name: "मदद", level: 1 })).toBeVisible();
    await expect(g.page.getByText("शिकायत दर्ज करने के लिए साइन इन करें")).toBeVisible();
    expect(await noHorizontalOverflow(g.page)).toBe(true);
    await g.page.goto("/claim/not-a-real-link-at-all");
    await expect(g.page.getByRole("heading", { name: "आपका पेज तैयार है" })).toBeVisible();
    await g.context.close();

    await hostPage.context().addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
    await hostPage.goto("/claim/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    await expect(hostPage.getByRole("heading", { name: "यह लिंक नहीं चल रहा" })).toBeVisible();
    expect(await noHorizontalOverflow(hostPage)).toBe(true);
    await hostPage.goto("/profile/help");
    await expect(hostPage.getByRole("heading", { name: "Aangan से मदद लें" })).toBeVisible();
    expect(await noHorizontalOverflow(hostPage)).toBe(true);
  });
});
