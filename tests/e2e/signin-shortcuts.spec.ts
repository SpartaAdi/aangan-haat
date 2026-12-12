import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile } from "./helpers";

/**
 * S3c · sign-in shortcuts (Aditya, 1 Dec): Welcome → "Already on Aangan? Sign in"; a Sign in button
 * on Home for guests; an "Admin console" row in Profile for admin accounts only.
 */
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();

test("first open: language → Welcome → Already on Aangan? Sign in → sign-in screen (1 tap)", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
  await page.goto("/");
  await page.waitForURL("**/welcome");
  await page.getByTestId("welcome-signin").click();
  await page.waitForURL((u) => u.pathname === "/signin");
  await expect(page.getByRole("link", { name: "Continue with mobile number" })).toBeVisible();
});

test("Hindi Welcome: the sign-in link reads in Hindi and nothing scrolls sideways", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
  await page.goto("/welcome");
  await expect(page.getByTestId("welcome-signin")).toHaveText("पहले से Aangan पर हैं? Sign in करें");
  expect(await noHorizontalOverflow(page)).toBe(true);
});

test("guest Home has Sign in in the top bar; it opens the sign-in screen", async ({ page, context, baseURL }) => {
  await returning(context, baseURL!);
  await page.goto("/");
  await page.getByTestId("home-signin").click();
  await page.waitForURL((u) => u.pathname === "/signin");
  // Hindi + 320 px: the top bar still fits. A new tab: on WebKit the sign-in screen can still be finishing its own
  // navigation, which interrupted a second goto in the same tab (flaky once CI retries were switched off).
  await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
  const hi = await context.newPage();
  await hi.setViewportSize({ width: 320, height: 640 });
  await hi.goto("/");
  await expect(hi.getByTestId("home-signin")).toBeVisible();
  expect(await noHorizontalOverflow(hi)).toBe(true);
});

test.describe("signed in", () => {
  test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");

  test("signed-in Home has no Sign in; Profile shows Admin console only to an admin", async ({ page, context, baseURL }) => {
    test.setTimeout(60_000);
    await context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    // From the Welcome link straight through sign-up; afterwards Home, not Welcome again.
    await page.goto("/welcome");
    await page.getByTestId("welcome-signin").click();
    await page.getByRole("link", { name: "Continue with mobile number" }).click();
    const mobile = randomMobile();
    await signInWithMobile(page, mobile);
    await nameAndConsent(page, "Ravi", "M");
    await page.waitForURL((u) => u.pathname === "/");
    await expect(page.getByTestId("home-signin")).toHaveCount(0);

    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "Ravi M" })).toBeVisible();
    await expect(page.getByTestId("admin-row")).toHaveCount(0);
    await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);

    const id = sql(`select id from public.profile where phone = '91${mobile}'`);
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("bad id");
    sql(`update public.profile set roles = '{resident,admin}' where id = '${id}'`);
    // S9c P-5: the console row lives in Profile → Settings.
    await page.reload();
    await expect(page.getByTestId("settings-row")).toContainText("admin console");
    await page.getByTestId("settings-row").click();
    await expect(page.getByTestId("admin-row")).toContainText("Admin console");
    await page.getByTestId("admin-row").click();
    await page.waitForURL("**/admin");
    // Still the second step: a phone-only admin adds an email, then the authenticator (S3a).
    await expect(page.getByRole("heading", { name: "First, add an email to this account" })).toBeVisible();
  });
});
