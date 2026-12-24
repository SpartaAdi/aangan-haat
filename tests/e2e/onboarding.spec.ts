import { expect, test, type Page } from "./fixtures";

/** Tap Continue and wait until the screen has actually changed (avoids double-taps mid-navigation). */
async function next(page: Page) {
  const before = page.url();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL((u) => u.toString() !== before);
}
import { animationsDone, noHorizontalOverflow, returning, settled } from "./helpers";

/** S2 onboarding — no sign-in needed (SEGMENTS.md S2 tests 1 and 2). */
test.describe("S2 · first open + onboarding", () => {
  test("1 · fresh install → language → Welcome → Skip → Home as a guest", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/language$/);
    await expect(page.getByRole("button", { name: "हिंदी" })).toBeVisible();
    const hi = await page.getByRole("button", { name: "हिंदी" }).boundingBox();
    expect(hi!.height).toBeGreaterThanOrEqual(64);
    await page.getByRole("button", { name: "English" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { name: "Your society's own haat" })).toBeVisible();
    await expect(page.getByTestId("lang-button")).toBeVisible(); // language and text size, top right as on every screen
    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    // S9c V-3: one "Need help?" → WhatsApp Aditya · Email us (no email line on Home).
    await settled(page);
    await page.getByTestId("need-help").click();
    await expect(page.getByTestId("help-whatsapp")).toHaveAttribute("href", /wa\.me\/.*text=Hi%20Aditya/);
    await expect(page.getByTestId("help-email")).toHaveAttribute("href", "mailto:aanganhaat.app@gmail.com");
    await expect(page.getByRole("link", { name: /Or email us/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page).toHaveURL(/\/$/); // Welcome doesn't come back
  });

  test("a shared link opens straight after the language choice", async ({ page }) => {
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/language\?next=%2Fprofile$/);
    await page.getByRole("button", { name: "English" }).click();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("a shared sign-in link lands on sign-in after the language choice (Aditya's Incognito test)", async ({ page }) => {
    await page.goto("/signin");
    await expect(page).toHaveURL(/\/language\?next=%2Fsignin$/);
    await page.getByRole("button", { name: "English" }).click();
    await expect(page).toHaveURL(/\/signin$/);
    await expect(page.getByRole("link", { name: "Continue with mobile number" })).toBeVisible();
  });

  test("Welcome has 3 swipeable cards", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await page.goto("/welcome");
    await expect(page.locator('[aria-roledescription="slide"]')).toHaveCount(3);
    await page.getByRole("button", { name: "Card 3 of 3" }).click();
    await expect(page.getByRole("heading", { name: "Free for everyone" })).toBeInViewport();
    expect(await noHorizontalOverflow(page)).toBe(true);
  });

  // S9c A-1 (Q-A): the welcome answers never filtered the feed, so Home no longer says "Showing Food … for 5–7";
  // the line under search says what the feed really shows. The answers are still kept on the phone (and saved at sign-in).
  test("2 · Find for my family → B2, Food + Learn & Play, 5–7 → Home; the answers are kept, “Showing” tells the truth", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await page.goto("/onboarding");
    await page.getByText("Find for my family").click();
    await expect(page.getByText("Tulip Violet")).toBeVisible();
    await page.getByRole("radio", { name: "Block B", exact: true }).click();
    await page.getByRole("radio", { name: "B2", exact: true }).click();
    await expect(page.getByText("You picked")).toContainText("B2");
    await next(page);
    await page.getByRole("button", { name: "Food" }).click();
    await page.getByRole("button", { name: "Learn & Play" }).click();
    await next(page);
    await page.getByRole("button", { name: "5–7 yrs" }).click();
    await page.getByRole("button", { name: "Show me what's here" }).click();
    await expect(page).toHaveURL(/\/\?from=onboarding$/);
    await expect(page.getByTestId("view-summary")).toHaveText("Showing everything");
    await expect(page.getByTestId("prefs-summary")).toHaveCount(0);
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("aangan.resident.v1") ?? "null"));
    expect(kept).toMatchObject({ tower: "B2", ages: ["5-7"] });
  });

  test("the action bar stays pinned to the bottom of the screen on every journey step", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const pinned = async () => {
      await settled(page);
      await animationsDone(page.locator("main")); // S-TEST: the 220 ms step animation has ended (was a 400 ms sleep)
      const box = await page.locator("main > div.fixed").last().boundingBox();
      const vh = page.viewportSize()!.height;
      expect(box, "bar").not.toBeNull();
      expect(Math.abs(box!.y + box!.height - vh)).toBeLessThanOrEqual(2);
    };
    for (const path of ["/onboarding/resident", "/onboarding/resident?s=2", "/onboarding/resident?s=3", "/onboarding/host", "/onboarding/host?s=2"]) {
      await page.goto(path);
      await pinned();
    }
  });

  test("resident steps are all skippable", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await page.goto("/onboarding/resident");
    for (let i = 0; i < 3; i++) {
      const before = page.url();
      await page.getByRole("button", { name: "Skip this question" }).click();
      await page.waitForURL((u) => u.toString() !== before);
    }
    await expect(page).toHaveURL(/\/\?from=onboarding$/);
  });

  test("host preview says tower, never flat; Continue asks to sign in (not 'Sign up')", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/onboarding/host");
    await page.getByText("Class or coaching").click();
    await next(page);
    await page.getByRole("button", { name: "Dance" }).click();
    await next(page);
    await expect(page.getByLabel("Page name")).toHaveValue("Dance class");
    await page.getByRole("radio", { name: "Block B", exact: true }).click();
    await page.getByRole("radio", { name: "B2", exact: true }).click();
    await next(page);
    await expect(page.getByText("Your page shows your tower, never your flat number.")).toBeVisible();
    await expect(page.getByText("Tower B2")).toBeVisible();
    await expect(page.getByText(/sign up/i)).toHaveCount(0);
    await next(page);
    await expect(page).toHaveURL(/\/signin\?as=host/);
    await expect(page.getByRole("link", { name: "Continue with Google" })).toBeVisible(); // after the loading skeleton
    const order = await page.locator("main a[href^='/auth/google'], main a[href^='/signin/']").allTextContents();
    expect(order.map((s) => s.trim())).toEqual(["Continue with Google", "Continue with mobile number", "Continue with email"]);
  });

  test("Terms and Privacy open directly for a first-time visitor (linked from Google's sign-in screen)", async ({ page }) => {
    for (const path of ["/terms", "/privacy"]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByTestId("legal-version")).toContainText("launch-1"); // S12b: launch-1 replaced pilot-1
    }
  });

  test("Terms and Privacy show the launch-1 version for a returning visitor", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    for (const path of ["/terms", "/privacy"]) {
      await page.goto(path);
      await expect(page.getByTestId("legal-version")).toContainText("launch-1");
    }
  });
});
