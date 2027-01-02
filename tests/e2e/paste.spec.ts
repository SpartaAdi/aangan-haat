import { expect, test } from "./fixtures";
import { hasLocalSupabase, randomMobile, returning } from "./helpers";

/** Aditya's iPhone test: pasting the code (copied from the email/SMS) must work. */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");

test("pasting a copied code (even with words around it) fills the boxes and signs in", async ({ page, context, baseURL, browserName }) => {
  test.skip(browserName === "webkit", "clipboard permissions aren't grantable in Playwright WebKit");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await returning(context, baseURL!);
  await page.goto("/signin/phone");
  await page.getByLabel("Mobile number").fill(randomMobile());
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await page.getByText("We sent a code to").waitFor();
  await page.evaluate(() => navigator.clipboard.writeText("Your Aangan Haat code: 123456"));
  await page.getByLabel("Enter the 6-digit code").focus();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page).toHaveURL(/\/signin\/name$/);
});

test("a visible Paste button fills the code from the clipboard", async ({ page, context, baseURL, browserName }) => {
  test.skip(browserName === "webkit", "clipboard permissions aren't grantable in Playwright WebKit");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await returning(context, baseURL!);
  await page.goto("/signin/phone");
  await page.getByLabel("Mobile number").fill(randomMobile());
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await page.getByText("We sent a code to").waitFor();
  await page.evaluate(() => navigator.clipboard.writeText("123456"));
  await page.getByRole("button", { name: "Paste code" }).click();
  await expect(page).toHaveURL(/\/signin\/name$/);
});

test("Cancel on the name screen backs out; nothing is kept before consent", async ({ page, context, baseURL }) => {
  await returning(context, baseURL!);
  const mobile = randomMobile();
  await page.goto("/signin/phone");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await page.getByText("We sent a code to").waitFor();
  await page.getByLabel("Enter the 6-digit code").fill("123456");
  await page.waitForURL("**/signin/name");
  await page.getByLabel("First name").fill("Temp"); // R3a: typed into the same form as the choices, not sent yet
  // F3 (A20): Cancel asks first; "Stop and delete" is the way out.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Stop signing in?" })).toBeVisible();
  await page.getByRole("button", { name: "Stop and delete" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/profile");
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible(); // a guest again
  // Same number again: a brand-new account (the name typed before wasn't kept).
  await page.goto("/signin/phone");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await page.getByText("We sent a code to").waitFor();
  await page.getByLabel("Enter the 6-digit code").fill("123456");
  await page.waitForURL("**/signin/name");
  await expect(page.getByLabel("First name")).toHaveValue("");
});

test("a refused Google sign-in comes back with a readable reason code", async ({ page, context, baseURL }) => {
  await returning(context, baseURL!);
  await page.goto("/auth/callback?error=access_denied&error_description=x");
  await expect(page).toHaveURL(/\/signin\?error=google&why=access_denied$/);
  await expect(page.getByText("Error code for support: access_denied")).toBeVisible();
  await page.goto("/auth/callback?code=not-a-real-code");
  await expect(page).toHaveURL(/why=verifier_missing$/);
});
