import { expect, test } from "./fixtures";
import { animationsDone, noHorizontalOverflow, returning, settled, switchLanguage } from "./helpers";
import { beforeSignIn, nextButton, onStep } from "./setup-helpers";

/**
 * S2 + R3a · first open: nothing stands between a neighbour and the address they tapped (PLAN.md part 8: Home without
 * questions). No sign-in needed. What Welcome and the questions did is now one offer on the screen ("हिंदी में देखें"),
 * the chips and filters on Home, and an optional tower with the name.
 */
const OLD_ADDRESSES = ["/language", "/language?next=%2Fprofile", "/welcome", "/onboarding", "/onboarding/resident", "/onboarding/resident?s=3"];

test.describe("S2 + R3a · first open", () => {
  test("1 · a brand-new phone opens Home at once, 0 taps: greeting, search, chips, Sign in, “हिंदी में देखें”", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1, name: "Your society's own haat" })).toBeVisible();
    await expect(page.getByTestId("chips")).toBeVisible();
    await expect(page.getByTestId("home-signin")).toBeVisible();
    await expect(page.getByTestId("lang-button")).toBeVisible(); // language and text size, top right as on every screen
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    // S9c V-3: one "Need help?" → WhatsApp Aditya · Email us (no email line on Home).
    await settled(page);
    await page.getByTestId("need-help").click();
    await expect(page.getByTestId("help-whatsapp")).toHaveAttribute("href", /wa\.me\/.*text=Hi%20Aditya/);
    await expect(page.getByTestId("help-email")).toHaveAttribute("href", "mailto:aanganhaat.app@gmail.com");
    await expect(page.getByRole("link", { name: /Or email us/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
  });

  test("“हिंदी में देखें”: one tap, the same screen in Hindi, and the offer is gone for good", async ({ page }) => {
    await page.goto("/");
    const offer = page.getByTestId("hindi-offer");
    await expect(offer).toBeVisible();
    expect((await offer.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await offer.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByRole("heading", { level: 1, name: "आपकी सोसाइटी का अपना हाट" })).toBeVisible();
    await expect(offer).toHaveCount(0);
    expect(await noHorizontalOverflow(page)).toBe(true);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(offer).toHaveCount(0);
  });

  test("“हिंदी में देखें” works before the page's scripts have loaded (slow phones)", async ({ page }) => {
    await page.route("**/_next/static/chunks/**", () => undefined); // no script file ever arrives
    await page.goto("/", { waitUntil: "commit" });
    await page.getByTestId("hindi-offer").click();
    await expect(page.getByTestId("home-greeting")).toHaveText("आपकी सोसाइटी का अपना हाट");
  });

  test("choosing English in the language sheet also ends the offer", async ({ page }) => {
    await page.goto("/");
    await settled(page);
    await switchLanguage(page, "en");
    await expect(page.getByTestId("hindi-offer")).toHaveCount(0);
  });

  test("a shared link opens straight away, also on a phone that never opened Aangan", async ({ page }) => {
    for (const path of ["/profile", "/saved", "/activities", "/search?q=dance"]) {
      const first = await page.goto(path);
      expect(first!.status(), path).toBe(200);
      expect(new URL(page.url()).pathname + new URL(page.url()).search, path).toBe(path);
    }
  });

  test("a shared sign-in link lands on sign-in (Aditya's Incognito test), with Hindi one tap away", async ({ page }) => {
    await page.goto("/signin");
    await expect(page).toHaveURL(/\/signin$/);
    await expect(page.getByLabel("Mobile number")).toBeVisible();
    await page.getByTestId("hindi-offer").click();
    await expect(page.getByLabel("मोबाइल नंबर")).toBeVisible();
    await expect(page).toHaveURL(/\/signin$/);
  });

  test("the old first-open addresses open Home, whatever they carried; the host's set-up stays", async ({ page, request }) => {
    for (const path of OLD_ADDRESSES) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(307);
      expect(new URL(res.headers()["location"]!, "http://x").pathname + new URL(res.headers()["location"]!, "http://x").search, path).toBe("/");
    }
    await page.goto("/onboarding/resident?s=2");
    await expect(page.getByTestId("home-greeting")).toBeVisible();
    await page.goto("/onboarding/host");
    await expect(page).toHaveURL(/\/onboarding\/host/);
    await expect(page.getByText("Class or coaching")).toBeVisible();
  });

  test("answers from the old questions stay on the phone; the feed says what it really shows", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/");
    const old = { tower: "B2", interests: ["food", "learn"], ages: ["5-7"], noKids: false };
    await page.evaluate((v) => localStorage.setItem("aangan.resident.v1", JSON.stringify(v)), old);
    await page.reload();
    await settled(page);
    await expect(page.getByTestId("view-summary")).toHaveText("Showing everything");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("aangan.resident.v1") ?? "null"))).toMatchObject({ tower: "B2", ages: ["5-7"] });
  });

  test("“Run something from home?” on Home opens the host's set-up: 1 tap", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/");
    await page.getByTestId("host-row").click();
    await page.waitForURL("**/onboarding/host**");
    await expect(page.getByText("Class or coaching")).toBeVisible();
  });

  test("the action bar stays pinned to the bottom of the screen on every journey step", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    const pinned = async () => {
      await settled(page);
      await animationsDone(page.locator("main")); // S-TEST: the 220 ms step animation has ended (was a 400 ms sleep)
      const box = await page.locator("div.fixed", { has: nextButton(page) }).boundingBox();
      const vh = page.viewportSize()!.height;
      expect(box, "bar").not.toBeNull();
      expect(Math.abs(box!.y + box!.height - vh)).toBeLessThanOrEqual(2);
    };
    // R4a: screen 1 has no bar (a choice goes on by itself). Screens 2 to 5 with everything answered:
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem("aangan.hostDraft.v1", JSON.stringify({ v: 1, id: "7a7a7a7a-0000-4000-8000-00000000000a", type: "class", category: "dance", categoryOther: "", name: "Dance class", nameIsSuggested: true, location: "tower", tower: "B2", audience: ["5-7"], first: { days: [1, 3], start: "17:00", ages: "5-7", price: "1500" } })),
    );
    for (const [n, screen] of [[2, "basics"], [3, "first"], [4, "photos"], [5, "states"]] as const) {
      await page.goto(`/onboarding/host?s=${n}`);
      await onStep(page, screen);
      await pinned();
    }
  });

  test("the way to sign-in never asks for a flat number and never says 'Sign up'; then the mobile number first", async ({ page, context, baseURL }) => {
    await returning(context, baseURL!);
    await page.goto("/onboarding/host");
    // R4a: the page grows on top while they answer; the finished page stands on "Check and send" (r4a-live.spec.ts).
    await beforeSignIn(page, "class", {
      photos: false,
      shot: async () => {
        await expect(page.locator("main").getByText(/flat number|sign up/i)).toHaveCount(0);
        await expect(page.locator('input[name="flat"]')).toHaveCount(0);
      },
    });
    await expect(page).toHaveURL(/\/signin\?as=host/);
    await expect(page.getByLabel("Mobile number")).toBeVisible(); // after the loading skeleton
    // R3a: the mobile number first, on this screen itself; Google and email under it.
    const order = await page.locator("main form:has(input[type=tel]) button[type=submit], main a[href^='/auth/google'], main a[href^='/signin/']").allTextContents();
    expect(order.map((x) => x.trim())).toEqual(["Send code by SMS", "Continue with Google", "Continue with email"]);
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
