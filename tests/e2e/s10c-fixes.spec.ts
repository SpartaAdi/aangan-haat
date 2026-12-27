import { expect, test, type BrowserContext } from "./fixtures";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emailCode, hasLocalSupabase, pushWindowPassed, returning, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, digits, expectFits, istToday, crossedMidnightCheck, notNearIstMidnight, q, sameUser, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";
import { onStep } from "./setup-helpers";
import { totp } from "./totp";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

// S-INFRA: this file tests the offline helper / phone alerts, so it keeps the service worker on (off by default).
test.use({ serviceWorkers: "allow" });

/**
 * S10c · fixes from Aditya's 13 Dec phone test (docs/PHONE-TESTS-MAP.md S10c-1 … 11), against the LOCAL Supabase.
 * Every test waits for the real screen (a testid only the loaded screen has), never the loading skeleton.
 * Rules, money and privacy in the database: pgTAP s10c_tower_lock, s10c_clear_mark, s10c_push_check, s10c_admin_demand.
 * S10c-8 (age range) is in s10c-age-range.spec.ts, with Part F.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const pageName = `Aditya's Abacus ${RUN}`;
const batchName = `Abacus ${RUN}`;

let host: Person; // flat confirmed in B2
let parent: Person;
let businessId = "";
let batchId = "";
let pageCode = "";

/** The fake push sender's log (same path logic as src/lib/adapters/push/server.ts). */
const PUSH_LOG = process.env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
type Sent = { profile: string; body: string; tag: string; title: string };
const sentTo = (profile: string): Sent[] =>
  !existsSync(PUSH_LOG)
    ? []
    : readFileSync(PUSH_LOG, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Sent)
        .filter((s) => s.profile === profile);

const statusOf = (child: string) =>
  sql(`select coalesce(a.status, 'none') from public.enrollment e join public.student s on s.id = e.student_id
       left join public.attendance a on a.enrollment_id = e.id and a.session_date = '${TODAY}'
       where e.batch_id = '${batchId}' and s.child_first_name = ${q(child)}`) || "none";

