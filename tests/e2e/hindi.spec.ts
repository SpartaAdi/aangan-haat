import { expect, test, type Page } from "./fixtures";

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * Hindi typography (Aditya's S1 feedback): Devanagari needs more vertical room.
 * Runs on iPhone 13 and Pixel 5 sizes, with SAMPLE and worst-case data.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
});

const ratio = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return parseFloat(cs.lineHeight) / parseFloat(cs.fontSize);
  });

/** Text that spills out of its box or is cut by overflow (excluding intentional 2-line clamps). */
const findClipped = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    const els = document.querySelectorAll<HTMLElement>("main button, main [data-slot=chip], main p, main h1, main h2, main h3, main span, main label, header p");
    els.forEach((el) => {
      if (!el.innerText?.trim() || el.offsetParent === null) return;
      const cs = getComputedStyle(el);
      if (cs.webkitLineClamp && cs.webkitLineClamp !== "none") return;
      if (el.getAttribute("aria-hidden") === "true" || el.classList.contains("sr-only")) return;
      const clipsY = /hidden|clip/.test(cs.overflowY) || el.tagName === "BUTTON";
      const clipsX = /hidden|clip/.test(cs.overflowX) || el.tagName === "BUTTON";
      if ((clipsY && el.scrollHeight > el.clientHeight + 1) || (clipsX && el.scrollWidth > el.clientWidth + 1)) {
        bad.push(`${el.tagName.toLowerCase()} "${el.innerText.slice(0, 40)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`);
      }
    });
    return bad;
  });

test.describe("Hindi typography", () => {
  test("home: taller lines, no letter-spacing", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    const h1 = await ratio(page, "h1");
    expect(h1).toBeGreaterThanOrEqual(1.3);
    expect(h1).toBeLessThanOrEqual(1.4);
    // No Hindi word on the screen is spaced out (R1: every element, not one label; the capital micro labels are gone).
    // Only once the listings stand there, and all in one step: an element that is swapped out meanwhile has no letter-spacing to read (R5b).
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
    const spaced = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => !["0px", "normal"].includes(getComputedStyle(el).letterSpacing)).map((el) => el.outerHTML.slice(0, 80)));
    expect(spaced).toEqual([]);
    expect(await findClipped(page)).toEqual([]);
    // S9c (V-1) folded Home's hero line into the greeting, so Home has no body-size paragraph left: body text is
    // measured on the search page's no-results text instead (same rule, same size token).
    await page.goto("/search?q=zzqqxx");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    expect(await ratio(page, "main p.text-body")).toBeGreaterThanOrEqual(1.65);
    expect(await findClipped(page)).toEqual([]);
  });

  test("/dev/ui: every component holds in Hindi, sample and worst case", async ({ page }) => {
    await page.goto("/dev/ui");
    await expect(page.getByRole("heading", { name: "रंग", exact: true })).toBeVisible();

    // Buttons and chips get extra vertical padding in Hindi.
    const pad = (sel: string) => page.locator(sel).first().evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    expect(await pad('[data-slot=button][data-size="lg"]')).toBeGreaterThanOrEqual(14);
    expect(await pad("[data-slot=chip]")).toBeGreaterThanOrEqual(10);
    expect(await ratio(page, "[data-slot=button]")).toBeGreaterThanOrEqual(1.35);

    for (const mode of ["नमूना", "सबसे बुरा case"]) {
      await page.getByRole("button", { name: mode, exact: true }).click();
      await page.getByRole("radio", { name: "ब्लॉक B" }).click(); // open the tower grid too
      expect(await findClipped(page), mode).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), mode).toBe(true);
      await page.getByRole("radio", { name: "B2", exact: true }).click();
      await page.getByTestId("section-tower-picker").getByRole("button", { name: "बदलें" }).click();
    }

    // The bottom sheet and toast in Hindi.
    await page.getByRole("button", { name: "Filters खोलें" }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    const sheetClipped = await sheet.evaluate((root) =>
      [...root.querySelectorAll<HTMLElement>("button, h2, p, span")]
        .filter((el) => el.innerText?.trim() && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1))
        .filter((el) => el.tagName === "BUTTON" || /hidden|clip/.test(getComputedStyle(el).overflow))
        .map((el) => el.innerText.slice(0, 40)),
    );
    expect(sheetClipped).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("offline page in Hindi", async ({ page }) => {
    await page.goto("/~offline");
    await expect(page.getByRole("heading", { name: "इंटरनेट नहीं है" })).toBeVisible();
    expect(await findClipped(page)).toEqual([]);
  });
});
