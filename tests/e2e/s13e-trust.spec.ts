import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, emailCode, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

test.afterEach(crossedMidnightCheck);

/**
 * S13e · Trust: ratings, recommendations, facts, milestones (docs/PHONE-TESTS.md 112 … 116), against the LOCAL Supabase.
 * The database rules (who may rate, every count, Off, take-back, deletion) are in pgTAP s13e_trust; this file is what
 * people see and tap. The two switches are app-wide, so the iPhone and Pixel runs take turns (holdLock) and both
 * switches go back Off at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const NAME = `Meena's Kathak ${RUN}`;
let release: (() => void) | undefined;
let host: Person;
let neha: Person;
let ravi: Person;
let admin: Page;
let businessId = "";
let batchId = "";
let code = "";
let eNeha = "";

const setSwitches = (v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key in ('ratings', 'recommendations')`);
const mark = (enrollment: string, student: string, day: number) =>
  sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values ('${batchId}', '${enrollment}', '${student}', '${addDays(TODAY, -day)}', 'present')`);
let sNeha = "";
/** Someone who may not rate gets the plain not-found screen: no form, no reason (a streamed page keeps HTTP 200). */
const noRateScreen = async (p: Page) => {
  await p.goto(`/activities/rate/${code}`);
  await expect(p.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
  await expect(p.getByTestId("rate-form")).toHaveCount(0);
  await expect(p.locator("body")).not.toContainText(NAME);
};
const pick = (p: Page, id: string) => p.getByTestId(id).check({ force: true });

test.describe("S13e · Trust", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s13e-trust", { waitMs: 850_000, staleMs: 850_000 });
    setSwitches("off");
  });
  test.afterAll(() => {
    if (!release) return;
    setSwitches("off");
    release();
  });

  test("setup: a live class, a parent with 3 Present marks, a neighbour with a confirmed flat, an admin", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    ravi = await fastSignIn(browser, baseURL!, "Ravi", "Menon");
    const boss = await fastSignIn(browser, baseURL!, "Aditya", "Test");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = '${host.id}'`);
    sql(`update public.profile set tower_id = (select id from public.tower where code = 'A3'), flat_no = 'A3-1507', flat_status = 'verified' where id = '${ravi.id}'`);
    businessId = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
                           values ('${host.id}', 'class', 'dance', ${q(NAME)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every day.', 'Every day · evening') returning id`));
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    batchId = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                        values ('${businessId}', ${q(`Kathak ${RUN}`)}, '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 20, 2000, 'monthly') returning id`));
    sNeha = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
                      values ('${businessId}', '${neha.mobile}', 'Neha', 'Aarav', '5-7', '${neha.id}', 'parent_confirmed') returning id`));
    eNeha = uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batchId}', '${sNeha}', '${addDays(TODAY, -40)}') returning id`));
    for (const d of [1, 2, 3]) mark(eNeha, sNeha, d);

    admin = boss.page;
    sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
    const address = `trust-${boss.mobile}@example.com`;
    await admin.goto("/admin");
    await admin.getByLabel("Email").fill(address);
    await admin.getByRole("button", { name: "Send a code to this email" }).click();
    await admin.getByLabel("Code from the email").fill(await emailCode(address));
    await admin.getByRole("button", { name: "Add this email" }).click();
    await admin.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await admin.locator("code").innerText()).trim();
    await admin.getByLabel("6-digit code").fill(totp(secret));
    await admin.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(admin.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  });

  test("S13e-1 · both Off: no Rate row (even with 4 marks), no rate screen, no Recommend", { tag: "@critical" }, async () => {
    mark(eNeha, sNeha, 4);
    await neha.page.goto(`/activities/${eNeha}`);
    await expect(neha.page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(neha.page.getByTestId("rate-row")).toHaveCount(0);
    await noRateScreen(neha.page);
    await ravi.page.goto(`/p/${code}`);
    await expect(ravi.page.getByRole("heading", { level: 1 })).toContainText(NAME);
    await expect(ravi.page.getByTestId("recommend")).toHaveCount(0);
    sql(`delete from public.attendance where enrollment_id = '${eNeha}' and session_date = '${addDays(TODAY, -4)}'`);
  });

  test("S13e-2 · admin turns both On in words; it is in the audit log", { tag: "@critical" }, async () => {
    await admin.goto("/admin/pages");
    for (const k of ["ratings", "recommendations"] as const) {
      await expect(admin.getByTestId(`switch-${k}`)).toContainText("are Off");
      await untilLive(admin.getByTestId(`turn-${k}`));
      await admin.getByTestId(`turn-${k}`).click();
      await expect(admin.getByTestId(`switch-${k}`)).toContainText("are On");
    }
    expect(sql(`select string_agg(value, ',' order by key) from private.app_setting where key in ('ratings', 'recommendations')`)).toBe("on,on");
    expect(Number(sql(`select count(*) from public.audit_log where action in ('settings.ratings', 'settings.recommendations') and at > now() - interval '2 minutes'`))).toBeGreaterThanOrEqual(2);
  });

  test("S13e-3 · 3 marks: nothing, no hint. 4 marks: Rate, save, change (also without JavaScript); others get not found", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const p = neha.page;
    await p.goto(`/activities/${eNeha}`);
    await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(p.getByTestId("rate-row")).toHaveCount(0);
    await noRateScreen(p);
    mark(eNeha, sNeha, 4);
    await p.goto(`/activities/${eNeha}`);
    await expect(p.getByTestId("rate-row")).toHaveText("Rate this class");
    await p.getByTestId("rate-row").click();
    await p.waitForURL((u) => u.pathname === `/activities/rate/${code}`);
    await expect(p.getByTestId("rate-private")).toHaveText("Meena doesn't see your name. In a small class, Meena may still guess.");
    await expect(p.getByTestId("rate-remove")).toHaveCount(0);
    await expect(p.locator("main textarea")).toHaveCount(0); // no text box, not even a private one
    await pick(p, "overall-4");
    await pick(p, "teaching-5");
    await p.getByTestId("rate-save").click();
    await expect(p.getByTestId("rate-saved")).toBeVisible();
    const row = () => sql(`select overall || ':' || coalesce(teaching::text, '-') || ':' || coalesce(service::text, '-') || ':' || count(*) over () from public.page_rating where business_id = '${businessId}' and profile_id = '${neha.id}'`);
    expect(row()).toBe("4:5:-:1");
    await p.getByTestId("rate-back").click();
    await p.waitForURL((u) => u.pathname === `/activities/${eNeha}`);
    await expect(p.getByTestId("rate-row")).toHaveText("Change your rating");

    // Same person, JavaScript off: the plain form still works, and the latest rating replaces the first.
    const plain = await browser.newContext({ javaScriptEnabled: false });
    await plain.addCookies(await neha.context.cookies());
    await returning(plain, baseURL!);
    const n = await plain.newPage();
    await n.goto(`/activities/rate/${code}`);
    await expect(n.getByTestId("overall-4")).toBeChecked();
    // Keyboard only: Playwright's "has it stopped moving?" check needs page frames that can stall with JavaScript off.
    await n.getByTestId("overall-4").press("ArrowUp");
    await expect(n.getByTestId("overall-5")).toBeChecked();
    await n.getByTestId("rate-save").press("Enter");
    await expect(n.getByTestId("rate-saved")).toBeVisible();
    expect(row()).toBe("5:5:-:1");
    await plain.close();

    for (const who of [host, ravi]) await noRateScreen(who.page);
  });

  test("S13e-4 · below 5: nothing public; the host sees only how many, no name, no score", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const guest = await browser.newContext();
    await returning(guest, baseURL!);
    const g = await guest.newPage();
    await g.goto(`/p/${code}`);
    await expect(g.getByRole("heading", { level: 1 })).toContainText(NAME);
    await expect(g.getByTestId("page-stars")).toHaveCount(0);
    await expect(g.getByTestId("recommend")).toHaveCount(0);
    const raw = await (await g.request.get(`/p/${code}`)).text();
    // Every page carries the app's wording ("{rating} ★ from {count}"); a filled-in number or the data itself never.
    expect(raw).not.toMatch(/\d(\.\d)? ★|avg\\*"|learners\\*"/);
    await expect(g.locator("main")).not.toContainText(/★|\brating/i);
    await guest.close();

    const h = host.page;
    // R2a: the way to them is on My page, under This month (it was on More too).
    await h.goto("/host");
    await expect(h.getByTestId("ratings-card")).toContainText("Ratings and milestones");
    await h.getByTestId("ratings-card").click();
    await h.waitForURL((u) => u.pathname === "/host/ratings");
    await expect(h.getByTestId("host-stars")).toContainText("1 rating so far. Stars show from 5.");
    await expect(h.getByTestId("host-average")).toHaveCount(0);
    await expect(h.getByTestId("host-scores")).toHaveCount(0);
    await expect(h.getByTestId("milestone-ratings")).toContainText("1 of 5");
    await expect(h.getByTestId("milestone-classes")).toContainText("4 of 10");
    const body = await (await h.request.get("/host/ratings")).text();
    for (const secret of ["Neha", "Gupta", "Aarav", neha.id, neha.mobile]) expect(body).not.toContain(secret);
  });

  test("S13e-5 · from 5: the card, the page and the host show the same number, rounded down; scores need 5 answers", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    // 5 + 5 + 5 + 4 + 4 = 23 / 5 = 4.6; a sixth 4 → 27 / 6 = 4.5; teaching answered by 5, service by nobody.
    const add = (i: number, overall: number) =>
      sql(`with u as (insert into auth.users (id, phone, phone_confirmed_at, aud, role) values (gen_random_uuid(), '91' || (6000000000 + floor(random() * 899999999)::bigint), now(), 'authenticated', 'authenticated') returning id)
           select id from u`).split("\n")[0]!.trim().replace(/^(.*)$/, (id) => {
        sql(`insert into public.page_rating (business_id, profile_id, overall, teaching) values ('${businessId}', '${uuid(id)}', ${overall}, ${i < 5 ? 4 : "null"})`);
        return id;
      });
    [5, 5, 4, 4].forEach((o, i) => add(i + 1, o));
    const guest = await browser.newContext();
    await returning(guest, baseURL!);
    const g = await guest.newPage();
    await g.goto(`/p/${code}`);
    await expect(g.getByTestId("page-stars")).toHaveText("4.6 ★ from 5 parents");
    await g.goto(`/search?q=${encodeURIComponent(NAME)}`);
    await expect(g.getByText(NAME).first()).toBeVisible();
    await expect(g.getByTestId("card-stars").first()).toHaveText("4.6 ★ from 5 parents");
    await guest.close();
    await host.page.goto("/host/ratings");
    await expect(host.page.getByTestId("host-average")).toHaveText("4.6 ★ from 5 parents");
    await expect(host.page.getByTestId("score-teaching")).toContainText("4.2");
    await expect(host.page.getByTestId("score-service")).not.toContainText(/\d\.\d/);
    // Not in the link preview or the share text.
    expect(await host.page.request.get(`/p/${code}`).then((r) => r.text()).then((x) => (x.match(/<meta[^>]+>/g) ?? []).join(""))).not.toContain("★");
  });

  test("S13e-6 · admin hides the stars with a reason: public none, host the plain line, audit row; then shows them", { tag: "@critical" }, async () => {
    await admin.goto("/admin/pages");
    const row = admin.locator("tr").filter({ hasText: NAME });
    await expect(row.getByTestId("admin-ratings")).toContainText("5 ratings · average 4.6");
    await expect(row.getByTestId("admin-ratings")).not.toContainText("Neha");
    await untilLive(row.getByTestId("stars-hide"));
    await row.getByTestId("stars-hide").click();
    await expect(row.locator("select").locator("option")).toHaveText(["Fake or organised ratings", "A complaint is being checked", "Legal request"]);
    await row.locator("select").selectOption("complaint");
    await row.getByTestId("stars-hide-confirm").click();
    await expect(row.getByTestId("stars-show")).toBeVisible();
    await ravi.page.goto(`/p/${code}`);
    await expect(ravi.page.getByRole("heading", { level: 1 })).toContainText(NAME);
    await expect(ravi.page.getByTestId("page-stars")).toHaveCount(0);
    await host.page.goto("/host/ratings");
    await expect(host.page.getByTestId("host-stars")).toContainText("Stars are hidden while Aangan checks");
    await expect(host.page.getByTestId("host-average")).toHaveCount(0);
    await row.getByTestId("stars-show").click();
    await expect(row.getByTestId("stars-hide")).toBeVisible();
    await ravi.page.goto(`/p/${code}`);
    await expect(ravi.page.getByTestId("page-stars")).toHaveText("4.6 ★ from 5 parents");
    expect(sql(`select string_agg(action, ',' order by at) from public.audit_log where action like 'rating.stars%' and target::text like '%${businessId}%'`)).toBe("rating.stars_hidden,rating.stars_shown");
  });

  test("S13e-7 · Recommend: only a confirmed flat, on then off; the host and an unconfirmed parent see no button", { tag: "@critical" }, async () => {
    const p = ravi.page;
    const n = () => sql(`select count(*) from public.page_recommendation where business_id = '${businessId}'`);
    await p.goto(`/p/${code}`);
    await expect(p.getByTestId("recommend")).toContainText("Your name isn't shown.");
    await expect(p.getByTestId("recommend-button")).toHaveAttribute("aria-pressed", "false");
    await p.getByTestId("recommend-button").click();
    await expect(p.getByTestId("recommend-button")).toHaveAttribute("aria-pressed", "true");
    expect(n()).toBe("1");
    await expect(p.locator("main")).not.toContainText(/\d+ neighbours? recommend/);
    await host.page.goto("/host/ratings");
    await expect(host.page.getByTestId("host-recommends")).toContainText("1");
    await expect(host.page.locator("main")).not.toContainText("Ravi");
    await p.getByTestId("recommend-button").click();
    await expect(p.getByTestId("recommend-button")).toHaveAttribute("aria-pressed", "false");
    expect(n()).toBe("0");
    for (const who of [neha, host]) {
      await who.page.goto(`/p/${code}`);
      await expect(who.page.getByRole("heading", { level: 1 })).toContainText(NAME);
      await expect(who.page.getByTestId("recommend")).toHaveCount(0);
    }
  });

  test("S13e-8 · facts: since a month, and classes held only from 10; the host's milestone turns to reached", async () => {
    const p = ravi.page;
    await p.goto(`/p/${code}`);
    await expect(p.getByTestId("page-facts")).toHaveText(/^On Aangan since [A-Z][a-z]{2,3} \d{4}$/);
    for (const d of [5, 6, 7, 8, 9, 10]) mark(eNeha, sNeha, d);
    await p.goto(`/p/${code}`);
    await expect(p.getByTestId("page-facts")).toContainText("10 classes held");
    await host.page.goto("/host/ratings");
    await expect(host.page.getByTestId("milestone-classes")).toHaveAttribute("data-done", "true");
  });

  test("S13e-9 · stars work from the keyboard, each with words", async () => {
    const p = neha.page;
    await p.goto(`/activities/rate/${code}`);
    const group = p.getByTestId("rate-overall");
    await expect(group.getByRole("radio")).toHaveCount(5);
    await expect(group.getByRole("radio").first()).toHaveAccessibleName(/\(5 stars\)/);
    await p.getByTestId("overall-5").focus();
    await p.keyboard.press("ArrowDown");
    await expect(p.getByTestId("overall-4")).toBeChecked();
    for (const id of ["overall-5", "teaching-1", "service-none"]) {
      const box = (await p.getByTestId(id).boundingBox())!;
      expect(box.height, id).toBeGreaterThanOrEqual(44);
      expect(box.width, id).toBeGreaterThanOrEqual(44);
    }
    for (const [who, url] of [[p, `/activities/rate/${code}`], [p, "/profile/ratings"], [host.page, "/host/ratings"]] as const) {
      await who.goto(url);
      await settled(who);
      // The screen fades in (R1, 120 ms): read its colours when it stands there whole, as a person does.
      await animationsDone(who.locator("body"));
      const { violations } = await new AxeBuilder({ page: who }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), url).toEqual([]);
    }
  });

  test("S13e-10 · every changed screen fits 320 px: English, Hindi, Bigger text", async ({ browser, baseURL }, info) => {
    test.setTimeout(240_000);
    // The worst realistic page: a long name and a full facts line.
    sql(`update public.business set name = ${q(`Meena's Bharatanatyam and Kathak Dance Academy ${RUN}`)} where id = '${businessId}'`);
    for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
      const [h, n, r] = await Promise.all([host, neha, ravi].map((who) => sameUser(browser, baseURL!, who, { width: 320, ...o })));
      for (const [who, name, url] of [
        [n!, "class", `/activities/${eNeha}`], [n!, "rate", `/activities/rate/${code}`], [n!, "saved", `/activities/rate/${code}?done=1&c=${eNeha}`], [n!, "mine", "/profile/ratings"], [n!, "profile", "/profile"],
        [r!, "page", `/p/${code}`], [r!, "card", `/search?q=${encodeURIComponent(RUN)}`], [h!, "host-ratings", "/host/ratings"], [h!, "host-page", "/host"], [h!, "more", "/host/more"],
      ] as const) {
        await who.page.goto(url);
        await settled(who.page);
        if (name === "card") await expect(who.page.getByTestId("card-stars").first()).toBeVisible();
        if (name === "profile") {
          await who.page.getByTestId("privacy-door").locator("summary").click(); // R3b: opens in place
          await expect(who.page.getByTestId("ratings-row")).toBeVisible();
        }
        expect(await noHorizontalOverflow(who.page), `${label} ${url}`).toBe(true);
        await expectFits(who.page, info, `${label} ${name}`);
        if (process.env.SHOTS) await who.page.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name}-${label}.png`, fullPage: true });
      }
      await Promise.all([h, n, r].map((x) => x!.context.close()));
    }
    if (process.env.SHOTS) {
      await admin.goto("/admin/pages");
      await admin.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-admin.png` });
    }
  });

  test("S13e-11 · ratings Off again: the row goes; the parent still finds the rating in Privacy & data and removes it", { tag: "@critical" }, async () => {
    await admin.goto("/admin/pages");
    await untilLive(admin.getByTestId("turn-ratings"));
    await admin.getByTestId("turn-ratings").click();
    await expect(admin.getByTestId("switch-ratings")).toContainText("are Off");
    const p = neha.page;
    await p.goto(`/activities/${eNeha}`);
    await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(p.getByTestId("rate-row")).toHaveCount(0);
    await p.goto(`/p/${code}`);
    await expect(p.getByTestId("page-stars")).toHaveCount(0);
    // R5a: Off is Off everywhere: her card in search has no stars, and on My page the way in speaks of milestones only.
    await p.goto(`/search?q=${encodeURIComponent(NAME)}`);
    await expect(p.locator(`main a[href*="${code}"]`).first()).toBeVisible();
    await expect(p.getByTestId("card-stars")).toHaveCount(0);
    await host.page.goto("/host");
    await expect(host.page.getByTestId("ratings-card")).toHaveText("Milestones");
    await host.page.goto("/host/ratings");
    await expect(host.page.getByRole("heading", { level: 1 })).toHaveText("Milestones");
    await expect(host.page.getByTestId("host-stars")).toHaveCount(0);
    await expect(host.page.getByTestId("milestone-ratings")).toHaveCount(0);
    await p.goto("/profile");
    await p.getByTestId("privacy-door").locator("summary").click(); // R3b: opens in place
    await p.getByTestId("ratings-row").click();
    await p.waitForURL((u) => u.pathname === "/profile/ratings");
    await expect(p.getByTestId("change-rating")).toHaveCount(0);
    await p.getByTestId("remove-rating").click();
    await expect(p.getByTestId("ratings-done")).toBeVisible();
    expect(sql(`select count(*) from public.page_rating where profile_id = '${neha.id}'`)).toBe("0");
    await p.goto("/profile");
    await expect(p.getByRole("heading").first()).toBeVisible();
    await expect(p.getByTestId("ratings-row")).toHaveCount(0);
  });
});
