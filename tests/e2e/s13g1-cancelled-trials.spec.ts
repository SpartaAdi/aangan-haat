import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { emailCode, hasLocalSupabase, noHorizontalOverflow, pushWindowPassed, randomMobile, returning, settled, signInWithMobile, untilLive, toChoices } from "./helpers";
import { addDays, crossedMidnightCheck, digits, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { openMessage, otherTime, pickDay, saveAlone, tellParents } from "./tell-helpers";
import { totp } from "./totp";

/**
 * S13g1 · a cancelled class with a free trial in it, the consent screen's flat sentence, and /admin/hosts
 * (docs/PHONE-TESTS.md 134 … 137). Every rule (24 h, 48 h, 3 and 14 days, Undo, "told once", who may call what) is
 * proven with a fixed clock in supabase/tests/database/s13g1_*.test.sql; this file taps through the screens. All five
 * launch switches stay Off. Needs the FAKE push sender, like s8-alerts.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });
test.afterEach(crossedMidnightCheck);

const RUN = tag();
const TODAY = istToday();
const TOMORROW = addDays(TODAY, 1);
const CLASS = `Kathak ${RUN}`;
const PAGE = `Priya's Kathak ${RUN}`;
const FLAT = "B2-1" + String(Math.floor(Math.random() * 90) + 10);
let host: Person;
let neha: Person;
let page = "";
let batch = "";

/** The fake sender's log (same path logic as src/lib/adapters/push/server.ts). */
const PUSH_LOG = process.env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
type Sent = { profile: string; body: string; tag: string; url: string; title: string };
const sentTo = (profile: string): Sent[] =>
  existsSync(PUSH_LOG)
    ? readFileSync(PUSH_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Sent).filter((s) => s.profile === profile)
    : [];
/** A signed-in person's own database call (null = signed out): the answer, or the error text. */
function as(uid: string | null, query: string): string {
  const claims = uid
    ? `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false);`
    : `set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);`;
  try {
    return sql(`${claims} ${query}`).split("\n").at(-1)!;
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}
// child_key as trial_request_create writes it: with any other key "the same child" would pass without the rule under test.
const trial = (who: Person, child: string, date: string, status: "requested" | "accepted") =>
  uuid(sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key, status)
            values ('${page}', '${batch}', '${date}', '16:30', '17:30', '${who.id}', '${child}', '5-7', md5('${who.id}:${page}:' || lower('${child}')), '${status}') returning id`));

test.describe("S13g1 · a cancelled class with a free trial in it", { tag: "@critical" }, () => {
  test("setup: a live class page with free trials, a parent with alerts on and an accepted trial tomorrow", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Priya", "Sharma", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = '${FLAT}', flat_status = 'verified' where id = '${host.id}'`);
    page = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at, offers_trial)
      values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Small groups, every week.', 'Every day', now(), 'live', now(), true) returning id`));
    batch = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
      values ('${page}', ${q(CLASS)}, '{1,2,3,4,5,6,7}', '16:30', '17:30', '5-7', 10, 98765, 'monthly') returning id`));
    sql(`insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('${neha.id}', 'alerts', true, 'v1', 'en')`);
    sql(`insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
         values ('${neha.id}', 'https://push.example/${RUN}', 'BPxxxxxxxxxxxxxxxxxxxxxxxxxx', 'authauthauth', ${q(new URL(baseURL!).origin)})`);
    trial(neha, "Riya", TOMORROW, "accepted");
  });

  test("134 · Undo inside the delay sends nothing; a new time sends one alert with it; the host sees one line", async () => {
    test.setTimeout(120_000);
    const p = host.page;
    // Cancel, then "Remove" straight away.
    await p.goto(`/host/message?kind=cancel&batch=${batch}`);
    await pickDay(p, TOMORROW);
    await saveAlone(p); // nobody has joined yet: the trial is said all the same
    await expect(p.getByTestId("msg-trials")).toHaveText("1 person has a free trial in this class. Aangan shows them the change. They can message you on WhatsApp.");
    // The delay runs from the tap; taking the cancel away in the database is as quick as her own tap on Remove.
    expect(as(host.id, `select public.batch_cancel_remove('${batch}', '${TOMORROW}') is not null`)).toBe("t");
    await pushWindowPassed(p);
    expect(sentTo(neha.id)).toHaveLength(0);
    // A new time.
    await p.goto(`/host/batches/${batch}/time`);
    await pickDay(p, TOMORROW);
    await otherTime(p, "18:00");
    await saveAlone(p); // nobody has joined yet: the trial is said all the same
    await expect(p.getByTestId("msg-trials")).toContainText("1 person has a free trial in this class.");
    await expect.poll(() => sentTo(neha.id).length, { timeout: 20_000 }).toBe(1);
    expect(sentTo(neha.id)[0]!.body).toMatch(new RegExp(`^New time for your trial · ${CLASS} · \\w{3}, \\d{1,2} \\w{3,4}, 6 PM$`));
  });

  test("134 · the host cancels: one alert without a child's name or flat; the parent's card, Updates; the host's Trials and Today", async () => {
    test.setTimeout(120_000);
    const p = host.page;
    const before = sentTo(neha.id).length;
    await p.goto(`/host/message?kind=cancel&batch=${batch}`);
    await pickDay(p, TOMORROW);
    await saveAlone(p); // nobody has joined yet: the trial is said all the same
    await expect(p.getByTestId("msg-trials")).toContainText("1 person has a free trial in this class.");
    await expect.poll(() => sentTo(neha.id).length, { timeout: 20_000 }).toBe(before + 1);
    await pushWindowPassed(p); // exactly one
    const alerts = sentTo(neha.id);
    expect(alerts).toHaveLength(before + 1);
    expect(alerts.at(-1)).toMatchObject({ title: "Aangan", url: "/activities" });
    expect(alerts.at(-1)!.body).toMatch(new RegExp(`^Your trial class is cancelled · ${CLASS} · `));
    for (const a of alerts) expect(JSON.stringify({ ...a, profile: "" })).not.toMatch(new RegExp(`Riya|Neha|Sharma|${FLAT}|${digits(host.mobile)}|${digits(neha.mobile)}`));

    await p.goto("/host/trials");
    await expect(p.getByRole("heading", { name: "Class cancelled" })).toBeVisible();
    await expect(p.getByTestId("trial-request")).toHaveCount(1);
    for (const id of ["trial-accept", "trial-decline", "trial-enrol", "trial-not-now"]) await expect(p.getByTestId(id)).toHaveCount(0);
    await p.goto("/host/today");
    await expect(p.getByTestId("tile-attendance")).toBeVisible();
    await expect(p.getByTestId("today-trials")).toHaveCount(0);

    const n = neha.page;
    await n.goto("/activities");
    const card = n.getByTestId("my-trial");
    await expect(card.getByTestId("my-trial-line")).toHaveText("The class that day is cancelled");
    await expect(card.getByTestId("my-trial-address")).toHaveCount(0);
    await expect(card.getByTestId("my-trial-again")).toHaveText("Ask for another day");
    expect(await n.content()).not.toContain(FLAT);
    await n.goto("/updates");
    await expect(n.getByTestId("trial-update")).toHaveAttribute("data-state", "off");
    await expect(n.getByTestId("trial-update-address")).toHaveCount(0);
    expect(await n.content()).not.toContain(FLAT);
  });

  test("135 · Ask for another day: the page's trial days open, and the same child's request goes through", async () => {
    const n = neha.page;
    await n.goto("/activities");
    await n.getByTestId("my-trial-again").click();
    await n.waitForURL((u) => u.pathname.startsWith("/p/"));
    await expect(n.getByTestId("trial-sheet")).toBeVisible();
    // The same child is already picked: nothing to type again.
    await expect(n.getByTestId("trial-saved-child").filter({ hasText: "Riya" })).toHaveAttribute("aria-pressed", "true");
    await n.getByTestId("trial-consent-box").check();
    await n.getByTestId("trial-request").click();
    await expect(n.getByTestId("trial-sent")).toBeVisible();
    expect(sql(`select string_agg(status || ':' || coalesce(child_first_name, '-') || ':' || (slot_date <> '${TOMORROW}'), ' ' order by created_at) from public.trial_request where requester_id = '${neha.id}'`))
      .toBe("cancelled:-:false requested:Riya:true");
    await n.goto("/activities");
    await expect(n.getByTestId("my-trial")).toHaveCount(2);
    await expect(n.getByTestId("my-trial-line").filter({ hasText: "This trial was cancelled" })).toHaveCount(1); // never "You cancelled"
    // A closed one has lost the child's name: no dangling "For".
    await expect(n.getByTestId("my-trial").filter({ hasText: "This trial was cancelled" })).not.toContainText("For");
  });

  test("a request she hasn't answered, class cancelled: no Accept or Decline; a guest or another host can't ask who has a trial", async () => {
    const day = sql(`select slot_date from public.trial_request where requester_id = '${neha.id}' and status = 'requested'`);
    expect(as(host.id, `select public.batch_cancel_set('${batch}', '${day}') ->> 'ok'`)).toBe("true");
    const p = host.page;
    await p.goto("/host/trials");
    await expect(p.getByRole("heading", { name: "Class cancelled" })).toBeVisible();
    await expect(p.getByTestId("trial-accept")).toHaveCount(0);
    const id = uuid(sql(`select id from public.trial_request where requester_id = '${neha.id}' and status = 'requested'`));
    expect(as(host.id, `select public.host_trial_decide('${id}', true) ->> 'problem'`)).toBe("gone");
    await neha.page.goto("/activities");
    await expect(neha.page.getByTestId("my-trial-again")).toHaveCount(1);
    for (const uid of [null, neha.id, host.id]) expect(as(uid, `select * from public.system_push_trial_changes('${host.id}')`)).toContain("permission denied");
    sql(`delete from public.batch_cancel where batch_id = '${batch}' and session_date = '${day}'`);
  });
});

test("134 · a holiday: the line shows once the days are saved, not before", async () => {
  const p = host.page;
  const day = addDays(TODAY, 5);
  trial(neha, "Kabir", day, "accepted");
  // R2b: with a student in the class the line stands on the screen after the tap, which has its own address.
  sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state) values ('${page}', '${randomMobile()}', 'Kavita', 'Esha', '5-7', 'host_only') returning id)
       insert into public.enrollment (batch_id, student_id, joined_on) select '${batch}', s.id, '${addDays(TODAY, -10)}' from s`);
  await openMessage(p, "hol");
  await expect(p.getByTestId("msg-trials")).toHaveCount(0);
  await p.getByTestId("msg-from").fill(day);
  await p.getByTestId("msg-to-date").fill(day);
  await expect(p.getByTestId("msg-trials")).toHaveCount(0);
  await tellParents(p);
  await expect(p.getByTestId("msg-trials")).toBeVisible();
  await expect(p.getByTestId("msg-trials")).toContainText("1 person has a free trial during this holiday.");
});

