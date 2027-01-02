import { expect, test, type Page } from "./fixtures";
import { FAKE_SMS_CODE, hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, speedBound } from "./helpers";

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * Phone steps D2–D5 and R11 (sign-in) on the local stack: fake Firebase in the browser (code 123456), real Supabase +
 * Send SMS Hook. Real SMS, real airplane mode and the real time on a phone network stay in the manual walk.
 */
test.skip(
  !hasLocalSupabase || !!process.env.FIREBASE_E2E_URL,
  "needs a local Supabase (.env.local)",
);

/** D3 / R11: report-only below this (Aditya, 11 Dec 2026: "fails only above 10 s"). */
const SIGN_IN_LIMIT_MS = 10_000;

async function toCodeBox(page: Page, mobile: string) {
  await page.goto("/signin/phone");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await expect(page.getByText("We sent a code to")).toBeVisible();
}

test.describe("Phone steps · sign-in", { tag: "@critical" }, () => {
  test("D2 · New account: Cancel on the name screen → signed out on Home, not stuck; Sign in works again", async ({
    page,
    context,
    baseURL,
  }) => {
    await returning(context, baseURL!);
    const mobile = randomMobile();
    await toCodeBox(page, mobile);
    await page.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
    await page.waitForURL("**/signin/name");
    // F3 (A20): Cancel asks first; "Stop and delete" is the way out.
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { name: "Stop signing in?" })).toBeVisible();
    await page.getByRole("button", { name: "Stop and delete" }).click();
    await expect(page).toHaveURL(/\/$/); // cancelSignIn: signed out, back on Home
    await page.goto("/profile");
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/signin/);
    // A fresh tab: on WebKit the sign-in screen can still be finishing its own navigation (seen in CI).
    const again = await context.newPage();
    await again.goto("/signin/name");
    await expect(again).not.toHaveURL(/\/signin\/name$/); // the half-made account is gone: no way back into it
  });

  test("D4 · A wrong code 5 times → “That code has expired. Send a new one.”", async ({
    page,
    context,
    baseURL,
  }) => {
    await returning(context, baseURL!);
    await toCodeBox(page, randomMobile());
    const box = page.getByLabel("Enter the 6-digit code");
    for (let i = 1; i <= 4; i++) {
      await box.fill("111111");
      await expect(
        page.getByText("That code didn't work. Check it, or send a new one."),
      ).toBeVisible();
      await box.fill("");
    }
    await box.fill("111111");
    await expect(
      page.getByText("That code has expired. Send a new one."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/signin$/); // not signed in
  });

  test.describe(() => {
    // The app's service worker may already hold the sender (then the fake one "sends" offline). Without it, the
    // offline phone has to download the sender, which is the path this checks.
    test.use({ serviceWorkers: "block" });
    test("D5 · No network when sending → “Couldn't send the code. Sign in with Google or email instead.” with both buttons", async ({
      page,
      context,
      baseURL,
    }) => {
      // The emulated offline phone: the SMS sender can't be downloaded. (Firebase's own offline error and the real
      // airplane mode stay manual: the local fake sender doesn't use the network.)
      await returning(context, baseURL!);
      await page.goto("/signin/phone");
      await settled(page);
      await context.setOffline(true);
      try {
        await page.getByLabel("Mobile number").fill(randomMobile());
        await page.getByRole("button", { name: "Send code by SMS" }).click();
        await expect(
          page.getByText(
            "Couldn't send the code. Sign in with Google or email instead.",
          ),
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: "Continue with Google" }),
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: "Continue with email" }),
        ).toBeVisible();
      } finally {
        await context.setOffline(false);
      }
    });
  });

  test("D3 R11 · SMS sign-in, last digit → in the app: timed twice for the report; fails only above 10 s", async ({
    page,
    context,
    baseURL,
  }, info) => {
    test.setTimeout(180_000);
    await returning(context, baseURL!);
    const mobile = randomMobile();
    await toCodeBox(page, mobile);
    await page.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
    await nameAndConsent(page, "Ravi", "Mehta");
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
    let lastCode = Date.now();

    const times: number[] = [];
    for (const round of [1, 2]) {
      // Supabase sends at most one code per number every 30 s (supabase/config.toml max_frequency, same as
      // Production), so a sign-in sooner says "Too many tries". R11 says "once more after 30 s" for this reason.
      // allowed: Supabase's own 30 s rule on the server; a browser fake clock can't move it.
      await page.waitForTimeout(Math.max(0, lastCode + 31_000 - Date.now()));
      await context.clearCookies(); // signed out
      await returning(context, baseURL!);
      await toCodeBox(page, mobile);
      const t0 = Date.now();
      await page.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
      await page.waitForURL((u) => !u.pathname.startsWith("/signin"), {
        timeout: 30_000,
      });
      await page.waitForLoadState("load");
      times.push(Date.now() - t0);
      lastCode = t0;
      info.annotations.push({
        type: "sign-in time",
        description: `round ${round}: ${(times.at(-1)! / 1000).toFixed(1)} s (local stack, fake SMS)`,
      });
    }
    await info.attach("sign-in times.txt", {
      body: times
        .map((t, i) => `round ${i + 1}: ${(t / 1000).toFixed(1)} s`)
        .join("\n"),
      contentType: "text/plain",
    });
    for (const t of times)
      speedBound(t, SIGN_IN_LIMIT_MS, "D3 last digit → app");
  });
});
