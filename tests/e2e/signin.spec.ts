import { expect, test, type Page } from "./fixtures";

/** Tap Continue and wait until the screen has actually changed (avoids double-taps mid-navigation). */
async function next(page: Page) {
  const before = page.url();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL((u) => u.toString() !== before);
}
import { emailCode, hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, settled, signInWithMobile, switchLanguage } from "./helpers";
import { sql } from "./phone-helpers";

/**
 * S2 sign-in against the LOCAL Supabase (supabase start): real Supabase Auth, the real Send SMS
 * Hook (stores Supabase's code, sends nothing), the fake Firebase stand-in in the browser (code
 * 123456, src/lib/phone/fake-client.ts) and its fake token on the server, and Mailpit for email codes.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");

async function buildDanceDraft(page: import("@playwright/test").Page) {
  await page.goto("/onboarding/host");
  await page.getByText("Class or coaching").click();
  await next(page);
  await page.getByRole("button", { name: "Dance" }).click();
  await next(page);
  await page.getByRole("radio", { name: "Block B", exact: true }).click();
  await page.getByRole("radio", { name: "B2", exact: true }).click();
  await next(page);
  await next(page);
  await page.waitForURL((u) => u.pathname === "/signin"); // R3a: the mobile number is asked right here
}

test.describe("S2 · sign-in + consent", { tag: "@critical" }, () => {
  test("3 · host: Class → Dance → preview → mobile code → consent → draft checklist 3 of 9", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await buildDanceDraft(page);
    await signInWithMobile(page, randomMobile());
    await nameAndConsent(page);
    await expect(page).toHaveURL(/\/host$/);
    // S4: created · signed in · mobile ✓ (signed in by SMS) of 9 (photos, about you, when, host states, flat, publish open).
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "3 of 9 done");
    await expect(page.getByText("Asha's Dance class")).toBeVisible();
    await expect(page.getByText("Coming in the next update")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Add 2–6 photos of the space/ })).toBeVisible();
    // S3a: "Confirm your flat" is live and opens Profile → Confirm your flat.
    await page.getByRole("link", { name: /Confirm your flat/ }).click();
    await expect(page).toHaveURL(/\/profile\/flat$/);
    await page.goBack();
    // S5: "Add your first batch" is back as an optional nudge — outside the checklist, never blocks publishing.
    await expect(page.getByTestId("batches-card")).toContainText("Add your first batch");
    await expect(page.getByTestId("batches-card")).toContainText("Optional");
    // One way into help (Aditya, 4 Dec): "Need help?" → WhatsApp Aditya · Write to Aangan · Email.
    await settled(page);
    await page.getByTestId("need-help").click();
    await expect(page.getByTestId("help-whatsapp")).toHaveAttribute("href", /wa\.me\/.*text=Hi%20Aditya/);
    await expect(page.getByTestId("ask-aangan")).toHaveAttribute("href", "/profile/help#ask");
    await expect(page.getByTestId("help-email")).toHaveAttribute("href", "mailto:aanganhaat.app@gmail.com");
    await expect(page.getByRole("link", { name: "Need help? WhatsApp Aditya" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Or email us/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
    // The host draft no longer lives on the phone.
    expect(await page.evaluate(() => localStorage.getItem("aangan.hostDraft.v1"))).toBeNull();
  });

  test("signed-in resident: Profile → Set up your page → straight to the host steps (no welcome screens) → draft", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/signin/phone");
    await signInWithMobile(page, randomMobile());
    await nameAndConsent(page, "Meera", "Rao");
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
    await page.goto("/profile");
    // S9c H-3: no "Your page" / "Set up your page" on Home any more; Profile's ideas card carries it.
    await expect(page.getByTestId("start-page")).toContainText("set up your page");
    await page.getByTestId("start-page").click();
    await expect(page).toHaveURL(/\/onboarding\/host\?s=1$/);
    await page.getByText("Class or coaching").click();
    await next(page);
    await page.getByRole("button", { name: "Dance" }).click();
    await next(page);
    await page.getByRole("radio", { name: "Block B", exact: true }).click();
    await page.getByRole("radio", { name: "B2", exact: true }).click();
    await next(page);
    await next(page);
    await page.waitForURL("**/host", { timeout: 20_000 }); // already signed in: the draft is saved straight away
    await expect(page.getByText("Meera's Dance class")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your page is a draft" })).toBeVisible(); // R2a: said on My page itself
    await page.goto("/host/more");
    await expect(page.locator('[data-more-row="sign-out"]')).toBeVisible();
    await expect(page.getByTestId("start-page")).toHaveCount(0);
  });

  test("4 · declining 'I am 18 or older' blocks the account", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/signin/phone");
    const mobile = randomMobile();
    await signInWithMobile(page, mobile);
    await page.waitForURL("**/signin/name");
    await page.getByLabel("First name").fill("Kid");
    // R3a: the choices are on this same screen, both unticked.
    await expect(page.getByLabel("I am 18 or older")).not.toBeChecked();
    await expect(page.getByLabel("I accept the Terms of Use and Privacy Notice")).not.toBeChecked();
    // Only account-level consents at sign-up (no photo / batch-mate toggles).
    await expect(page.getByText(/photo/i)).toHaveCount(0);
    await expect(page.getByText(/batch-mate/i)).toHaveCount(0);
    await expect(page.getByRole("switch", { name: "Send me alerts about my classes and orders" })).toHaveAttribute("aria-checked", "false");
    await page.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
    await page.getByRole("button", { name: "Agree and continue" }).click();
    await expect(page.getByText("Aangan Haat accounts are for adults (18+).")).toBeVisible();
    await expect(page).toHaveURL(/\/signin\/name$/);
    // Leaving and coming back still lands on the choices: no way around them, and nothing was agreed for them.
    await page.goto("/");
    await expect(page).toHaveURL(/\/signin\/name$/);
    await expect(page.getByLabel("I am 18 or older")).not.toBeChecked();
    expect(sql(`select count(*) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}'`)).toBe("0");
  });

  test("a number typed before the page finished loading still sends (slow phones)", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route("**/_next/static/chunks/**", async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto("/signin/phone", { waitUntil: "domcontentloaded" });
    await page.getByLabel("Mobile number").fill(randomMobile()); // React hasn't started yet
    release();
    await page.waitForFunction(() => document.querySelector("button[type=submit]") && !(document.querySelector("button[type=submit]") as HTMLButtonElement).disabled);
    await settled(page);
    await page.getByRole("button", { name: "Send code by SMS" }).click();
    await expect(page.getByText("We sent a code to")).toBeVisible();
  });

  test("Continue with Google is a plain link that hands off to Supabase's Google sign-in", async ({ page, context, baseURL, request }) => {
    await returning(context, baseURL!);
    await page.goto("/signin?as=host");
    const link = page.getByRole("link", { name: "Continue with Google" });
    await expect(link).toHaveAttribute("href", /^\/auth\/google\?as=host&next=%2F$/);
    const res = await request.get("/auth/google?as=host&next=%2F", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    const to = new URL(res.headers()["location"]!);
    expect(to.pathname).toBe("/auth/v1/authorize");
    expect(to.searchParams.get("provider")).toBe("google");
    expect(to.searchParams.get("redirect_to")).toMatch(/\/auth\/callback$/);
    expect(res.headers()["set-cookie"]).toMatch(/aangan_signin=/);
    expect(res.headers()["set-cookie"]).toMatch(/code-verifier/);
  });

  test("wrong code is refused, the right one signs in", { tag: "@smoke" }, async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/signin/phone");
    await page.getByLabel("Mobile number").fill(randomMobile());
    await page.getByRole("button", { name: "Send code by SMS" }).click();
    await expect(page.getByText("Resend in 30 s")).toBeVisible();
    await page.getByLabel("Enter the 6-digit code").fill("000000");
    await expect(page.getByText("That code didn't work")).toBeVisible();
    await page.getByLabel("Enter the 6-digit code").fill("123456");
    await expect(page).toHaveURL(/\/signin\/name$/);
  });

  test("6 · email: 6-digit code (not a link) → resident may skip adding a mobile → signed in", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
    await page.goto("/signin/email");
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("Enter the 6-digit code").fill(await emailCode(email));
    await nameAndConsent(page, "Ravi", "");
    await expect(page).toHaveURL(/\/signin\/mobile$/);
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "Ravi" })).toBeVisible();
    // S9c V-5: email and mobile are inside Edit profile.
    await page.goto("/profile/name");
    await expect(page.getByText(email)).toBeVisible();
  });

  test("email account adds a mobile with an SMS code", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const email = `e2e-m-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
    await page.goto("/signin/email");
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("Enter the 6-digit code").fill(await emailCode(email));
    await nameAndConsent(page, "Meera", "S");
    await expect(page).toHaveURL(/\/signin\/mobile$/);
    const mobile = randomMobile();
    await signInWithMobile(page, mobile);
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/profile/name");
    await expect(page.getByText(`+91 ${mobile}`)).toBeVisible();
  });

  test("7 · stays signed in after a restart; Bigger text holds in English and Hindi; sign out", async ({ page, context, baseURL, browser }) => {
    await returning(context, baseURL!);
    await page.goto("/signin/phone");
    await signInWithMobile(page, randomMobile());
    await nameAndConsent(page, "Venkataraghavan", "Subramaniam-Chakravarthy");
    await expect(page).toHaveURL(/\/signin\/mobile$|\/$/);
    if (page.url().includes("/signin/mobile")) await page.getByRole("button", { name: "Skip for now" }).click();

    // "Close the app and reopen": a brand-new page in a new context with the same cookies.
    const cookies = await context.cookies();
    const auth = cookies.filter((c) => c.name.startsWith("sb-"));
    expect(auth.length).toBeGreaterThan(0);
    for (const c of auth) {
      expect(c.httpOnly).toBe(true);
      // We ask for 400 days; Chrome keeps 400, Safari/WebKit caps at 365. Both cover the 12-month rule,
      // and every visit renews the cookie.
      expect(c.expires - Date.now() / 1000).toBeGreaterThan(364 * 24 * 3600);
    }
    const again = await browser.newContext({ ...test.info().project.use });
    await again.addCookies(cookies);
    const p2 = await again.newPage();
    await p2.goto(`${baseURL}/profile`);
    await expect(p2.getByRole("heading", { name: /Venkataraghavan/ })).toBeVisible();

    await p2.getByRole("switch", { name: "Bigger text" }).click();
    await expect(p2.locator("html")).toHaveAttribute("data-text", "large");
    for (const path of ["/", "/profile", "/saved", "/activities"]) {
      await p2.goto(`${baseURL}${path}`);
      expect(await noHorizontalOverflow(p2), path).toBe(true);
    }
    await switchLanguage(p2, "hi");
    // The language switch saves + refreshes in the background; let it finish before navigating away
    // (WebKit raced here: the refresh landed on top of the next page.goto).
    // The refresh has landed only when the server-drawn page is in Hindi: the bar at the bottom reads "मेरी ऐक्टिविटी".
    await expect(p2.getByRole("navigation").getByText("मेरी ऐक्टिविटी")).toBeVisible();
    await settled(p2);
    for (const path of ["/", "/profile", "/signin/consent", "/onboarding/host?s=1"]) {
      await p2.goto(`${baseURL}${path}`);
      // Already agreed: Consent sends the person on to Home after its loading screen. Wait for it, so it can't
      // land on top of the next page.
      if (path === "/signin/consent") await p2.waitForURL(`${baseURL}/`);
      expect(await noHorizontalOverflow(p2), `hi ${path}`).toBe(true);
    }
    await p2.goto(`${baseURL}/profile`);
    await p2.getByRole("button", { name: "साइन आउट करें" }).click();
    await expect(p2).toHaveURL(/\/$/);
    await p2.goto(`${baseURL}/profile`);
    await expect(p2.getByRole("link", { name: "साइन इन करें" })).toBeVisible();
    await again.close();
  });

  test("hosts must add a mobile (no skip) when they sign in by email", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/onboarding/host");
    await page.getByText("Home food").click();
    await next(page);
    await page.getByRole("button", { name: "Tiffin" }).click();
    await next(page);
    await page.getByRole("button", { name: "Clubhouse" }).click();
    await next(page);
    await next(page);
    const email = `e2e-h-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
    await page.getByRole("link", { name: "Continue with email" }).click();
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("Enter the 6-digit code").fill(await emailCode(email));
    await nameAndConsent(page, "Sunita", "R");
    await expect(page).toHaveURL(/\/signin\/mobile$/);
    await expect(page.getByRole("button", { name: "Skip for now" })).toHaveCount(0);
    await signInWithMobile(page, randomMobile());
    await expect(page).toHaveURL(/\/host$/);
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "3 of 12 done"); // S11a: food adds FSSAI + the declaration; Part F: + one menu item on; publish waits for all three
  });
});
