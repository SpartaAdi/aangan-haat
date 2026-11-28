import { expect, test } from "@playwright/test";

/**
 * LIVE Firebase run against a deployed preview (real Firebase, real Supabase, Firebase fictional number:
 * no SMS is sent). ?e2e=1 turns on Firebase's appVerificationDisabledForTesting — previews only.
 * Run:
 *   FIREBASE_E2E_URL=https://<preview-domain> FIREBASE_E2E_PHONE=9999900011 FIREBASE_E2E_CODE=<code> \
 *     pnpm exec playwright test firebase-live --project="Pixel 5"
 */
const URL_ = process.env.FIREBASE_E2E_URL;
const PHONE = process.env.FIREBASE_E2E_PHONE;
const CODE = process.env.FIREBASE_E2E_CODE;
test.skip(!URL_ || !PHONE || !CODE, "set FIREBASE_E2E_URL, FIREBASE_E2E_PHONE, FIREBASE_E2E_CODE");

test("live Firebase: fictional number → code → signed in on Supabase (httpOnly cookies)", async ({ page, context }) => {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "en", url: URL_! },
    { name: "aangan_onboarded", value: "1", url: URL_! },
  ]);
  await page.goto(`${URL_}/signin/phone?e2e=1`);
  await page.getByLabel("Mobile number").fill(PHONE!);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await expect(page.getByText("We sent a code to")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Enter the 6-digit code").fill(CODE!);
  await expect(page).toHaveURL(/\/signin\/(name|consent|mobile|finish)|\/$/, { timeout: 20_000 });
  const auth = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(auth.length).toBeGreaterThan(0);
  for (const c of auth) expect(c.httpOnly).toBe(true);
});
