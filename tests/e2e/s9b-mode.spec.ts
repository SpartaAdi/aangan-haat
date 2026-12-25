import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S9b · Part A — the bottom bar follows the Host/Resident switch at once, both ways, with no reload (Aditya's iPhone,
 * 12 Dec 2026: after Host → Resident the host bar stayed until a full refresh). Against the LOCAL Supabase.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
let host: Person;

const residentBar = (p: Page) => p.getByRole("navigation", { name: "Main" });
const hostBar = (p: Page) => p.getByTestId("host-nav");

async function expectResidentChrome(p: Page) {
  await expect(residentBar(p)).toBeVisible();
  await expect(hostBar(p)).toHaveCount(0);
  for (const label of ["Home", "Saved", "My activities", "Profile"]) await expect(residentBar(p).getByRole("link", { name: label })).toBeVisible();
}
async function expectHostChrome(p: Page) {
  await expect(hostBar(p)).toBeVisible();
  await expect(residentBar(p)).toHaveCount(0);
}

test.describe("S9b · mode switch", () => {
  test("setup: a class host in host view", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    host = await fastSignIn(browser, baseURL!, "Meera", "K", true);
    uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', 'Mode Kathak ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.') returning id`),
    );
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
  });

  test("S9b-1 Host → Resident: the resident bar shows at once, and every tab opens a resident screen", async () => {
    const p = host.page;
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    await p.goto("/profile");
    await expectHostChrome(p);
    // A full reload would reset this marker: the switch must work without one.
    await p.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await p.getByRole("button", { name: "Switch to resident view" }).click();
    await expectResidentChrome(p);
    expect(await p.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
    for (const [label, path] of [
      ["Saved", "/saved"],
      ["My activities", "/activities"],
      ["Profile", "/profile"],
      ["Home", "/"],
    ] as const) {
      await residentBar(p).getByRole("link", { name: label }).click();
      await p.waitForURL((u) => u.pathname === path);
      await expectResidentChrome(p);
    }
    expect(await p.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
    expect(sql(`select last_mode from public.profile where id = '${host.id}'`)).toBe("resident");
  });

  test("S9b-2 Resident → Host: the host bar shows at once; Today opens host Today", async () => {
    const p = host.page;
    sql(`update public.profile set last_mode = 'resident' where id = '${host.id}'`);
    await p.goto("/profile");
    await expectResidentChrome(p);
    await p.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await p.getByRole("button", { name: "Switch to host view" }).click();
    await p.waitForURL((u) => u.pathname === "/host/today");
    await expectHostChrome(p);
    await p.getByTestId("host-tab-more").click();
    await p.waitForURL((u) => u.pathname === "/host/more"); // S-IA build: More opens host More (was Profile)
    await expectHostChrome(p);
    await p.getByTestId("host-tab-today").click();
    await p.waitForURL((u) => u.pathname === "/host/today");
    await expectHostChrome(p);
    expect(await p.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
  });

  test("S9b-3 After switching, Back and a typed host address never show host chrome in resident view (and the reverse)", async () => {
    const p = host.page;
    // Host → Resident, then Back.
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    await p.goto("/host/today");
    await expectHostChrome(p);
    await hostBar(p).getByTestId("host-tab-more").click();
    await p.waitForURL((u) => u.pathname === "/host/more"); // S-IA build: More opens host More (was Profile)
    await p.getByTestId("mode-pill").click(); // R2a: the pill on top is the one switch on More
    await expectResidentChrome(p);
    await p.goBack();
    // Back returns to Profile (S-IA build: host More in resident view sends you to Profile). On WebKit that history step can still be loading after the page looks settled; typing the next
    // address then gets cut off by it (CI, PR #9). Wait for Profile itself before moving on.
    await p.waitForURL((u) => u.pathname === "/profile", { waitUntil: "load" });
    await expect(p.getByTestId("profile-you")).toBeVisible();
    await settled(p);
    await expectResidentChrome(p);
    expect(new URL(p.url()).pathname.startsWith("/host/today")).toBe(false);
    // A typed host-only address in resident view → Home with the resident bar.
    for (const path of ["/host/today", "/host/fees", "/host/message"]) {
      await p.goto(path);
      await p.waitForURL((u) => u.pathname === "/");
      await expectResidentChrome(p);
    }
    // The reverse: in host view, a resident-only tab address → host Today with the host bar.
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    for (const path of ["/saved", "/activities", "/"]) {
      await p.goto(path);
      await p.waitForURL((u) => u.pathname === "/host/today");
      await expectHostChrome(p);
    }
  });

  test("S9b-4 The mode survives a full reload and a fresh start", async ({ browser }) => {
    const p = host.page;
    sql(`update public.profile set last_mode = 'resident' where id = '${host.id}'`);
    await p.goto("/profile");
    await p.getByRole("button", { name: "Switch to host view" }).click();
    await p.waitForURL((u) => u.pathname === "/host/today");
    await p.reload();
    await expectHostChrome(p);
    // A cold start: a new tab with the same sign-in opens the app at "/" (the Home Screen icon's start_url).
    const fresh = await host.context.newPage();
    await fresh.goto("/");
    await fresh.waitForURL((u) => u.pathname === "/host/today");
    await expectHostChrome(fresh);
    await fresh.close();
    // And back to resident, then a fresh start.
    await p.goto("/profile");
    await p.getByRole("button", { name: "Switch to resident view" }).click();
    await expectResidentChrome(p);
    const again = await host.context.newPage();
    await again.goto("/");
    await expectResidentChrome(again);
    await again.close();
    void browser;
  });
});
