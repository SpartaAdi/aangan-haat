import { expect, test } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, randomMobile, returning, settled } from "./helpers";

/**
 * Firebase phone sign-in, local half (fake Firebase in the browser, real Supabase + Send SMS Hook).
 * The live Firebase run is firebase-live.spec.ts (against a preview, Firebase fictional number).
 */
test.skip(!hasLocalSupabase || !!process.env.FIREBASE_E2E_URL, "needs a local Supabase (.env.local)");

// The fake Firebase refuses this number, like Firebase does when reCAPTCHA / quota blocks a send.
const BLOCKED = "9000000000";

test.describe("S2 follow-up · Firebase SMS", { tag: "@critical" }, () => {
  test("Firebase refuses to send → plain message + Google and email buttons", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/signin/phone?as=host");
    await page.getByLabel("Mobile number").fill(BLOCKED);
    await page.getByRole("button", { name: "Send code by SMS" }).click();
    await expect(page.getByText("Couldn't send the code. Sign in with Google or email instead.")).toBeVisible();
    await expect(page.getByText("Error code for support: captcha-check-failed")).toBeVisible();
    await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveAttribute("href", "/auth/google?as=host&next=%2F");
    await page.getByRole("link", { name: "Continue with email" }).click();
    await expect(page).toHaveURL(/\/signin\/email\?as=host&next=%2F$/);
  });

  test("the fallback fits in Hindi (≈30% longer text)", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!, "hi");
    await page.goto("/signin/phone");
    await page.getByLabel("मोबाइल नंबर").fill(BLOCKED);
    await page.getByRole("button", { name: "SMS से कोड भेजें" }).click();
    await expect(page.getByText("कोड नहीं भेज पाए। इसकी जगह Google या ईमेल से साइन इन करें।")).toBeVisible();
    await expect(page.getByRole("link", { name: "Google से आगे बढ़ें" })).toBeVisible();
    await expect(page.getByRole("link", { name: "ईमेल से आगे बढ़ें" })).toBeVisible();
    expect(await noHorizontalOverflow(page)).toBe(true);
  });

  test("the phone sender is downloaded only when someone taps into the number box", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const bodies: string[] = [];
    page.on("response", async (r) => {
      if (r.request().resourceType() === "script") bodies.push(await r.text().catch(() => ""));
    });
    await page.goto("/signin");
    await settled(page);
    // R3a: the number box stands on the sign-in screen itself. Neither Firebase nor its local stand-in come with it,
    // also not for someone about to use Google or email.
    expect(bodies.some((b) => b.includes("identitytoolkit") || b.includes("919000000000"))).toBe(false);
    await page.goto("/signin/phone"); // the old address of the box, shared before R3a
    await expect(page).toHaveURL(/\/signin$/);
    await settled(page);
    expect(bodies.some((b) => b.includes("identitytoolkit") || b.includes("919000000000"))).toBe(false);
    await page.getByLabel("Mobile number").focus();
    await expect.poll(() => bodies.some((b) => b.includes("919000000000")), { timeout: 10_000 }).toBe(true);
  });

  test("a sign-in can't be finished with someone else's number (token ≠ typed number)", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/signin/phone");
    const mine = randomMobile();
    await page.getByLabel("Mobile number").fill(mine);
    await page.getByRole("button", { name: "Send code by SMS" }).click();
    await page.getByText("We sent a code to").waitFor();
    // Tamper with what the browser sends to the server: swap the typed number in the final call, but
    // keep the (genuine) token for `mine`. Done inside the page by wrapping fetch, because WebKit
    // doesn't expose request bodies to Playwright's network interception.
    await page.evaluate(
      ({ from, to }) => {
        const real = window.fetch.bind(window);
        window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
          if (init && typeof init.body === "string" && init.body.includes("fake.+") && init.body.includes(from)) {
            init = { ...init, body: init.body.replace(from, to) };
          }
          return real(input, init);
        };
      },
      { from: `"phone":"91${mine}"`, to: `"phone":"91${randomMobile()}"` },
    );
    await page.getByLabel("Enter the 6-digit code").fill("123456");
    await expect(page.getByText("Something went wrong. Please try again.")).toBeVisible();
    await expect(page).toHaveURL(/\/signin$/);
  });
});
