import { expect, test } from "./fixtures";
import { hasLocalSupabase } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { type Person } from "./phone-helpers";

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * Push fix (14 Dec, before S10d): when the phone's push service refuses the test alert, the card shows the service's
 * reason word and what the server found about its own keys. No key ever reaches the page. Local Supabase + fake push:
 * an endpoint ending in /refused answers 403 BadJwtToken (src/lib/adapters/push/server.ts).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

let parent: Person;

test.describe("PF · push service refusals are readable on the phone", () => {
  test("PF-1 · a refused test alert shows code + reason word + 'Server keys: match.'", async ({ browser, baseURL }, info) => {
    test.setTimeout(120_000);
    parent = await fastSignIn(browser, baseURL!, "Kavya", "Rao");
    const p = parent.page;
    if (info.project.name.startsWith("iPhone")) {
      await parent.context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    }
    await p.goto("/profile/alerts");
    // This phone's fake subscription answers like a push service that says no.
    await p.evaluate(() => localStorage.setItem("aangan.fakePush", `https://push.example.invalid/fake/${crypto.randomUUID()}/refused`));
    await p.reload();
    const box = p.getByTestId("alerts-switch");
    await expect(box).toBeVisible();
    if ((await box.getAttribute("data-state")) !== "on") {
      await box.getByRole("switch").click();
      await expect(box).toHaveAttribute("data-state", "on");
    }
    await p.getByTestId("alerts-test").click();
    await expect(p.getByTestId("alerts-test-result")).toHaveText("The alert service said no (code 403, BadJwtToken).");
    await expect(p.getByTestId("alerts-test-detail")).toHaveText(["Server keys: match."]);
    // Never a key on the page.
    const text = (await box.textContent()) ?? "";
    expect(text).not.toMatch(/[A-Za-z0-9_-]{40,}/);
    await parent.context.close();
  });
});
