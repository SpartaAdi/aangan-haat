import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { animationsDone, cantCome, hasLocalSupabase, noHorizontalOverflow, returning, settled } from "./helpers";
import { crossedMidnightCheck, notNearIstMidnight } from "./phone-helpers";
import { fastSignIn } from "./fast-signin";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S10e · Resident pass — against the LOCAL Supabase.
 * Part A: "Absent today" on the My classes card (2 taps from Home), Undo on the card, never on a cancelled day;
 * "WhatsApp {host}" on the class page. The server's own refusal of a cancelled day is pgTAP s8b_messages_cancel.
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
const TODAY = istNow().toISOString().slice(0, 10);
const hm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
const nowMin = () => istNow().getUTCHours() * 60 + istNow().getUTCMinutes();

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
const ids = { kathak: "", tabla: "", eKathak: "", eTabla: "", code: "" };

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, last, asHost);
}

const card = (p: Page, batch: string) => p.getByTestId("my-class").filter({ hasText: batch });

test.describe("S10e · Absent today on the card", { tag: "@critical" }, () => {
  test("setup: two classes running now, Tabla cancelled today; a parent with Aarav in both", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(20);
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    parent = await person(browser, baseURL!, "Neha", "Gupta", false);
    const biz = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', 'Priya''s Studio ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week of the year.', 'Every day') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${biz}'`);
    ids.code = sql(`select page_code from public.business where id = '${biz}'`);
    const m = Math.max(nowMin() - 10, 0);
    const end = hm(Math.min(m + 90, 23 * 60 + 59));
    const batch = (name: string) =>
      uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values ('${biz}', '${name}', '{1,2,3,4,5,6,7}', '${hm(m)}', '${end}', '5-7', 5, 1500, 'monthly') returning id`));
    ids.kathak = batch(`Kathak ${RUN}`);
    ids.tabla = batch(`Tabla ${RUN}`);
    const student = uuid(
      sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${biz}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed') returning id`),
    );
    const enrol = (b: string) => uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${b}', '${student}', '${TODAY}'::date - 30) returning id`));
    ids.eKathak = enrol(ids.kathak);
    ids.eTabla = enrol(ids.tabla);
    sql(`insert into public.batch_cancel (batch_id, session_date, created_by) values ('${ids.tabla}', '${TODAY}', '${host.id}')`);
  });

  test("S10e-1 · My classes: Absent today for today's class (never for the cancelled one) → sent, with the way back on the card → taken back", async () => {
    const p = parent.page;
    await p.goto("/");
    await p.getByRole("link", { name: /My classes/ }).click();
    await p.waitForURL("**/activities");
    await settled(p);
    // R3b: one line for Aarav. The button belongs to the class that happens; the cancelled one is only named.
    const k = p.getByTestId("child-day");
    await expect(k.getByTestId("day-kid")).toHaveCount(1);
    await expect(k.getByTestId("day-kid")).toHaveAttribute("data-kid", ids.eKathak);
    await expect(k.getByTestId("day-class")).toContainText(`Kathak ${RUN}`);
    await expect(k.getByTestId("day-changes")).toContainText(`Cancelled today: Tabla ${RUN}`);
    await expect(k.getByTestId("cant-come")).toHaveCount(1);
    await (await cantCome(p)).getByTestId("btn-absent").click();
    await expect(p.getByTestId("notice-status")).toHaveText("Sent to Priya");
    await p.getByTestId("note-done").click();
    await expect(k.getByTestId("day-told")).toContainText("Absent today · Sent to Priya");
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${ids.eKathak}' and kind = 'absent' and date_from = '${TODAY}' and cancelled_at is null`)).toBe("1");
    // A reload keeps the sent state (read from the database, not the tap).
    await p.reload();
    await settled(p);
    await k.getByTestId("day-back").click();
    await expect(k.getByTestId("cant-come")).toBeVisible();
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${ids.eKathak}' and kind = 'absent' and date_from = '${TODAY}' and cancelled_at is null`)).toBe("0");
  });

  test("S10e-2 · class page: WhatsApp Priya under the notice buttons", async () => {
    const p = parent.page;
    await p.goto(`/activities/${ids.eKathak}`);
    await settled(p);
    await expect(p.getByTestId("whatsapp-host")).toContainText("WhatsApp Priya");
    // The number is fetched on tap, never in the page.
    expect(await p.content()).not.toContain(digits(host.mobile).slice(-10));
  });
});

