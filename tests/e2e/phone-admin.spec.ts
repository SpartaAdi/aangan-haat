import { expect, test, type Locator, type Page } from "@playwright/test";
import { emailCode, hasLocalSupabase } from "./helpers";
import { q, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * Phone step U12: the admin console on a phone. /admin → Pages (one card per page; a live page has Pause and
 * Unpublish, a draft has none) and Complaints (one card each: Acknowledge, then Save reply; Mark resolved).
 * No sideways scrolling, every button inside the screen. Admin sign-in: SMS + email + authenticator (TOTP, totp.ts).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const LIVE = `Meera's Yoga ${RUN}`;
const DRAFT = `Meera's Baking ${RUN}`;
const COMPLAINT = `The page for ${RUN} shows the wrong class time on Sundays.`;
let admin: Person;
let grievanceId = "";

/** No sideways scroll on the page, and none inside the console's card list either. */
async function noSidewaysScroll(page: Page) {
  await page.waitForLoadState("networkidle");
  const r = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth - window.innerWidth,
    regions: [...document.querySelectorAll<HTMLElement>("main [role=region]")].map((e) => e.scrollWidth - e.clientWidth),
  }));
  expect(r.page, "the page scrolls sideways").toBeLessThanOrEqual(1);
  for (const extra of r.regions) expect(extra, "the card list scrolls sideways").toBeLessThanOrEqual(1);
}

/** The button is visible and fully inside the screen's width. */
async function onScreen(page: Page, button: Locator) {
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
}

test.describe("Phone steps · admin on a phone", () => {
  test("setup: an admin with an authenticator; a live page, a draft and one open complaint", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    admin = await signedIn(browser, baseURL!, "Aditya", "Singh");
    sql(`update public.profile set roles = '{resident,admin}' where id = '${admin.id}'`);
    const p = admin.page;
    await p.goto("/admin");
    const address = `admin-${admin.mobile}@example.com`;
    await p.getByLabel("Email").fill(address);
    await p.getByRole("button", { name: "Send a code to this email" }).click();
    await p.getByLabel("Code from the email").fill(await emailCode(address));
    await p.getByRole("button", { name: "Add this email" }).click();
    await p.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await p.locator("code").innerText()).trim();
    await p.getByLabel("6-digit code").fill(totp(secret));
    await p.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(p.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

    for (const [name, live] of [[LIVE, true], [DRAFT, false]] as const) {
      const id = uuid(
        sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
             values ('${admin.id}', 'class', 'fitness', ${q(name)}, 'tower', (select id from public.tower where code = 'A4'), '{adults}',
                     'Morning sessions in the clubhouse.') returning id`),
      );
      if (live) sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${id}'`);
    }
    grievanceId = uuid(sql(`insert into public.grievance (profile_id, category, body) values ('${admin.id}', 'listing', ${q(COMPLAINT)}) returning id`));
  });

  test("U12 · /admin → Pages on a phone: one card per page; live → Pause + Unpublish; draft → no buttons; no sideways scroll", async () => {
    const p = admin.page;
    await p.goto("/admin");
    await p.getByRole("link", { name: "Pages", exact: true }).click();
    await p.waitForURL("**/admin/pages");
    const live = p.getByTestId("admin-page-row").filter({ hasText: LIVE });
    const draft = p.getByTestId("admin-page-row").filter({ hasText: DRAFT });
    await expect(live).toHaveCount(1);
    await expect(draft).toHaveCount(1);
    await onScreen(p, live.getByRole("button", { name: "Pause" }));
    await onScreen(p, live.getByRole("button", { name: "Unpublish" }));
    await expect(draft.getByRole("button")).toHaveCount(0);
    // A card, not a table row: the row is no wider than the screen.
    const box = (await live.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(p.viewportSize()!.width);
    await noSidewaysScroll(p);
  });

  test("U12 · /admin → Complaints on a phone: Acknowledge, then Save reply; Mark resolved; no sideways scroll", async () => {
    const p = admin.page;
    await p.goto("/admin");
    await p.getByRole("link", { name: "Complaints", exact: true }).click();
    await p.waitForURL("**/admin/grievances");
    const row = p.getByTestId("grievance-row").filter({ hasText: COMPLAINT });
    await expect(row).toHaveCount(1);
    await noSidewaysScroll(p);

    await onScreen(p, row.getByRole("button", { name: "Acknowledge" }));
    await onScreen(p, row.getByRole("button", { name: "Mark resolved" }));
    await row.getByRole("button", { name: "Acknowledge" }).click();
    await expect(row.getByRole("button", { name: "Save reply" })).toBeVisible();
    await expect.poll(() => sql(`select status from public.grievance where id = '${grievanceId}'`)).toBe("acknowledged");

    // Save reply waits for a reply; then it saves.
    await expect(row.getByRole("button", { name: "Save reply" })).toBeDisabled();
    await row.getByRole("textbox").fill("Thanks — the time is fixed now.");
    await onScreen(p, row.getByRole("button", { name: "Save reply" }));
    await row.getByRole("button", { name: "Save reply" }).click();
    await expect.poll(() => sql(`select reply_note from public.grievance where id = '${grievanceId}'`)).toBe("Thanks — the time is fixed now.");

    await row.getByRole("button", { name: "Mark resolved" }).click();
    await expect.poll(() => sql(`select status from public.grievance where id = '${grievanceId}'`)).toBe("resolved");
    await expect(row.getByRole("button", { name: "Mark resolved" })).toHaveCount(0);
    await noSidewaysScroll(p);
  });
});
