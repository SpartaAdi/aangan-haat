import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, randomMobile, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";

/**
 * S7d · the host bar (Today · Your page · More) on every host screen (Aditya, 11 Dec: "No matter what page we go to,
 * Today / Your page / More should always be available") — against the LOCAL Supabase.
 * Shown on every host screen of a class host, hidden only on the 5 task screens with their own pinned bar (Mark
 * attendance, Add students, Edit batch, New batch, Change time). The right tab is lit. On the batch screen the pinned
 * "Add students" bar sits just above the host bar, never under it, and the last thing on the page clears both —
 * at 320 px, English and Hindi, normal and Bigger text. A host with only a non-class page gets no host bar (S6a).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const TODAY = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

type Person = { context: BrowserContext; page: Page; id: string };
let host: Person;
let batchId = "";

async function person(browser: Browser, baseURL: string, first: string): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, "K", true);
}

/** Top of the host bar, or null when it isn't on screen. */
async function navTop(p: Page): Promise<number | null> {
  const nav = p.getByTestId("host-nav");
  if (!(await nav.count())) return null;
  return (await nav.boundingBox())!.y;
}

/** Bottom edge of the last thing inside the page's (visible) main, on screen. */
async function contentBottom(p: Page): Promise<number> {
  return p.evaluate(() => {
    const main = [...document.querySelectorAll("main")].find((m) => m.getBoundingClientRect().height > 0);
    const last = main?.lastElementChild;
    if (!last) throw new Error(`no main content on ${location.pathname}`);
    return last.getBoundingClientRect().bottom;
  });
}

