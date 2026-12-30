import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, emailCode, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S13d2 · Competitions with certificates, and asking for the clubhouse (docs/PHONE-TESTS.md 138 … 143), against the LOCAL
 * Supabase. The clock rules (before the start, 7 days, 90 days) are proven with a fixed clock in
 * supabase/tests/database/s13d2_competitions.test.sql; here an event's date is moved instead. The admin switches are
 * app-wide and shared with s13d1-events.spec.ts, so both files take turns on the same lock; both Off at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });
test.afterEach(crossedMidnightCheck);

const RUN = tag();
const TODAY = istToday();
const SOON = addDays(TODAY, 7);
const YESTERDAY = addDays(TODAY, -1);
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const BOX_EN =
  "I'm this child's parent or guardian. I agree that Meena can see my child's first name for this competition, and record on Aangan that my child took part or came 1st, 2nd or 3rd. In the app, only Meena and I see this. I can take it back any time, and then it is deleted.";
const BOX_HI =
  "मैं इस बच्चे का/की माता-पिता या अभिभावक हूँ। मैं सहमत हूँ कि Meena इस कॉम्पिटिशन के लिए मेरे बच्चे का पहला नाम देख सकते हैं, और Aangan पर लिख सकते हैं कि मेरे बच्चे ने हिस्सा लिया या पहला, दूसरा या तीसरा स्थान पाया। ऐप में यह सिर्फ़ मुझे और Meena को दिखेगा। मैं कभी भी इसे वापस ले सकता/सकती हूँ, तब यह डिलीट हो जाएगा।";
let release: (() => void) | undefined;
let host: Person;
let other: Person; // another host
let neha: Person; // the parent
let tina: Person; // also going, no entry
let admin: Page;
let adminId = "";
let classPage = "";
let classCode = "";
let drawing = ""; // the competition most tests share

const setSwitch = (key: "events" | "competitions", v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key = '${key}'`);
const both = (v: "on" | "off") => (setSwitch("events", v), setSwitch("competitions", v));
const claims = (uid: string | null) => (uid ? `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false);` : `set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);`);
/** A person's own database call (null = signed out): the answer, or the error text. */
function as(uid: string | null, query: string): string {
  try {
    return sql(`${claims(uid)} ${query}`).split("\n").at(-1)!;
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}
/** The same in its own connection, without waiting: two of these really do run at once. */
const asAsync = (uid: string, query: string) =>
  new Promise<string>((resolve) => execFile("psql", [DB, "-XqAt", "-c", `${claims(uid)} ${query}`], (e, out, err) => resolve(e ? err : out.trim().split("\n").at(-1)!)));
const page = (owner: Person, name: string) =>
  uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
            values ('${owner.id}', 'class', 'dance', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak and craft for children.', 'Every day · evening', now(), 'live', now()) returning id`));
const add = (name: string, o: { day?: string; place?: "home" | "clubhouse"; business?: string } = {}) =>
  uuid(sql(`insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, price, competition)
            values ('${o.business ?? classPage}', ${q(name)}, 'event', '${o.day ?? SOON}', '${o.day ?? SOON}', '16:00', '18:00', '${o.place ?? "home"}', '5-7', 0, true) returning id`));
