import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { emailCode, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { neverNamed, staysAway } from "./extra-tools";
import { totp } from "./totp";

test.afterEach(crossedMidnightCheck);

/**
 * S13b run 1 · Levels and badges (docs/PHONE-TESTS.md 117 … 121), against the LOCAL Supabase. The database rules (whose
 * yes counts, who reads what, Off, every way out) are in pgTAP s13b_levels; this file is what people see and tap. The
 * admin switch is app-wide, so the iPhone and Pixel runs take turns (holdLock) and it goes back Off at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const CLASS = `Kathak ${RUN}`;
let release: (() => void) | undefined;
let host: Person;
let neha: Person;
let ravi: Person;
let admin: Page;
let businessId = "";
let batchId = "";
let eAarav = "";
let eMyra = "";
let sAarav = "";

const setSwitch = (v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key = 'levels_badges'`);
const kept = (e: string) =>
  sql(`select (select count(*) from public.progress_consent where enrollment_id = '${e}') || '/' || (select count(*) from public.student_level where enrollment_id = '${e}') || '/' || (select count(*) from public.student_badge where enrollment_id = '${e}')`);
const student = (name: string, link: Person | null, mobile: string, batch = batchId) => {
  const s = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
    values ('${businessId}', '${mobile}', 'Parent', ${q(name)}, '5-7', ${link ? `'${link.id}', 'parent_confirmed'` : "null, 'host_only'"}) returning id`));
  return { s, e: uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batch}', '${s}', '${addDays(TODAY, -60)}') returning id`)) };
};
const notFound = async (p: Page, url: string) => {
  await p.goto(url);
  await expect(p.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
  await expect(p.getByTestId("progress")).toHaveCount(0);
  await expect(p.locator("body")).not.toContainText("Aarav");
};
const levelsUrl = () => `/host/batches/${batchId}/levels`;
const progressUrl = (e: string) => `/activities/progress/${e}`;
const row = (p: Page, name: string) => p.getByTestId("levels-student").filter({ hasText: name });
const openLevels = async (p: Page) => {
  await p.goto(levelsUrl());
  await untilLive(p.getByTestId("levels-open").first());
};
const longDay = () => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${TODAY}T00:00:00Z`));

test.describe("S13b · Levels and badges", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s13b-levels", { waitMs: 850_000, staleMs: 850_000 });
    setSwitch("off");
  });
  test.afterAll(() => {
    if (!release) return;
    setSwitch("off");
    release();
  });

  test("setup: a class with two linked children and one not linked, an admin", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    ravi = await fastSignIn(browser, baseURL!, "Ravi", "Menon");
    const boss = await fastSignIn(browser, baseURL!, "Aditya", "Test");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = '${host.id}'`);
    businessId = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
                           values ('${host.id}', 'class', 'dance', ${q(`Meena's Kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every day.', 'Every day · evening') returning id`));
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    batchId = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                        values ('${businessId}', ${q(CLASS)}, '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 40, 2000, 'monthly') returning id`));
    ({ s: sAarav, e: eAarav } = student("Aarav", neha, neha.mobile));
    eMyra = student("Myra", ravi, ravi.mobile).e;
    student("Kabir", null, "9811122233");

    admin = boss.page;
    sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
    const address = `levels-${boss.mobile}@example.com`;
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

  test("S13b-1 · admin Off: no switch, row, offer or screen for anyone, even with the host's own switch On", { tag: "@critical" }, async () => {
    // 4 marked classes (the offer's threshold) and the host's switch already On in the database.
    for (const d of [1, 2, 3, 4]) sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values ('${batchId}', '${eAarav}', '${sAarav}', '${addDays(TODAY, -d)}', 'present')`);
    const h = host.page;
    await h.goto(`/host/batches/${batchId}`);
    await expect(h.getByTestId("batch-actions")).toBeVisible();
    await staysAway(h.getByTestId("offer-levels_badges"));
    sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'levels_badges', true)`);
    await h.reload();
    await expect(h.getByTestId("batch-actions")).toBeVisible();
    await expect(h.getByTestId("levels-link")).toHaveCount(0);
    await h.goto(levelsUrl());
    await h.waitForURL((u) => u.pathname === `/host/batches/${batchId}`);
    await h.goto("/host/more/tools");
    // Run 2: s13b-families.spec.ts may have its own app-wide switch On right now, so that one row is left out (S13d1: and Events, s13d1-events.spec.ts).
    await expect(h.getByTestId("tools-list").locator('li:not([data-testid="tool-families_campaigns"]):not([data-testid="tool-events"])')).toHaveCount(6);
    await neverNamed(h, host.id, "levels_badges", "Levels and badges");
    const p = neha.page;
    await p.goto(`/activities/${eAarav}`);
    await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(p.getByTestId("progress-row")).toHaveCount(0);
    await notFound(p, progressUrl(eAarav));
    sql(`delete from public.host_tool where profile_id = '${host.id}' and tool = 'levels_badges'`);
  });

  test("S13b-2 · admin turns it On in words; it is in the audit log", { tag: "@critical" }, async () => {
    await admin.goto("/admin/pages");
    await expect(admin.getByTestId("switch-levels")).toContainText("are Off");
    await untilLive(admin.getByTestId("turn-levels"));
    await admin.getByTestId("turn-levels").click();
    await expect(admin.getByTestId("switch-levels")).toContainText("are On");
    expect(sql(`select value from private.app_setting where key = 'levels_badges'`)).toBe("on");
    expect(Number(sql(`select count(*) from public.audit_log where action = 'settings.levels_badges' and at > now() - interval '2 minutes'`))).toBeGreaterThanOrEqual(1);
  });

  test("S13b-3 · the offer after 4 marked classes: Not now, later Turn on → the level list", async () => {
    const h = host.page;
    // While the tool is Off its row says who will see a level (R4b part 1 had left this line without a check).
    await h.goto("/host/more/tools");
    await expect(h.getByTestId("tool-levels_badges")).toHaveAttribute("data-on", "false");
    await expect(h.getByTestId("tool-levels_badges")).toContainText("Only the child's own parent sees it");
    await h.goto(`/host/batches/${batchId}`);
    await expect(h.getByTestId("offer-levels_badges")).toContainText("Track each student's level?");
    await h.getByTestId("offer-not-now").click();
    await expect(h.getByTestId("offer-levels_badges")).toHaveCount(0);
    // The answer is saved behind the card: wait for it, then let its rest end. R4b: the tool itself rests too, 15 days.
    await expect.poll(() => sql(`select count(*) from public.tool_offer t join public.host_extra x on x.profile_id = t.profile_id and x.tool = 'levels_badges' and x.quiet_until > now() + interval '14 days' where t.profile_id = '${host.id}'`)).toBe("1");
    sql(`update public.tool_offer set quiet_until = now() - interval '1 minute' where profile_id = '${host.id}'; update public.host_extra set quiet_until = now() - interval '1 minute' where profile_id = '${host.id}'`);
    await h.goto(`/host/batches/${batchId}`);
    await h.getByTestId("offer-turn-on").click();
    await h.waitForURL((u) => u.pathname === levelsUrl());
    expect(sql(`select string_agg(tool || ':' || enabled, ',') from public.host_tool where profile_id = '${host.id}'`)).toBe("levels_badges:true"); // this tool only
    await h.goto("/host/more/tools");
    await expect(h.getByTestId("tool-levels_badges")).toHaveAttribute("data-on", "true");
    await expect(h.getByTestId("tool-levels_badges")).toContainText("On the batch");
  });

  test("S13b-4 · pick a list, change a word, Save; without a yes: “Waiting for the parent's OK” and no level to tap", { tag: "@critical" }, async () => {
    const h = host.page;
    // The merge gate runs only @critical tests, so S13b-3 (which turns the tool on from the offer) may not have run.
    sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'levels_badges', true) on conflict (profile_id, tool) do update set enabled = true`);
    await h.goto(`/host/batches/${batchId}`);
    await h.getByTestId("levels-link").click();
    await h.waitForURL((u) => u.pathname === levelsUrl());
    await untilLive(h.getByTestId("levels-start-dance"));
    await h.getByTestId("levels-start-plain").click();
    await expect(h.getByTestId("level-edit")).toHaveCount(5);
    await expect(h.getByTestId("levels-editor")).toContainText("Describe the level, never a child.");
    await h.getByTestId("level-meaning").nth(1).fill("Dances a short piece");
    await h.getByTestId("level-name").nth(4).fill("Level 1");
    await h.getByTestId("levels-save").click();
    await expect(h.getByTestId("levels-problem")).toHaveText("Two levels have the same name.");
    await h.getByTestId("level-remove").nth(4).click();
    await h.getByTestId("levels-save").click();
    await expect(h.getByTestId("levels-student")).toHaveCount(3);
    await expect(row(h, "Aarav").getByTestId("levels-now")).toHaveText("Waiting for the parent's OK");
    await expect(row(h, "Myra").getByTestId("levels-now")).toHaveText("Waiting for the parent's OK");
    await expect(row(h, "Kabir").getByTestId("levels-now")).toHaveText("Parent isn't on Aangan yet");
    await row(h, "Aarav").getByTestId("levels-open").click();
    await expect(h.getByTestId("levels-pick")).toHaveCount(0);
    const wa = decodeURIComponent((await h.getByTestId("levels-ask-wa").getAttribute("href"))!);
    expect(wa).toContain(progressUrl(eAarav));
    expect(wa).toContain(`91${neha.mobile}`); // to that parent, never a contact list
    await row(h, "Kabir").getByTestId("levels-open").click();
    await expect(h.getByTestId("levels-invite")).toBeVisible();
    await expect(h.getByTestId("levels-pick")).toHaveCount(0);
  });

  test("S13b-5 · the parent: one unticked box, Save (also without JavaScript); another parent gets not found", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const p = neha.page;
    await p.goto(`/activities/${eAarav}`);
    await expect(p.getByTestId("progress-row")).toHaveText("Aarav's progress");
    await p.getByTestId("progress-row").click();
    await p.waitForURL((u) => u.pathname === progressUrl(eAarav));
    await expect(p.getByTestId("progress-box")).not.toBeChecked();
    await expect(p.getByTestId("progress-ask")).toContainText("I'm Aarav's parent or guardian. I agree that Meena can keep Aarav's level and badges for this class on Aangan");
    const plain = await browser.newContext({ javaScriptEnabled: false });
    await plain.addCookies(await neha.context.cookies());
    await returning(plain, baseURL!);
    const js = await plain.newPage();
    await js.goto(progressUrl(eAarav));
    // Keyboard only, as in s13e-trust: Playwright's "has it stopped moving?" check can stall with JavaScript off.
    await js.getByTestId("progress-save").press("Enter");
    await expect(js.getByTestId("progress-problem")).toHaveText("Please tick the box to continue.");
    expect(kept(eAarav)).toBe("0/0/0");
    await js.getByTestId("progress-box").press("Space");
    await js.getByTestId("progress-save").press("Enter");
    await expect(js.getByTestId("progress-said")).toHaveText("Saved. Meena can now record a level and badges.");
    await expect(js.getByTestId("progress-levels")).toContainText("No level recorded yet.");
    await plain.close();
    expect(sql(`select text_version || ':' || locale || ':' || profile_id from public.progress_consent where enrollment_id = '${eAarav}'`)).toBe(`child-3:en:${neha.id}`);
    expect(sql(`select count(*) from public.consent where profile_id = '${neha.id}' and purpose = 'child_data'`)).toBe("0"); // child-1 / child-2 untouched
    await notFound(ravi.page, progressUrl(eAarav));
    await notFound(host.page, progressUrl(eAarav));
  });

  test("S13b-6 · 2 taps set a level, Undo works, a badge comes and goes; only that parent sees it, with today's date", { tag: "@critical" }, async () => {
    test.setTimeout(90_000);
    const h = host.page;
    await openLevels(h);
    await expect(row(h, "Myra").getByTestId("levels-now")).toHaveText("Waiting for the parent's OK");
    const a = row(h, "Aarav");
    await a.getByTestId("levels-open").click(); // 1
    await a.getByTestId("levels-pick").filter({ hasText: "Level 2" }).click(); // 2
    await expect(a.getByTestId("levels-now")).toHaveText("Level 2");
    await expect.poll(() => kept(eAarav)).toBe("1/1/0");
    await h.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => kept(eAarav)).toBe("1/0/0");
    await expect(a.getByTestId("levels-now")).toHaveText("No level yet");
    await a.getByTestId("levels-pick").filter({ hasText: "Level 2" }).click();
    await expect(a.getByTestId("levels-tell")).toBeVisible();
    const wa = decodeURIComponent((await a.getByTestId("levels-tell-wa").getAttribute("href"))!);
    expect(wa).toContain(`Aarav has reached Level 2 in ${CLASS}: Dances a short piece`);
    await expect.poll(() => kept(eAarav)).toBe("1/1/0");
    await a.getByTestId("levels-badge-stage").click();
    await expect.poll(() => kept(eAarav)).toBe("1/1/1");

    const p = neha.page;
    await p.goto(progressUrl(eAarav));
    await expect(p.getByTestId("progress-level")).toHaveCount(1);
    await expect(p.getByTestId("progress-level")).toContainText("Reached Level 2");
    await expect(p.getByTestId("progress-level")).toContainText(longDay());
    await expect(p.getByTestId("progress-badge-stage")).toContainText("Performed on stage");
    for (const other of ["Myra", "Kabir"]) await expect(p.locator("body")).not.toContainText(other);

    await expect(a.getByTestId("levels-badge-stage")).toBeEnabled();
    await a.getByTestId("levels-badge-stage").click();
    await expect.poll(() => kept(eAarav)).toBe("1/1/0");
    // 10 classes attended: worked out when the screen opens.
    for (let d = 5; d <= 10; d++) sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values ('${batchId}', '${eAarav}', '${sAarav}', '${addDays(TODAY, -d)}', 'present')`);
    await p.reload();
    await expect(p.getByTestId("progress-badge-stage")).toHaveCount(0);
    await expect(p.getByTestId("progress-attended-10")).toContainText("10 classes attended");
    await expect(p.getByTestId("progress-badges")).not.toContainText("25 classes");
  });

  test("S13b-7 · a reached level can be reworded, not removed; the parent sees the new words", async () => {
    const h = host.page;
    await openLevels(h);
    await h.getByTestId("levels-edit").click();
    await untilLive(h.getByTestId("levels-save"));
    await expect(h.getByTestId("levels-editor")).toContainText("Parents see the new words too.");
    const second = h.getByTestId("level-edit").nth(1);
    await expect(second.getByTestId("level-remove")).toHaveCount(0);
    await second.getByTestId("level-name").fill("Short dance");
    await h.getByTestId("levels-save").click();
    await expect(row(h, "Aarav").getByTestId("levels-now")).toHaveText("Short dance");
    await neha.page.goto(progressUrl(eAarav));
    await expect(neha.page.getByTestId("progress-level")).toContainText("Reached Short dance");
  });

  test("S13b-8 · Stop: level and badges gone for both at once; attendance and the class stay", { tag: "@critical" }, async () => {
    const p = neha.page;
    await p.goto(progressUrl(eAarav));
    await p.getByTestId("progress-stop").locator("summary").click();
    await p.getByTestId("progress-stop-yes").click();
    await expect(p.getByTestId("progress-said")).toHaveText("Stopped. The level and badges are deleted.");
    await expect(p.getByTestId("progress-box")).not.toBeChecked();
    expect(kept(eAarav)).toBe("0/0/0");
    expect(sql(`select count(*) from public.attendance where enrollment_id = '${eAarav}'`)).toBe("10");
    expect(sql(`select status from public.enrollment where id = '${eAarav}'`)).toBe("active");
    await openLevels(host.page);
    const [stopped, never] = await Promise.all([row(host.page, "Aarav").getByTestId("levels-now").innerText(), row(host.page, "Myra").getByTestId("levels-now").innerText()]);
    expect(stopped).toBe(never); // the host can't tell
  });

  test("S13b-9 · switched Off again: hidden, but the parent sees it is kept and can delete it from What you agreed to", { tag: "@critical" }, async () => {
    sql(`insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) values ('${eAarav}', '${neha.id}', 'child-3', 'en');
         insert into public.student_level select '${eAarav}', l.id, '${TODAY}' from public.batch_level l where l.batch_id = '${batchId}' and l.sort = 2;`);
    setSwitch("off");
    const p = neha.page;
    await p.goto(`/activities/${eAarav}`);
    await expect(p.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(p.getByTestId("progress-row")).toHaveCount(0);
    await p.goto(progressUrl(eAarav));
    await expect(p.getByTestId("progress-held")).toBeVisible();
    // "Level 2" when only the @critical tests run (S13b-7 renames it).
    for (const hidden of ["Short dance", "Level 2"]) await expect(p.locator("body")).not.toContainText(hidden);
    await p.goto("/profile/consents");
    const line = p.getByTestId("consent-progress");
    await expect(line).toContainText(`Aarav · ${CLASS}`);
    await expect(line).toContainText("version child-3");
    await line.locator("summary").click();
    await line.getByTestId("progress-stop-yes").click();
    await expect(p.getByTestId("consent-done")).toHaveText("Stopped. The level and badges are deleted.");
    await expect(p.getByTestId("consent-progress")).toHaveCount(0);
    expect(kept(eAarav)).toBe("0/0/0");
    setSwitch("on");
  });

  test("S13b-10 · the worst class fits 320 px: English, Hindi, Bigger text; no axe problems", async ({ browser, baseURL }, info) => {
    test.setTimeout(280_000);
    // 10 levels with 30-letter names, 25 students, one with no name at all.
    sql(`delete from public.batch_level where batch_id = '${batchId}';
         insert into public.batch_level (batch_id, sort, name, meaning) select '${batchId}', i, rpad('Bharatanatyam piece number ' || i, 30, 'x'), repeat('Dances a full piece with a group ', 3) from generate_series(1, 10) i;
         update public.batch set name = ${q(`Bharatanatyam and Kathak for beginners ${RUN}`)} where id = '${batchId}';
         update public.student set child_first_name = null, parent_name = null where business_id = '${businessId}' and child_first_name = 'Kabir';`);
    for (let i = 0; i < 22; i++) student(`Venkatanarasimharajuvaripeta${String.fromCharCode(97 + i)}`.slice(0, 30), null, `98${String(10000000 + i * 7)}`);
    sql(`insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) values ('${eAarav}', '${neha.id}', 'child-3', 'en') on conflict do nothing;
         insert into public.student_level select '${eAarav}', l.id, '${TODAY}' from public.batch_level l where l.batch_id = '${batchId}';
         insert into public.student_badge select '${eAarav}', b, '${TODAY}' from unnest('{stage,competition,project}'::text[]) b;`);
    // Two more classes: one with no list yet (the starting choices) and one with a list but no students.
    const more = (name: string) =>
      uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                values ('${businessId}', ${q(name)}, '{6}', '10:00', '11:00', '5-7', 10, 2000, 'monthly') returning id`));
    const [bare, noStudents] = [more(`Saturday morning ${RUN}`), more(`Sunday ${RUN}`)];
    sql(`insert into public.batch_level (batch_id, sort, name) values ('${noStudents}', 1, 'Level 1')`);
    const shot = async (p: Page, name: string) => {
      // Opening a student fades the levels in (220 ms): look at it once every animation has ended.
      await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((x) => x.finished.catch(() => null))));
      expect(await noHorizontalOverflow(p), name).toBe(true);
      await expectFits(p, info, name);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name.replace(/\W+/g, "-")}.png`, fullPage: true });
    };
    for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
      const [h, n, r] = await Promise.all([host, neha, ravi].map((who) => sameUser(browser, baseURL!, who, { width: 320, ...o })));
      await n!.page.goto(`/activities/${eAarav}`);
      await expect(n!.page.getByTestId("progress-row")).toBeVisible();
      await shot(n!.page, `${label} class`);
      await n!.page.goto(progressUrl(eAarav));
      await expect(n!.page.getByTestId("progress-level")).toHaveCount(10);
      await n!.page.getByTestId("progress-stop").locator("summary").click();
      await shot(n!.page, `${label} progress`);
      if (label === "en") expect((await new AxeBuilder({ page: n!.page }).analyze()).violations.map((v) => v.id)).toEqual([]);
      await n!.page.goto("/profile/consents");
      await shot(n!.page, `${label} agreed`);
      await r!.page.goto(progressUrl(eMyra));
      await expect(r!.page.getByTestId("progress-ask")).toBeVisible();
      await shot(r!.page, `${label} ask`);
      if (label === "en") expect((await new AxeBuilder({ page: r!.page }).analyze()).violations.map((v) => v.id)).toEqual([]);
      const hp = h!.page;
      await openLevels(hp);
      await expect(hp.getByTestId("levels-student")).toHaveCount(25);
      await row(hp, "Aarav").getByTestId("levels-open").click();
      await expect(hp.getByTestId("levels-pick").first()).toBeVisible();
      await shot(hp, `${label} levels`);
      if (label === "en") expect((await new AxeBuilder({ page: hp }).analyze()).violations.map((v) => v.id)).toEqual([]);
      await row(hp, "Myra").getByTestId("levels-open").click();
      await expect(hp.getByTestId("levels-ask-copy")).toBeVisible();
      await shot(hp, `${label} levels waiting`);
      await hp.goto(`${levelsUrl()}?edit=1`);
      await untilLive(hp.getByTestId("levels-save"));
      await shot(hp, `${label} levels edit`);
      await hp.goto(`/host/batches/${bare}/levels`);
      await expect(hp.getByTestId("levels-start-dance")).toBeVisible();
      await expect(hp.getByTestId(`levels-start-copy-${batchId}`)).toBeVisible();
      await shot(hp, `${label} levels start`);
      await hp.goto(`/host/batches/${noStudents}/levels`);
      await expect(hp.getByTestId("levels-empty")).toBeVisible();
      await shot(hp, `${label} levels no students`);
      await hp.goto(`/host/batches/${batchId}`);
      await expect(hp.getByTestId("levels-link")).toBeVisible();
      await shot(hp, `${label} students`);
      await hp.goto("/host/more/tools");
      await expect(hp.getByTestId("tool-levels_badges")).toBeVisible();
      await shot(hp, `${label} tools`);
      await Promise.all([h, n, r].map((x) => x!.context.close()));
    }
    if (process.env.SHOTS) {
      await admin.goto("/admin/pages");
      await settled(admin);
      await admin.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-admin.png` });
    }
  });
});
