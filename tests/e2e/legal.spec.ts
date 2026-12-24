import { execFileSync } from "node:child_process";
import { expect, test, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, settled, signInWithMobile } from "./helpers";

/**
 * S7c · Terms of Use, Privacy Notice, Complaints & contact, their links, and consent. S12b: version launch-1, plus the
 * Host Agreement and Ideas disclaimer pages and the one-time "We've updated our terms" screen.
 * Both phone sizes (iPhone 13 on WebKit in CI).
 */
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const PAGES = [
  { path: "/terms", title: "Terms of Use", summary: "Aangan never touches money" },
  { path: "/privacy", title: "Privacy Notice", summary: "We keep the minimum" },
  { path: "/contact", title: "Complaints & contact", summary: "We acknowledge within 24 hours" },
] as const;

async function signedIn(context: BrowserContext, page: Page, baseURL: string, opts: { consent?: boolean } = {}) {
  await returning(context, baseURL);
  const mobile = randomMobile();
  await page.goto("/signin/phone");
  await signInWithMobile(page, mobile);
  if (opts.consent === false) {
    await page.waitForURL("**/signin/name");
    await page.getByLabel("First name").fill("Lata");
    await page.getByLabel("Last name").fill("K");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/signin/consent");
  } else {
    await nameAndConsent(page, "Lata", "K");
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  }
  return mobile;
}