test.describe("S7d · host bar on every host screen", () => {
  test("setup: a draft class page, a batch with two students", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    host = await person(browser, baseURL!, "Priya");
    const businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', 'Host bar Kathak ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.') returning id`),
    );
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', 'Kathak ${RUN}', '{1,2,3,4,5,6,7}', '06:00', '06:30', '5-7', 10, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
           values ('${businessId}', '${randomMobile()}', 'Neha', 'Aarav', '5-7', 'host_only'),
                  ('${businessId}', '${randomMobile()}', 'Ritu', 'Bina', '5-7', 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${TODAY}' from s`);
  });

  test("the bar shows on every host screen, with the right tab lit, and hides on the 5 task screens", async () => {
    test.setTimeout(120_000);
    const p = host.page;
    const shown: [string, "today" | "people" | "page" | "more"][] = [
      ["/host/today", "today"],
      ["/host/fees", "today"],
      ["/host/attendance?pick=1", "today"],
      [`/host/attendance/${batchId}/${TODAY}/tell`, "today"],
      ["/host", "page"],
      ["/host/pages", "page"],
      // R2a: four tabs. /host/batches is the old address of Students.
      ["/host/students", "people"],
      ["/host/batches", "people"],
      [`/host/batches/${batchId}`, "people"],
      ["/host/photos", "page"],
      ["/host/bio", "page"],
      ["/host/poster", "page"],
      ["/host/publish", "page"],
      ["/host/states", "page"],
      ["/host/when", "page"],
      // S-IA build: the More tab opens host More; its tools screen and the account screens light it too.
      ["/host/more", "more"],
      ["/host/more/tools", "more"],
      ["/profile/settings", "more"],
    ];
    for (const [url, tab] of shown) {
      // R4a: Publish is for a page that was live before (a new one is sent for checking from set-up, which has its own foot).
      if (url === "/host/publish") sql(`update public.business set published_at = now() where owner_id = '${host.id}'`);
      await p.goto(url);
      const nav = p.getByTestId("host-nav");
      await expect(nav, url).toBeVisible();
      await expect(nav.getByTestId(`host-tab-${tab}`), url).toHaveAttribute("aria-current", "page");
      await expect(nav.locator('[aria-current="page"]'), url).toHaveCount(1);
    }
    // S10d (replaces X11): the task screens keep the bar too; it steps aside only while the keyboard is open.
    const tasks = [`/host/attendance/${batchId}/${TODAY}`, `/host/batches/${batchId}/add`, `/host/batches/${batchId}/edit`, "/host/batches/new", `/host/batches/${batchId}/time`];
    for (const url of tasks) {
      await p.goto(url);
      await expect(p.locator("main"), url).toBeVisible();
      await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await expect(p.getByTestId("host-nav"), url).toBeVisible();
      // Their own ← back is still there.
      await expect(p.getByRole("banner").getByRole("link").or(p.getByRole("banner").getByRole("button")).first(), url).toBeVisible();
    }
    // Typing: the bar steps aside, and comes back when the field lets go.
    await p.goto(`/host/batches/${batchId}/edit`);
    // A phone can't type before the screen has started (hydrated), so wait for that, as a tap would.
    await untilLive(p.getByTestId("host-nav"));
    const field = p.locator("main input[type=text], main input:not([type])").first();
    await untilLive(field);
    await field.focus();
    await expect(p.getByTestId("host-nav")).toBeHidden();
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(p.getByTestId("host-nav")).toBeVisible();
    await p.goto(`/host/batches/${batchId}`);
    await expect(p.getByTestId("host-nav")).toBeVisible();
    await p.getByTestId("host-tab-today").click();
    await p.waitForURL("**/host/today");
    await p.getByTestId("tile-fees").click();
    await p.waitForURL("**/host/fees");
    await expect(p.getByTestId("host-tab-today")).toHaveAttribute("aria-current", "page");
  });

  for (const [locale, large] of [
    ["en", false],
    ["hi", false],
    ["en", true],
    ["hi", true],
  ] as const) {
    test(`320 px · ${locale}${large ? " · Bigger text" : ""}: pinned bars sit above the host bar; the page end clears both`, async ({ baseURL }) => {
      const p = host.page;
      await host.context.addCookies([
        { name: "NEXT_LOCALE", value: locale, url: baseURL! },
        { name: "aangan_text", value: large ? "large" : "normal", url: baseURL! },
      ]);
      await p.setViewportSize({ width: 320, height: 568 });

      // The batch screen: "Add students" bar above the host bar.
      await p.goto(`/host/batches/${batchId}`);
      const bar = p.getByTestId("roster-bar");
      await expect(bar).toBeVisible();
      await expect(p.getByTestId("host-nav")).toBeVisible();
      await expect
        .poll(async () => {
          const b = (await bar.boundingBox())!;
          const top = (await navTop(p))!;
          return Math.abs(b.y + b.height - top);
        })
        .toBeLessThanOrEqual(1);
      const barTop = (await bar.boundingBox())!.y;
      // Scrolled to the end, the last thing on the page (Archive) is above both bars.
      const archive = p.getByTestId("archive");
      await archive.scrollIntoViewIfNeeded();
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const a = (await archive.boundingBox())!;
      expect(a.y + a.height).toBeLessThanOrEqual(barTop);
      expect(await noHorizontalOverflow(p)).toBe(true);

      // Plain host screens: the end of the page clears the host bar; no sideways scroll.
      for (const url of ["/host/fees", "/host/today", "/host", "/host/pages", "/host/bio", `/host/attendance/${batchId}/${TODAY}/tell`]) {
        await p.goto(url);
        await expect(p.getByTestId("host-nav"), url).toBeVisible();
        await expect(p.locator("main").first(), url).toBeVisible();
        await settled(p);
        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const top = (await navTop(p))!;
        expect(await contentBottom(p), url).toBeLessThanOrEqual(top + 1);
        expect(await noHorizontalOverflow(p), url).toBe(true);
      }

      // S10d: task screens show the bar too; their own pinned Save bar sits right above it, never under it.
      await p.goto(`/host/batches/${batchId}/add`);
      await expect(p.getByTestId("host-nav")).toBeVisible();
      expect(await noHorizontalOverflow(p)).toBe(true);
    });
  }

  // S13d1 (PR #42) gave service, made-at-home and food hosts a Today, so they have the bar too. This test still expected none.
  test("a host with only a service page has the host bar; with only an event page, none (S13d1)", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const other = await person(browser, baseURL!, "Meera");
    const id = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, bio)
         values ('${other.id}', 'service', 'tailoring', 'Host bar Tailoring ${RUN}', 'tower', (select id from public.tower where code = 'A1'), 'Hems and fittings.') returning id`);
    sql(`update public.profile set last_mode = 'host' where id = '${other.id}'`);
    const bar = async (n: number) => {
      for (const url of ["/host", "/host/bio", "/host/pages"]) {
        await other.page.goto(url);
        await expect(other.page.locator("main"), url).toBeVisible();
        await expect(other.page.getByTestId("host-nav"), url).toHaveCount(n);
      }
    };
    await bar(1);
    sql(`update public.business set type = 'event', category = 'workshop' where id = '${id}'`);
    await bar(0);
    await other.context.close();
  });

  test.afterAll(async () => {
    await host?.context.close();
  });
});
