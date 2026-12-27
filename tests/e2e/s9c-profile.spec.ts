import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectFits, sameUser, signedIn, sql, type Person } from "./phone-helpers";

/**
 * S9c · UX simplify, Profile (docs/PHONE-TESTS-MAP.md S9c-4, 5, 6, 11, 12): the short Profile, Settings one tap down,
 * a confirmed flat as a small ✓ by the name, ideas & kits near the top (not in Help), one "Need help?" with no email
 * line, and "Add this device" per phone.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

let resident: Person;
let host: Person;

/** Top-to-bottom order of the given test ids on the page (missing ones are left out). */
async function order(page: Page, ids: string[]): Promise<string[]> {
  // The first id must be on screen first: right after goto, Profile can still be showing its loading screen.
  await expect(page.getByTestId(ids[0]!)).toBeVisible(); // ids is never empty
  const found: { id: string; y: number }[] = [];
  for (const id of ids) {
    const l = page.getByTestId(id);
    if ((await l.count()) === 0) continue;
    const box = await l.first().boundingBox();
    if (box) found.push({ id, y: box.y });
  }
  return found.sort((a, b) => a.y - b.y).map((f) => f.id);
}

test.describe("S9c · Profile", () => {
  test("setup: a resident and a host", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    resident = await fastSignIn(browser, baseURL!, "Kavya", "Iyer");
    host = await fastSignIn(browser, baseURL!, "Meena", "Shah", true);
    // A draft page of her own (no welcome steps needed for these checks).
    sql(`update public.profile set roles = '{resident,host}' where id = '${host.id}'`);
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id)
         values ('${host.id}', 'class', 'chess', 'Meena chess ${host.mobile.slice(-4)}', 'tower', (select id from public.tower where code = 'B2'))`);
  });

  test("S9c-4 · not confirmed: the Confirm your flat card shows; confirmed: no card, a ✓ Flat confirmed right under the name", async () => {
    const p = resident.page;
    await p.goto("/profile");
    await expect(p.getByRole("link", { name: /Confirm your flat.*Not confirmed/ })).toBeVisible();
    await expect(p.getByTestId("flat-confirmed")).toHaveCount(0);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102' where id = '${resident.id}'`);
    await p.reload();
    await expect(p.getByTestId("flat-row").getByTestId("flat-confirmed")).toHaveText("Flat confirmed");
    expect(await order(p, ["profile-you", "flat-row", "settings-row"])).toEqual(["profile-you", "flat-row", "settings-row"]);
    await expect(p.getByRole("link", { name: /Confirm your flat/ })).toHaveCount(0);
    // The flat number itself never shows on Profile (only inside Confirm your flat).
    await expect(p.locator("main")).not.toContainText("B2-102");
  });

  test("S9c-5 · Profile order (R3b, eight rows): switch (hosts) · you and tower · flat · Bigger text · Alerts · Help · Privacy & data; no Language row; one alerts row (in Settings, S10e: one switch)", async ({ browser, baseURL }, info) => {
    const ROWS = ["profile-you", "switch-view", "page-card", "more-helpers", "ideas-card", "tower-row", "settings-row", "privacy-door", "help-row", "need-help"];
    const h = host.page;
    await h.goto("/profile");
    // S-IA build: a host's page card and "How it's going" + Tips moved from Profile to host More (/host/more).
    expect(await order(h, ROWS)).toEqual(["switch-view", "profile-you", "tower-row", "settings-row", "need-help", "help-row", "privacy-door"]);
    // host More is host view only: look there in host view, then put her view back.
    const mode = sql(`select last_mode from public.profile where id = '${host.id}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    await h.goto("/host/more");
    // R2a: her pages are on My page: the list of them, and "Add another page" (up to 3).
    await expect(h.locator('[data-more-row="sign-out"]')).toBeVisible();
    await expect(h.getByTestId("page-card")).toHaveCount(0);
    await h.getByTestId("host-tab-page").click();
    await h.waitForURL((u) => u.pathname === "/host");
    await expect(h.getByTestId("my-pages-link")).toHaveAttribute("href", "/host/pages");
    await expect(h.getByTestId("add-page")).toBeVisible();
    await expect(h.getByTestId("page-settings")).toContainText(/up to 3/i);
    sql(`update public.profile set last_mode = ${mode ? `'${mode}'` : "null"} where id = '${host.id}'`);
    await h.goto("/profile");
    // Language lives only in the EN/हि toggle at the top (V-14); Bigger text stays on Profile.
    await expect(h.locator("main").getByText("Language", { exact: true })).toHaveCount(0);
    await expect(h.getByRole("switch", { name: "Bigger text" })).toBeVisible();
    // Phone and email are inside Edit profile, not on Profile.
    await expect(h.locator("main")).not.toContainText(`+91 ${host.mobile}`);
    // Alerts: nothing on Profile; in Settings one alerts row (S10e Part C4): this phone's switch, details + Stop all under More.
    await expect(h.getByTestId("alerts-switch")).toHaveCount(0);
    await expect(h.getByRole("switch", { name: /Send me alerts/ })).toHaveCount(0);
    await h.getByTestId("settings-row").click();
    await h.waitForURL("**/profile/settings");
    const alerts = h.getByTestId("alerts-card");
    await expect(alerts.getByTestId("alerts-switch")).toHaveCount(1);
    await expect(alerts.getByRole("switch", { name: /Send me alerts/ })).toHaveCount(0);
    await expect(alerts.getByTestId("alerts-row")).toHaveCount(0);
    await expect(alerts.getByTestId("alerts-more")).toBeVisible();
    await expect(h.getByRole("button", { name: "See the welcome screens again" })).toHaveCount(0); // R3a: there are none any more (19c)
    await h.getByTestId("back").click();
    await h.waitForURL((u) => u.pathname === "/profile");

    // Tower: one line; Change opens the picker, a pick saves and closes it.
    const r = resident.page;
    await r.goto("/profile");
    await expect(r.getByTestId("tower-row")).toContainText("Your tower isn't set");
    await r.getByTestId("tower-change").click();
    await r.getByRole("radio", { name: "Block B" }).click();
    await r.getByRole("radio", { name: "B7", exact: true }).click();
    await expect(r.getByTestId("tower-row")).toContainText("Tower B7");
    await expect(r.getByRole("radio", { name: "Block B" })).toHaveCount(0);
    await expect.poll(() => sql(`select t.code from public.profile p join public.tower t on t.id = p.tower_id where p.id = '${resident.id}'`)).toBe("B7");

    // About 1.5 screens at 320 px (Bigger text off) plus the S13a helpers card (hosts only), and it fits in Hindi + Bigger text.
    for (const o of [
      { locale: "en" as const, large: false },
      { locale: "hi" as const, large: true },
    ]) {
      const s = await sameUser(browser, baseURL!, host, { width: 320, height: 568, ...o });
      await s.page.goto("/profile");
      await expect(s.page.getByTestId("need-help")).toBeVisible();
      if (!o.large) {
        const end = await s.page.getByTestId("need-help").boundingBox();
        // S12a (brief Part 1): the Privacy & data group (4 rows + 3 group headings) adds ~400 px; was 1.6 screens.
        // S-IA build: no host helpers card on Profile any more, so nothing to leave out.
        expect(end!.y + end!.height).toBeLessThanOrEqual(568 * 2.4);
      }
      await expectFits(s.page, info, `profile-${o.locale}${o.large ? "-large" : ""}`);
      await s.context.close();
    }
  });

  test("S9c-6 · ideas & kits: a row of Profile for a resident (with Set up your page); not in Help", async () => {
    const r = resident.page;
    await r.goto("/profile");
    expect(await order(r, ["profile-you", "tower-row", "settings-row", "ideas-card", "need-help"])).toEqual(["profile-you", "tower-row", "settings-row", "ideas-card", "need-help"]);
    await expect(r.getByTestId("ideas-card")).toContainText("Run something from home?");
    await expect(r.getByTestId("ideas-card")).toContainText("See ideas and starter kits");
    await expect(r.getByTestId("ideas-card").getByTestId("start-page")).toHaveAttribute("href", "/onboarding/host?s=1");
    await r.getByTestId("help-row").click();
    await r.waitForURL("**/profile/help");
    await expect(r.getByTestId("legal-row")).toBeVisible(); // Help has finished loading before we leave it
    await expect(r.locator('main a[href="/ideas"]')).toHaveCount(0);
    await r.goto("/profile");
    await r.getByTestId("ideas-row").click();
    await r.waitForURL("**/ideas");
  });

  test("S9c-11 · Profile: Need help? opens WhatsApp Aditya · Email us; no email line on Profile", async () => {
    const r = resident.page;
    await r.goto("/profile");
    await expect(r.locator("main")).not.toContainText("aanganhaat.app@gmail.com");
    await settled(r);
    await r.getByTestId("need-help").click();
    await expect(r.getByTestId("help-whatsapp")).toHaveAttribute("href", /wa\.me\//);
    await expect(r.getByTestId("help-email")).toHaveAttribute("href", "mailto:aanganhaat.app@gmail.com");
  });
});

test.describe("S9c · Face ID per phone", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "virtual authenticator is Chromium-only");

  test("S9c-12 · Add this device hides once this phone is registered, comes back after its entry is deleted; another phone still sees it", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const me = await signedIn(browser, baseURL!, "Tara", "Nair");
    const phone = async (page: Page) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("WebAuthn.enable");
      await cdp.send("WebAuthn.addVirtualAuthenticator", {
        options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
      });
    };
    await phone(me.page);
    const p = me.page;
    await p.goto("/profile/settings");
    const section = p.getByRole("region", { name: "Face ID & fingerprint" });
    await section.getByRole("button", { name: "Add this device" }).click();
    await expect(p.getByText("Done. Next time, sign in with one touch.")).toBeVisible();
    await expect(section.getByTestId("passkey-here")).toHaveText("This phone is set up.");
    await expect(section.getByRole("button", { name: "Add this device" })).toHaveCount(0);
    await p.reload();
    await expect(section.getByTestId("passkey-here")).toBeVisible();

    // Another phone, same account: the entry is listed, but this phone isn't set up → the button shows.
    const other = await sameUser(browser, baseURL!, me, { width: 390, locale: "en", large: false });
    await phone(other.page);
    await other.page.goto("/profile/settings");
    const otherSection = other.page.getByRole("region", { name: "Face ID & fingerprint" });
    await expect(otherSection.getByText(/^Added /)).toBeVisible();
    await expect(otherSection.getByRole("button", { name: "Add this device" })).toBeVisible();
    await other.context.close();

    // Delete this phone's entry → the button is back.
    await section.getByRole("button", { name: /^Remove .*, added / }).click();
    await p.getByRole("dialog", { name: /^Remove .*\?$/ }).getByRole("button", { name: "Remove", exact: true }).click();
    await expect(section.getByText("Not turned on yet.")).toBeVisible();
    await expect(section.getByRole("button", { name: "Add this device" })).toBeVisible();
    await expect(section.getByTestId("passkey-here")).toHaveCount(0);
    await me.context.close();
  });
});