const answer = (event: string, who: Person, children: number, kind = "going") =>
  uuid(sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${event}', '${who.id}', '${kind}', ${kind === "going" ? 1 : 0}, ${children})
            on conflict (event_id, profile_id) do update set answer = excluded.answer, adults = excluded.adults, children = excluded.children returning id`));
const enter = (event: string, who: Person, child: string, result: string | null = null) =>
  uuid(sql(`insert into public.event_entry (rsvp_id, child_first_name, text_version, locale, result, result_on)
            select id, ${q(child)}, 'child-4', 'en', ${result ? `'${result}'` : "null"}, ${result ? "current_date" : "null"} from public.event_rsvp where event_id = '${event}' and profile_id = '${who.id}' returning id`));
const move = (event: string, day: string) => sql(`update public.event set start_date = '${day}', end_date = '${day}' where id = '${event}'`);
const entries = (event: string) => sql(`select coalesce(string_agg(x.child_first_name || ':' || coalesce(x.result, '-'), ' ' order by x.child_first_name), 'none') from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = '${event}'`);
const notHere = async (p: Page, url: string) => {
  await p.goto(url);
  await expect(p.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
};
const boxOff = (p: Page) => p.getByTestId("entry-box").evaluate((el) => el.removeAttribute("required"));

test.describe("S13d2 · Competitions and the clubhouse", () => {
  test.beforeAll(async () => {
    test.setTimeout(1_500_000);
    release = await holdLock("s13d1-events", { waitMs: 1_450_000, staleMs: 850_000 });
    both("off");
  });
  test.afterAll(() => {
    if (!release) return;
    both("off");
    release();
  });

  test("setup: hosts, parents and an admin", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    other = await fastSignIn(browser, baseURL!, "Rekha", "Nair", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    tina = await fastSignIn(browser, baseURL!, "Tina", "Rozario");
    const boss = await fastSignIn(browser, baseURL!, "Aditya", "Test");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-1902', flat_status = 'verified' where id in ('${host.id}', '${other.id}')`);
    sql(`update public.profile set tower_id = (select id from public.tower where code = 'A4'), flat_no = 'A4-1707' where id in ('${neha.id}', '${tina.id}')`);
    classPage = page(host, `Meena Kathak ${RUN}`);
    classCode = sql(`select page_code from public.business where id = '${classPage}'`);
    page(other, `Rekha dance ${RUN}`);
    sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'events', true), ('${other.id}', 'events', true) on conflict (profile_id, tool) do update set enabled = true`);
    drawing = add(`Drawing ${RUN}`);

    admin = boss.page;
    adminId = boss.id;
    sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
    const address = `comp-${boss.mobile}@example.com`;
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

  test("S13d2-1 · 143: every switch Off: More → Ask for the clubhouse; nothing typed is sent, saved or in the address", { tag: "@critical" }, async () => {
    const h = host.page;
    both("off");
    await h.goto("/host/more");
    await expect(h.getByTestId("more-events")).toHaveCount(0);
    await h.getByTestId("more-clubhouse").click();
    await h.waitForURL((u) => u.pathname === "/host/events/clubhouse");
    await untilLive(h.getByTestId("ask-copy"));
    const sent: string[] = [];
    h.on("request", (r) => {
      if (/onlyonthisphone/i.test(`${r.url()} ${r.postData() ?? ""}`)) sent.push(r.url());
    });
    await expect(h.getByTestId("ask-text")).toHaveValue(/For: ___\nDate: ___\nTime: ___\nPeople: about ___\nFlat: ___/);
    await h.getByTestId("ask-what").fill("Onlyonthisphone annual day");
    await h.getByTestId("ask-date").fill("2027-01-09");
    await h.getByTestId("ask-from").fill("16:00");
    await h.getByTestId("ask-until").fill("18:30");
    await h.getByTestId("ask-people").fill("60 people");
    const text = h.getByTestId("ask-text");
    await expect(text).toHaveValue("Hello! I'd like to ask for the clubhouse.\nFor: Onlyonthisphone annual day\nDate: Sat, 9 Jan\nTime: 4–6:30 PM\nPeople: about 60\nFlat: ___\nPlease tell me if it's free. Thank you!\nMeena");
    await expect(h.getByTestId("ask-blanks")).toBeVisible();
    await expect(h.getByTestId("ask-rule")).toHaveText("This is a request, not a booking. Wait for the society's yes.");
    // Her own flat, then one more change: her words stay.
    await text.fill((await text.inputValue()).replace("Flat: ___", "Flat: onlyonthisphone"));
    await expect(h.getByTestId("ask-blanks")).toHaveCount(0);
    await h.getByTestId("ask-people").fill("80");
    await expect(text).toHaveValue(/about 80\nFlat: onlyonthisphone/);
    // Hindi, and no phone number in the link: WhatsApp asks which chat.
    await h.getByTestId("ask-hi").click();
    await expect(text).toHaveValue(/नमस्ते! मुझे क्लबहाउस चाहिए।\nकिसलिए: Onlyonthisphone annual day\nतारीख़: /);
    await expect(text).toHaveValue(/लोग: लगभग 80\nFlat: onlyonthisphone/);
    expect(await h.getByTestId("ask-wa").getAttribute("href")).toBe(`https://wa.me/?text=${encodeURIComponent(await text.inputValue())}`);
    expect(new URL(h.url()).search).toBe("");
    await h.reload();
    await expect(h.getByTestId("ask-what")).toHaveValue("");
    expect(sent).toEqual([]);
    // Not for a neighbour without a page, nor signed out.
    await neha.page.goto("/host/events/clubhouse");
    await neha.page.waitForURL((u) => u.pathname === "/profile"); // by way of /host/more: wait for the last stop
  });

  test("S13d2-2 · the clubhouse from her own upcoming event: filled in, with real counts only", async () => {
    const h = host.page;
    both("on");
    const e = add(`Annual day ${RUN}`, { place: "clubhouse" });
    sql(`update public.event set seats = 40 where id = '${e}'`);
    await h.goto(`/host/events/${e}`);
    await h.getByTestId("event-clubhouse").click();
    await h.waitForURL((u) => u.pathname === "/host/events/clubhouse");
    await expect(h.getByTestId("ask-what")).toHaveValue(`Annual day ${RUN}`);
    await expect(h.getByTestId("ask-date")).toHaveValue(SOON);
    await expect(h.getByTestId("ask-people")).toHaveValue("40");
    await expect(h.getByTestId("ask-text")).not.toHaveValue(/said they're coming|interested/); // nobody yet: no line
    answer(e, neha, 1);
    answer(e, tina, 0, "interested");
    await h.reload();
    await expect(h.getByTestId("ask-text")).toHaveValue(/\n2 people have said they're coming, 1 is interested\.\n/);
    // Another host's event, or one at home: only the empty form, no counts.
    await other.page.goto(`/host/events/clubhouse?event=${e}`);
    await expect(other.page.getByTestId("ask-what")).toHaveValue("");
    await h.goto(`/host/events/${drawing}`);
    await expect(h.getByTestId("event-edit")).toBeVisible();
    await expect(h.getByTestId("event-clubhouse")).toHaveCount(0);
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-3 · either switch Off: no tick, no entry, no result, no certificate, also straight from the database", { tag: "@critical" }, async () => {
    const e = add(`Hidden ${RUN}`, { day: YESTERDAY });
    answer(e, neha, 1);
    const entry = enter(e, neha, "Aarav", "first");
    const soon = add(`Hidden soon ${RUN}`);
    answer(soon, neha, 1);
    for (const [events, competitions] of [["on", "off"], ["off", "on"], ["off", "off"]] as const) {
      setSwitch("events", events);
      setSwitch("competitions", competitions);
      const label = `events ${events}, competitions ${competitions}`;
      await notHere(neha.page, `/event/certificate/${entry}`);
      expect(as(neha.id, `select coalesce(public.event_certificate('${entry}')::text, 'nothing')`), label).toBe("nothing");
      expect(as(neha.id, `select public.event_entry_add('${soon}', 'Diya', 'child-4', 'en') ->> 'problem'`), label).toBe("gone");
      expect(as(host.id, `select public.host_event_results('${e}', '{"${entry}":"second"}')`), label).toMatch(/off|not/i);
      expect(entries(e), label).toBe("Aarav:first");
      for (const who of [null, neha.id, host.id]) expect(as(who, `select coalesce(public.event_info('${soon}')::text, 'nothing')`), label).not.toMatch(/competition|entries|enter_until|can_enter/);
      expect(as(host.id, `select coalesce(public.host_event('${e}')::text, 'nothing')`), label).not.toMatch(/competition|entries|Aarav/);
      // Take back still works from here.
      await neha.page.goto("/profile/consents");
      await expect(neha.page.getByTestId("consent-entry")).toContainText("Aarav");
      await expect(neha.page.getByTestId("consent-certificate")).toHaveCount(0);
    }
    setSwitch("events", "on");
    setSwitch("competitions", "off");
    // A normal event on every screen: no word, no tick, no section.
    for (const [p, url, ready] of [[neha.page, `/event/${soon}`, "going-now"], [host.page, `/host/events/${soon}`, "event-counts"], [host.page, `/host/events/new?p=${classPage}`, "event-form"], [host.page, `/host/events/${soon}/edit`, "event-form"], [neha.page, `/p/${classCode}`, "coming-up"]] as const) {
      await p.goto(url);
      await expect(p.getByTestId(ready)).toBeVisible();
      await expect(p.locator("main"), url).not.toContainText(/competition|certificate/i);
      for (const id of ["entry", "comp", "event-results"]) await expect(p.getByTestId(id), url).toHaveCount(0);
    }
    await host.page.goto(`/host/events/${e}/results`);
    await host.page.waitForURL((u) => u.pathname === `/host/events/${e}`);
    // Saving the form while Off never changes what it is.
    await host.page.goto(`/host/events/${soon}/edit`);
    await host.page.locator("#about").fill("Bring your own colours.");
    await host.page.getByTestId("event-save").click();
    await expect(host.page.getByTestId("event-note")).toBeVisible();
    expect(sql(`select competition from public.event where id = '${soon}'`)).toBe("t");
    // Fewer children than entries: still refused while Off, in words that point to where to take it back.
    enter(soon, neha, "Aarav");
    await neha.page.goto(`/event/${soon}`);
    await neha.page.getByTestId("change-people").locator("summary").click();
    await neha.page.getByTestId("children").selectOption("0");
    await neha.page.getByTestId("going").click();
    await expect(neha.page.getByTestId("event-problem")).toHaveText("First take back your child's entry, in What you agreed to.");
    both("off");
    await neha.page.goto("/profile/consents");
    const row = neha.page.getByTestId("consent-entry").filter({ hasText: `Hidden ${RUN}` });
    await expect(row).toContainText("child-4");
    await row.getByTestId("take-back-entry").locator("summary").click();
    await row.getByTestId("take-back-entry-yes").click();
    await expect(neha.page.getByTestId("consent-done")).toHaveText("Taken back. The name and any result are deleted.");
    expect(entries(e)).toBe("none");
    sql(`delete from public.event where id in ('${e}', '${soon}')`);
  });

  test("S13d2-4 · admin: Competitions beside Events, in words, in the audit log; it waits for Events", { tag: "@critical" }, async () => {
    both("off");
    await admin.goto("/admin/pages");
    await expect(admin.getByTestId("switch-competitions")).toContainText("Competitions are Off");
    await untilLive(admin.getByTestId("turn-competitions"));
    await admin.getByTestId("turn-competitions").click();
    await expect(admin.getByTestId("switch-competitions")).toContainText("nothing shows until Events are On too");
    expect(sql(`select value from private.app_setting where key = 'competitions'`)).toBe("on");
    expect(Number(sql(`select count(*) from public.audit_log where action = 'settings.competitions' and actor_id = '${adminId}'`))).toBeGreaterThanOrEqual(1);
    setSwitch("events", "on");
    await admin.reload();
    await expect(admin.getByTestId("switch-competitions")).toContainText("Competitions are On: a host can mark");
  });

  test("S13d2-5 · 138: the tick shows for a children's Event only; the page says Competition and no count", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const h = host.page;
    both("on");
    await h.goto(`/host/events/new?p=${classPage}`);
    await expect(h.getByTestId("comp")).toBeHidden();
    await h.getByTestId("who-kids").check();
    await expect(h.getByTestId("comp")).toBeVisible();
    await expect(h.getByTestId("comp")).toContainText("Parents can enter their child. You record who took part and who came 1st, 2nd or 3rd.");
    await expect(h.getByTestId("comp-tick")).not.toBeChecked();
    for (const kind of ["workshop", "camp"]) {
      await h.getByTestId(`kind-${kind}`).check();
      await expect(h.getByTestId("comp")).toBeHidden();
    }
    await h.getByTestId("kind-event").check();
    await h.getByTestId("comp-tick").check();
    await h.locator("#name").fill(`Singing ${RUN}`);
    await h.locator("#start_date").fill(SOON);
    await h.locator("#start_time").fill("10:00");
    await h.locator("#end_time").fill("15:00"); // 5 hours: refused, and the tick is still there
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("food-error")).toHaveText("With children, at most 4 hours a day.");
    await expect(h.getByTestId("comp-tick")).toBeChecked();
    await h.locator("#end_time").fill("12:00");
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("event-note")).toHaveText("Saved. It's on your page.");
    const e = uuid(sql(`select id from public.event where name = 'Singing ${RUN}' and competition`));
    answer(e, neha, 2);
    enter(e, neha, "Aarav", null);
    enter(e, neha, "Diya", null);
    const out = await browser.newContext();
    await returning(out, baseURL!);
    const guest = await out.newPage();
    await guest.goto(new URL(`/event/${e}`, baseURL).toString());
    await expect(guest.locator("header").first()).toContainText("Competition");
    await expect(guest.getByTestId("entry")).toHaveCount(0);
    await guest.goto(new URL(`/p/${classCode}`, baseURL).toString());
    await expect(guest.getByTestId("coming-up-event").filter({ hasText: "Singing" })).toContainText("Competition");
    await settled(guest);
    for (const url of [`/event/${e}`, `/p/${classCode}`]) {
      const html = await (await guest.request.get(new URL(url, baseURL).toString())).text();
      for (const secret of ["Aarav", "Diya", "Neha", "B2-1902"]) expect(html, `${url} ${secret}`).not.toContain(secret);
    }
    await out.close();
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-6 · 139: no name without the ticked box; the exact words in both languages; then Not recorded yet", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const p = neha.page;
    both("on");
    sql(`delete from public.event_rsvp where event_id = '${drawing}'`);
    await p.goto(`/event/${drawing}`);
    await expect(p.getByTestId("going-notice")).toHaveText("The host will see your first name, tower, number of people and mobile number.");
    await p.getByTestId("children").selectOption("1");
    await p.getByTestId("going").click();
    await expect(p.getByTestId("entry")).toContainText("Enter your child");
    await expect(p.getByTestId("entry-words")).toHaveText(BOX_EN);
    await expect(p.getByTestId("entry-box")).not.toBeChecked();
    // Nothing else is asked: a first name and the box.
    await expect(p.getByTestId("entry-form").locator("input:not([type=hidden]), select, textarea")).toHaveCount(2);
    await p.getByTestId("entry-name").fill("Aarav");
    await p.getByTestId("entry-save").click(); // the phone itself stops it
    await expect(p.getByTestId("entry-form")).toBeVisible();
    expect(entries(drawing)).toBe("none");
    await boxOff(p); // an old phone that doesn't: the server refuses
    await p.getByTestId("entry-save").click();
    await expect(p.getByTestId("entry-problem")).toHaveText("Please tick the box to enter your child.");
    expect(p.url()).not.toContain("Aarav");
    expect(entries(drawing)).toBe("none");
    for (const bad of ["null", "'child-3'", "'child-2'", "'launch-1'"]) expect(as(neha.id, `select public.event_entry_add('${drawing}', 'Aarav', ${bad}, 'en') ->> 'problem'`)).toBe("consent");
    const consents = () => sql(`select count(*) from public.consent where profile_id = '${neha.id}'`);
    const before = consents();
    await p.getByTestId("entry-name").fill("Aarav");
    await p.getByTestId("entry-box").check();
    await p.getByTestId("entry-save").click();
    await expect(p.getByTestId("entry-said")).toHaveText("Entered. Meena can see the first name.");
    await expect(p.getByTestId("entry-row")).toContainText("Aarav");
    await expect(p.getByTestId("entry-result")).toHaveText("Not recorded yet");
    expect(p.url()).not.toContain("Aarav");
    await expect(p.getByTestId("entry-form")).toHaveCount(0); // one child coming, one entered
    expect(sql(`select x.text_version || ' ' || x.locale from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = '${drawing}'`)).toBe("child-4 en");
    expect(consents()).toBe(before); // no older yes is reused or changed
    // Hindi: the same box in Hindi, and the yes is saved as read in Hindi.
    sql(`delete from public.event_entry where child_first_name = 'Aarav'`);
    const { context, page: hiPage } = await sameUser(browser, baseURL!, neha, { width: 390, locale: "hi", large: false });
    await hiPage.goto(`/event/${drawing}`);
    await expect(hiPage.getByTestId("entry-words")).toHaveText(BOX_HI);
    await hiPage.getByTestId("entry-name").fill("आरव");
    await hiPage.getByTestId("entry-box").check();
    await hiPage.getByTestId("entry-save").click();
    await expect(hiPage.getByTestId("entry-result")).toHaveText("अभी नहीं लिखा गया");
    expect(sql(`select x.locale from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = '${drawing}'`)).toBe("hi");
    await context.close();
  });

  test("S13d2-7 · never more entries than children, also with two taps at once; the host can't enter anyone", { tag: "@critical" }, async () => {
    both("on");
    for (let i = 0; i < 8; i++) {
      const e = add(`Race ${RUN} ${i}`);
      answer(e, neha, 1);
      const r = await Promise.all(["Aarav", "Diya"].map((c) => asAsync(neha.id, `select public.event_entry_add('${e}', '${c}', 'child-4', 'en')`)));
      expect(r.filter((x) => JSON.parse(x).ok === true), r.join(" | ")).toHaveLength(1);
      // Entering and lowering the number at the same moment: never an entry above the children coming.
      const f = add(`Race two ${RUN} ${i}`);
      answer(f, neha, 1);
      await Promise.all([asAsync(neha.id, `select public.event_entry_add('${f}', 'Aarav', 'child-4', 'en')`), asAsync(neha.id, `select public.event_rsvp_set('${f}', 'going', 1, 0)`)]);
      // Entering and cancelling: no entry without a Going behind it.
      const g = add(`Race three ${RUN} ${i}`);
      answer(g, neha, 1);
      await Promise.all([asAsync(neha.id, `select public.event_entry_add('${g}', 'Aarav', 'child-4', 'en')`), asAsync(neha.id, `select public.event_rsvp_cancel('${g}')`)]);
      expect(entries(g)).toBe("none");
      for (const id of [e, f]) expect(sql(`select bool_and((select count(*) from public.event_entry x where x.rsvp_id = r.id) <= r.children) from public.event_rsvp r where r.event_id = '${id}'`)).toBe("t");
      sql(`delete from public.event where id in ('${e}', '${f}', '${g}')`);
    }
    // On the phone: lowering below the entries, and the host on her own event.
    const e = add(`Two children ${RUN}`);
    answer(e, neha, 2);
    enter(e, neha, "Aarav");
    enter(e, neha, "Diya");
    await neha.page.goto(`/event/${e}`);
    await neha.page.getByTestId("change-people").locator("summary").click();
    await neha.page.getByTestId("children").selectOption("1");
    await neha.page.getByTestId("going").click();
    await expect(neha.page.getByTestId("event-problem")).toHaveText("Take back an entry first. 2 children are entered.");
    expect(as(host.id, `select public.event_rsvp_set('${e}', 'going', 1, 1) ->> 'problem'`)).toBe("own");
    expect(as(host.id, `select public.event_entry_add('${e}', 'Kavya', 'child-4', 'en') ->> 'problem'`)).toBe("not_going");
    await host.page.goto(`/event/${e}`);
    await expect(host.page.getByTestId("event-manage")).toBeVisible();
    await expect(host.page.getByTestId("entry")).toHaveCount(0);
    expect(entries(e)).toBe("Aarav:- Diya:-");
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-8 · a child is entered: the tick and the kind stay; a result is saved: the start stays", async () => {
    both("on");
    const h = host.page;
    const e = add(`Locked ${RUN}`, { day: YESTERDAY });
    answer(e, neha, 1);
    const entry = enter(e, neha, "Aarav");
    const save = (over: string) => as(host.id, `select public.host_event_save('${classPage}', '${e}', '{"name":"Locked","kind":"event","start_date":"${SOON}","start_time":"16:00","end_time":"18:00","place":"home","age_band":"5-7","competition":"true"}'::jsonb || '${over}'::jsonb) ->> 'problem'`);
    move(e, SOON);
    expect(save('{"kind":"workshop","competition":"false"}')).toBe("entered");
    expect(save('{"competition":"false"}')).toBe("entered");
    await h.goto(`/host/events/${e}/edit`);
    await expect(h.getByTestId("comp-locked")).toHaveText("A child is entered, so it stays an Event and a competition.");
    await expect(h.getByTestId("comp-tick")).toBeDisabled();
    await expect(h.getByTestId("kind-workshop")).toBeDisabled();
    await expect(h.getByTestId("who-adults")).toBeDisabled();
    await h.locator("#about").fill("Bring colours.");
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("event-note")).toHaveText("Saved. It's on your page.");
    expect(sql(`select competition from public.event where id = '${e}'`)).toBe("t");
    sql(`update public.event_entry set result = 'part', result_on = current_date where id = '${entry}'`);
    expect(save(`{"start_date":"${addDays(SOON, 1)}"}`)).toBe("scored");
    await h.goto(`/host/events/${e}/edit`);
    await expect(h.getByTestId("scored-hint")).toHaveText("A result is saved, so the date and start time stay.");
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-9 · 140: results after the start: first name, parent and tower, no flat; one Save; the message names no place", { tag: "@critical" }, async () => {
    const h = host.page;
    both("on");
    const e = add(`Quiz ${RUN}`);
    answer(e, neha, 2);
    const aarav = enter(e, neha, "Aarav");
    const diya = enter(e, neha, "Diya");
    answer(e, tina, 2);
    const zoya = enter(e, tina, "Zoya");
    // Before the start: the names, but no way to record.
    expect(as(host.id, `select public.host_event_results('${e}', '{"${aarav}":"first"}') ->> 'problem'`)).toBe("early");
    await h.goto(`/host/events/${e}`);
    await expect(h.getByTestId("goer-entries").first()).toHaveText("Entered: Aarav, Diya");
    await expect(h.getByTestId("event-results")).toHaveCount(0);
    await h.goto(`/host/events/${e}/results`);
    await h.waitForURL((u) => u.pathname === `/host/events/${e}`);
    move(e, YESTERDAY);
    await h.goto(`/host/events/${e}`);
    await h.getByTestId("event-results").click();
    await h.waitForURL((u) => u.pathname.endsWith("/results"));
    await expect(h.getByTestId("result-row")).toHaveCount(3);
    const row = (child: string) => h.getByTestId("result-row").filter({ hasText: child });
    await expect(row("Aarav")).toContainText("Neha · Tower A4");
    await expect(h.getByTestId("results-missing")).toContainText("1 more child was coming, not entered.");
    await expect(h.getByTestId("ask-family")).toHaveCount(1);
    await expect(h.getByTestId("ask-family")).toContainText("Tina");
    await untilLive(h.getByTestId("results-everyone"));
    await row("Aarav").getByTestId("result-pick").selectOption({ label: "1st place" });
    await row("Zoya").getByTestId("result-pick").selectOption({ label: "1st place" }); // a shared place
    await h.getByTestId("results-everyone").click();
    await expect(row("Aarav").getByTestId("result-pick")).toHaveValue("first");
    await expect(row("Diya").getByTestId("result-pick")).toHaveValue("part");
    expect(entries(e)).toBe("Aarav:- Diya:- Zoya:-"); // still her Save to tap
    // Tina's child is taken back meanwhile: the rest is saved, and it never says who.
    expect(as(tina.id, `select public.event_entry_remove('${zoya}')`)).toBe("t");
    await h.getByTestId("results-save").click();
    await expect(h.getByTestId("results-said")).toHaveText("Saved. The list has changed, so check it again.");
    expect(entries(e)).toBe("Aarav:first Diya:part");
    await expect(h.locator("main")).not.toContainText("Zoya");
    // She corrects a place; the parent sees the latest.
    await row("Aarav").getByTestId("result-pick").selectOption({ label: "2nd place" });
    await h.getByTestId("results-save").click();
    await expect(h.getByTestId("results-said")).toHaveText("Saved.");
    expect(as(neha.id, `select public.event_certificate('${aarav}') ->> 'result'`)).toBe("second");
    // One message for the family, one line per child, no place in it.
    await expect(h.getByTestId("tell-family")).toHaveCount(1);
    const href = (await h.getByTestId("tell-wa").getAttribute("href"))!;
    const text = decodeURIComponent(href.split("?text=")[1]!);
    const origin = new URL(h.url()).origin;
    expect(href).toContain(`wa.me/91${neha.mobile}`);
    expect(text).toBe(`Aarav's certificate for Quiz ${RUN} is ready: ${origin}/event/certificate/${aarav}\nDiya's certificate for Quiz ${RUN} is ready: ${origin}/event/certificate/${diya}`);
    const html = await (await h.request.get(`/host/events/${e}/results`)).text();
    for (const secret of ["Gupta", "A4-1707", "B2-1902", "Rozario"]) expect(html, secret).not.toContain(secret);
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-10 · 141: the certificate: only its fields, English and Hindi, saves as a picture with no name in it", { tag: "@critical" }, async ({ browser, baseURL }) => {
    both("on");
    const e = add(`Spelling bee ${RUN}`, { day: YESTERDAY });
    answer(e, neha, 1);
    const entry = enter(e, neha, "Aarav", "first");
    const p = neha.page;
    await p.goto(`/event/${e}`);
    await expect(p.getByTestId("entry-result")).toHaveText("1st place");
    await p.getByTestId("entry-certificate").click();
    await p.waitForURL((u) => u.pathname === `/event/certificate/${entry}`);
    const date = (lang: string) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${YESTERDAY}T00:00:00Z`));
    await expect(p.getByTestId("certificate").locator("p, h1")).toHaveText(["Certificate", "Aarav", "1st place in", `Spelling bee ${RUN}`, date("en-IN"), `Recorded by Meena, Meena Kathak ${RUN}`, "Tulip Violet"]);
    const words = await p.locator("main").innerText();
    expect(words).not.toMatch(/certified|verified|official|winner|tower|Gupta|Iyer/i);
    expect(words).not.toMatch(/\b[AB]\d{1,2}\b/); // no tower, no flat
    await expect(p.getByTestId("certificate-kept")).toHaveText("Kept for 90 days after the event. Save it if you want to keep it.");
    const saves = async (pg: Page) => {
      const save = pg.getByTestId("certificate-save");
      await expect(save).toBeEnabled();
      await expect(save).toHaveAttribute("data-fits", "true");
      // Where the phone can share a file: its share sheet gets the picture.
      await pg.evaluate(() => {
        const w = window as unknown as { shared: string[] };
        w.shared = [];
        Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
        Object.defineProperty(navigator, "share", { value: async (d: ShareData) => void w.shared.push(`${d.files![0]!.name} ${d.files![0]!.type} ${d.title}`), configurable: true });
      });
      await save.click();
      await expect.poll(() => pg.evaluate(() => (window as unknown as { shared: string[] }).shared.length)).toBe(1);
      expect(await pg.evaluate(() => (window as unknown as { shared: string[] }).shared[0])).toMatch(/^aangan-certificate\.jpg image\/jpeg (Certificate|सर्टिफ़िकेट)$/);
      // Where it can't: a download.
      await pg.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }));
      const [download] = await Promise.all([pg.waitForEvent("download"), save.click()]);
      expect(download.suggestedFilename()).toBe("aangan-certificate.jpg");
      const file = readFileSync(await download.path());
      expect([file[0], file[1], file[2]]).toEqual([0xff, 0xd8, 0xff]);
      expect(file.length).toBeGreaterThan(20_000);
      if (process.env.SHOTS) await download.saveAs(`${process.env.SHOTS}/certificate-${test.info().project.name.replace(/\W+/g, "-")}-${await pg.evaluate(() => document.documentElement.lang)}.jpg`);
    };
    await saves(p);
    const hi = await sameUser(browser, baseURL!, neha, { width: 390, locale: "hi", large: false });
    await hi.page.goto(`/event/certificate/${entry}`);
    await expect(hi.page.getByTestId("certificate").locator("p, h1")).toHaveText(["सर्टिफ़िकेट", "Aarav", `Spelling bee ${RUN}`, "पहला स्थान", date("hi-IN"), `Meena, Meena Kathak ${RUN} ने रिकॉर्ड किया`, /./]);
    await saves(hi.page);
    await hi.context.close();
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-11 · only that parent and that host: another goer, another host, the admin and a guest get nothing", { tag: "@critical" }, async ({ browser, baseURL }) => {
    both("on");
    const e = add(`Private ${RUN}`, { day: YESTERDAY });
    answer(e, neha, 1);
    answer(e, tina, 1);
    const entry = enter(e, neha, "Aarav", "third");
    for (const who of [tina.page, other.page, host.page, admin]) await notHere(who, `/event/certificate/${entry}`);
    for (const uid of [tina.id, other.id, host.id, adminId]) {
      expect(as(uid, `select coalesce(public.event_certificate('${entry}')::text, 'nothing')`)).toBe("nothing");
      expect(as(uid, `select count(*) from public.event_entry`)).toContain("permission denied");
    }
    for (const uid of [tina.id, other.id, adminId]) {
      for (const call of [`public.event_info('${e}')::text`, `public.host_event('${e}')::text`, "public.my_consents()::text", "public.my_data_export()::text", "public.my_events()::text"]) expect(as(uid, `select coalesce(${call}, 'nothing')`), call).not.toMatch(/Aarav|third/);
      expect(as(uid, `select public.host_event_results('${e}', '{"${entry}":"first"}')`)).toMatch(/not yours|permission|off/);
    }
    expect(as(tina.id, `select public.event_entry_remove('${entry}')`)).toBe("t"); // the same answer for everyone …
    expect(entries(e)).toBe("Aarav:third"); // … and nothing happened
    for (const call of [`public.event_certificate('${entry}')`, `public.event_entry_add('${e}', 'Kabir', 'child-4', 'en')`, `public.event_entry_remove('${entry}')`, `public.host_event_results('${e}', '{}')`]) expect(as(null, `select ${call}`)).toContain("permission denied");
    expect(as(host.id, `select public.host_event('${e}')::text`)).toContain("Aarav");
    await admin.goto("/admin/pages");
    await expect(admin.getByTestId("admin-events")).toBeVisible();
    await expect(admin.locator("main")).not.toContainText("Aarav");
    // Signed out: sign in first, then back to it. The address never says whether it exists.
    const out = await browser.newContext();
    await returning(out, baseURL!);
    const guest = await out.newPage();
    await guest.goto(new URL(`/event/certificate/${entry}`, baseURL).toString());
    await guest.waitForURL((u) => u.pathname === "/signin");
    expect(new URL(guest.url()).searchParams.get("next") ?? `/event/certificate/${entry}`).toBe(`/event/certificate/${entry}`);
    await out.close();
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-12 · 142: Take back, cancel Going, Interested, the host cancelling and either account's deletion", { tag: "@critical" }, async ({ browser, baseURL }) => {
    both("on");
    const p = neha.page;
    const e = add(`Goodbye ${RUN}`, { day: YESTERDAY });
    answer(e, neha, 1);
    const first = enter(e, neha, "Aarav", "first");
    // From What you agreed to, after the event.
    await p.goto("/profile/consents");
    const row = p.getByTestId("consent-entry").filter({ hasText: `Goodbye ${RUN}` });
    await expect(row.getByTestId("consent-certificate")).toBeVisible();
    await row.getByTestId("take-back-entry").locator("summary").click();
    await expect(row).toContainText("Take back Aarav's entry?");
    await row.getByTestId("take-back-entry-yes").click();
    await expect(p.getByTestId("consent-done")).toBeVisible();
    await notHere(p, `/event/certificate/${first}`);
    await host.page.goto(`/host/events/${e}/results`);
    await expect(host.page.getByTestId("results")).toContainText("No child is entered yet.");
    await expect(host.page.locator("main")).not.toContainText("Aarav");
    // From the event, on a paused page.
    enter(e, neha, "Diya");
    sql(`update public.business set status = 'paused', status_reason = 'other' where id = '${classPage}'`);
    await p.goto(`/event/${e}`);
    await expect(p.getByTestId("entry-form")).toHaveCount(0);
    await p.getByTestId("entry-remove").locator("summary").click();
    await p.getByTestId("entry-remove-yes").click();
    await expect.poll(() => entries(e)).toBe("none");
    sql(`update public.business set status = 'live', status_reason = null where id = '${classPage}'`);
    // Cancel Going says so, and does it.
    move(e, SOON);
    enter(e, neha, "Aarav");
    await p.goto(`/event/${e}`);
    await p.getByTestId("cancel-going").locator("summary").click();
    await expect(p.getByTestId("cancel-going")).toContainText("If you entered a child, that entry is deleted too.");
    await p.getByTestId("cancel-going-yes").click();
    await expect(p.getByTestId("going-form")).toBeVisible();
    expect(entries(e)).toBe("none");
    // Interested instead of Going.
    answer(e, neha, 1);
    enter(e, neha, "Aarav");
    expect(as(neha.id, `select public.event_rsvp_set('${e}', 'interested', 0, 0) ->> 'ok'`)).toBe("true");
    expect(entries(e)).toBe("none");
    // The host cancels.
    answer(e, neha, 1);
    enter(e, neha, "Aarav");
    await host.page.goto(`/host/events/${e}`);
    await host.page.getByTestId("event-cancel").locator("summary").click();
    await expect(host.page.getByTestId("event-cancel")).toContainText("Every entry and result is deleted too.");
    await host.page.getByTestId("event-cancel-yes").click();
    await expect(host.page.getByTestId("event-note")).toContainText("Cancelled");
    expect(entries(e)).toBe("none");
    // Either account asks to be deleted: at once, not after the 7 days.
    const parent = await fastSignIn(browser, baseURL!, "Priya", "Shah");
    const leaving = await fastSignIn(browser, baseURL!, "Lata", "Rao", true);
    sql(`update public.profile set roles = '{resident,host}', tower_id = (select id from public.tower where code = 'B2') where id = '${leaving.id}'`);
    const hers = add(`Her event ${RUN}`, { business: page(leaving, `Lata craft ${RUN}`) });
    const mine = add(`My event ${RUN}`);
    answer(mine, parent, 1);
    enter(mine, parent, "Kabir", null);
    answer(hers, neha, 1);
    enter(hers, neha, "Aarav", null);
    expect(as(parent.id, "select public.account_delete_request()")).not.toContain("ERROR");
    expect(entries(mine)).toBe("none");
    expect(as(leaving.id, "select public.account_delete_request()")).not.toContain("ERROR");
    expect(entries(hers)).toBe("none");
    await parent.context.close();
    await leaving.context.close();
    sql(`delete from public.event where id in ('${e}', '${mine}')`);
  });

  test("S13d2-13 · no public page, preview picture, alert, log or shared list has a child's name or a result", { tag: "@critical" }, async ({ baseURL }) => {
    both("on");
    const child = `Zz${RUN}`;
    const e = add(`Open day ${RUN}`);
    answer(e, neha, 1);
    expect(as(neha.id, `select public.event_entry_add('${e}', '${child}', 'child-4', 'en') ->> 'ok'`)).toBe("true");
    const entry = uuid(sql(`select id from public.event_entry where child_first_name = '${child}'`));
    move(e, YESTERDAY);
    expect(as(host.id, `select public.host_event_results('${e}', '{"${entry}":"first"}') ->> 'ok'`)).toBe("true");
    move(e, SOON);
    for (const url of [`/event/${e}`, `/p/${classCode}`, "/", "/search?q=dance"]) {
      const html = await (await tina.page.request.get(new URL(url, baseURL).toString())).text();
      expect(html, url).not.toContain(child);
      expect(html, url).not.toContain(entry);
    }
    const og = await tina.page.request.get(new URL(`/og/p/${classCode}`, baseURL).toString());
    expect((await og.body()).toString("latin1")).not.toContain(child);
    // Every table and setting except the entry's own: the name isn't kept anywhere else (logs, alerts, counts, limits).
    const tables = sql(`select string_agg(format('%I.%I', table_schema, table_name), ' ') from information_schema.tables where table_schema in ('public', 'private') and table_type = 'BASE TABLE' and table_name <> 'event_entry'`).split(" ");
    expect(tables.length).toBeGreaterThan(40);
    expect(sql(tables.map((t) => `select '${t}' from ${t} x where x::text ilike '%${child}%'`).join(" union all "))).toBe("");
    expect(sql(`select n::text || ' ' || coalesce(reason, '-') from public.audit_log where action = 'event.results' and actor_id = '${host.id}' order by at desc limit 1`)).toBe("1 -");
    // In their own downloads: the parent's entry, and what the host recorded.
    expect(as(neha.id, `select string_agg((x ->> 'child') || ' ' || (x ->> 'result') || ' ' || (x ->> 'version'), ',') from jsonb_array_elements(public.my_data_export() -> 'my_entries') x where x ->> 'child' = '${child}'`)).toMatch(new RegExp(`^${child} .+ child-4$`));
    expect(as(host.id, `select count(*) from jsonb_array_elements(public.my_data_export() -> 'entry_results') x where x ->> 'child' = '${child}'`)).toBe("1");
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-14 · after the event: 7 more days in My classes; a saved child's name to tap", async () => {
    both("on");
    const p = neha.page;
    const e = add(`Late entry ${RUN}`, { day: YESTERDAY });
    answer(e, neha, 2);
    answer(e, tina, 0);
    // A child she already confirmed in Meena's class: a name to tap instead of typing.
    sql(`insert into public.student (business_id, parent_profile_id, parent_phone, parent_name, child_first_name, age_band, consent_state) values ('${classPage}', '${neha.id}', '${neha.mobile}', 'Neha', 'Ira', '5-7', 'parent_confirmed')`);
    await p.goto("/activities");
    const row = p.getByTestId("my-event").filter({ hasText: `Late entry ${RUN}` });
    await expect(row).toContainText("This event is over.");
    await expect(row.getByTestId("my-event-after")).toBeVisible();
    await expect(row.getByTestId("my-event-cancel")).toHaveCount(0);
    await tina.page.goto("/activities");
    await settled(tina.page);
    await expect(tina.page.getByTestId("my-event").filter({ hasText: `Late entry ${RUN}` })).toHaveCount(0); // no children coming
    await p.goto(`/event/${e}`);
    await expect(p.getByTestId("entry-name")).toBeHidden();
    await p.getByTestId("entry-pick").check();
    await p.getByTestId("entry-box").check();
    await p.getByTestId("entry-save").click();
    await expect(p.getByTestId("entry-row")).toContainText("Ira");
    await expect(p.getByTestId("entry-pick")).toHaveCount(0);
    await p.getByTestId("entry-name").fill("ira");
    await p.getByTestId("entry-box").check();
    await p.getByTestId("entry-save").click();
    await expect(p.getByTestId("entry-problem")).toHaveText("This child is already entered.");
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d2-15 · 30-letter names, 20 entries: fits 320 px in English, Hindi and Bigger text; no axe problems", async ({ browser, baseURL }, info) => {
    test.setTimeout(280_000);
    both("on");
    const LONG = "Venkatanarasimharajuvaripetaaa";
    expect(LONG).toHaveLength(30);
    const e = add(`Bharatanatyam and Kathak storytelling contest for all ${RUN}`.slice(0, 60), { day: YESTERDAY });
    const up = add(`Annual day and prize drawing for every tower ${RUN}`, { place: "clubhouse" });
    sql(`update public.event set seats = 500 where id = '${up}'`);
    answer(e, neha, 6);
    [LONG, "Aarav", "Diya"].forEach((c, i) => enter(e, neha, c, ["first", "part", null][i] ?? null));
    answer(up, neha, 2);
    enter(up, neha, LONG);
    answer(up, tina, 0, "interested");
    // The longest page name there can be, too: it stands on the certificate.
    sql(`update public.business set name = rpad('Meenakshi Sundareswaran Bharatanatyam and Kathak Kala Kendra ', 60, 'a') where id = '${classPage}'`);
    // 20 entries from 6 families.
    for (let f = 0; f < 6; f++) {
      const id = uuid(sql(`with u as (insert into auth.users (id, phone, phone_confirmed_at, aud, role) values (gen_random_uuid(), '91' || (6000000000 + floor(random() * 899999999)::bigint), now(), 'authenticated', 'authenticated') returning id) select id from u`));
      sql(`update public.profile set full_name = 'Lakshminarayanan Rao' where id = '${id}'`);
      const r = uuid(sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${e}', '${id}', 'going', 1, 3) returning id`));
      for (let c = 0; c < (f === 5 ? 2 : 3); c++) sql(`insert into public.event_entry (rsvp_id, child_first_name, text_version, locale, result, result_on) values ('${r}', '${["Anvi", "Kabir", "Zoya"][c]}', 'child-4', 'en', ${c === 0 ? "'second', current_date" : "null, null"})`);
    }
    expect(Number(sql(`select count(*) from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = '${e}'`))).toBe(20);
    const cert = sql(`select x.id from public.event_entry x join public.event_rsvp r on r.id = x.rsvp_id where r.event_id = '${e}' and x.child_first_name = '${LONG}'`);
    const shot = async (p: Page, name: string) => {
      await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((x) => x.finished.catch(() => null))));
      expect(await noHorizontalOverflow(p), name).toBe(true);
      await expectFits(p, info, name);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name.replace(/\W+/g, "-")}.png`, fullPage: true, clip: { x: 0, y: 0, width: 320, height: Math.min(3000, await p.evaluate(() => document.documentElement.scrollHeight)) } });
    };
    for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
      const [h, r] = await Promise.all([host, neha].map((who) => sameUser(browser, baseURL!, who, { width: 320, ...o })));
      const see = async (p: Page, url: string, ready: string, name: string) => {
        await p.goto(url);
        await expect(p.getByTestId(ready).first()).toBeVisible();
        await settled(p);
        // The screen fades in (R1, 120 ms): read its colours when it stands there whole, as a person does.
        await animationsDone(p.locator("body"));
        const axe = new AxeBuilder({ page: p });
        if (["more", "activities", "consents"].includes(name)) axe.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
        if (label === "en") expect((await axe.analyze()).violations.map((v) => v.id), name).toEqual([]);
        await shot(p, `${label} ${name}`);
      };
      await see(h!.page, "/host/more", "more-clubhouse", "more");
      await see(h!.page, `/host/events/clubhouse?event=${up}`, "ask-text", "clubhouse");
      await see(h!.page, `/host/events/new?p=${classPage}&e=hours&name=Clay&kind=event&who=kids&place=clubhouse&from=5-7&comp=1`, "comp-tick", "form with the tick");
      await see(h!.page, `/host/events/${up}/edit`, "comp-locked", "edit locked");
      await see(h!.page, `/host/events/${up}`, "event-clubhouse", "her event");
      await see(h!.page, `/host/events/${e}/results?done=changed`, "results-form", "results");
      await see(r!.page, `/event/${up}`, "entry-form", "enter a child");
      await see(r!.page, `/event/${e}?entry=box`, "entry-row", "entries with results");
      await see(r!.page, `/event/certificate/${cert}`, "certificate", "certificate");
      await expect(r!.page.getByTestId("certificate-save")).toHaveAttribute("data-fits", "true");
      await see(r!.page, "/activities", "my-event-after", "activities");
      await see(r!.page, "/profile/consents", "consent-entry", "consents");
      await Promise.all([h, r].map((c) => c!.context.close()));
    }
    if (process.env.SHOTS) {
      await admin.setViewportSize({ width: 320, height: 740 });
      await admin.goto("/admin/pages");
      await expect(admin.getByTestId("switch-competitions")).toBeVisible();
      expect(await noHorizontalOverflow(admin)).toBe(true);
      await admin.getByTestId("switch-competitions").screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-admin-switch.png` });
    }
    sql(`delete from public.event where id in ('${e}', '${up}')`);
  });
});
