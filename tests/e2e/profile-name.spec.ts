import { expect, test } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile } from "./helpers";

/** Profile → Edit name (S3a follow-up): change the name after sign-up; Hindi + Bigger text fit. */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");

test("Profile → Edit name → Save → Profile shows the new name", async ({ page, context, baseURL }) => {
  await returning(context, baseURL!);
  await page.goto("/signin/phone");
  await signInWithMobile(page, randomMobile());
  await nameAndConsent(page, "Test", "");
  await page.waitForURL((u) => u.pathname === "/");

  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Test", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Edit profile" }).click();
  await expect(page).toHaveURL(/\/profile\/name$/);
  await expect(page.getByLabel("First name")).toHaveValue("Test");

  // Empty first name is refused, nothing saved.
  await page.getByLabel("First name").fill("");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText("Please add your first name.");

  await page.getByLabel("First name").fill("Aditya");
  await page.getByLabel("Last name").fill("Singh");
  await page.getByRole("button", { name: "Save name" }).click();
  await page.waitForURL((u) => u.pathname === "/profile");
  await expect(page.getByRole("heading", { name: "Aditya Singh", level: 1 })).toBeVisible();
  await expect(page.getByText("Name saved.")).toBeVisible();
  // Home greets with the new name too.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Namaste, Aditya" })).toBeVisible();

  // Hindi + Bigger text: the edit screen fits.
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
    { name: "aangan_text", value: "large", url: baseURL! },
  ]);
  await page.goto("/profile/name");
  await expect(page.getByRole("button", { name: "नाम सेव करें" })).toBeVisible();
  expect(await noHorizontalOverflow(page)).toBe(true);
});
