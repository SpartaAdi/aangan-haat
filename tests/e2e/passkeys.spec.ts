import { expect, test, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile, watchRequests } from "./helpers";

/**
 * S2b · Face ID / fingerprint (passkeys) against the LOCAL Supabase (rp_id localhost, origin :3100),
 * with Chromium's virtual authenticator standing in for Face ID. WebKit has no virtual authenticator,
 * so the ceremony tests run on Chromium only; the "flag off hides everything" test runs on both.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");

const offUrl = (baseURL: string) => {
  const u = new URL(baseURL);
  u.port = String(Number(u.port) + 1);
  return u.origin;
};

/** A phone with Face ID / fingerprint that says yes (or no, to simulate a cancelled prompt). */
async function faceId(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return {
    refuse: () => cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: false }),
    accept: () => cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: true }),
    count: async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials.length,
    /** The account label stored with the first passkey (what iPhone's sheet shows). */
    label: async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials[0]?.userName,
  };
}

async function signUp(page: Page, first = "Meera") {
  await page.goto("/signin/phone");
  await signInWithMobile(page, randomMobile());
  await nameAndConsent(page, first, "S");
  await page.waitForURL((u) => u.pathname === "/");
}

async function signOut(page: Page) {
  await page.goto("/profile");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL((u) => u.pathname === "/");
}

const OFFER = "Sign in with Face ID or fingerprint next time?";
/** "Added 7 Oct 2027". English (India) shortens September to four letters: "Added 7 Sept 2027". */
const ADDED = /^Added \d{1,2} \w{3,4} \d{4}$/;
const PK_BUTTON = "Sign in with Face ID / fingerprint";

/**
 * No Face ID button on this sign-in screen. It is drawn a moment after the last file has come: one look right after
 * idle() stayed green with the button on its way (R5a, tried with the hint left on the phone). So: the screen has
 * started, nothing is on the way, and then ten looks, one per drawn picture.
 */
