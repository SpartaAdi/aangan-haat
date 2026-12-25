import { expect, test, type BrowserContext, type Page } from "./fixtures";
import { cspFrom, ENFORCED, watchCsp } from "./csp-helpers";
import { emailCode, hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile, untilLive } from "./helpers";
import { digits, q, sql, tag, uuid } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S12c Part B · the blocking security header (CSP_ENFORCE=1, as CI runs every phone test) breaks nothing people use:
 * every sign-in way, photo upload, alerts opt-in, the Excel downloads (Fees, jobs, my data), WhatsApp and UPI links,
 * and the admin console, each with zero CSP violations. Plus: with CSP_ENFORCE unset the header is Report-Only
 * (the second server, :3101, always runs unset). Real SMS through Firebase reCAPTCHA can't run here (fake phone
 * adapter, no Google network): tests/e2e/firebase-live.spec.ts covers it against a deployed URL, then W23-M1.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });
test.use({ serviceWorkers: "allow" });

const RUN = tag();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

type Who = { context: BrowserContext; page: Page; mobile: string; id: string; csp: Awaited<ReturnType<typeof watchCsp>> };
let host: Who;
const ids = { cls: "", svc: "" };

const offUrl = (baseURL: string) => {
  const u = new URL(baseURL);
  u.port = String(Number(u.port) + 1);
  return u.origin;
};

const none = (who: { csp: { list: () => string[] } }, where: string) => expect(who.csp.list(), `CSP violations · ${where}`).toEqual([]);

