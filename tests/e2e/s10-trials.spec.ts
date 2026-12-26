import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, settled, signInWithMobile } from "./helpers";
import { crossedMidnightCheck, notNearIstMidnight } from "./phone-helpers";
import { fastSignIn } from "./fast-signin";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S10 · free trials + parental consent, against the LOCAL Supabase. A guest taps "Book free trial" → the
 * sheet → consent box required → signs in → request sent (consent row child-1) · the host's Today card shows only
 * while a request waits → Accept → the parent sees the host's tower + flat + note; another resident and logged-out
 * never get the flat (page source and every network response) · Decline → plain words, name wiped · expiry → WhatsApp
 * fallback · Enrol → active student, first due on the parent's class page · limits · a full class offers no trial ·
 * "Yes, that's us" needs the consent box · one-time consent card · feed photo pill · Hindi + Bigger text at 320 px.
 * Rules and privacy: pgTAP s10_trials.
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
const FLAT = "B2-1" + String(Math.floor(Math.random() * 90) + 10); // a flat no other test uses

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
let other: Person;
let businessId = "";
let batchId = "";
let pagePath = "";
const batchName = `Kathak ${RUN}`;
const pageName = `Priya's Kathak ${RUN}`;

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean, mobile = randomMobile()): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, last, asHost, { mobile });
}

/** Every response body a page receives while `work` runs (HTML, RSC payloads, server-action replies). */
async function bodiesDuring(page: Page, work: () => Promise<void>): Promise<string> {
  const seen: Promise<string>[] = [];
  const on = (r: import("@playwright/test").Response) => {
    if (r.request().resourceType() === "image" || r.request().resourceType() === "font") return;
    // A body that never finishes (a navigation cut it off) counts as empty after 5 s; it can't carry the flat either.
    seen.push(Promise.race([r.text().catch(() => ""), new Promise<string>((ok) => setTimeout(() => ok(""), 5_000))]));
  };
  page.on("response", on);
  await work();
  await settled(page);
  page.off("response", on);
  return (await Promise.all(seen)).join("\n");
}

