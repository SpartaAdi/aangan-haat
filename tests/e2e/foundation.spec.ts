import { expect, test, type Page } from "./fixtures";
import { returning, settled, switchLanguage } from "./helpers";

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

// S2 added a first-open language screen and Welcome; these S1 checks run as a returning visitor.
test.beforeEach(async ({ context, baseURL }) => {
  await returning(context, baseURL!);
});

const noHorizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.describe("S1 · foundation", () => {
  test("home: cream background, violet brand, fonts load", { tag: "@smoke" }, async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your society's own haat");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(255, 249, 241)");
    // The tab this screen belongs to is the brand violet (the language button is quiet since redesign R1).
    await expect(page.getByRole("navigation", { name: "Main" }).locator('a[aria-current="page"]')).toHaveCSS("color", "rgb(91, 46, 224)");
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
    await switchLanguage(page, "hi");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("आपकी सोसाइटी का अपना हाट");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByText("Your society's own haat")).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("आपकी सोसाइटी का अपना हाट");
    expect(await noHorizontalOverflow(page)).toBe(true);
    await switchLanguage(page, "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your society's own haat");
  });

  // Aditya, 4 Dec: the switch flicked EN → हिं → EN → हिं. The tapped language must stay selected throughout.
  test("switching language never flicks back to the old one", async ({ page }) => {
    await page.goto("/");
    await settled(page);
    await page.getByTestId("lang-button").click();
    const hindi = page.getByTestId("lang-sheet").getByRole("button", { name: "हिंदी" });
    await expect(hindi).toHaveAttribute("aria-pressed", "false");
    // Slow the save down so a flick back would be visible.
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 900));
      await route.continue();
    });
    await page.evaluate(() => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      const hi = () => document.querySelector('[role=group] button[lang="hi"]')?.getAttribute("aria-pressed") ?? "gone";
      new MutationObserver(() => {
        const v = hi();
        if (w.seen.at(-1) !== v) w.seen.push(v);
      }).observe(document.body, { subtree: true, attributes: true, childList: true });
    });
    await hindi.click();
    // The sheet stays open over the page, so the page behind it is hidden from getByRole: look at the words themselves.
    await expect(page.locator("h1")).toHaveText("आपकी सोसाइटी का अपना हाट");
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    // Once हिं is pressed, it is never un-pressed again.
    const first = seen.indexOf("true");
    expect(first).toBeGreaterThanOrEqual(0);
    expect(seen.slice(first)).not.toContain("false");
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
    await expect(page.getByRole("heading", { name: "No internet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await context.setOffline(false);
  });
});