test("320 px, Hindi, Bigger text: Message, Trials, My classes, Updates", async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000);
  sql(`update public.trial_request set status = 'accepted' where requester_id = '${neha.id}' and status = 'requested'`);
  // R2b: the line stands on the screen after the one tap (the holiday saved in the test above).
  const cancelled = new URL(host.page.url()).pathname + new URL(host.page.url()).search;
  expect(cancelled).toContain("/host/message/sent?");
  for (const [locale, large] of [["en", false], ["hi", true]] as const) {
    for (const [who, url, id] of [
      [host, cancelled, "msg-trials"],
      [host, "/host/trials", "trial-request"],
      [neha, "/activities", "my-trial-again"],
      [neha, "/updates", "trial-update"],
    ] as const) {
      const v = await sameUser(browser, baseURL!, who, { width: 320, locale, large });
      await v.page.goto(url);
      await expect(v.page.getByTestId(id).first()).toBeVisible();
      await settled(v.page);
      expect(await noHorizontalOverflow(v.page)).toBe(true);
      await expectFits(v.page, info, `${id} ${locale}`);
      if (process.env.SHOTS) await v.page.screenshot({ path: `${process.env.SHOTS}/${id}-${locale}-${info.project.name}.png`, fullPage: true });
      await v.context.close();
    }
  }
});