// The server is held 20 s (the brief says 10): the line shows at 8 s, and with 10 s the late answer can replace it
// before a slow test browser taps it. On a phone, an answer at 10 s simply replaces the line; nothing to tap.
test.describe("S10e · Taking longer than usual (8 s)", () => {
  test("S10e-3 · a page load that hangs 20 s → the line + Try again → the page opens", async () => {
    test.setTimeout(60_000);
    const p = parent.page;
    let hold = true;
    // Only the real tap's request is held; the tab's prefetch (which brings the loading screen) answers at once.
    await p.route(/\/profile(\?|$)/, async (route) => {
      const h = route.request().headers();
      if (!(hold && h["rsc"] && !h["next-router-prefetch"])) return route.continue().catch(() => {});
      // The server gets the request at once; only its answer is late (a slow server, not a lost request).
      const answer = await route.fetch();
      await new Promise((r) => setTimeout(r, 20_000));
      await route.fulfill({ response: answer }).catch(() => {});
    });
    // The tab's prefetch brings the loading screen; tap only once it has arrived (a phone has had it for seconds).
    const prefetched = p.waitForResponse((r) => /\/profile(\?|$)/.test(r.url()) && !!r.request().headers()["next-router-prefetch"]);
    await p.goto("/activities");
    await settled(p);
    await prefetched;
    await p.getByRole("link", { name: /Profile/ }).click();
    await expect(p.locator("[data-skeleton]")).toBeVisible();
    await expect(p.getByTestId("slow-line")).toBeHidden(); // not before 8 s
    await expect(p.getByTestId("slow-line")).toBeVisible({ timeout: 9_500 });
    await expect(p.getByTestId("slow-line")).toContainText("Taking longer than usual.");
    hold = false; // the fresh load "Try again" starts is answered at once
    await p.getByTestId("slow-retry").click();
    await p.waitForURL("**/profile");
    await expect(p.getByTestId("profile-you")).toBeVisible();
    await p.unroute(/\/profile(\?|$)/);
  });

  test("S10e-4 · an action that hangs 20 s → toast + Try again reloads (never re-sends); offline → Not sent · Retry", async () => {
    test.setTimeout(60_000);
    const p = parent.page;
    await p.goto("/activities");
    await settled(p);
    const k = p.getByTestId("child-day");
    await p.route("**/activities", async (route) => {
      if (route.request().method() !== "POST") return route.continue().catch(() => {});
      const answer = await route.fetch(); // the send reaches the server; only the answer is late
      await new Promise((r) => setTimeout(r, 20_000));
      await route.fulfill({ response: answer }).catch(() => {});
    });
    await (await cantCome(p)).getByTestId("btn-absent").click();
    const toast = p.locator("[data-sonner-toast]").filter({ hasText: "Taking longer than usual." });
    await expect(toast).toBeVisible({ timeout: 9_500 });
    await expect(toast).toHaveAttribute("data-mounted", "true");
    await animationsDone(toast, { subtree: false }); // S-TEST: the toast's entry animation has ended (was a 450 ms sleep)
    await toast.getByRole("button", { name: "Try again" }).click();
    await p.waitForLoadState("load");
    await settled(p);
    // The first send still landed (the server answered late): the card shows the truth, sent once.
    await expect(k.getByTestId("day-told")).toContainText("Absent today");
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${ids.eKathak}' and kind = 'absent' and date_from = '${TODAY}' and cancelled_at is null`)).toBe("1");
    await p.unroute("**/activities");
    await k.getByTestId("day-back").click();
    await expect(k.getByTestId("cant-come")).toBeVisible();
    // Offline: the screen's own message, not "Taking longer than usual".
    const sheet = await cantCome(p);
    await parent.context.setOffline(true);
    await sheet.getByTestId("btn-absent").click();
    await expect(p.getByTestId("notice-retry")).toBeVisible();
    await parent.context.setOffline(false);
  });
});

// S10e Part C4 (Aditya, Q4): one alerts row in Settings. On = the Alerts choice is recorded + this phone;
// Off = this phone only (the choice stays); "Stop all alerts" under More = the choice is withdrawn.
test.describe("S10e · one alerts row (Settings)", { tag: "@critical" }, () => {
  const latest = () =>
    sql(`select coalesce((select granted::text from public.consent where profile_id = '${parent.id}' and purpose = 'alerts' order by decided_at desc, id desc limit 1), 'none')`);
  const phones = () => sql(`select count(*) from public.push_subscription where profile_id = '${parent.id}'`);

  test("S10e-5 · on records the choice + this phone; off = this phone only; Stop all alerts withdraws the choice", async ({}, info) => {
    test.setTimeout(60_000);
    const p = parent.page;
    if (info.project.name.startsWith("iPhone")) {
      // Web push on iPhone works only from the Home Screen icon.
      await parent.context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    }
    await p.goto("/profile/settings");
    const card = p.getByTestId("alerts-card");
    const box = card.getByTestId("alerts-switch");
    await expect(box).toHaveAttribute("data-state", "off");
    await expect(card.getByRole("switch")).toHaveCount(1); // one row, one switch
    await box.getByRole("switch").click();
    await expect(box).toHaveAttribute("data-state", "on");
    await expect.poll(latest).toBe("true");
    await expect.poll(phones).toBe("1");
    // Off: this phone only; the choice stays.
    await box.getByRole("switch").click();
    await expect(box).toHaveAttribute("data-state", "off");
    await expect.poll(phones).toBe("0");
    expect(latest()).toBe("true");
    // On again, then More → Stop all alerts: the choice is withdrawn and this phone forgotten.
    await box.getByRole("switch").click();
    await expect(box).toHaveAttribute("data-state", "on");
    await expect.poll(phones).toBe("1");
    await card.getByTestId("alerts-more").locator("summary").click();
    await card.getByTestId("alerts-stop-all").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "All alerts stopped" })).toBeVisible();
    await expect.poll(latest).toBe("false");
    await expect.poll(phones).toBe("0");
    await p.waitForLoadState("load");
    await expect(p.getByTestId("alerts-card").getByTestId("alerts-switch")).toHaveAttribute("data-state", "off");
  });
});

