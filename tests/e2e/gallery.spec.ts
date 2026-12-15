import { expect, test } from "@playwright/test";

const SECTIONS = [
  "colours",
  "category-colours",
  "type",
  "radius",
  "buttons",
  "chips",
  "choice-cards",
  "category-tiles",
  "listing-card",
  "stat-tiles",
  "progress",
  "sheet",
  "toast",
  "empty-state",
  "fact-chips",
  "lang-toggle",
  "otp",
  "tower-picker",
  "sticky-cta",
  "motion",
];

test.describe("/dev/ui gallery", () => {
  test("shows every component and is marked SAMPLE", async ({ page }) => {
    await page.goto("/dev/ui");
    await expect(page.getByText(/Every name and number below is SAMPLE data/)).toBeVisible();
    for (const id of SECTIONS) await expect(page.getByTestId(`section-${id}`)).toBeAttached();
  });

  test("buttons shrink slightly on press", async ({ page }) => {
    await page.goto("/dev/ui");
    const btn = page.getByTestId("btn-primary");
    await btn.scrollIntoViewIfNeeded();
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect
      .poll(() => btn.evaluate((el) => getComputedStyle(el).transform))
      .toMatch(/^matrix\(0\.97/);
    await page.mouse.up();
  });

  test("reduced motion: press fades instead of scaling", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/dev/ui");
    const btn = page.getByTestId("btn-primary");
    await btn.scrollIntoViewIfNeeded();
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(() => btn.evaluate((el) => getComputedStyle(el).opacity)).toBe("0.85");
    expect(await btn.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
    await page.mouse.up();
    await context.close();
  });

  test("bottom sheet opens and closes", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Open filters" }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Show 12 classes" }).click();
    await expect(sheet).toBeHidden();
  });

  test("toast appears with undo", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Mark paid" }).click();
    await expect(page.getByText("Marked paid · Cash")).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  });

  test("an Undo toast has a ✕ (44 px, translated label) that closes it", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Mark paid" }).click();
    const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Marked paid · Cash" });
    const close = toast.getByRole("button", { name: "Close message" });
    await expect(close).toBeVisible();
    const box = await close.boundingBox();
    // 0.01 px allowed for the browser's sub-pixel rounding (iPhone reported 43.9998); anything really under 44 fails.
    expect(box!.width).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box!.height).toBeGreaterThanOrEqual(44 - 0.01);
    await close.click();
    await expect(toast).toHaveCount(0);
  });

  test("Hindi at 320 px: the ✕ sits after वापस लें, inside the toast, not on top of it", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Paid mark करें" }).click();
    const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Paid mark हुआ · Cash" });
    const undo = await toast.getByRole("button", { name: "वापस लें" }).boundingBox();
    const close = await toast.getByRole("button", { name: "मैसेज बंद करें" }).boundingBox();
    const box = await toast.boundingBox();
    expect(close!.x).toBeGreaterThanOrEqual(undo!.x + undo!.width); // no overlap with Undo
    expect(close!.x + close!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  });

  test("worst-case data and Hindi never break the layout", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("button", { name: "Worst case" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.getByRole("button", { name: "ऐप हिंदी में दिखाएं" }).first().click();
    await expect(page.getByRole("heading", { name: "रंग", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "सबसे बुरा case" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });

  test("tower picker: two taps", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("radio", { name: "Block B" }).click();
    await page.getByRole("radio", { name: "B2", exact: true }).click();
    await expect(page.getByText("You picked")).toBeVisible();
  });
});
