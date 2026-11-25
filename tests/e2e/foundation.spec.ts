import { expect, test, type Page } from "@playwright/test";
import { returning } from "./helpers";

// S2 added a first-open language screen and Welcome; these S1 checks run as a returning visitor.
test.beforeEach(async ({ context, baseURL }) => {
  await returning(context, baseURL!);
});

const noHorizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.describe("S1 · foundation", () => {
  test("home: cream background, violet brand, fonts load", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your society's own haat");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(255, 249, 241)");
    const enButton = page.getByRole("button", { name: "Show the app in English" });
    await expect(enButton).toHaveCSS("background-color", "rgb(91, 46, 224)");
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, "")),
    );
    expect(fonts).toContain("Mukta");
    expect(fonts).toContain("Baloo 2");
    expect(await noHorizontalOverflow(page)).toBe(true);
  });

  test("every page is noindex", async ({ page }) => {
    const res = await page.goto("/");
    expect(res?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("EN/हिं switches every word, and the choice survives a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "ऐप हिंदी में दिखाएं" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("आपकी सोसाइटी का अपना हाट");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByText("Your society's own haat")).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("आपकी सोसाइटी का अपना हाट");
    expect(await noHorizontalOverflow(page)).toBe(true);
    await page.getByRole("button", { name: "Show the app in English" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your society's own haat");
  });

  test("installable: manifest + icons", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(href).toBeTruthy();
    const manifest = await (await request.get(href!)).json();
    expect(manifest.name).toBe("Aangan Haat");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    for (const icon of manifest.icons) {
      const res = await request.get(icon.src);
      expect(res.status(), icon.src).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
    }
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
    expect((await request.get("/apple-icon.png")).status()).toBe(200);
  });
});

test.describe("offline", () => {
  test.skip(({ browserName }) => browserName === "webkit", "Playwright WebKit can't emulate offline for service workers");

  test("no network → friendly offline page", async ({ page, context }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return reg.active?.state;
    });
    // Wait until the service worker controls the page (clientsClaim).
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15_000 });
    await context.setOffline(true);
    await page.goto("/a-page-never-visited", { waitUntil: "domcontentloaded" }).catch(() => undefined);
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await context.setOffline(false);
  });
});
