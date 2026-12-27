import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase, localEnv, nameAndConsent, noHorizontalOverflow, randomMobile, returning, settled, signInWithMobile } from "./helpers";
import { totp } from "./totp";

/**
 * S3a · admin console + flat verification, against the LOCAL Supabase (Auth + Storage).
 * Resident uploads → admin (TOTP, aal2) approves / rejects → the file is gone from storage.
 * Plus: guests, residents and an admin without a fresh code never see the console.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const env = localEnv();
const service = () => createClient(env.SUPABASE_URL!, env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

/** Test set-up straight in the LOCAL database (the API roles have no grants for this, by design). */
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error("bad uuid");
  return v;
};

async function profileId(mobile: string): Promise<string> {
  return uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
}

async function newPerson(browser: Browser, baseURL: string, first: string, tower = "B2") {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto("/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, "T");
  await page.waitForURL((u) => u.pathname === "/");
  const id = await profileId(mobile);
  if (!/^[AB]\d{1,2}$/.test(tower)) throw new Error("bad tower");
  sql(`update public.profile set tower_id = (select id from public.tower where code = '${tower}') where id = '${id}'`);
  return { context, page, mobile, id };
}

async function filesFor(ownerId: string): Promise<string[]> {
  const { data } = await service().storage.from("verification").list(ownerId);
  return (data ?? []).map((f) => f.name);
}

async function upload(page: Page, opts: { number: string; method: string; file: { name: string; mimeType: string; buffer: Buffer } }) {
  await page.goto("/profile/flat");
  await expect(page.getByRole("heading", { name: "Confirm your flat", level: 1 })).toBeVisible();
  await page.getByLabel("Flat number").fill(opts.number);
  await page.getByRole("button", { name: opts.method }).click();
  await page.locator('input[type="file"]').setInputFiles(opts.file);
  await page.getByRole("button", { name: "Send for checking" }).click();
  await expect(page.getByText("Being checked")).toBeVisible({ timeout: 15_000 });
}

/** Unique per run (earlier runs leave rows in the local database). Letters only: names reject digits. */
const tag = () => Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");

let adminPage: Page;
let adminSecret = "";
let adminMobile = "";
let adminSignedInAt = 0;

test.describe("S3a · admin + flat verification", { tag: "@critical" }, () => {

  test("admin sets up the authenticator; resident uploads; admin approves; file gone; resident sees Flat confirmed", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const admin = await newPerson(browser, baseURL!, "Aditya");
    adminPage = admin.page;
    adminMobile = admin.mobile;
    adminSignedInAt = Date.now();
    await adminPage.setViewportSize({ width: 1280, height: 900 });
    // Before the grant: /admin is a plain 404.
    const before = await adminPage.goto("/admin");
    expect(before?.status()).toBe(404);
    // The Grant admin workflow calls private.grant_admin_by_phone (proved in pgTAP); here: same effect.
    sql(`update public.profile set roles = '{resident,admin}' where id = '${uuid(admin.id)}'`);

    await adminPage.goto("/admin");
    await expect(adminPage.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    // A phone-only account first adds an email (Supabase labels the authenticator entry with it).
    await expect(adminPage.getByRole("heading", { name: "First, add an email to this account" })).toBeVisible();
    const address = `admin-${admin.mobile}@example.com`;
    await adminPage.getByLabel("Email").fill(address);
    await adminPage.getByRole("button", { name: "Send a code to this email" }).click();
    await expect(adminPage.getByText(`We sent a 6-digit code to ${address}.`)).toBeVisible();
    await adminPage.getByLabel("Code from the email").fill(await emailCode(address));
    await adminPage.getByRole("button", { name: "Add this email" }).click();
    await expect(adminPage.getByRole("heading", { name: "Set up your authenticator" })).toBeVisible();
    await adminPage.getByRole("button", { name: "Show the QR code" }).click();
    await expect(adminPage.getByRole("img", { name: /scan this QR code/ })).toBeVisible();
    adminSecret = (await adminPage.locator("code").innerText()).trim();
    await adminPage.getByLabel("6-digit code").fill("000000");
    await adminPage.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(adminPage.locator("main").getByRole("alert")).toContainText("That code didn't work");
    await adminPage.getByLabel("6-digit code").fill(totp(adminSecret));
    await adminPage.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(adminPage.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

    // Resident: Profile → Confirm your flat → photo → Being checked.
    const rhea = `Rhea${tag()}`;
    const r = await newPerson(browser, baseURL!, rhea);
    await r.page.goto("/profile");
    await expect(r.page.getByRole("link", { name: /Confirm your flat.*Not confirmed/ })).toBeVisible();
    await upload(r.page, { number: "102", method: "Maintenance bill", file: { name: "bill.png", mimeType: "image/png", buffer: PNG } });
    const stored = await filesFor(r.id);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatch(/\.jpg$/); // re-encoded as JPEG in the browser (EXIF gone)
    // Logged out, the file is not reachable by any public URL.
    const pub = await fetch(`${env.SUPABASE_URL}/storage/v1/object/public/verification/${r.id}/${stored[0]}`);
    expect(pub.ok).toBe(false);

    // Admin: the row is there, oldest first; open the file (signed link), approve.
    await adminPage.goto("/admin/flats");
    await expect(adminPage.getByTestId("no-download")).toHaveText("Don't download proof files.");
    const row = adminPage.getByTestId("flat-check").filter({ hasText: `${rhea} T` });
    await expect(row).toContainText("B2-102");
    await expect(row).toContainText("Maintenance bill");
    // S-AUDIT 2a: only the last 4 digits; the full number and the document each ask why, and each is logged.
    await expect(row.getByTestId("phone-reveal")).toContainText(`…${r.mobile.slice(-4)}`);
    expect(await adminPage.content()).not.toContain(r.mobile);
    await row.getByTestId("phone-show").click();
    await row.getByTestId("phone-why").getByRole("button", { name: "Document isn't clear" }).click();
    await expect(row.getByTestId("phone-reveal")).toContainText(`+91 ${r.mobile.slice(0, 5)} ${r.mobile.slice(5)}`);
    await row.getByRole("button", { name: "Open file" }).click();
    await expect(row.getByTestId("file-why")).toContainText("Why are you opening it?");
    const [tab] = await Promise.all([adminPage.waitForEvent("popup"), row.getByRole("button", { name: "To check the flat" }).click()]);
    await tab.waitForURL(/\/storage\/v1\/object\/sign\/verification\//);
    expect(new URL(tab.url()).searchParams.get("token")).toBeTruthy();
    // View-only in the browser: never served as a download (S3b housekeeping).
    const served = await fetch(tab.url());
    expect(served.ok).toBe(true);
    expect(served.headers.get("content-disposition") ?? "inline").not.toMatch(/attachment/i);
    expect(served.headers.get("content-type")).toBe("image/jpeg");
    await tab.close();
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(row.getByText("file deleted ✓")).toBeVisible();
    const wa = row.getByRole("link", { name: "WhatsApp resident" });
    const href = (await wa.getAttribute("href"))!;
    expect(href).toContain(`https://wa.me/91${r.mobile}?text=`);
    expect(decodeURIComponent(href)).toContain("your flat B2-102 is now confirmed");
    expect(await filesFor(r.id)).toHaveLength(0);

    // Resident: Flat confirmed; the flat shows only to them.
    await r.page.goto("/profile/flat");
    await expect(r.page.getByText("Flat confirmed")).toBeVisible();
    await expect(r.page.getByText("Flat B2-102. Only you and Aangan's admin can see this number. If you're a host and accept a trial, the person who asked sees it too.")).toBeVisible();
    await r.context.close();
  });

  test("reject with a note → resident sees the reason and Try again; Hindi WhatsApp text", async ({ browser, baseURL }) => {
    const meena = `Meena${tag()}`;
    const r = await newPerson(browser, baseURL!, meena, "A3");
    sql(`update public.profile set locale = 'hi' where id = '${uuid(r.id)}'`);
    await upload(r.page, { number: "1204", method: "Rent agreement", file: { name: "agreement.pdf", mimeType: "application/pdf", buffer: PDF } });
    expect((await filesFor(r.id))[0]).toMatch(/\.pdf$/);

    await adminPage.goto("/admin/flats");
    const row = adminPage.getByTestId("flat-check").filter({ hasText: `${meena} T` });
    await row.getByRole("button", { name: "Reject" }).click();
    await row.getByLabel("Reason").selectOption("other");
    await row.getByRole("button", { name: "Reject and delete the file" }).click();
    await expect(row.getByRole("alert")).toContainText("Add a note");
    await row.getByLabel(/Note for the resident/).fill("Please upload page 1 of the agreement");
    await row.getByRole("button", { name: "Reject and delete the file" }).click();
    await expect(row.getByText("file deleted ✓")).toBeVisible();
    const href = decodeURIComponent((await row.getByRole("link", { name: "WhatsApp resident" }).getAttribute("href"))!);
    expect(href).toContain(`नमस्ते ${meena}`);
    expect(href).toContain("Please upload page 1 of the agreement");
    expect(await filesFor(r.id)).toHaveLength(0);

    await r.page.goto("/profile/flat");
    await expect(r.page.getByText("Not accepted")).toBeVisible();
    await expect(r.page.getByText("Note from Aangan: Please upload page 1 of the agreement")).toBeVisible();
    await expect(r.page.getByRole("heading", { name: "Try again" })).toBeVisible();
    await expect(r.page.getByRole("button", { name: "Send for checking" })).toBeVisible();
    await r.context.close();
  });

  test("audit log: entries for enrolment, file open, both deletions and both decisions", async () => {
    await adminPage.goto("/admin/audit");
    const table = adminPage.getByTestId("audit-table");
    for (const action of ["mfa.enrolled", "verification.file_opened", "verification.file_deleted", "verification.approved", "verification.rejected"]) {
      await expect(table.getByText(action, { exact: true }).first()).toBeVisible();
    }
    await adminPage.getByLabel("Action").selectOption("verification.file_deleted");
    await adminPage.getByRole("button", { name: "Show" }).click();
    // The filter is in the address once its rows are here; counting before that counted the unfiltered list
    // (Aditya's yes, 25 Dec 2026: one wait, the check itself is unchanged).
    await adminPage.waitForURL((u) => u.pathname === "/admin/audit" && u.searchParams.get("action") === "verification.file_deleted");
    await expect(table.locator("tbody tr")).toHaveCount(await table.getByText("verification.file_deleted", { exact: true }).count());
  });

  test("a second sign-in of the admin (aal1) must enter a code; a stale code is refused", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    // Supabase: one code per number per 30 s.
    await new Promise((r) => setTimeout(r, Math.max(0, adminSignedInAt + 31_000 - Date.now())));
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const page = await context.newPage();
    await page.goto("/signin/phone");
    await signInWithMobile(page, adminMobile);
    await page.waitForURL((u) => u.pathname === "/");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Enter your authenticator code" })).toBeVisible();
    await expect(page.getByText("Flat checks")).toHaveCount(0);
    await page.getByLabel("6-digit code").fill(totp(adminSecret, Date.now() - 5 * 60_000));
    await page.getByRole("button", { name: "Open the console" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("That code didn't work");
    await page.getByLabel("6-digit code").fill(totp(adminSecret));
    await page.getByRole("button", { name: "Open the console" }).click();
    await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    await context.close();
  });
});

test.describe("S3a · 30-day expiry job", { tag: "@critical" }, () => {
  test("the cron route needs the secret; a request pending > 30 days loses its file and shows Expired", async ({ browser, baseURL, request }) => {
    // S11b Part 0: "Connection: close" on every call. Without it the first two calls leave a kept-alive socket in the
    // pool; the sign-up below takes longer than the server's 5 s keep-alive, and on a busy CI machine (main, run
    // 49919453868) the third call was sent on that socket just as the server closed it → "socket hang up". A test
    // harness race, not the app (Vercel's cron makes one fresh request a day).
    const close = { connection: "close" };
    expect((await request.get("/api/cron/verification-expiry", { headers: close })).status()).toBe(404);
    expect((await request.get("/api/cron/verification-expiry", { headers: { ...close, authorization: "Bearer wrong-secret-wrong-secret" } })).status()).toBe(404);

    const r = await newPerson(browser, baseURL!, `Old${tag()}`);
    await upload(r.page, { number: "303", method: "MyGate screenshot", file: { name: "gate.png", mimeType: "image/png", buffer: PNG } });
    expect(await filesFor(r.id)).toHaveLength(1);
    sql(`update public.verification_request set submitted_at = now() - interval '31 days' where profile_id = '${uuid(r.id)}' and status = 'pending'`);

    const run = await request.get("/api/cron/verification-expiry", { headers: { ...close, authorization: `Bearer ${env.CRON_SECRET}` } });
    expect(run.status()).toBe(200);
    expect(((await run.json()) as { expired: number }).expired).toBeGreaterThanOrEqual(1);
    expect(await filesFor(r.id)).toHaveLength(0);

    await r.page.goto("/profile/flat");
    await expect(r.page.getByText("Expired, please upload again")).toBeVisible();
    await expect(r.page.getByRole("button", { name: "Send for checking" })).toBeVisible();
    await r.context.close();
  });
});

test.describe("S3a · Confirm your flat fits in Hindi + Bigger text", () => {
  test("form, status and Profile row: no sideways scroll, no clipped labels", async ({ browser, baseURL }) => {
    const r = await newPerson(browser, baseURL!, `Hindi${tag()}`, "B24");
    await r.context.addCookies([
      { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
      { name: "aangan_text", value: "large", url: baseURL! },
    ]);
    await r.page.goto("/profile/flat");
    await expect(r.page.getByRole("heading", { name: "अपना फ़्लैट कन्फ़र्म करें", level: 1 })).toBeVisible();
    expect(await noHorizontalOverflow(r.page)).toBe(true);
    await r.page.getByLabel("फ़्लैट नंबर").fill("1204");
    await r.page.getByRole("button", { name: "मेंटेनेंस बिल" }).click();
    await r.page.locator('input[type="file"]').setInputFiles({ name: "a-very-long-file-name-from-whatsapp-IMG-20261130-WA0042-final-final.png", mimeType: "image/png", buffer: PNG });
    expect(await noHorizontalOverflow(r.page)).toBe(true);
    await r.page.getByRole("button", { name: "जाँच के लिए भेजें" }).click();
    await expect(r.page.getByText("जाँच हो रही है")).toBeVisible();
    expect(await noHorizontalOverflow(r.page)).toBe(true);
    await r.page.goto("/profile");
    await expect(r.page.getByRole("link", { name: /अपना फ़्लैट कन्फ़र्म करें/ })).toBeVisible();
    expect(await noHorizontalOverflow(r.page)).toBe(true);
    await r.context.close();
  });
});

test.describe("S3a · Face ID on an account with an authenticator app", { tag: "@critical" }, () => {
  test.skip(({ browserName }) => browserName !== "chromium", "virtual authenticator is Chromium-only");

  test("remove asks for the authenticator code first, then removes; no offer sheet at aal1", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const a = await newPerson(browser, baseURL!, `Pk${tag()}`);
    const cdp = await a.context.newCDPSession(a.page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    await a.page.goto("/profile/settings");
    await a.page.getByRole("button", { name: "Add this device" }).click();
    await expect(a.page.getByText("Done. Next time, sign in with one touch.")).toBeVisible();

    // The account gets an authenticator app (admin set-up).
    sql(`update public.profile set roles = '{resident,admin}' where id = '${uuid(a.id)}'`);
    await a.page.goto("/admin");
    const address = `pk${a.mobile}@example.com`;
    await a.page.getByLabel("Email").fill(address);
    await a.page.getByRole("button", { name: "Send a code to this email" }).click();
    await a.page.getByLabel("Code from the email").fill(await emailCode(address));
    await a.page.getByRole("button", { name: "Add this email" }).click();
    await a.page.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await a.page.locator("code").innerText()).trim();
    await a.page.getByLabel("6-digit code").fill(totp(secret));
    await a.page.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(a.page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

    // A new sign-in (aal1) on another browser: Supabase refuses passkey changes until the code.
    await new Promise((r) => setTimeout(r, 31_000)); // one SMS code per number per 30 s
    const c2 = await browser.newContext();
    await returning(c2, baseURL!);
    const p2 = await c2.newPage();
    await p2.goto("/signin/phone");
    await signInWithMobile(p2, a.mobile);
    await p2.waitForURL((u) => u.pathname === "/");
    await expect(p2.getByRole("dialog", { name: "Sign in with Face ID or fingerprint next time?" })).toHaveCount(0);
    await p2.goto("/profile/settings");
    const section = p2.getByRole("region", { name: "Face ID & fingerprint" });
    await section.getByRole("button", { name: /^Remove / }).click();
    await p2.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
    await expect(section.getByText("Enter your authenticator code first")).toBeVisible();
    await section.getByLabel("6-digit code").fill("000000");
    await section.getByRole("button", { name: "Continue" }).click();
    await expect(section.getByRole("alert")).toContainText("That code didn't work");
    await section.getByLabel("6-digit code").fill(totp(secret));
    await section.getByRole("button", { name: "Continue" }).click();
    await expect(p2.getByText("Removed. Codes work as before.")).toBeVisible();
    await p2.reload();
    await expect(p2.getByRole("region", { name: "Face ID & fingerprint" }).getByText("Not turned on yet.")).toBeVisible();
    await c2.close();
    await a.context.close();
  });
});

test.describe("S3a · slow phones", () => {
  test("a flat number typed before the page finished loading is kept", async ({ browser, baseURL }) => {
    const r = await newPerson(browser, baseURL!, `Slow${tag()}`);
    let release!: () => void;
    const gate = new Promise<void>((res) => (release = res));
    await r.page.route("**/_next/static/chunks/**", async (route) => {
      await gate;
      await route.continue();
    });
    await r.page.goto("/profile/flat", { waitUntil: "domcontentloaded" });
    await r.page.getByLabel("Flat number").fill("707"); // React hasn't started yet
    release();
    await settled(r.page);
    await expect(r.page.getByLabel("Flat number")).toHaveValue("707");
    await expect(r.page.getByText("Your flat: B2-707")).toBeVisible();
    await r.page.unroute("**/_next/static/chunks/**");
    await r.page.getByRole("button", { name: "Maintenance bill" }).click();
    await r.page.locator('input[type="file"]').setInputFiles({ name: "bill.png", mimeType: "image/png", buffer: PNG });
    await r.page.getByRole("button", { name: "Send for checking" }).click();
    await expect(r.page.getByText("Being checked")).toBeVisible();
    await r.context.close();
  });
});

test.describe("S3a · /admin is hidden", { tag: "@critical" }, () => {
  test("guests and residents get a plain 404; no admin link anywhere in the resident app", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    expect((await page.goto("/admin"))?.status()).toBe(404);
    expect((await page.goto("/admin/audit"))?.status()).toBe(404);
    await page.goto("/signin/phone");
    await signInWithMobile(page, randomMobile());
    await nameAndConsent(page, "Nisha", "R");
    await page.waitForURL((u) => u.pathname === "/");
    expect((await page.goto("/admin"))?.status()).toBe(404);
    await page.goto("/profile");
    await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
    await page.goto("/profile/settings");
    await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  });
});