async function noFaceIdButton(page: Page, idle: () => Promise<void>) {
  await settled(page);
  await idle();
  for (let look = 0; look < 10; look++) {
    expect(await page.getByRole("button", { name: PK_BUTTON }).count(), "Face ID button").toBe(0);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
}

/**
 * Home does not offer Face ID. The offer's code comes late, waits 700 ms (a browser timer, run at once here: the test
 * has installed the fake clock), asks the server and then draws its sheet. Five quick looks were over before that in 4
 * of 6 runs (R5a, tried with the offer allowed; it came at look 12 at the latest). So: look again and again for 2.5 s.
 */
async function noOffer(page: Page, idle: () => Promise<void>) {
  const from = Date.now();
  do {
    await idle();
    await page.clock.runFor(1_000);
    await idle();
    await expect(page.getByRole("dialog", { name: OFFER })).toHaveCount(0);
  } while (Date.now() - from < 2_500);
}

test.describe("S2b · passkeys (flag on)", { tag: "@critical" }, () => {
  test.skip(({ browserName }) => browserName !== "chromium", "virtual authenticator is Chromium-only");

  test("offer → turn on → sign out → one-touch sign-in → remove → falls back to codes", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const device = await faceId(context, page);
    await signUp(page);

    // 1. The offer appears on Home after name + consent, and turning it on creates the passkey.
    const sheet = page.getByRole("dialog", { name: OFFER });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByText("Done. Next time, sign in with one touch.")).toBeVisible();
    expect(await device.count()).toBe(1);
    // S3a polish: the phone's sheet names the person + app, never the phone number. Supabase still
    // verified the registration (the one-touch sign-in below uses this passkey).
    expect(await device.label()).toBe("Meera · Aangan Haat");
    expect((await context.cookies()).find((c) => c.name === "ah_pk")).toMatchObject({ value: "1", httpOnly: false });

    // Profile → Settings lists it by device type + date (no user agent). S9c V-7: added on this phone → no "Add this device".
    await page.goto("/profile/settings");
    const section = page.getByRole("region", { name: "Face ID & fingerprint" });
    await expect(section.getByText(/^(iPhone|Android phone|Computer)$/)).toBeVisible();
    await expect(section.getByText(ADDED)).toBeVisible();
    await expect(section.getByTestId("passkey-here")).toHaveText("This phone is set up.");
    await expect(section.getByRole("button", { name: "Add this device" })).toHaveCount(0);

    // 2. Sign out → the Face ID button goes FIRST (device hint) → one touch → Home.
    await signOut(page);
    await page.goto("/signin");
    const buttons = page.locator("main").getByRole("button").or(page.locator("main").getByRole("link"));
    await expect(buttons.first()).toHaveText(PK_BUTTON);
    await page.getByRole("button", { name: PK_BUTTON }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await expect(page.getByRole("heading", { name: "Namaste, Meera" })).toBeVisible();
    // Signed in with httpOnly session cookies set by our server; no offer this time (hint present).
    expect((await context.cookies()).filter((c) => c.name.startsWith("sb-")).every((c) => c.httpOnly)).toBe(true);
    await expect(page.getByRole("dialog", { name: OFFER })).toHaveCount(0);

    // 5. Remove it (confirm sheet) → "Not turned on yet."
    await page.goto("/profile/settings");
    await page.getByRole("button", { name: /^Remove .*, added / }).click();
    const confirm = page.getByRole("dialog", { name: /^Remove .*\?$/ });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(page.getByText("Removed. Codes work as before.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Face ID & fingerprint" }).getByText("Not turned on yet.")).toBeVisible();
    expect((await context.cookies()).find((c) => c.name === "ah_pk")).toBeUndefined();

    // Sign out → no hint in this browser tab any more → no Face ID button (no iPhone "scan QR code" sheet).
    await signOut(page);
    // An empty screen in between (R5a): Home is still asking for its tabs here, and once Home is gone nobody reports
    // those requests as ended. idle() then waited for them until the timeout.
    await page.goto("about:blank");
    const idle = watchRequests(page);
    await page.goto("/signin");
    await expect(page.getByLabel("Mobile number")).toBeVisible();
    await noFaceIdButton(page, idle);
    // A phone that still has the hint (passkey removed from another device): the old passkey is refused → quiet fallback.
    await context.addCookies([{ name: "ah_pk", value: "1", url: baseURL! }]);
    await page.reload();
    await page.getByRole("button", { name: PK_BUTTON }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("Face ID sign-in was removed for this phone. Use a code instead.");
    await expect(page.locator("main").getByRole("alert")).toContainText("Error code for support: webauthn_");
    await expect(page).toHaveURL(/\/signin$/);
    for (const name of ["Continue with Google", "Continue with email"]) {
      await expect(page.getByRole("link", { name })).toBeVisible();
    }
    await expect(page.getByLabel("Mobile number")).toBeVisible();
    // …and the browser forgot the hint, so next time there's no Face ID button here.
    expect((await context.cookies()).find((c) => c.name === "ah_pk")).toBeUndefined();
    // A code still signs in: the box takes a number and sends the code.
    await page.getByLabel("Mobile number").fill(randomMobile());
    await page.getByRole("button", { name: "Send code by SMS" }).click();
    await expect(page.getByText("We sent a code to")).toBeVisible();
  });

  test("1 · a RETURNING account signing in with an SMS code gets the offer on Home", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const mobile = randomMobile();
    // First visit: make the account, leave without answering the offer.
    const first = await browser.newContext();
    const p1 = await first.newPage();
    await returning(first, baseURL!);
    await p1.goto("/signin/phone");
    await signInWithMobile(p1, mobile);
    await nameAndConsent(p1, "Aditi", "B");
    await p1.waitForURL((u) => u.pathname === "/");
    await first.close();
    await new Promise((r) => setTimeout(r, 31_000)); // Supabase: one code per number per 30 s
    // Later, on this phone: sign in with a code only.
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await returning(ctx, baseURL!);
    await faceId(ctx, page);
    await page.goto("/signin");
    await signInWithMobile(page, mobile);
    await page.waitForURL((u) => u.pathname === "/");
    await expect(page.getByRole("dialog", { name: OFFER })).toBeVisible();
    await ctx.close();
  });

  test("a browser tab that never used Face ID shows no Face ID button", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await faceId(context, page);
    const idle = watchRequests(page);
    await page.goto("/signin");
    await expect(page.getByRole("link", { name: "Continue with email" })).toBeVisible();
    await noFaceIdButton(page, idle);
  });

  test("4 · cancelling the Face ID prompt keeps every option, one short line, no error wall", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const device = await faceId(context, page);
    await device.refuse();
    await context.addCookies([{ name: "ah_pk", value: "1", url: baseURL! }]);
    await page.goto("/signin");
    await page.getByRole("button", { name: PK_BUTTON }).click();
    const alert = page.locator("main").getByRole("alert");
    await expect(alert).toContainText("Face ID sign-in didn't work. Use a code instead.");
    await expect(alert).toContainText("Error code for support: NotAllowedError");
    await expect(page).toHaveURL(/\/signin$/);
    await expect(page.getByRole("link", { name: "Continue with Google" })).toBeVisible();
    await expect(page.getByRole("button", { name: PK_BUTTON })).toBeEnabled();
  });

  test("Not now → the offer stays away (30 days); Add this device from Profile still works", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const device = await faceId(context, page);
    await signUp(page, "Ravi");
    const sheet = page.getByRole("dialog", { name: OFFER });
    await expect(sheet).toBeVisible();
    // iPhone regression (29 Nov): a stray tap outside must NOT close it (that was counted as "Not now").
    const idle = watchRequests(page);
    await page.mouse.click(20, 120);
    await idle(); // S-TEST: the tap has been handled (was a 500 ms sleep); a closing sheet turns data-state "closed" at once
    await expect(sheet).toHaveAttribute("data-state", "open");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Not now" }).click();
    await expect(sheet).toHaveCount(0);
    await idle(); // "Not now" sends one count in the background; after a reload nobody reports its answer any more
    // S-TEST (was a 1.5 s sleep): the offer opens 700 ms after Home starts (a browser timer), then asks the server.
    // Fake clock: run that timer at once, then wait until every request it started has answered.
    await page.clock.install();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Namaste, Ravi" })).toBeVisible();
    await noOffer(page, idle);

    // S9c V-7: this phone's passkey is gone, so "Add this device" is back.
    await page.goto("/profile/settings");
    await page.getByRole("button", { name: "Add this device" }).click();
    await expect(page.getByText("Done. Next time, sign in with one touch.")).toBeVisible();
    expect(await device.count()).toBe(1);
    await expect(page.getByRole("region", { name: "Face ID & fingerprint" }).getByText(/^Added /)).toBeVisible();
  });

  test("Hindi + Bigger text: the offer sheet, the sign-in button and Profile fit", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await faceId(context, page);
    await page.goto("/signin/phone");
    await signInWithMobile(page, randomMobile());
    await nameAndConsent(page, "Sunita", "R");
    await page.waitForURL((u) => u.pathname === "/");
    // Switch to Hindi + Bigger text, then come back to Home: the offer is asked in Hindi.
    await context.addCookies([
      { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
      { name: "aangan_text", value: "large", url: baseURL! },
    ]);
    await page.reload();
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    const notClipped = (l: import("@playwright/test").Locator) => l.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    const sheet = page.getByRole("dialog", { name: "अगली बार Face ID या फ़िंगरप्रिंट से साइन इन करें?" });
    await expect(sheet).toBeVisible();
    for (const name of ["चालू करें", "अभी नहीं"]) expect(await notClipped(sheet.getByRole("button", { name }))).toBe(true);
    const box = await sheet.boundingBox();
    expect(box && box.width <= page.viewportSize()!.width + 1).toBe(true);
    await sheet.getByRole("button", { name: "चालू करें" }).click();
    await expect(page.getByText("हो गया। अगली बार एक टच में साइन इन करें।")).toBeVisible();

    await page.goto("/profile/settings");
    const section = page.getByRole("region", { name: "Face ID और फ़िंगरप्रिंट" });
    await expect(section.getByText(/को जोड़ा$/)).toBeVisible();
    // S9c V-7: added on this phone → the "this phone is set up" line instead of the button.
    expect(await notClipped(section.getByTestId("passkey-here"))).toBe(true);
    expect(await fits()).toBe(true);
    await page.goto("/profile");

    await page.getByRole("button", { name: "साइन आउट करें" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await page.goto("/signin");
    const btn = page.getByRole("button", { name: "Face ID / फ़िंगरप्रिंट से साइन इन करें" });
    await expect(btn).toBeVisible();
    expect(await notClipped(btn)).toBe(true);
    expect(await fits()).toBe(true);
  });
});

