import { execFileSync } from "node:child_process";
import { expect, test, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase } from "./helpers";
import { fastSignIn } from "./fast-signin";

/**
 * S-DOMAIN · moving to aanganhaat.com. Phone alerts belong to one address: a phone that turned them on at the old
 * address has no subscription at the new one, so the switch there must read Off (never a stale On), and turning it on
 * again makes a new subscription. Two addresses of the same local server stand in for the old and new domain:
 * http://localhost:<port> (old) and http://127.0.0.1:<port> (new). Same account, same database, different origin.
 * The canonical-domain and redirect rules are unit tests (src/lib/origin.test.ts, src/lib/old-host.test.ts).
 */
test.use({ serviceWorkers: "allow" });
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();

/** The iPhone opens Aangan from its Home Screen icon (web push works only there). */
async function homeScreen(context: BrowserContext) {
  await context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
}

async function alertsState(p: Page, url: string) {
  await p.goto(url);
  const box = p.getByTestId("alerts-switch");
  await expect(box).not.toHaveAttribute("data-state", "loading");
  return box;
}

test("S-DOMAIN-1 · alerts turned on at the old address read Off at the new one; turning on again makes a new subscription", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const oldOrigin = new URL(baseURL!).origin;
  const newOrigin = oldOrigin.replace("localhost", "127.0.0.1");
  expect(newOrigin).not.toBe(oldOrigin);

  const me = await fastSignIn(browser, baseURL!, "Meera", "Domain");
  await homeScreen(me.context);
  const box = await alertsState(me.page, "/profile/settings");
  await expect(box).toHaveAttribute("data-state", "off");
  await box.getByRole("switch").click();
  await expect(box).toHaveAttribute("data-state", "on");
  expect(sql(`select string_agg(origin, ',') from public.push_subscription where profile_id = '${me.id}'`)).toBe(oldOrigin);

  // Same person, same phone, the new address: her session, but no alerts subscription for this origin yet.
  const moved = await browser.newContext({ baseURL: newOrigin });
  await homeScreen(moved);
  const cookies = await me.context.cookies(oldOrigin);
  await moved.addCookies(cookies.map(({ name, value, httpOnly, sameSite }) => ({ name, value, httpOnly, sameSite, url: newOrigin })));
  const p = await moved.newPage();
  const there = await alertsState(p, `${newOrigin}/profile/settings`);
  await expect(there).toHaveAttribute("data-state", "off");

  await there.getByRole("switch").click();
  await expect(there).toHaveAttribute("data-state", "on");
  // A second, separate subscription (this origin's own endpoint). Its stored origin is the server's own address, never
  // the phone's: on a local run always localhost:<port> (pushOrigin), on Production the canonical domain.
  expect(sql(`select count(distinct endpoint) || ':' || string_agg(distinct origin, ',') from public.push_subscription where profile_id = '${me.id}'`)).toBe(`2:${oldOrigin}`);
  await moved.close();
  await me.context.close();
});

test("S-DOMAIN-2 · Terms, Privacy, Host Agreement and Contact name aanganhaat.com; the Hindi summary too", async ({ page, context, baseURL }) => {
  for (const path of ["/terms", "/privacy", "/host-agreement", "/contact"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toContainText("aanganhaat.com");
  }
  await expect(page.getByRole("link", { name: "aanganhaat.com" })).toHaveAttribute("href", "https://aanganhaat.com");
  await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }]);
  await page.goto("/terms");
  await expect(page.getByTestId("legal-summary")).toContainText("Aangan Haat (aanganhaat.com), Tulip Violet");
  // The full text stays English (it is the one that applies) and is the same text everywhere, never this server's host.
  await expect(page.getByRole("main")).toContainText('the app at aanganhaat.com, is run by');
  await expect(page.getByRole("main")).not.toContainText(new URL(baseURL!).host);
});
