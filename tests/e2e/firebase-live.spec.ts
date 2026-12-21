import { expect, test } from "./fixtures";
import { cspFrom, watchCsp } from "./csp-helpers";

/**
 * LIVE Firebase run against a deployed preview or Production (real Firebase, real Supabase, Firebase fictional number:
 * no SMS is sent). ?e2e=1 turns on Firebase's appVerificationDisabledForTesting — previews only.
 * S12c (@critical, run by hand: CI has no Google network): records every Content-Security-Policy violation and fails
 * on any, from the SMS screen up to and including "code accepted by Firebase". The Supabase step after that is checked
 * only when FIREBASE_E2E_SUPABASE is not "0": the preview's Supabase project (aangan-preview) has no phone sign-in
 * (S12c Part C), so on a preview set FIREBASE_E2E_SUPABASE=0.
 * Run:
 *   FIREBASE_E2E_URL=https://<preview-domain> FIREBASE_E2E_PHONE=9999900011 FIREBASE_E2E_CODE=<code> FIREBASE_E2E_SUPABASE=0 \
 *     pnpm exec playwright test firebase-live --project="Pixel 5"
 */
const URL_ = process.env.FIREBASE_E2E_URL;
const PHONE = process.env.FIREBASE_E2E_PHONE;
const CODE = process.env.FIREBASE_E2E_CODE;
const SUPABASE_STEP = process.env.FIREBASE_E2E_SUPABASE !== "0";
test.skip(!URL_ || !PHONE || !CODE, "set FIREBASE_E2E_URL, FIREBASE_E2E_PHONE, FIREBASE_E2E_CODE");

test("live Firebase: fictional number → code accepted by Firebase, zero CSP violations → signed in on Supabase (httpOnly cookies)", { tag: "@critical" }, async ({ page, context }) => {
  const csp = await watchCsp(context);
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "en", url: URL_! },
    { name: "aangan_onboarded", value: "1", url: URL_! },
  ]);
  const first = await page.goto(`${URL_}/signin/phone?e2e=1`);
  const { header } = cspFrom(first!.headers());
  test.info().annotations.push({ type: "csp header", description: header ?? "none" });
  await page.getByLabel("Mobile number").fill(PHONE!);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await expect(page.getByText("We sent a code to")).toBeVisible({ timeout: 20_000 });
  expect(csp.list(), "CSP violations up to 'code sent' (reCAPTCHA + Firebase)").toEqual([]);
  const accepted = page.waitForResponse((r) => /identitytoolkit\.googleapis\.com\/.*accounts:signInWithPhoneNumber/.test(r.url()), { timeout: 20_000 });
  await page.getByLabel("Enter the 6-digit code").fill(CODE!);
  expect((await accepted).ok(), "Firebase accepted the code").toBe(true);
  expect(csp.list(), "CSP violations up to 'code accepted by Firebase'").toEqual([]);
  if (!SUPABASE_STEP) return;
  await expect(page).toHaveURL(/\/signin\/(name|consent|mobile|finish)|\/$/, { timeout: 20_000 });
  const auth = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(auth.length).toBeGreaterThan(0);
  for (const c of auth) expect(c.httpOnly).toBe(true);
  expect(csp.list(), "CSP violations after sign-in").toEqual([]);
});