test.describe("S7c · legal pages (guest)", () => {
  for (const p of PAGES) {
    test(`${p.path} opens logged out with no language screen: version, summary, full text`, async ({ page }) => {
      // No language cookie at all: the proxy must not send us to /language.
      await page.goto(p.path);
      await expect(page).toHaveURL(new RegExp(`${p.path}$`));
      await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
      await expect(page.getByTestId("legal-version")).toHaveText(/^Version launch-1 · in effect from \d{1,2} \w{3} 20\d\d$/);
      await expect(page.getByTestId("legal-summary")).toContainText(p.summary);
      await expect(page.locator("article[lang=en] h2").first()).toBeVisible();
      const text = await page.locator("main").innerText();
      expect(text).not.toMatch(/Draft placeholder|LAWYER|\{\{/);
      await expect(page.getByTestId("legal-english-applies")).toHaveCount(0);
    });
  }

  test("S12b · /host-agreement and /ideas/disclaimer open logged out at launch-1, with no lawyer notes", async ({ page }) => {
    for (const [path, title, line] of [
      ["/host-agreement", "Host Agreement", "It's your business"],
      ["/ideas/disclaimer", "About ideas and kits", "not legal, tax or financial advice"],
    ] as const) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${path.replace(/[/]/g, "\\/")}$`));
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page.getByTestId("legal-version")).toContainText("launch-1");
      await expect(page.getByTestId("legal-summary")).toContainText(line);
      expect(await page.locator("main").innerText()).not.toMatch(/LAWYER|\{\{/);
    }
  });

  test("Hindi + Bigger text at 320 px: Hindi summary, 'English applies' line, nothing wider than the screen", async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await context.addCookies([
      { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
      { name: "aangan_text", value: "large", url: baseURL! },
    ]);
    for (const p of PAGES) {
      await page.goto(p.path);
      await expect(page.getByTestId("legal-version")).toContainText("launch-1");
      await expect(page.getByTestId("legal-version")).toContainText("से लागू");
      await expect(page.getByTestId("legal-english-applies")).toContainText("अंग्रेज़ी टेक्स्ट लागू होता है");
      expect(await noHorizontalOverflow(page), `${p.path} overflows at 320 px`).toBe(true);
    }
  });

  test("Also read links carry ?from through, so Terms → Privacy → Contact keeps the ← arrow; none without it", async ({ page }) => {
    await page.goto("/terms?from=legal");
    await expect(page.getByTestId("back")).toHaveAttribute("href", "/profile/legal");
    await page.getByRole("navigation", { name: "Also read" }).getByRole("link", { name: "Privacy Notice" }).click();
    await expect(page).toHaveURL(/\/privacy\?from=legal$/);
    await page.getByRole("navigation", { name: "Also read" }).getByRole("link", { name: "Complaints & contact" }).click();
    await expect(page).toHaveURL(/\/contact\?from=legal$/);
    await expect(page.getByTestId("back")).toHaveAttribute("href", "/profile/legal");
    // From Help: the arrow keeps going back to Help.
    await page.goto("/contact?from=help");
    await page.getByRole("navigation", { name: "Also read" }).getByRole("link", { name: "Terms of Use" }).click();
    await expect(page).toHaveURL(/\/terms\?from=help$/);
    await expect(page.getByTestId("back")).toHaveAttribute("href", "/profile/help");
    // Opened straight (or with an unknown from): no arrow, and the links stay plain.
    for (const start of ["/terms", "/terms?from=evil"]) {
      await page.goto(start);
      await expect(page.getByTestId("back")).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Also read" }).getByRole("link", { name: "Privacy Notice" })).toHaveAttribute("href", "/privacy");
    }
  });

  test("tables become one card per row on a narrow phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto("/privacy");
    const thead = page.locator(".legal-table thead").first();
    expect(await thead.evaluate((el) => getComputedStyle(el).position)).toBe("absolute");
    expect(await page.locator(".legal-table td").first().evaluate((el) => getComputedStyle(el).display)).toBe("block");
  });

  test("S11b · Privacy 'Alerts' lists the alerts Aangan sends (no more 'does not send any alerts')", async ({ page }) => {
    await page.goto("/privacy");
    const alerts = page.locator("p").filter({ hasText: /^Alerts\./ });
    await expect(alerts).toHaveCount(1);
    for (const bit of ["only with that switch on", "attendance", "cancelled class", "absence or leave note", "trial requests", "kitchens you follow", "at most one a day per kitchen", "Send me a test alert"]) {
      await expect(alerts).toContainText(bit);
    }
    await expect(page.getByText("does not send any alerts")).toHaveCount(0);
  });

  test("/contact: the WhatsApp button uses the same number as Profile's 'WhatsApp Aditya' button; email and emergency numbers", async ({ page, context, baseURL }) => {
    await page.goto("/contact");
    const contactHref = await page.getByRole("link", { name: "Need help? WhatsApp Aditya" }).getAttribute("href");
    expect(contactHref).toMatch(/^https:\/\/wa\.me\//);
    const main = page.locator("main");
    for (const s of ["Aditya Singh", "aanganhaat.app@gmail.com", "Tower B2, Tulip Violet", "8 am – 10 pm", "112", "1098", "6 hours", "72 hours"]) await expect(main).toContainText(s);
    await returning(context, baseURL!);
    // S9c V-3: Profile's "Need help?" opens a sheet: WhatsApp Aditya (same link) · Email us.
    await page.goto("/profile");
    await settled(page);
    await page.getByTestId("need-help").click();
    expect(await page.getByTestId("help-whatsapp").getAttribute("href")).toBe(contactHref);
  });

  test("the legal text and its reader never reach the browser's JavaScript", async ({ page }) => {
    const bodies: string[] = [];
    page.on("response", async (r) => {
      if (r.request().resourceType() === "script") bodies.push(await r.text().catch(() => ""));
    });
    await page.goto("/terms");
    await settled(page);
    expect(bodies.length).toBeGreaterThan(0);
    for (const b of bodies) {
      expect(b).not.toContain("Who runs Aangan");
      expect(b).not.toContain("Unknown legal token");
    }
  });
});

test.describe("S7c · links and consent (launch-1)", { tag: "@critical" }, () => {
  test.skip(!hasLocalSupabase, "needs the local Supabase");

  test("consent screen links to the new pages; a new sign-up is stored as launch-1", async ({ page, context, baseURL }) => {
    const mobile = await signedIn(context, page, baseURL!, { consent: false });
    await expect(page.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
    await expect(page.getByRole("link", { name: "Privacy Notice" })).toHaveAttribute("href", "/privacy");
    await expect(page.getByTestId("consent-contact-line").getByRole("link", { name: "Complaints & contact" })).toHaveAttribute("href", "/contact");
    await page.getByLabel("I am 18 or older").check({ force: true });
    await page.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
    await page.getByRole("button", { name: "Agree and continue" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
    const versions = sql(`select string_agg(distinct c.text_version, ',') from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}'`);
    expect(versions).toBe("launch-1");
  });

  for (const old of ["draft-1", "pilot-1"]) {
    test(`S12b · an account that agreed to ${old} sees "We've updated our terms" once; I agree logs exactly the two new rows`, async ({ page, context, baseURL }) => {
      const mobile = await signedIn(context, page, baseURL!);
      // Re-write this account's consent history as the older wording (an account from before S12b).
      sql(`insert into public.consent (profile_id, purpose, granted, text_version, locale)
           select id, p, true, '${old}', 'en' from public.profile, unnest(array['adult_declaration','terms_privacy']) p where phone = '91${mobile}'`);
      const before = Number(sql(`select count(*) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}'`));
      // Every signed-in screen sends them to the one screen first: resident, host and the sign-in finish alike.
      for (const path of ["/profile", "/host", "/activities"]) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`/signin/updated\\?next=${encodeURIComponent(path).replace(/[/]/g, "\\/")}$`));
      }
      await expect(page.getByRole("heading", { level: 1, name: "We've updated our terms" })).toBeVisible();
      await expect(page.getByTestId("reaccept-lines").getByRole("listitem")).toHaveCount(5);
      // S-AUDIT 2a: the two sentences "I agree" saves are both on the screen.
      await expect(page.getByTestId("reaccept-means").getByRole("listitem")).toHaveText(["I am 18 or older", "I accept the Terms of Use and Privacy Notice"]);
      await page.getByTestId("reaccept-agree").click();
      await expect(page).toHaveURL(/\/activities$/);
      expect(Number(sql(`select count(*) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}'`))).toBe(before + 2);
      expect(sql(`select string_agg(c.purpose || '|' || c.text_version, ',' order by c.purpose) from public.consent_current c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}' and c.purpose in ('adult_declaration', 'terms_privacy')`)).toBe(
        "adult_declaration|launch-1,terms_privacy|launch-1",
      );
      // It doesn't come back.
      await page.goto("/profile");
      await expect(page).toHaveURL(/\/profile$/);
    });
  }

  test("S12b · Not now signs out: no half-access; logged-out browsing still works", async ({ page, context, baseURL }) => {
    const mobile = await signedIn(context, page, baseURL!);
    sql(`insert into public.consent (profile_id, purpose, granted, text_version, locale)
         select id, p, true, 'pilot-1', 'en' from public.profile, unnest(array['adult_declaration','terms_privacy']) p where phone = '91${mobile}'`);
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/signin\/updated/);
    await page.getByTestId("reaccept-later").click();
    await page.waitForURL((u) => !u.pathname.startsWith("/signin/updated"));
    expect((await context.cookies()).some((c) => c.name.startsWith("sb-"))).toBe(false);
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`${baseURL}/?$`));
    expect(sql(`select count(*) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}' and c.text_version = 'launch-1' and c.purpose = 'terms_privacy'`)).toBe("1"); // only the sign-up's own row: Not now logged nothing
  });

  test("Profile → Help, complaints & terms → Terms, privacy & complaints → each page → ← back", async ({ page, context, baseURL }) => {
    await signedIn(context, page, baseURL!);
    // S9c P-4: one Profile row ("Help, complaints & terms"); the legal pages are one tap down from Help.
    await page.goto("/profile");
    await expect(page.getByTestId("legal-row")).toHaveCount(0);
    await page.getByTestId("help-row").click();
    await page.getByTestId("legal-row").click();
    await expect(page).toHaveURL(/\/profile\/legal$/);
    for (const p of PAGES) {
      await page.getByTestId(`legal-row-${p.path.slice(1)}`).click();
      await expect(page).toHaveURL(new RegExp(`${p.path}\\?from=legal$`));
      await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
      await page.getByTestId("back").click();
      await expect(page).toHaveURL(/\/profile\/legal$/);
    }
    await page.getByTestId("back").click();
    await expect(page).toHaveURL(/\/profile$/);
    expect(await noHorizontalOverflow(page)).toBe(true);
  });

  test("Help → the line at the bottom opens Complaints & contact, ← returns to Help", async ({ page, context, baseURL }) => {
    await signedIn(context, page, baseURL!);
    await page.goto("/profile/help");
    await expect(page.getByRole("heading", { name: "Raise a complaint" })).toBeVisible();
    await page.getByTestId("help-legal-line").getByRole("link", { name: "Complaints & contact" }).click();
    await expect(page).toHaveURL(/\/contact\?from=help$/);
    await page.getByTestId("back").click();
    await expect(page).toHaveURL(/\/profile\/help$/);
  });

  test("public page footer: Terms · Privacy · Complaints open the right pages", async ({ page, context, baseURL }) => {
    const mobile = await signedIn(context, page, baseURL!);
    const id = sql(`select id from public.profile where phone = '91${mobile}'`);
    sql(`update public.profile set roles = '{resident,host}', tower_id = (select id from public.tower where code = 'B2') where id = '${id}'`);
    const biz = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
      values ('${id}', 'class', 'dance', 'Footer test Kathak', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak classes for children at home.', 'Weekends') returning id`);
    sql(`update public.business set host_states_at = now(), host_answers = '{"smoke_free":true}', status = 'live', published_at = now() where id = '${biz}'`);
    const code = sql(`select page_code from public.business where id = '${biz}'`);
    const guest = await context.browser()!.newPage();
    await guest.goto(`${baseURL}/p/${code}`);
    const footer = guest.getByTestId("legal-footer");
    await expect(footer).toBeVisible();
    for (const [name, title] of [["Terms", "Terms of Use"], ["Privacy", "Privacy Notice"], ["Complaints", "Complaints & contact"], ["Host Agreement", "Host Agreement"]] as const) {
      await footer.getByRole("link", { name, exact: true }).click();
      await expect(guest.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await guest.goBack();
      await expect(guest.getByTestId("legal-footer")).toBeVisible();
    }
    await guest.close();
  });
});
