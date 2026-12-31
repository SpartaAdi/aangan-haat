import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase } from "./helpers";
import { sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * R5b · A tapped alert opens its own screen, whichever view was used last. One login can be a host and a parent; before
 * this, "New trial request" opened Home for a host who had last looked at the parent's view, and "Trial accepted" opened
 * the host's Today. LOCAL Supabase only; the test makes its own host.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
// R5b-5 taps an alert inside the service worker.
test.use({ serviceWorkers: "allow" });

const view = (who: Person) => sql(`select last_mode from public.profile where id = '${who.id}'`);
const setView = (who: Person, v: "host" | "resident") => sql(`update public.profile set last_mode = '${v}' where id = '${who.id}'`);

test("R5b-3 · an alert for the other view turns the view and opens its screen, both ways", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const both = await fastSignIn(browser, baseURL!, "Meera", "K", true);
  uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
         values ('${both.id}', 'class', 'dance', 'Alert Kathak ${tag()}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                 'Small groups, every week.') returning id`),
  );
  const p = both.page;
  for (const [to, last, now] of [
    ["/host/trials", "resident", "host"],
    ["/host/today", "resident", "host"],
    ["/activities", "host", "resident"],
    ["/activities", "resident", "resident"],
  ] as const) {
    setView(both, last);
    await p.goto(`/open?to=${to}`);
    expect(new URL(p.url()).pathname, `${to}, last used: ${last}`).toBe(to);
    expect(view(both)).toBe(now);
    await expect(now === "host" ? p.getByTestId("host-nav") : p.getByRole("navigation", { name: "Main" })).toBeVisible();
  }
  // Only those three screens; nothing else is opened and nothing changes.
  setView(both, "resident");
  for (const bad of ["/open", "/open?to=/host", "/open?to=//evil.example", "/open?to=https://evil.example/activities"]) {
    await p.goto(bad);
    expect(new URL(p.url()).origin + new URL(p.url()).pathname, bad).toBe(`${new URL(baseURL!).origin}/`);
    expect(view(both)).toBe("resident");
  }
  await both.context.close();
});

test("R5b-4 · a parent without a page stays in the parent's view; signed out, the alert asks to sign in and keeps its screen", async ({ browser, baseURL, page }) => {
  test.setTimeout(90_000);
  const parent = await fastSignIn(browser, baseURL!, "Neha", "V");
  await parent.page.goto("/open?to=/host/trials");
  await parent.page.waitForURL((u) => u.pathname === "/");
  expect(view(parent)).toBe("resident");
  await parent.context.close();

  await page.goto("/open?to=/host/trials");
  const at = new URL(page.url());
  expect(at.pathname).toBe("/signin");
  expect(at.searchParams.get("next")).toBe("/open?to=/host/trials");
  // Nobody is told about a draft that doesn't exist.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
  await expect(page.getByText("Your draft is ready")).toHaveCount(0);
  await page.goto("/signin?as=host&next=/onboarding/setup");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in to save your page");
});

test("R5b-5 · the phone's own part: a tap on an alert goes the right way", async ({ context, page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium lets a test reach the service worker; the same file serves both phones");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const worker = context.serviceWorkers()[0]!;
  const opened = await worker.evaluate(async (paths) => {
    const sw = self as unknown as { clients: { matchAll: unknown; openWindow: unknown }; dispatchEvent(e: Event): boolean };
    const seen: string[] = [];
    // No open tab, and "open a window" only writes down where it would go.
    sw.clients.matchAll = async () => [];
    sw.clients.openWindow = async (url: string) => void seen.push(new URL(url).pathname + new URL(url).search);
    for (const url of paths) {
      const tap = new Event("notificationclick") as Event & { notification?: unknown; waitUntil?: (p: Promise<unknown>) => void };
      let done: Promise<unknown> = Promise.resolve();
      Object.defineProperty(tap, "notification", { value: { close() {}, data: { url } } });
      Object.defineProperty(tap, "waitUntil", { value: (p: Promise<unknown>) => (done = p) });
      sw.dispatchEvent(tap);
      await done;
    }
    return seen;
  }, ["/host/trials", "/host/today", "/activities", "/activities/123", "/p/abc123", "//evil.example"]);
  expect(opened).toEqual(["/open?to=/host/trials", "/open?to=/host/today", "/open?to=/activities", "/activities/123", "/p/abc123", "/"]);
});