// S10e Part D (Q5): the Home Screen hint on invite and class links — iPhone Safari only, never in the installed app,
// never on Android; dismissed once = gone for good on that phone.
test.describe("S10e · Safari Home Screen hint", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

  test("S10e-6 · iPhone Safari shows it once (dismiss = never again); the installed app and Android never do", async ({ browser, baseURL }) => {
    const open = async (ua: string, standalone = false) => {
      const context = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
      await returning(context, baseURL!);
      if (standalone) await context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
      const page = await context.newPage();
      return { context, page };
    };
    const safari = await open(IPHONE);
    await safari.page.goto(`/p/${ids.code}`);
    await settled(safari.page);
    const hint = safari.page.getByTestId("safari-hint");
    await expect(hint).toHaveText("Have Aangan on your Home Screen? Open it there, links open in Safari.");
    await hint.getByTestId("safari-hint-hide").click();
    await expect(hint).toHaveCount(0);
    await safari.page.goto("/join/not-a-real-key-000000000000000000");
    await settled(safari.page);
    await expect(safari.page.getByTestId("join-state")).toBeVisible();
    await expect(safari.page.getByTestId("safari-hint")).toHaveCount(0); // dismissed on this phone
    await safari.context.close();

    // A fresh iPhone: the invite page shows it too.
    const fresh = await open(IPHONE);
    await fresh.page.goto("/join/not-a-real-key-000000000000000000");
    await settled(fresh.page);
    await expect(fresh.page.getByTestId("safari-hint")).toBeVisible();
    await fresh.context.close();

    for (const [ua, standalone] of [[IPHONE, true], [ANDROID, false]] as const) {
      const c = await open(ua, standalone);
      await c.page.goto(`/p/${ids.code}`);
      await settled(c.page);
      await expect(c.page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(c.page.getByTestId("safari-hint")).toHaveCount(0);
      await c.context.close();
    }
  });
});

// aangan-ui self-QA (S10e Segment rule 8): every changed resident screen at 320 px, in Hindi, with Bigger text —
// no sideways scroll. SHOTS=<dir> also saves the screenshots for the end-of-segment report.
test.describe("S10e · 320 px · Hindi · Bigger text", () => {
  test("S10e-7 · My classes card, class page, Settings alerts row, class link: nothing cut off", async ({}, info) => {
    const p = parent.page;
    const origin = new URL(p.url()).origin;
    const set = (text: string, lang: string) =>
      parent.context.addCookies([{ name: "aangan_text", value: text, url: origin }, { name: "NEXT_LOCALE", value: lang, url: origin }]);
    await p.setViewportSize({ width: 320, height: 720 });
    await set("large", "hi");
    try {
      const shots: [string, string, (() => Promise<void>)?][] = [
        ["activities", "/activities"],
        ["class", `/activities/${ids.eKathak}`],
        ["settings", "/profile/settings", async () => void (await p.getByTestId("alerts-more").locator("summary").click())],
        ["page", `/p/${ids.code}`],
      ];
      for (const [name, path, then] of shots) {
        await p.goto(path);
        await settled(p);
        if (then) await then();
        expect(await noHorizontalOverflow(p), `${name} at 320 px, Hindi, Bigger text`).toBe(true);
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name}.png`, fullPage: true });
      }
      await p.goto("/activities");
      await expect(p.getByTestId("child-day").getByTestId("cant-come")).toContainText(/[ऀ-ॿ]/);
      await expect(card(p, `Kathak ${RUN}`)).toBeVisible();
    } finally {
      await set("normal", "en");
      await p.setViewportSize({ width: 390, height: 844 });
    }
  });
});