test.describe("S10c · fixes from the 13 Dec phone test", () => {
  test("setup: a host whose page says A3 (flat confirmed in B2 afterwards), a batch running today, a linked parent", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(15);
    host = await fastSignIn(browser, baseURL!, "Aditya", "Singh", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
    // The page was made in A3 before the flat was confirmed (today's bug: any tower could be picked).
    // Abacus, not chess: s9-ideas pauses every live chess page, which raced S9-5's bucket check.
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, offers_trial)
           values ('${host.id}', 'class', 'abacus', ${q(pageName)}, 'tower', (select id from public.tower where code = 'A3'), '{8-10}',
                   'Abacus for children, every week.', 'Every day · evening', true) returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${host.id}'`);
    pageCode = sql(`select page_code from public.business where id = '${businessId}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', ${q(batchName)}, '{1,2,3,4,5,6,7}', '18:00', '19:00', '8-10', 10, 200, 'per_session') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${digits(parent.mobile)}', 'Neha', 'Aarav', '8-10', '${parent.id}', 'parent_confirmed'),
                  ('${businessId}', '98${Math.floor(1e7 + Math.random() * 9e7)}', 'Ritu', 'Isha', '8-10', null, 'host_only') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -30)}' from s`);
  });

  test("S10c-2 · Your page: “Your page says Tower A3. Your flat is in Tower B2.” → Use B2 → one tap fixes it; the card goes", async () => {
    const p = host.page;
    await p.goto("/host");
    const card = p.getByTestId("tower-fix");
    await expect(card).toBeVisible();
    await expect(card).toContainText("Your page says Tower A3. Your flat is in Tower B2.");
    await card.getByTestId("tower-fix-mine").click();
    await expect(p.getByTestId("tower-fix")).toHaveCount(0);
    expect(sql(`select location_kind || ':' || (select code from public.tower where id = tower_id) from public.business where id = '${businessId}'`)).toBe("tower:B2");
    // Logged with ids only: never the page's name.
    const audit = sql(`select action || '|' || coalesce(reason, '') || '|' || target from public.audit_log where target = 'business:${businessId}' order by at desc limit 1`);
    expect(audit).toBe(`page.location_fixed|mine|business:${businessId}`);
    // The public page now says B2.
    await p.goto(`/p/${pageCode}`);
    await expect(p.getByText(/Tower B2/).first()).toBeVisible();
  });

  test("S10c-1 · new page, flat confirmed: “At my home (Tower B2)” or Clubhouse only; another tower is refused by the server", async () => {
    const p = host.page;
    await p.goto("/onboarding/host");
    await settled(p);
    await p.getByTestId("kind-class").click();
    await onStep(p, "basics");
    await expect(p.getByText("At my home (Tower B2)")).toBeVisible();
    await expect(p.getByText("Clubhouse", { exact: true })).toBeVisible();
    await expect(p.getByRole("radio", { name: "Block B", exact: true })).toHaveCount(0); // no tower picker
    await expect(p.getByTestId("tower-match-later")).toHaveCount(0);
    // The server: another tower is refused for a confirmed host; the clubhouse is always fine.
    expect(() => sql(`update public.business set tower_id = (select id from public.tower where code = 'A3') where id = '${businessId}'`)).toThrow(/tower must match your flat/);
    sql(`update public.business set location_kind = 'clubhouse', tower_id = null where id = '${businessId}'`);
    sql(`update public.business set location_kind = 'tower', tower_id = (select id from public.tower where code = 'B2') where id = '${businessId}'`);
  });

  test("S10c-3 · Message → New time → ← back on Message; from the batch → ← back on the batch", async () => {
    const p = host.page;
    await p.goto("/host/message");
    await expect(p.getByTestId("msg-kinds")).toBeVisible();
    await p.getByTestId("msg-kind-time").click(); // R2b: "No class" stays on Message
    await p.waitForURL((u) => u.pathname === `/host/batches/${batchId}/time` && u.searchParams.get("from") === "message");
    await p.getByRole("link", { name: "Back" }).first().click();
    await p.waitForURL((u) => u.pathname === "/host/message");
    await expect(p.getByTestId("msg-kinds")).toBeVisible();
    // From the batch, as before.
    await p.goto(`/host/batches/${batchId}/time`);
    await p.getByRole("link", { name: "Back" }).first().click();
    await p.waitForURL((u) => u.pathname === `/host/batches/${batchId}`);
    // A made-up origin is ignored (allow-list): back still goes to the batch.
    await p.goto(`/host/batches/${batchId}/time?from=https://evil.example`);
    await expect(p.getByRole("link", { name: "Back" }).first()).toHaveAttribute("href", `/host/batches/${batchId}`);
    // R2b: the old address of "Cancel one day" opens Message with "No class" and this batch.
    await p.goto(`/host/batches/${batchId}/time?cancel=1`);
    await p.waitForURL((u) => u.pathname === "/host/message" && u.searchParams.get("batch") === batchId);
    await expect(p.getByTestId("msg-kind-no").locator("input")).toBeChecked();
  });

  test("S10c-4 · signed in on a public class page → ← (host view → Today, resident → Home); signed out: no ←", async ({ browser, baseURL }) => {
    const h = host.page;
    await h.goto(`/p/${pageCode}`);
    await expect(h.getByTestId("back")).toBeVisible();
    await h.getByTestId("back").click();
    await h.waitForURL((u) => u.pathname === "/host/today" || u.pathname === "/host");
    const r = parent.page;
    await r.goto(`/p/${pageCode}`);
    await expect(r.getByTestId("back")).toHaveAttribute("href", "/");
    await r.getByTestId("back").click();
    await r.waitForURL((u) => u.pathname === "/");
    // Same-site history: ← goes back to where they came from.
    await r.goto("/activities");
    await r.evaluate((url) => (location.href = url), `/p/${pageCode}`); // a same-site link, as a tap would
    await r.waitForURL((u) => u.pathname.startsWith(`/p/${pageCode}`));
    await r.getByTestId("back").click();
    await r.waitForURL((u) => u.pathname === "/activities");
    const g: BrowserContext = await browser.newContext();
    await returning(g, baseURL!);
    const gp = await g.newPage();
    await gp.goto(`/p/${pageCode}`);
    await expect(gp.getByRole("heading", { name: pageName })).toBeVisible();
    await expect(gp.getByTestId("back")).toHaveCount(0);
    await g.close();
  });

  test("S10c-5 · Mark attendance: Absent → “Not marked” clears; Present → Absent → “Not marked”; the due drops; no alert", async () => {
    const p = host.page;
    const before = sentTo(parent.id).length;
    await p.goto(`/host/attendance/${batchId}/${TODAY}`);
    await expect(p.getByTestId("att-counter")).toBeVisible();
    // A tap on an unmarked child = Absent, a second tap = Present (unchanged since S6a).
    const aarav = () => p.getByTestId("att-row").filter({ hasText: "Aarav" });
    await aarav().getByRole("button", { name: /^Aarav\b.*(Present|Absent|Not marked)/ }).click();
    await expect.poll(() => statusOf("Aarav")).toBe("absent");
    await aarav().getByRole("button", { name: /^Aarav\b.*(Present|Absent|Not marked)/ }).click();
    await expect.poll(() => statusOf("Aarav")).toBe("present");
    // Present → Absent → Not marked: two taps to clear.
    await aarav().getByRole("button", { name: /^Aarav\b.*(Present|Absent|Not marked)/ }).click();
    await expect.poll(() => statusOf("Aarav")).toBe("absent");
    await aarav().getByTestId("reason-none").click();
    await expect.poll(() => statusOf("Aarav")).toBe("none");
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Aarav · not marked" })).toBeVisible();
    await expect(p.getByTestId("att-counter")).toContainText("2 not marked");
    // Absent → Not marked (Isha).
    const isha = () => p.getByTestId("att-row").filter({ hasText: "Isha" });
    await isha().getByRole("button", { name: /^Isha\b.*(Present|Absent|Not marked)/ }).click();
    await expect.poll(() => statusOf("Isha")).toBe("absent");
    await isha().getByTestId("reason-none").click();
    await expect.poll(() => statusOf("Isha")).toBe("none");
    // Clearing sends nothing (the present alert, if any, was the only one).
    // S-TEST: was 1.5 s, shorter than the server's 6 s alert delay; now the whole window passes before the count.
    await pushWindowPassed(p);
    expect(sentTo(parent.id).filter((s) => s.body.includes("absent") || s.body.includes("not marked"))).toHaveLength(0);
    expect(sentTo(parent.id).length - before).toBeLessThanOrEqual(1);
  });

  test("S10c-6 · Phone alerts: “Send me a test alert” reaches this phone only; the 6th in a day is refused; another account's alerts are named", async ({}, info) => {
    const p = parent.page;
    if (info.project.name.startsWith("iPhone")) {
      await parent.context.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    }
    await p.goto("/profile/alerts");
    const box = p.getByTestId("alerts-switch");
    await expect(box).toBeVisible();
    if ((await box.getAttribute("data-state")) !== "on") {
      await box.getByRole("switch").click();
      await expect(box).toHaveAttribute("data-state", "on");
    }
    const before = sentTo(parent.id).filter((s) => s.tag === "aangan-test").length;
    for (let i = 1; i <= 5; i++) {
      await p.getByTestId("alerts-test").click();
      await expect(p.getByTestId("alerts-test-result")).toHaveText("Sent. It should arrive in a few seconds.");
      await expect.poll(() => sentTo(parent.id).filter((s) => s.tag === "aangan-test").length).toBe(before + i);
      if (i < 5) await p.reload();
    }
    const tests = sentTo(parent.id).filter((s) => s.tag === "aangan-test");
    for (const s of tests) {
      expect(s.body).not.toContain("Neha");
      expect(s.body).not.toContain("Aarav");
    }
    expect(sentTo(host.id).filter((s) => s.tag === "aangan-test")).toHaveLength(0); // this phone only
    await p.reload();
    await p.getByTestId("alerts-test").click();
    await expect(p.getByTestId("alerts-test-result")).not.toHaveText("Sent. It should arrive in a few seconds.");
    expect(sentTo(parent.id).filter((s) => s.tag === "aangan-test")).toHaveLength(before + 5);
    // Another account signed in on this browser and turned alerts on: the row now belongs to them.
    sql(`update public.push_subscription set profile_id = '${host.id}' where profile_id = '${parent.id}'`);
    await p.reload();
    await expect(p.getByTestId("alerts-other")).toHaveText("This phone's alerts go to another account on it. Turn on to move them here.");
    await expect(p.getByTestId("alerts-test")).toHaveCount(0);
    // Turn on → moved back here.
    await box.getByRole("switch").click();
    await expect(box).toHaveAttribute("data-state", "on");
    await expect.poll(() => sql(`select count(*) from public.push_subscription where profile_id = '${parent.id}'`)).toBe("1");
  });

  test("S10c-7 · mic: “Listening…” is visible, tap again stops, a miss says so; works twice in a row", async ({ browser, baseURL }) => {
    const context = await browser.newContext();
    await returning(context, baseURL!);
    await context.addInitScript(() => {
      const w = window as unknown as { __starts: number };
      const mode = () => sessionStorage.getItem("fake-mic") ?? "hang"; // survives a reload
      w.__starts = 0;
      class FakeRecognition {
        lang = "";
        interimResults = false;
        maxAlternatives = 1;
        continuous = false;
        onresult: ((e: unknown) => void) | null = null;
        onerror: ((e: unknown) => void) | null = null;
        onend: (() => void) | null = null;
        private live = false;
        start() {
          if (this.live) throw new Error("already started");
          this.live = true;
          w.__starts++;
          if (mode() === "fail") setTimeout(() => (this.onerror?.({ error: "no-speech" }), this.onend?.()), 50);
          if (mode() === "ok") setTimeout(() => (this.onresult?.({ results: [[{ transcript: "dance" }]] }), this.onend?.()), 50);
        }
        stop() {
          this.abort();
        }
        abort() {
          if (!this.live) return;
          this.live = false;
          setTimeout(() => this.onend?.(), 0);
        }
        addEventListener() {}
      }
      Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
    });
    const p = await context.newPage();
    await p.goto("/");
    const mic = p.getByTestId("mic");
    await untilLive(mic);
    await mic.click();
    await expect(p.getByTestId("mic-status")).toHaveText("Listening… say what you need. It stops on its own.");
    await expect(mic).toHaveAttribute("aria-label", "Stop listening");
    await mic.click(); // tap again = stop
    await expect(p.getByTestId("mic-status")).toHaveCount(0);
    await p.evaluate(() => sessionStorage.setItem("fake-mic", "fail"));
    await mic.click();
    await expect(p.getByTestId("mic-status")).toHaveText("Didn't catch that. Tap the mic to try again.");
    await p.evaluate(() => sessionStorage.setItem("fake-mic", "ok"));
    await mic.click();
    await p.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("q") === "dance");
    // Second use in a row.
    await p.goto("/");
    await untilLive(p.getByTestId("mic"));
    await p.getByTestId("mic").click();
    await p.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("q") === "dance");
    await context.close();
  });

  test("S10c-9 · the parent's accepted trial shows “WhatsApp Aditya” (the parent's number never goes to the host)", async () => {
    sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key, status, decided_at)
         values ('${businessId}', '${batchId}', '${addDays(TODAY, 2)}', '18:00', '19:00', '${parent.id}', 'Kiaan', '8-10', md5('${parent.id}:kiaan:${RUN}'), 'accepted', now())`);
    const p = parent.page;
    await p.goto("/activities");
    const card = p.getByTestId("my-trial").filter({ hasText: pageName.split("'")[0] });
    await expect(p.getByTestId("my-trial-whatsapp-host").first()).toBeVisible();
    await expect(p.getByTestId("my-trial-whatsapp-host").first()).toContainText("WhatsApp Aditya");
    await expect(card.first()).toHaveAttribute("data-state", "accepted");
    // The button fetches the host's link at tap time; nothing about the parent is sent.
    const href = await p.getByTestId("my-trial-whatsapp-host").first().getByTestId("whatsapp-host").getAttribute("href");
    expect(href ?? "").not.toContain(digits(parent.mobile));
  });

  test("S10c-10 · /admin/demand: Delete a row with a reason; the audit row keeps only the reason code", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const admin = await signedIn(browser, baseURL!, "Aangan", "Admin");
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
    const text = `swimming for Riya ${RUN}`;
    const id = uuid(sql(`insert into public.demand_request (profile_id, text, term) values ('${parent.id}', ${q(text)}, 'swimming') returning id`));
    await p.goto("/admin/demand");
    const form = p.getByTestId("demand-delete-form").filter({ has: p.locator(`input[value="${id}"]`) });
    await expect(form).toHaveCount(1);
    await form.getByTestId("demand-reason").selectOption("child_name");
    await form.getByTestId("demand-delete").click();
    await expect(p.getByTestId("demand-deleted")).toBeVisible();
    expect(sql(`select count(*) from public.demand_request where id = '${id}'`)).toBe("0");
    // Only the reason code: the audit_log columns (action, target, reason) can't hold text (checked by the table).
    expect(sql(`select action || '|' || reason || '|' || actor_kind from public.audit_log where target = 'demand:${id}'`)).toBe("demand.deleted|child_name|admin");
    await admin.context.close();
  });

  test("S10c-11 · Hindi + Bigger text at 320 px: the changed screens fit, no sideways scroll", async ({ browser, baseURL }, info) => {
    test.setTimeout(180_000);
    // The tower card needs a mismatch again.
    sql(`update public.profile set flat_status = 'pending' where id = '${host.id}'`);
    sql(`update public.business set tower_id = (select id from public.tower where code = 'A3') where id = '${businessId}'`);
    sql(`update public.profile set flat_status = 'verified' where id = '${host.id}'`);
    const h = await sameUser(browser, baseURL!, host, { width: 320, locale: "hi", large: true });
    await h.page.goto("/host");
    await expect(h.page.getByTestId("tower-fix")).toBeVisible();
    await expectFits(h.page, info, "s10c your page tower card hi 320");
    await h.page.goto(`/host/attendance/${batchId}/${TODAY}`);
    await expect(h.page.getByTestId("att-counter")).toBeVisible();
    const row = h.page.getByTestId("att-row").first();
    await row.getByRole("button").first().click(); // unmarked → Absent: the reason row opens
    await expect(row.getByTestId("reason-none")).toBeVisible();
    await expectFits(h.page, info, "s10c mark attendance not marked hi 320");
    // S11a Part 0 (main red after S10e): the Undo message stays while the pointer rests on it (Sonner pauses on
    // hover), and at 320 px + Bigger text it and the pinned bars (~265 px) cover the chip, so the click looped until
    // the 180 s limit. Move the pointer off and scroll the chip to the middle, as a person would.
    await h.page.mouse.move(2, 120);
    await row.getByTestId("reason-none").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await row.getByTestId("reason-none").click();
    await h.page.evaluate(() => localStorage.setItem("aangan.hostDraft.v1", JSON.stringify({ v: 1, id: "7a7a7a7a-0000-4000-8000-00000000000b", type: "class", category: "dance", name: "Dance class", location: "tower" })));
    await h.page.goto("/onboarding/host?s=2");
    await onStep(h.page, "basics");
    await expectFits(h.page, info, "s10c where hi 320");
    await h.page.goto("/profile/alerts");
    await expect(h.page.getByTestId("alerts-switch")).toBeVisible();
    await expectFits(h.page, info, "s10c alerts hi 320");
    await h.context.close();
    const r = await sameUser(browser, baseURL!, parent, { width: 320, locale: "hi", large: true });
    await r.page.goto("/activities");
    await expect(r.page.getByTestId("my-trials")).toBeVisible();
    await expectFits(r.page, info, "s10c my trials hi 320");
    await r.page.goto(`/p/${pageCode}`);
    await expect(r.page.getByTestId("back")).toBeVisible();
    await expectFits(r.page, info, "s10c public page back hi 320");
    await r.page.goto("/");
    await expect(r.page.getByTestId("search-input")).toBeVisible();
    await expectFits(r.page, info, "s10c home hi 320");
    await r.context.close();
  });
});