test.describe("S12c · blocking CSP: everything people use still works", { tag: "@critical" }, () => {
  test("the header: blocking when CSP_ENFORCE=1, Report-Only when unset (same policy, still reporting)", async ({ request, baseURL }) => {
    const on = cspFrom((await request.get(`${baseURL}/terms`)).headers());
    expect(on.header).toBe(ENFORCED ? "enforce" : "report-only");
    expect(on.policy).toContain("report-uri /api/csp-report");
    const off = cspFrom((await request.get(`${offUrl(baseURL!)}/terms`)).headers());
    expect(off.header, ":3101 runs with CSP_ENFORCE unset").toBe("report-only");
    expect(off.policy).toContain("report-uri /api/csp-report");
    // Same policy text either way (only the nonce differs).
    const strip = (p: string) => p.replace(/'nonce-[^']+'/, "'nonce-x'");
    expect(strip(on.policy)).toBe(strip(off.policy));
  });

  test("sign-in screens: SMS (code accepted), email code, Google button; zero violations", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext();
    const csp = await watchCsp(context);
    await returning(context, baseURL!);
    const page = await context.newPage();
    await page.goto("/signin");
    await expect(page.locator("main a[href^='/auth/google']")).toBeVisible();
    // SMS: the screen renders and the code is accepted (fake phone adapter in CI; real Firebase in firebase-live).
    const mobile = randomMobile();
    await page.goto("/signin/phone?as=host");
    await signInWithMobile(page, mobile);
    await nameAndConsent(page, "Kiran", "Rao");
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
    await settled(page);
    host = { context, page, mobile, id: uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`)), csp };
    none(host, "SMS sign-in");
    // Email code, in a fresh browser.
    const ctx2 = await browser.newContext();
    const csp2 = await watchCsp(ctx2);
    await returning(ctx2, baseURL!);
    const p2 = await ctx2.newPage();
    const email = `csp-${RUN}-${Date.now()}@example.com`;
    await p2.goto("/signin/email");
    await p2.getByLabel("Email address").fill(email);
    await p2.getByRole("button", { name: "Email me a code" }).click();
    await p2.getByLabel("Enter the 6-digit code").fill(await emailCode(email));
    await nameAndConsent(p2, "Ravi", "");
    await expect(p2).toHaveURL(/\/signin\/mobile$/);
    expect(csp2.list(), "CSP violations · email sign-in").toEqual([]);
    await ctx2.close();
  });

  test("passkey: turn on, sign out, one touch back in (Chromium's virtual authenticator); zero violations", async ({ browser, baseURL, browserName }) => {
    test.skip(browserName !== "chromium", "WebKit has no virtual authenticator (passkeys.spec.ts note)");
    const context = await browser.newContext();
    const csp = await watchCsp(context);
    await returning(context, baseURL!);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    await page.goto("/signin/phone");
    await signInWithMobile(page, randomMobile());
    await nameAndConsent(page, "Meera", "S");
    await page.waitForURL((u) => u.pathname === "/");
    const sheet = page.getByRole("dialog", { name: "Sign in with Face ID or fingerprint next time?" });
    await sheet.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByText("Done. Next time, sign in with one touch.")).toBeVisible();
    await page.goto("/profile");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await page.goto("/signin");
    await page.getByRole("button", { name: "Sign in with Face ID / fingerprint" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await expect(page.getByRole("heading", { name: "Namaste, Meera" })).toBeVisible();
    expect(csp.list(), "CSP violations · passkey").toEqual([]);
    await context.close();
  });

  test("host: photo upload, Fees Excel + UPI test link, jobs Excel, WhatsApp share; zero violations", async ({ baseURL }) => {
    test.setTimeout(120_000);
    const tower = "(select id from public.tower where code = 'B2')";
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = ${tower} where id = '${host.id}'`);
    ids.cls = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at, upi_id)
                        values ('${host.id}', 'class', 'dance', ${q(`Kiran Kathak ${RUN}`)}, 'tower', ${tower}, '{5-7}', 'Kathak for children, every week.', now(), 'live', now(), 'kiran@okicici') returning id`));
    ids.svc = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
                        values ('${host.id}', 'service', 'tailoring', ${q(`Kiran Tailoring ${RUN}`)}, 'tower', ${tower}, '{everyone}', 'Tailoring from home in Tulip Violet.', 'Mon to Sat, 11 AM to 6 PM', now(), 'live', now()) returning id`));
    const batch = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                            values ('${ids.cls}', 'Juniors', '{1,3,5}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`));
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
                    values ('${ids.cls}', '9990001299', 'Ritu', 'Bina', '5-7', 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batch}', s.id, private.india_today() - 10 from s`);
    sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit) values ('${ids.svc}', 'service', 'Blouse stitching', 45000, 'per blouse')`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${host.id}', 'launch-1', 'en') on conflict do nothing`);
    const p = host.page;
    const choose = (id: string) => host.context.addCookies([{ name: "aangan_page", value: id, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
    // Anything leaving the app (WhatsApp, UPI) is answered here, so the check never depends on the internet.
    await host.context.route(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//, (r) => r.fulfill({ status: 200, body: "ok" }));

    await choose(ids.cls);
    await p.goto("/host/photos");
    await settled(p);
    await p.getByTestId("photo-input").setInputFiles({ name: "room.png", mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.from(`#${RUN}`)]) });
    await expect(p.getByTestId("photo-item")).toHaveCount(1, { timeout: 20_000 });
    // The photo itself shows (img-src: Supabase storage / blob).
    await expect.poll(() => p.getByTestId("photo-item").locator("img").first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    none(host, "photo upload");

    await p.goto("/host/fees");
    const upi = p.getByTestId("upi-open").and(p.getByLabel(/kiran@okicici/)); // the class page's line; the service has no ID yet
    await untilLive(upi);
    await upi.click();
    await expect(p.getByTestId("upi-test")).toHaveAttribute("href", /^upi:\/\/pay\?/);
    await p.keyboard.press("Escape");
    await expect(p.getByTestId("upi-sheet")).toHaveCount(0);
    const [fees] = await Promise.all([p.waitForEvent("download"), p.getByTestId("fees-export").click()]);
    expect(fees.suggestedFilename()).toMatch(/\.xlsx$/);
    none(host, "Fees Excel");

    await choose(ids.svc);
    await p.goto("/host/catalog/jobs");
    const [jobs] = await Promise.all([p.waitForEvent("download"), p.getByTestId("catalog-export").click()]);
    expect(jobs.suggestedFilename()).toMatch(/^aangan-jobs-\d{4}-\d{2}-\d{2}\.xlsx$/);
    none(host, "jobs Excel");

    // WhatsApp: the page's share link (a plain link, not blocked by CSP; the tap opens WhatsApp).
    await p.goto("/host/catalog/share");
    await expect(p.getByTestId("catalog-share-wa")).toHaveAttribute("href", /wa\.me|whatsapp/);
    none(host, "WhatsApp share");
  });

  test("resident: alerts opt-in and Download my data; zero violations", async ({ browserName }) => {
    test.setTimeout(90_000);
    const p = host.page;
    sql(`update public.profile set last_mode = 'resident' where id = '${host.id}'`);
    if (browserName === "webkit") await host.context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    await p.goto("/profile/alerts");
    const box = p.getByTestId("alerts-switch");
    await expect(box).toBeVisible();
    if ((await box.getAttribute("data-state")) !== "on") {
      await box.getByRole("switch").click();
      await expect(box).toHaveAttribute("data-state", "on");
    }
    none(host, "alerts opt-in");
    await p.goto("/profile/data");
    const [mine] = await Promise.all([p.waitForEvent("download"), p.getByTestId("data-download").click()]);
    expect(mine.suggestedFilename()).toMatch(/^aangan-my-data-\d{4}-\d{2}-\d{2}\.xlsx$/);
    none(host, "my data");
  });

  test("admin: email + authenticator sign-in, home, Reports, Pages; zero violations", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext();
    const csp = await watchCsp(context);
    await returning(context, baseURL!);
    const p = await context.newPage();
    const mobile = randomMobile();
    await p.goto("/signin/phone");
    await signInWithMobile(p, mobile);
    await nameAndConsent(p, "Aditya", "S");
    await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
    const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
    sql(`update public.profile set roles = '{resident,admin}' where id = '${id}'`);
    await p.goto("/admin");
    const address = `admin-${mobile}@example.com`;
    await p.getByLabel("Email").fill(address);
    await p.getByRole("button", { name: "Send a code to this email" }).click();
    await p.getByLabel("Code from the email").fill(await emailCode(address));
    await p.getByRole("button", { name: "Add this email" }).click();
    await p.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await p.locator("code").innerText()).trim();
    await p.getByLabel("6-digit code").fill(totp(secret));
    await p.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(p.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    for (const path of ["/admin/reports", "/admin/pages"]) {
      await p.goto(path);
      await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
    }
    expect(csp.list(), "CSP violations · admin").toEqual([]);
    await context.close();
  });

  test("and the host's whole session had none", async () => {
    none(host, "host session");
    await host.context.close();
  });
});