test("136 · the consent screen says who sees a flat, in English and Hindi; the same version, nobody asked again", { tag: "@critical" }, async ({ browser, baseURL }, info) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 320, height: 740 } });
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/signin/phone");
  await signInWithMobile(p, randomMobile());
  await p.waitForURL("**/signin/name");
  await p.getByLabel("First name").fill("Asha");
  await p.getByLabel("Last name").fill("Menon");
  await toChoices(p); // F3 (A7): the choices are the second of two short screens
  await expect(p.getByText("Aangan never shows your flat number to neighbours or hosts, with one exception: if you're a host and accept a trial, the person who asked sees your flat.")).toBeVisible();
  await expect(p.getByText("Your flat number is never shown")).toHaveCount(0);
  await expectFits(p, info, "consent en");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/consent-en-${info.project.name}.png`, fullPage: true });
  await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }, { name: "aangan_text", value: "large", url: baseURL! }]);
  await p.reload();
  await settled(p);
  // F3 (A7): a reload starts at the first short screen again, unless the browser kept the name.
  if (await p.getByTestId("signup-step1").isVisible()) {
    await p.getByLabel("पहला नाम").fill("Asha");
    await toChoices(p);
  }
  await expect(p.getByText("Aangan आपका फ़्लैट नंबर पड़ोसियों या होस्ट को कभी नहीं दिखाता। बस एक बात: आप होस्ट हैं, तो ट्रायल मंज़ूर करने पर ट्रायल माँगने वाले को आपका फ़्लैट दिखता है।")).toBeVisible();
  await expectFits(p, info, "consent hi");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/consent-hi-${info.project.name}.png`, fullPage: true });
  await context.close();
  // Someone who already said yes to launch-1 isn't asked again.
  await neha.page.goto("/activities");
  await expect(neha.page.getByRole("heading", { level: 1, name: "My classes" })).toBeVisible();
  expect(new URL(neha.page.url()).pathname).toBe("/activities");
});