test.describe("S2b · PASSKEYS=off hides everything", { tag: "@critical" }, () => {
  test("no button on /signin, no offer on Home, no Profile section", async ({ page, context, baseURL, browserName }) => {
    const off = offUrl(baseURL!);
    await returning(context, off);
    // R5a: a phone that has Face ID and used it here before. (The Pixel had none: its name stood in another place.)
    if (browserName === "chromium") await faceId(context, page);
    await context.addCookies([{ name: "ah_pk", value: "1", url: off }]);
    const idle = watchRequests(page);
    await page.goto(`${off}/signin`);
    await expect(page.getByRole("link", { name: "Continue with Google" })).toBeVisible();
    await noFaceIdButton(page, idle);
    await context.clearCookies({ name: "ah_pk" }); // without it, so that Home would make the offer if it could

    await page.goto(`${off}/signin/phone`);
    await signInWithMobile(page, randomMobile());
    await page.clock.install(); // S-TEST (was a 1.5 s sleep): the offer's 700 ms timer, run at once below
    await nameAndConsent(page, "Off", "Flag");
    await page.waitForURL((u) => u.pathname === "/");
    await expect(page.getByRole("heading", { name: "Namaste, Off" })).toBeVisible();
    await noOffer(page, idle);
    await page.goto(`${off}/profile`);
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(page.getByText("Face ID & fingerprint")).toHaveCount(0);
    await page.goto(`${off}/profile/settings`);
    await expect(page.getByTestId("alerts-card")).toBeVisible();
    await expect(page.getByText("Face ID & fingerprint")).toHaveCount(0);
  });
});