test.describe("S10 · free trials + parental consent", { tag: "@critical" }, () => {
  test("setup: a live class page offering free trials (host flat on file, a note); a class later today", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(20); // S-INFRA: "today" / "this month" must not change half-way through this file
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    sql(`update public.profile set flat_no = '${FLAT}', flat_status = 'verified', roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', '${pageName.replace("'", "''")}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.', 'Every day · evening') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    // Starts 2 hours from now (or late tonight), every day: today's slot is open unless it is nearly midnight.
    const start = Math.min(nowMin() + 120, 23 * 60 + 15);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', '${batchName}', '{1,2,3,4,5,6,7}', '${hm(start)}', '${hm(start + 30)}', '5-7', 5, 1500, 'monthly') returning id`),
    );
    const code = sql(`select page_code from public.business where id = '${businessId}'`);
    pagePath = `/p/${code}`;
  });

  test("S10-3 · 1 · Your page: Free first class is Off by default → On + a note; Today has no Trial requests card yet", async () => {
    const p = host.page;
    await p.goto("/host");
    await expect(p.getByTestId("edit-trial")).toContainText("Off");
    await p.getByTestId("edit-trial").click();
    await expect(p.getByTestId("trial-on")).toBeVisible();
    await settled(p);
    await p.getByTestId("trial-note").fill("Call me on 9876543210");
    await p.getByTestId("trial-on").click();
    await p.getByTestId("trial-save").click();
    await expect(p.getByTestId("trial-setting-problem")).toBeVisible(); // no phone number in the note
    await p.getByTestId("trial-note").fill("Comfortable clothes, a water bottle");
    await p.getByTestId("trial-save").click();
    await p.waitForURL("**/host");
    await expect(p.getByTestId("edit-trial")).toContainText("On");
    expect(sql(`select offers_trial::text || '|' || trial_note from public.business where id = '${businessId}'`)).toBe("true|Comfortable clothes, a water bottle");
    await p.goto("/host/today");
    await expect(p.getByTestId("tile-attendance")).toBeVisible();
    await expect(p.getByTestId("today-trials")).toHaveCount(0);
  });

  // R3a part 2: the sheet opens first and the sign-in comes after it. It proves what it proved: no tick, no request;
  // nothing in the database before the parent has an account and agreed; one consent row "child-1" tied to the request.
  test("S10-1 S10-2 · a guest taps Book free trial → the sheet → no tick, no send → tick → signs in → Request sent", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const page = await context.newPage();
    await page.goto(pagePath);
    const book = page.getByTestId("trial-book");
    await expect(book).toHaveText(/^Book free trial\s*\w{3}, \d{1,2} \w{3,4}\s·\s\d{1,2}(:\d{2})?\s(AM|PM)$/); // what, and when
    await expect(page.getByText("Free trial · no payment now")).toBeVisible();
    await settled(page);
    await book.click();
    await expect(page.getByTestId("trial-sheet")).toBeVisible();
    await page.getByTestId("trial-child-name").fill("Riya");
    await page.getByTestId("trial-request").click();
    await expect(page.getByTestId("trial-problem")).toHaveAttribute("data-problem", "consent");
    expect(new URL(page.url()).pathname).toContain("/p/"); // no tick: not even the sign-in opens
    await expect(page.getByTestId("trial-consent")).toContainText("I'm Riya's parent or guardian.");
    await expect(page.getByTestId("trial-consent")).toContainText("shares them with Priya for this trial");
    await page.getByTestId("trial-consent-box").check();
    await page.getByTestId("trial-request").click();
    await page.waitForURL("**/signin?**");
    const mobile = randomMobile();
    await signInWithMobile(page, mobile);
    await page.waitForURL("**/signin/name");
    const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
    parent = { context, page, mobile, id };
    expect(sql(`select count(*) from public.trial_request where requester_id = '${id}'`)).toBe("0"); // signed in, not agreed: nothing yet
    await nameAndConsent(page, "Neha", "Gupta", "Agree and send request");
    await expect(page.getByTestId("trial-sent")).toBeVisible();
    await expect(page.getByTestId("trial-sent")).toContainText("Priya answers in My activities.");
    await expect.poll(() => page.url()).not.toContain("trial=");
    const trial = uuid(sql(`select id from public.trial_request where requester_id = '${id}'`));
    expect(sql(`select purpose || '|' || granted || '|' || text_version || '|' || locale || '|' || subject_ref from public.consent where profile_id = '${id}' and purpose = 'child_data'`))
      .toBe(`child_data|true|child-1|en|${trial}`);
    await page.goto("/activities");
    await expect(page.getByTestId("my-trial")).toHaveAttribute("data-state", "requested");
    await expect(page.getByTestId("my-trial-line")).toHaveText("Waiting for Priya to reply");
    await expect(page.getByTestId("my-trial-address")).toHaveCount(0);
  });

  test("S10-3 · 2 · Today shows Trial requests (1) → Accept → the parent sees tower + flat + note; the card goes", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.getByTestId("today-trials")).toContainText("Trial requests (1)");
    // R2a (Aditya, 25 Dec 2026): first under "Waiting for you", right below the three actions, never a 4th one.
    await expect(p.getByTestId("today-trials")).toBeVisible();
    await settled(p);
    const place = await p.evaluate(() => {
      const box = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
      const tiles = [...document.querySelectorAll('[data-testid^="tile-"]')].map((e) => e.getBoundingClientRect().bottom);
      const first = document.querySelector('[data-testid="waiting"]')!.querySelector("[data-testid]")!.getAttribute("data-testid");
      return { gap: box("today-trials").top - Math.max(...tiles), first };
    });
    expect(place.first).toBe("today-trials"); // nothing else stands before it
    expect(place.gap).toBeGreaterThan(0);
    expect(place.gap).toBeLessThan(120); // right below, not somewhere down the page
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await p.getByTestId("today-trials").click();
    const row = p.getByTestId("trial-request");
    await expect(row).toHaveCount(1);
    await expect(row.getByTestId("trial-request-who")).toHaveText("Riya · 5–7 yrs");
    await expect(row).toContainText("Parent: Neha");
    await expect(row).not.toContainText("Gupta");
    expect(await p.content()).not.toContain(digits(parent.mobile));
    await settled(p);
    await row.getByTestId("trial-accept").click();
    await expect(row.getByTestId("trial-request-done")).toHaveAttribute("data-done", "accepted");
    await p.goto("/host/today");
    await expect(p.getByTestId("tile-attendance")).toBeVisible();
    await expect(p.getByTestId("today-trials")).toHaveCount(0); // nothing waits now

    const q = parent.page;
    await q.goto("/activities");
    await expect(q.getByTestId("my-trial")).toHaveAttribute("data-state", "accepted");
    await expect(q.getByTestId("my-trial-address")).toHaveText(`Address: ${FLAT}, Tulip Violet`);
    await expect(q.getByTestId("my-trial-note")).toHaveText("What to bring: Comfortable clothes, a water bottle");
    await q.goto("/updates");
    await expect(q.getByTestId("trial-update")).toHaveAttribute("data-state", "accepted");
    await expect(q.getByTestId("trial-update-address")).toContainText(FLAT);
  });

  test("S10-3 · 3 · another resident and a logged-out visitor never get the flat (page source + every response)", async ({ browser, baseURL, request }) => {
    test.setTimeout(180_000);
    other = await person(browser, baseURL!, "Ravi", "Mehta", false);
    const all = await bodiesDuring(other.page, async () => {
      await other.page.goto(pagePath);
      await expect(other.page.getByTestId("trial-book")).toBeVisible();
      await other.page.getByTestId("trial-book").click();
      await expect(other.page.getByTestId("trial-sheet")).toBeVisible();
      await other.page.goto("/activities");
      await other.page.goto("/updates");
      await other.page.goto("/");
    });
    expect(all).not.toContain(FLAT);
    const anon = await request.get(pagePath);
    expect(await anon.text()).not.toContain(FLAT);
    const og = await request.get(`/og${pagePath}`);
    expect(og.ok()).toBe(true); // an image: drawn from name, category and tower only
  });

  test("S10-4 · Decline → the parent reads plain words; the child's name is wiped at once", async () => {
    const q = parent.page;
    await q.goto(pagePath);
    await q.getByTestId("trial-book").click();
    await expect(q.getByTestId("trial-sheet")).toBeVisible();
    await q.getByTestId("trial-other-child").click();
    await q.getByTestId("trial-child-name").fill("Kabir");
    await q.getByTestId("trial-consent-box").check();
    await q.getByTestId("trial-request").click();
    await expect(q.getByTestId("trial-sent")).toBeVisible();
    const kabir = uuid(sql(`select id from public.trial_request where requester_id = '${parent.id}' and child_first_name = 'Kabir'`));

    const p = host.page;
    await p.goto("/host/trials");
    const row = p.getByTestId("trial-request").filter({ hasText: "Kabir" });
    await settled(p);
    // Declining wipes the name, so the row can't be found by "Kabir" afterwards: count the declined rows instead,
    // and check the name has left the host's screen too.
    const declined = p.locator('[data-testid="trial-request-done"][data-done="declined"]');
    const before = await declined.count();
    await row.getByTestId("trial-decline").click();
    await expect(declined).toHaveCount(before + 1);
    await expect(p.getByTestId("trial-request").filter({ hasText: "Kabir" })).toHaveCount(0);
    expect(sql(`select status || '|' || coalesce(child_first_name, '-') from public.trial_request where id = '${kabir}'`)).toBe("declined|-");
    await q.goto("/activities");
    await expect(q.locator('[data-testid="my-trial"][data-state="declined"]').getByTestId("my-trial-line")).toHaveText("Priya can't take a trial this time");
  });

  test("S10-5 · a request nobody answered expires at the class start → “WhatsApp Priya?”", async () => {
    // Ravi's request for a class that started at 00:00 today (written as the database would have taken it).
    sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key)
         values ('${businessId}', '${batchId}', '${TODAY}', '00:00', '00:30', '${other.id}', false, 'Dev', '5-7', md5('dev${RUN}'))`);
    const p = other.page;
    await p.goto("/activities");
    const trial = p.getByTestId("my-trial");
    await expect(trial).toHaveAttribute("data-state", "expired");
    await expect(trial.getByTestId("my-trial-line")).toHaveText("Priya didn't answer in time.");
    await expect(trial.getByTestId("my-trial-whatsapp")).toHaveText("WhatsApp Priya?");
    await trial.getByTestId("my-trial-whatsapp").click();
    await p.waitForURL((u) => u.pathname.startsWith(pagePath));
  });

  test("S10-6 · after the class: Enrol → Riya is an active student, linked; the first due shows on the parent's class page", async () => {
    // Riya's class has happened: both the accepted slot and the class itself were earlier today (S13g1: "Enrol?" waits for
    // the class's own time that day, so moving only the trial isn't enough).
    sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${batchId}', '${TODAY}', '00:00', '00:30')`);
    sql(`update public.trial_request set slot_date = '${TODAY}', slot_start = '00:00', slot_end = '00:30' where requester_id = '${parent.id}' and child_first_name = 'Riya'`);
    const p = host.page;
    await p.goto("/host/today");
    // S10d Part A: after the class, "Enrol Riya? / Not this time" sits right on Today (no "Trial requests" card for it).
    await expect(p.getByTestId("today-trials-after")).toContainText("Add Riya to the class?");
    await p.goto("/host/trials");
    const row = p.locator('[data-testid="trial-request"][data-decide="1"]');
    await expect(row).toContainText("Add Riya to the class?");
    await settled(p);
    await row.getByTestId("trial-enrol").click();
    await expect(row.getByTestId("trial-request-done")).toHaveAttribute("data-done", "enrolled");
    expect(
      sql(`select e.status || '|' || s.consent_state || '|' || s.parent_profile_id || '|' || s.child_first_name
             from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.parent_profile_id = '${parent.id}'`),
    ).toBe(`active|parent_confirmed|${parent.id}|Riya`);
    sql(`delete from public.batch_time_change where batch_id = '${batchId}'`);

    const q = parent.page;
    await q.goto("/activities");
    await expect(q.getByTestId("open-class")).toHaveCount(1);
    await q.getByTestId("open-class").click();
    await expect(q.getByTestId("parent-due").first()).toBeVisible();
    await expect(q.getByTestId("parent-due").first()).toContainText("1,500");
  });

  test("S10-7 · limits: the same child can't book this page again; 3 open requests is the most", async () => {
    const q = parent.page;
    await q.goto(pagePath);
    await q.getByTestId("trial-book").click();
    await expect(q.getByTestId("trial-sheet")).toBeVisible();
    await q.getByTestId("trial-saved-child").filter({ hasText: "Riya" }).click();
    await q.getByTestId("trial-consent-box").check();
    await q.getByTestId("trial-request").click();
    await expect(q.getByTestId("trial-problem")).toHaveAttribute("data-problem", "already");
    await expect(q.getByTestId("trial-problem")).toHaveText("Riya already has a trial with this class.");

    // Ravi already has 3 open requests elsewhere (another page, set up directly).
    const other2 = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, status, published_at, host_states_at, offers_trial)
           values ('${host.id}', 'class', 'art_craft', 'Art ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Drawing for children.', 'live', now(), now(), true) returning id`),
    );
    const b2 = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                         values ('${other2}', 'Art', '{1,2,3,4,5,6,7}', '23:30', '23:45', '5-7', 10, 0, 'monthly') returning id`));
    for (const [i, n] of ["Asha", "Bela", "Charu"].entries())
      sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key)
           values ('${other2}', '${b2}', '${TODAY}'::date + ${i + 1}, '23:30', '23:45', '${other.id}', '${n}', '5-7', md5('${n}${RUN}'))`);
    const p = other.page;
    await p.goto(pagePath);
    await p.getByTestId("trial-book").click();
    await expect(p.getByTestId("trial-sheet")).toBeVisible();
    await p.getByTestId("trial-other-child").click(); // Asha, Bela, Charu are his saved children now
    await p.getByTestId("trial-child-name").fill("Esha");
    await p.getByTestId("trial-consent-box").check();
    await p.getByTestId("trial-request").click();
    await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "max_open");
  });

  test("S10-8 · seats: a class with no seat left offers no trial (WhatsApp instead)", async () => {
    sql(`update public.batch set capacity = 1 where id = '${batchId}'`); // Riya takes the only seat, every day
    const p = other.page;
    await p.goto(pagePath);
    await expect(p.getByTestId("whatsapp-host")).toBeVisible();
    await expect(p.getByTestId("trial-book")).toHaveCount(0);
    sql(`update public.batch set capacity = 5 where id = '${batchId}'`);
  });

  test("S10-9 · “Yes, that's us” needs the consent box; the one-time card asks parents linked before S10", async () => {
    // The host added Ravi's child Ira by his number (not linked yet).
    const ira = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
                          values ('${businessId}', '${digits(other.mobile)}', 'Ravi', 'Ira', '5-7') returning id`));
    sql(`insert into public.enrollment (batch_id, student_id) values ('${batchId}', '${ira}')`);
    const p = other.page;
    await p.goto("/activities");
    const card = p.getByTestId("match-card");
    await expect(card).toHaveCount(1);
    await expect(card.getByTestId("match-consent")).toContainText("I'm Ira's parent or guardian.");
    await settled(p);
    await card.getByTestId("match-yes").click();
    await expect(card.getByTestId("match-consent-needed")).toBeVisible();
    expect(sql(`select coalesce(parent_profile_id::text, 'none') from public.student where id = '${ira}'`)).toBe("none");
    await card.getByTestId("match-consent-box").check();
    await card.getByTestId("match-yes").click();
    await expect(p.getByTestId("match-card")).toHaveCount(0);
    expect(sql(`select parent_profile_id::text from public.student where id = '${ira}'`)).toBe(other.id);
    expect(sql(`select text_version || '|' || granted from public.consent where profile_id = '${other.id}' and purpose = 'child_data' and subject_ref = '${ira}'`)).toBe("child-5|true");
    await p.goto("/activities");
    await expect(p.getByTestId("consent-card")).toHaveCount(0); // consent given on the card: no second ask

    // A child linked before S10 (no decision logged) → the one-time card; Not now is logged and changes nothing.
    const old = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
                          values ('${businessId}', '${digits(other.mobile)}', 'Ravi', 'Om', '5-7', '${other.id}', 'parent_confirmed') returning id`));
    await p.goto("/activities");
    const cc = p.getByTestId("consent-card");
    await expect(cc).toHaveCount(1);
    await expect(cc).toContainText("Please confirm what we keep about Om");
    await settled(p);
    await cc.getByTestId("consent-card-not-now").click();
    await expect(p.getByTestId("consent-card")).toHaveCount(0);
    expect(sql(`select granted::text from public.consent where profile_id = '${other.id}' and subject_ref = '${old}'`)).toBe("false");
    expect(sql(`select parent_profile_id::text from public.student where id = '${old}'`)).toBe(other.id);
    await p.reload();
    await expect(p.getByTestId("my-trial").first()).toBeVisible();
    await expect(p.getByTestId("consent-card")).toHaveCount(0);
  });

  test("S10-11 · feed: a card with 2+ live photos shows 1/N on its thumbnail; 1 photo shows none", async () => {
    sql(`insert into public.business_photo (business_id, status, sort, width, height, moved_at)
         values ('${businessId}', 'live', 0, 800, 600, now()), ('${businessId}', 'live', 1, 800, 600, now()), ('${businessId}', 'pending', 2, 800, 600, null)`);
    const p = other.page;
    await p.goto(`/search?q=${encodeURIComponent(RUN)}`);
    const card = p.getByTestId("feed-card").filter({ hasText: pageName });
    await expect(card.getByTestId("card-photo-count")).toHaveText("1/2"); // live photos only
    sql(`delete from public.business_photo where business_id = '${businessId}' and sort = 1`);
    await p.reload();
    await expect(p.getByTestId("feed-card").filter({ hasText: pageName })).toBeVisible();
    await expect(p.getByTestId("feed-card").filter({ hasText: pageName }).getByTestId("card-photo-count")).toHaveCount(0);
  });

  test("S10-12 · Hindi + Bigger text at 320 px: trial sheet, My activities, Trial requests fit", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    for (const who of [other, host]) {
      await who.context.addCookies([
        { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
        { name: "aangan_text", value: "large", url: baseURL! },
      ]);
      sql(`update public.profile set locale = 'hi', text_size = 'large' where id = '${who.id}'`);
    }
    const p = other.page;
    await p.setViewportSize({ width: 320, height: 640 });
    await p.goto(pagePath);
    await expect(p.getByTestId("trial-book")).toContainText("फ़्री ट्रायल बुक करें");
    await p.getByTestId("trial-book").click();
    await expect(p.getByTestId("trial-sheet")).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.goto("/activities");
    await expect(p.getByTestId("my-trials")).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
    // A waiting request so the host has something to show.
    sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key)
         values ('${businessId}', '${batchId}', '${TODAY}'::date + 2, '23:30', '23:45', '${parent.id}', 'Zoya', '5-7', md5('zoya${RUN}'))`);
    const h = host.page;
    await h.setViewportSize({ width: 320, height: 640 });
    await h.goto("/host/today");
    await expect(h.getByTestId("today-trials")).toBeVisible();
    expect(await noHorizontalOverflow(h)).toBe(true);
    await h.goto("/host/trials");
    await expect(h.getByTestId("trial-request").first()).toBeVisible();
    expect(await noHorizontalOverflow(h)).toBe(true);
    void browser;
  });
});