test("137 · /admin/hosts: flagged pages on top, facts only, one audit line per WhatsApp; nobody else gets it", { tag: "@critical" }, async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000);
  const boss = await fastSignIn(browser, baseURL!, "Aditya", "Singh");
  const a = boss.page;
  sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
  const address = `hosts-${boss.mobile}@example.com`;
  await a.goto("/admin");
  await a.getByLabel("Email").fill(address);
  await a.getByRole("button", { name: "Send a code to this email" }).click();
  await a.getByLabel("Code from the email").fill(await emailCode(address));
  await a.getByRole("button", { name: "Add this email" }).click();
  await a.getByRole("button", { name: "Show the QR code" }).click();
  const secret = (await a.locator("code").innerText()).trim();
  await a.getByLabel("6-digit code").fill(totp(secret));
  await a.getByRole("button", { name: "Confirm and open the console" }).click();
  await expect(a.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

  // A trial waiting 3 days on this page.
  sql(`update public.trial_request set status = 'cancelled', child_first_name = null where requester_id = '${neha.id}' and status in ('requested', 'accepted')`);
  const waiting = trial(neha, "Diya", addDays(TODAY, 6), "requested");
  sql(`update public.trial_request set created_at = now() - interval '3 days' where id = '${waiting}'`);
  await a.reload();
  await expect(a.getByText("Pages to call about")).toBeVisible();
  await a.goto("/admin/hosts");
  const row = a.getByTestId("admin-host-row").filter({ hasText: PAGE });
  await expect(row).toHaveAttribute("data-flags", "trial");
  await expect(row).toContainText("Trial waiting");
  await expect(row).toContainText("Class · B2");
  await expect(row).toContainText("Priya");
  await expect(row).toContainText("Oldest: 3 d ago");
  const flags = await a.getByTestId("admin-host-row").evaluateAll((els) => els.map((e) => (e.getAttribute("data-flags") ? 1 : 0)));
  expect(flags).toEqual([...flags].sort((x, y) => y - x)); // flagged on top
  // Names and the fee: this page's own row (other tests' hosts are on the list too). Flat and numbers: anywhere in the page's data.
  expect(await row.innerHTML()).not.toMatch(/Diya|Riya|Neha|Sharma|Gupta|98765/);
  expect(await a.content()).not.toMatch(new RegExp(`${FLAT}|${digits(host.mobile)}|${digits(neha.mobile)}`));

  await untilLive(row.getByRole("button", { name: "WhatsApp" }));
  const popup = a.waitForEvent("popup").catch(() => null);
  await row.getByRole("button", { name: "WhatsApp" }).click();
  await expect(row.getByTestId("wa-message")).toContainText(PAGE);
  await expect(row.getByTestId("wa-message")).toContainText("Priya");
  (await popup)?.close().catch(() => undefined);
  expect(sql(`select string_agg(action || '|' || reason, ',') from public.audit_log where target = 'host:${page}'`)).toBe("contact.phone_opened|host_help");

  for (const uid of [null, neha.id, host.id]) {
    expect(as(uid, "select public.admin_host_board()")).toMatch(/permission denied|admin only|not allowed|42501/i);
    expect(as(uid, `select * from public.admin_contact_phone('host', '${page}', 'host_help')`)).toMatch(/permission denied|admin only|not allowed|42501/i);
  }
  await neha.page.goto("/admin/hosts");
  await expect(neha.page.getByTestId("admin-host-row")).toHaveCount(0);

  const v = await sameUser(browser, baseURL!, boss, { width: 320, locale: "en", large: false });
  await v.page.goto("/admin/hosts");
  await expect(v.page.getByTestId("admin-host-row").first()).toBeVisible();
  expect(await noHorizontalOverflow(v.page)).toBe(true);
  await expectFits(v.page, info, "admin hosts 320");
  if (process.env.SHOTS) {
    await v.page.screenshot({ path: `${process.env.SHOTS}/admin-hosts-320-${info.project.name}.png` });
    await a.setViewportSize({ width: 1280, height: 800 });
    await a.reload();
    await a.screenshot({ path: `${process.env.SHOTS}/admin-hosts-${info.project.name}.png` });
    await a.goto("/admin");
    await a.screenshot({ path: `${process.env.SHOTS}/admin-home-${info.project.name}.png`, fullPage: true });
  }
  await v.context.close();
  await boss.context.close();
});
