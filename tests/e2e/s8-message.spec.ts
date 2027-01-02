import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { batchAction, cantCome, hasLocalSupabase, noHorizontalOverflow, randomMobile, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { openMessage, otherTime, pickDay, tellParents } from "./tell-helpers";

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * S8 Part B · the Message tile and cancel one day / holidays — LOCAL Supabase, FAKE push sender. Flows: Today's
 * Message tile is live · own words → Whole class → Send → "Sent in the app to 1 parent" + one "Send on WhatsApp" row
 * per parent number (number only in the tapped link's redirect, never in the page), row ticks; Share has no number · the
 * app parent gets it in the updates corner + a phone alert · One child → only that parent · No class → saved and told in
 * one tap → Today "Cancelled" · Mark attendance "Cancelled today", no All present · parent sees "Cancelled · date", no
 * Running late / Absent today · "Class is on after all" brings it back · New time and Holiday the same way · Hindi.
 * R2b (part 2): one screen and one button; more in r2b-message.spec.ts. Rules and privacy: pgTAP s8b_messages_cancel,
 * r2b2_messages_times.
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
const PUSH_LOG = process.env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
const sentTo = (profile: string) =>
  existsSync(PUSH_LOG)
    ? readFileSync(PUSH_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { profile: string; body: string; url: string }).filter((s) => s.profile === profile)
    : [];

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
let batchId = "";
const batchName = `Kathak ${RUN}`;
const kavita = randomMobile(); // Kabir + Esha (siblings, one WhatsApp number)
const ritu = randomMobile(); // Bina
const enrol = (child: string) =>
  uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = '${child}'`));

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, last, asHost);
}

test.describe("S8 · Message tile, cancel one day, holidays", () => {
  test("setup: a live class running now; Aarav (parent on the app), Kabir + Esha (one WhatsApp number), Bina", async ({ browser, baseURL }) => {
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
           values ('${businessId}', '${batchName}', '{1,2,3,4,5,6,7}', '${hm(m)}', '${hm(Math.min(m + 60, 23 * 60 + 59))}', '5-7', 6, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${digits(parent.mobile)}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed'),
                  ('${businessId}', '${digits(kavita)}', 'Kavita Rao', 'Kabir', '5-7', null, 'host_only'),
                  ('${businessId}', '${digits(kavita)}', 'Kavita Rao', 'Esha', '5-7', null, 'host_only'),
                  ('${businessId}', '${digits(ritu)}', 'Ritu', 'Bina', '5-7', null, 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${TODAY}'::date - 30 from s`);
    // The parent turns phone alerts on (fake push; on iPhone, opened from the Home Screen icon).
    await parent.context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    await parent.page.goto("/updates");
    const box = parent.page.getByTestId("alerts-switch");
    await expect(box).toHaveAttribute("data-state", "off");
    await box.getByRole("switch").click();
    await expect(box).toHaveAttribute("data-state", "on");
  });

  test("S8-6 · 1 · Today: the Message tile is live → own words → Whole class → Send → app parent + one WhatsApp row per number", async () => {
    test.setTimeout(60_000);
    const p = host.page;
    await p.goto("/host/today");
    await p.getByTestId("tile-message").click();
    await p.waitForURL("**/host/message");
    await expect(p.getByTestId("msg-kinds")).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
    // F4 (A12): the five choices first, and nothing to send yet; "Write my own" is one tap.
    await untilLive(p.getByTestId("msg-kind-own"));
    await expect(p.getByTestId("msg-kinds").locator("li")).toHaveCount(5);
    await expect(p.getByTestId("msg-send")).toHaveCount(0);
    await p.getByTestId("msg-kind-own").click();
    await untilLive(p.getByTestId("msg-send"));
    await expect(p.getByTestId("msg-kind-own").locator("input")).toBeChecked();
    await expect(p.getByRole("button", { name: "Whole class" })).toHaveAttribute("aria-pressed", "true");
    await p.getByTestId("msg-text").fill(`Bring your ghungroo tomorrow. ${RUN}`);
    await expect(p.getByTestId("msg-reach")).toHaveText("1 on Aangan · 2 on WhatsApp");
    await expect(p.getByTestId("msg-send")).toHaveText("Send to 3 parents");
    await tellParents(p);
    await expect(p.getByTestId("msg-sent-app")).toHaveText("Sent in the app to 1 parent");
    await expect(p.getByTestId("msg-wa").getByRole("heading")).toHaveText("2 parents aren't on Aangan");
    await expect(p.getByTestId("msg-wa-row")).toHaveCount(2);
    // No WhatsApp parent's number anywhere in the page; Share has no number.
    const html = await p.content();
    expect(html).not.toContain(digits(kavita));
    expect(html).not.toContain(digits(ritu));
    const share = new URL((await p.getByTestId("msg-share-wa").getAttribute("href"))!);
    expect(share.pathname).toBe("/");
    expect(share.searchParams.get("text")).toBe(`Bring your ghungroo tomorrow. ${RUN}`);
    // Tap Kavita's row → WhatsApp opens with her number and the text; the row ticks.
    // The link goes through our server, which answers with a redirect to WhatsApp (Kavita's number + the text).
    // Checked without following it, so the test never opens the real WhatsApp.
    const row = p.getByTestId("msg-wa-row").filter({ hasText: "Kavita" });
    const link = row.getByTestId("msg-wa-send");
    await expect(link).toHaveAttribute("target", "_blank");
    const res = await p.request.get((await link.getAttribute("href"))!, { maxRedirects: 0 });
    expect(res.status()).toBe(303);
    const wa = new URL(res.headers()["location"] ?? "");
    expect(wa.host).toBe("wa.me");
    expect(wa.pathname).toBe(`/91${digits(kavita)}`);
    expect(wa.searchParams.get("text")).toBe(`Bring your ghungroo tomorrow. ${RUN}`);
    // The tap itself ticks the row (the browser's own navigation is held back here).
    await link.evaluate((el) => {
      el.addEventListener("click", (e) => e.preventDefault(), { once: true });
      (el as HTMLAnchorElement).click();
    });
    await expect(row).toHaveAttribute("data-tapped", "1");
    expect(sql(`select count(*) from public.host_message_to t join public.host_message m on m.id = t.message_id where m.body like '%${RUN}' and t.whatsapp_tapped_at is not null`)).toBe("1");
  });

  test("S8-5 · 2 · the app parent: the message in the updates corner + one phone alert", async () => {
    test.setTimeout(60_000);
    await expect.poll(() => sentTo(parent.id).filter((s) => s.body.includes(RUN)).length, { timeout: 20_000 }).toBe(1);
    expect(sentTo(parent.id).find((s) => s.body.includes(RUN))!.url).toBe(`/activities/${enrol("Aarav")}`);
    const p = parent.page;
    await p.goto("/updates");
    const item = p.locator('[data-testid="update-item"][data-kind="message"]');
    await expect(item.getByTestId("update-text")).toHaveText(`Bring your ghungroo tomorrow. ${RUN}`);
  });

  test("3 · One child (Bina) → only her parent; the app parent gets nothing new", async () => {
    const p = host.page;
    await openMessage(p);
    await p.getByRole("button", { name: "One", exact: true }).click();
    await p.getByTestId("msg-people").getByText("Bina").click();
    await p.getByTestId("msg-text").fill(`Bina's fee receipt is ready. ${RUN}-one`);
    await tellParents(p);
    await expect(p.getByTestId("msg-sent-app")).toHaveCount(0);
    await expect(p.getByTestId("msg-wa-row")).toHaveCount(1);
    await expect(p.getByTestId("msg-wa-row")).toContainText("Ritu");
    expect(sql(`select count(*) from public.host_message_to t join public.host_message m on m.id = t.message_id where m.body like '%${RUN}-one' and t.parent_profile_id = '${parent.id}'`)).toBe("0");
  });

  test("S8-5 · 4 · No class → the ready text → one tap cancels and tells; Today “Cancelled”; Mark attendance “Cancelled today”", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await batchAction(p, "cancel-day-link");
    await p.waitForURL((u) => u.pathname === "/host/message" && u.searchParams.get("batch") === batchId);
    await expect(p.getByTestId("time-from")).toHaveCount(0); // no time pickers when cancelling
    await pickDay(p, TODAY);
    await expect(p.getByTestId("msg-ready")).toHaveText(new RegExp(`^Hello! ${batchName} on .+ is cancelled\\. See you at the next class! — Priya's Kathak ${RUN}$`));
    await expect(p.getByTestId("msg-send")).toHaveText("Cancel class and tell 3 parents");
    await tellParents(p);
    await expect(p.getByTestId("msg-sent-app")).toHaveText("Sent in the app to 1 parent");
    await p.goto("/host/today");
    const row = p.getByTestId("today-batch").filter({ hasText: batchName });
    await expect(row.getByTestId("today-batch-status")).toHaveText("Cancelled");
    await row.click();
    await expect(p.getByTestId("att-cancelled")).toContainText("Cancelled today");
    await expect(p.getByTestId("all-present")).toHaveCount(0);
    await expect(p.getByTestId("att-row")).toHaveCount(0);
  });

  test("S8-5 · 5 · parent: “Cancelled · date” on the class screen; no Running late / Absent today; On leave still there", async () => {
    const p = parent.page;
    await p.goto(`/activities/${enrol("Aarav")}`);
    await expect(p.getByTestId("class-time-change").first()).toHaveText(/^Cancelled · /);
    const sheet = await cantCome(p);
    await expect(sheet.getByTestId("btn-leave")).toBeVisible();
    await expect(p.getByTestId("btn-late")).toHaveCount(0);
    await expect(p.getByTestId("btn-absent")).toHaveCount(0);
    await p.keyboard.press("Escape");
  });

  test("S8-7 · 6 · Remove under “Coming up” → the ready message first, nothing sent or changed by itself → one tap puts the class back and tells", async () => {
    const p = host.page;
    const before = sql(`select count(*) from public.host_message m join public.business b on b.id = m.business_id where b.owner_id = '${host.id}'`);
    await p.goto(`/host/batches/${batchId}/time`);
    const item = p.locator('[data-testid="time-item"][data-undo="on"]');
    await expect(item).toContainText("Cancelled");
    await item.getByTestId("time-remove").click();
    await expect(p.getByTestId("msg-ready")).toHaveText(new RegExp(`^Hello! ${batchName} on .+ is on after all`));
    expect(sql(`select count(*) from public.batch_cancel where batch_id = '${batchId}'`)).toBe("1");
    expect(sql(`select count(*) from public.host_message m join public.business b on b.id = m.business_id where b.owner_id = '${host.id}'`)).toBe(before);
    await tellParents(p);
    await expect(p.getByTestId("msg-did")).toHaveText(/^The class on .+ is on$/);
    await expect(p.getByTestId("msg-body")).toHaveText(new RegExp(`^Hello! ${batchName} on .+ is on after all`));
    expect(sql(`select count(*) from public.batch_cancel where batch_id = '${batchId}'`)).toBe("0");
    await p.goto(`/host/attendance/${batchId}/${TODAY}`);
    await expect(p.getByTestId("att-row")).toHaveCount(4);
  });

  test("7 · Change time for one day → the new time stands in the message, saved and told in one tap", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/time`);
    await pickDay(p, iso(new Date(istNow().getTime() + 86_400_000)));
    await otherTime(p, "18:00");
    await expect(p.getByTestId("msg-ready")).toHaveText(new RegExp(`^Hello! ${batchName} on .+ will be at 6–[^(]+ \\(usually [^)]+\\)\\. `)); // times follow the clock (setup)
    await tellParents(p);
    await expect(p.getByTestId("msg-did")).toHaveText(/^New time for /);
  });

  test("S8-7 · 8 · Holiday → dates → saved and told in one tap", async () => {
    const p = host.page;
    await openMessage(p, "hol");
    const from = iso(new Date(istNow().getTime() + 3 * 86_400_000));
    const to = iso(new Date(istNow().getTime() + 5 * 86_400_000));
    await p.getByTestId("msg-from").fill(from);
    await p.getByTestId("msg-to-date").fill(to);
    await expect(p.getByTestId("msg-holiday-days")).toHaveText("3 class days off");
    await expect(p.getByTestId("msg-ready")).toHaveText(new RegExp(`^Hello! No ${batchName} from .+ to .+ — holiday\\.`));
    await tellParents(p);
    await expect(p.getByTestId("msg-did")).toHaveText("Holiday saved · 3 class days off");
    expect(sql(`select count(*) from public.batch_cancel where batch_id = '${batchId}' and holiday`)).toBe("3");
  });

  test("S8-10 · 9 · Hindi: the Message tile", async () => {
    const p = host.page;
    const origin = new URL(p.url()).origin;
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: origin }]);
    await openMessage(p);
    await expect(p.getByTestId("msg-kind-no")).toHaveText("क्लास नहीं");
    await expect(p.getByTestId("msg-kind-own")).toHaveText("खुद लिखें");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await expect(p.getByTestId("msg-send")).toHaveText("3 माता-पिता को भेजें");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await host.context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: origin }]);
  });
});
