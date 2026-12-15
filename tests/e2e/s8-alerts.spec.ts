import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile } from "./helpers";

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * S8 Part A · phone alerts, the updates corner and "Yes, that's us" — against the LOCAL Supabase with the FAKE push
 * sender (alerts land in a JSON-lines file instead of a phone). Flows: a parent the host added sees "Yes, that's us"
 * → Yes links the class · iPhone in the browser is told to add Aangan to the Home Screen first (3-step sheet) ·
 * Alerts switch on → host marks present → one alert "Aarav marked present · class · time" → changed to absent → one
 * "Update" alert · the corner lists it with a dot, the Home bell shows it, opening marks it read · host alerts on →
 * parent's Absent today alerts the host (never the reason) · another number answers "Not us" → host sees "Parent
 * says this isn't them" · Hindi · sign-out forgets the phone. Rules and privacy: pgTAP s8a_push_updates.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const istNow = () => new Date(Date.now() + 330 * 60_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const TODAY = iso(istNow());
const hm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
const nowMin = () => istNow().getUTCHours() * 60 + istNow().getUTCMinutes();

/** The fake sender's log (same path logic as src/lib/adapters/push/server.ts). */
const PUSH_LOG = process.env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
type Sent = { profile: string; body: string; tag: string; url: string; title: string };
function sentTo(profile: string): Sent[] {
  if (!existsSync(PUSH_LOG)) return [];
  return readFileSync(PUSH_LOG, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Sent)
    .filter((s) => s.profile === profile);
}

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
let batchId = "";
const batchName = `Kathak ${RUN}`;
const binaMobile = randomMobile();
const enrol = (child: string) =>
  uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = '${child}'`));

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean, mobile = randomMobile()): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  await page.goto(asHost ? "/signin/phone?as=host" : "/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, last);
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  return { context, page, mobile, id };
}

/** The iPhone now opens Aangan from its Home Screen icon (web push works only there). */
async function asHomeScreenApp(who: Person) {
  await who.context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
  await who.page.reload();
}

async function switchOn(p: Page) {
  const box = p.getByTestId("alerts-switch");
  await expect(box).toHaveAttribute("data-state", "off");
  await box.getByRole("switch").click();
  await expect(box).toHaveAttribute("data-state", "on");
}

test.describe("S8 · phone alerts, updates and “Yes, that's us”", () => {
  test("setup: a live class running now; the host added Aarav with the parent's number (not linked) and Bina", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    parent = await person(browser, baseURL!, "Neha", "Gupta", false);
    const businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', 'Priya''s Kathak ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.', 'Every day · evening') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    const m = Math.max(nowMin() - 10, 0);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', '${batchName}', '{1,2,3,4,5,6,7}', '${hm(m)}', '${hm(Math.min(m + 60, 23 * 60 + 59))}', '5-7', 5, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
           values ('${businessId}', '${digits(parent.mobile)}', 'Neha', 'Aarav', '5-7', 'host_only'),
                  ('${businessId}', '${digits(binaMobile)}', 'Ritu', 'Bina', '5-7', 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${TODAY}'::date - 30 from s`);
  });

  test("S8-8 · 1 · My activities: “Priya added Aarav to the class. Is that you?” → Yes → the class is in My activities", async () => {
    const p = parent.page;
    await p.goto("/activities");
    const card = p.getByTestId("match-card");
    await expect(card).toHaveCount(1);
    await expect(card.getByTestId("match-text")).toHaveText(`Priya added Aarav to ${batchName}. Is that you?`);
    await expect(card).not.toContainText("Sharma"); // host first name only
    expect(await noHorizontalOverflow(p)).toBe(true);
    await card.getByTestId("match-consent-box").check(); // S10: the consent box comes first
    await card.getByTestId("match-yes").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: `Done. ${batchName} is in My activities.` })).toBeVisible();
    await expect(p.getByTestId("match-card")).toHaveCount(0);
    await expect(p.getByTestId("open-class")).toHaveCount(1);
    expect(sql(`select consent_state || ':' || parent_profile_id from public.student where id = (select student_id from public.enrollment where id = '${enrol("Aarav")}')`)).toBe(
      `parent_confirmed:${parent.id}`,
    );
  });

  test("S8-1 S8-2 · 2 · Updates: empty to start; iPhone in the browser → “Add Aangan to your Home Screen first”; then the switch turns on", async ({}, info) => {
    const p = parent.page;
    await p.goto("/updates");
    await expect(p.getByRole("heading", { name: "No updates yet" })).toBeVisible();
    const box = p.getByTestId("alerts-switch");
    if (info.project.name.startsWith("iPhone")) {
      await expect(box).toHaveAttribute("data-state", "ios");
      await box.getByTestId("alerts-ios").click();
      await expect(p.getByTestId("ios-install-steps")).toBeVisible();
      await p.keyboard.press("Escape");
      // Same account, now opened from the Home Screen icon.
      await expect(p.getByTestId("ios-install-steps")).toHaveCount(0);
      await asHomeScreenApp(parent);
    }
    await switchOn(parent.page);
    expect(sql(`select count(*) from public.push_subscription where profile_id = '${parent.id}'`)).toBe("1");
    expect(sql(`select granted from public.consent where profile_id = '${parent.id}' and purpose = 'alerts' order by decided_at desc, id desc limit 1`)).toBe("t");
  });

  test("S8-3 S8-4 · 3 · host marks Aarav present → one alert; changed to absent → one “Update” alert (never on absent alone)", async () => {
    test.setTimeout(90_000);
    const p = host.page;
    await p.goto(`/host/attendance/${batchId}/${TODAY}`);
    const aarav = p.getByTestId("att-row").filter({ hasText: "Aarav" });
    const bina = p.getByTestId("att-row").filter({ hasText: "Bina" });
    await bina.getByRole("button").first().click();
    // First tap = absent: no alert for absent alone.
    await aarav.getByRole("button").first().click();
    await expect(aarav).toHaveAttribute("data-status", "absent");
    await p.waitForTimeout(8_000);
    expect(sentTo(parent.id)).toHaveLength(0);
    await aarav.getByRole("button").first().click();
    await expect(aarav).toHaveAttribute("data-status", "present");
    await expect.poll(() => sentTo(parent.id).length, { timeout: 20_000 }).toBe(1);
    const present = sentTo(parent.id)[0]!;
    expect(present.title).toBe("Aangan");
    expect(present.body).toMatch(new RegExp(`^Aarav marked present · ${batchName} · \\d{1,2}:\\d{2} [AP]M$`));
    expect(present.url).toBe(`/activities/${enrol("Aarav")}`);
    // Tap again → absent (the same-day change).
    await aarav.getByRole("button").first().click();
    await expect(aarav).toHaveAttribute("data-status", "absent");
    await expect.poll(() => sentTo(parent.id).length, { timeout: 20_000 }).toBe(2);
    expect(sentTo(parent.id)[1]!.body).toBe(`Update: Aarav marked absent · ${batchName}`);
    expect(sentTo(parent.id)[1]!.tag).toBe(present.tag); // replaces the first on the lock screen
    // Back to present: no second arrival alert today.
    await aarav.getByRole("button").first().click();
    await expect(aarav).toHaveAttribute("data-status", "present");
    await p.waitForTimeout(8_000);
    expect(sentTo(parent.id)).toHaveLength(2);
  });

  test("S8-5 · 4 · the Home bell shows the new update; the corner lists it with a dot; opening marks it read", async () => {
    const p = parent.page;
    await p.goto("/");
    const bell = p.getByTestId("updates-bell");
    await expect(bell).toBeVisible();
    await expect(p.getByTestId("updates-dot")).toBeVisible();
    await bell.click();
    await p.waitForURL("**/updates");
    const item = p.locator('[data-testid="update-item"][data-kind="present"]').first();
    await expect(item.getByTestId("update-text")).toContainText(`Aarav marked present · ${batchName}`);
    await expect(item).toHaveAttribute("data-unread", "1");
    await expect(item.getByTestId("update-dot")).toBeVisible();
    await expect(p.getByTestId("update-item")).not.toContainText(["Bina"]); // never another child
    expect(await noHorizontalOverflow(p)).toBe(true);
    await expect.poll(() => sql(`select count(*) from private.updates_seen where profile_id = '${parent.id}'`)).toBe("1");
    await p.goto("/");
    await expect(p.getByTestId("updates-dot")).toHaveCount(0);
  });

  test("5 · host turns alerts on (More → Phone alerts); the parent's Absent today alerts the host, without the reason", async ({}, info) => {
    test.setTimeout(90_000);
    const h = host.page;
    await h.goto("/profile/settings");
    await h.getByTestId("alerts-row").click();
    await h.waitForURL("**/profile/alerts");
    if (info.project.name.startsWith("iPhone")) {
      await expect(h.getByTestId("alerts-switch")).toHaveAttribute("data-state", "ios");
      await asHomeScreenApp(host);
    }
    await switchOn(h);
    const p = parent.page;
    await p.goto(`/activities/${enrol("Aarav")}`);
    await p.getByTestId("btn-absent").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Sent to Priya" })).toBeVisible();
    await p.getByTestId("my-notice").getByTestId("notice-reason-sick").click();
    await expect.poll(() => sentTo(host.id).length, { timeout: 20_000 }).toBe(1);
    const alert = sentTo(host.id)[0]!;
    expect(alert.body).toBe(`Aarav · Absent today · ${batchName}`);
    expect(alert.body).not.toMatch(/sick/i);
    expect(alert.url).toBe("/host/today");
  });

  test("6 · another number answers “Not us” → the card goes; the host sees “Parent says this isn't them”", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ritu = await person(browser, baseURL!, "Ritu", "Kapoor", false, binaMobile);
    await ritu.page.goto("/activities");
    const card = ritu.page.getByTestId("match-card");
    await expect(card.getByTestId("match-text")).toHaveText(`Priya added Bina to ${batchName}. Is that you?`);
    await card.getByTestId("match-no").click();
    await expect(ritu.page.getByTestId("match-card")).toHaveCount(0);
    await ritu.context.close();
    await host.page.goto(`/host/batches/${batchId}`);
    await expect(host.page.getByTestId("not-them-chip")).toHaveText("Parent says this isn't them");
  });

  test("S8-10 · 7 · Hindi: the updates corner", async () => {
    const p = parent.page;
    await parent.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: new URL(p.url()).origin }]);
    await p.goto("/updates");
    await expect(p.getByRole("banner").getByText("अपडेट", { exact: true })).toBeVisible();
    await expect(p.getByTestId("update-text").first()).toContainText("present मार्क हुआ");
    await expect(p.getByTestId("alerts-switch")).toContainText("इस फ़ोन पर alerts");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await parent.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: new URL(p.url()).origin }]);
  });

  test("S8-9 · alerts switched off → a new day's Present sends nothing", async () => {
    test.setTimeout(60_000);
    const pp = parent.page;
    await pp.goto("/updates");
    const box = pp.getByTestId("alerts-switch");
    await expect(box).toHaveAttribute("data-state", "on");
    await box.getByRole("switch").click();
    await expect(box).toHaveAttribute("data-state", "off");
    // Off = this phone is forgotten (the switch is per phone; the consent row stays as history).
    await expect.poll(() => sql(`select count(*) from public.push_subscription where profile_id = '${parent.id}'`)).toBe("0");
    // "Another day": forget today's sent alerts for Aarav, so only the switch can stop the next one.
    sql(`delete from private.push_log where key like '%${enrol("Aarav")}%'`);
    const before = sentTo(parent.id).length;
    const p = host.page;
    await p.goto(`/host/attendance/${batchId}/${TODAY}`);
    const aarav = p.getByTestId("att-row").filter({ hasText: "Aarav" });
    await expect(aarav).toHaveAttribute("data-status", "present");
    await aarav.getByRole("button").first().click();
    await expect(aarav).toHaveAttribute("data-status", "absent");
    await aarav.getByRole("button").first().click();
    await expect(aarav).toHaveAttribute("data-status", "present");
    await p.waitForTimeout(9_000); // past the 6 s Undo wait
    expect(sentTo(parent.id)).toHaveLength(before);
  });

  test("8 · signing out forgets this phone", async () => {
    const p = parent.page;
    await p.goto("/profile");
    await p.getByRole("button", { name: "Sign out" }).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/profile"));
    await expect.poll(() => sql(`select count(*) from public.push_subscription where profile_id = '${parent.id}'`)).toBe("0");
  });
});
