import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S13f · This week on My activities, and which tower asks for what (docs/PHONE-TESTS.md 130 … 133). Every rule (own days,
 * India midnight, month end, each kind of line, who sees a tower) is proven with a fixed clock in
 * supabase/tests/database/s13f_week.test.sql; this file taps through the screens. All five launch switches stay Off;
 * only S13f-3 turns Events on, taking turns with s13d1-events.spec.ts, and turns it Off again.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });
test.afterEach(crossedMidnightCheck);

const RUN = tag();
const TODAY = istToday();
const day = (n: number) => addDays(TODAY, n);
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay() || 7;
const CHESS = `Chess ${RUN}`;
const YOGA = `Yoga ${RUN}`;
let host: Person;
let neha: Person; // two children + a trial for herself
let tina: Person; // one child in one class
let asha: Person; // nothing at all
let page = "";
let chess = "";
let yoga = "";
let riya = "";
let kabir = "";
let zoya = "";

const claims = (uid: string | null) => (uid ? `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false);` : `set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);`);
/** A person's own database call (null = signed out): the answer, or the error text. */
function as(uid: string | null, query: string): string {
  try {
    return sql(`${claims(uid)} ${query}`).split("\n").at(-1)!;
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}
const setEvents = (v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key = 'events'`);
const batch = (name: string, start: string, end: string, band: string) =>
  uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
            values ('${page}', ${q(name)}, '{1,2,3,4,5,6,7}', '${start}', '${end}', '${band}', 10, 98765, 'monthly') returning id`));
const child = (parent: Person, name: string, days: number[]) => {
  const e = uuid(sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
      values ('${page}', '${parent.mobile}', 'Parent', '${name}', '5-7', '${parent.id}', 'parent_confirmed') returning id)
    insert into public.enrollment (batch_id, student_id, joined_on) select '${chess}', id, '${day(-30)}' from s returning id`));
  sql(`update public.enrollment_days set days = '{${days.join(",")}}' where enrollment_id = '${e}'`);
  return e;
};
const activities = async (p: Page) => {
  await p.goto("/activities");
  await expect(p.getByRole("heading", { level: 1, name: "My activities" })).toHaveCount(1);
  await settled(p);
};
const openAll = async (p: Page) => {
  const more = p.getByTestId("week-more");
  if (await more.count()) await more.locator("summary").click();
};
/** The line for one day that contains these words. */
const line = (p: Page, d: string, ...words: string[]) =>
  words.reduce((l, w) => l.filter({ hasText: w }), p.getByTestId("this-week").locator(`[data-day="${d}"]`).getByTestId("week-line"));

test.describe("S13f · This week", () => {
  test("setup: a host, a parent with two children, a parent with one, a neighbour with nothing", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    tina = await fastSignIn(browser, baseURL!, "Tina", "Rozario");
    asha = await fastSignIn(browser, baseURL!, "Asha", "Menon");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-1187', flat_status = 'verified' where id = '${host.id}'`);
    page = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
      values ('${host.id}', 'class', 'chess', ${q(`Meena classes ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Chess for children, every week.', 'Every day', now(), 'live', now()) returning id`));
    chess = batch(CHESS, "16:30", "17:30", "5-7");
    yoga = batch(YOGA, "07:00", "08:00", "adults");
    // Riya comes on two of the class's seven days; Kabir on one.
    riya = child(neha, "Riya", [dow(day(1)), dow(day(3))]);
    kabir = child(neha, "Kabir", [dow(day(2))]);
    zoya = child(tina, "Zoya", [1, 2, 3, 4, 5, 6, 7]);
  });

  test("S13f-1 · one child in one class: no strip, however many days. Nothing at all: still a main heading", async () => {
    await activities(tina.page);
    await expect(tina.page.getByTestId("my-class").or(tina.page.locator(`a[href="/activities/${zoya}"]`)).first()).toBeVisible();
    await expect(tina.page.getByTestId("this-week")).toHaveCount(0);
    await activities(asha.page);
    await expect(asha.page.getByTestId("this-week")).toHaveCount(0);
  });

  test("130, 131, 132 · two children: own days, a new time, extra, 2nd class, Cancelled, On leave, a trial; nobody else's lines", { tag: "@critical" }, async () => {
    test.setTimeout(120_000);
    const p = neha.page;
    sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, age_band, status)
         values ('${page}', '${yoga}', '${day(2)}', '07:00', '08:00', '${neha.id}', true, 'adults', 'accepted')`);
    sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${chess}', '${day(1)}', '18:00', '19:00')`);
    sql(`insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only) values ('${chess}', '${day(2)}', '19:00', '20:00', false)`);
    const picked = uuid(sql(`insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only) values ('${chess}', '${day(4)}', '19:00', '20:00', true) returning id`));
    sql(`insert into public.extra_slot_student (slot_id, enrollment_id) values ('${picked}', '${riya}')`);
    await activities(p);
    const week = p.getByTestId("this-week");
    await expect(week.getByRole("heading", { level: 2, name: "This week" })).toBeVisible();
    // 5 lines, the rest under See all.
    await expect(week.locator("[data-testid=week-line]:visible")).toHaveCount(5);
    await openAll(p);
    await expect(line(p, day(1), "Riya")).toContainText(`6 PM${CHESS} · Riya`);
    await expect(line(p, day(1), "Kabir")).toHaveCount(0); // not his day
    await expect(week.locator(`[data-day="${day(1)}"] h3`)).toHaveText("Tomorrow");
    await expect(line(p, day(2), "Trial")).toContainText(`7 AMTrial · ${YOGA} · for you`);
    await expect(line(p, day(2), "Kabir", "2nd class")).toContainText("7 PM");
    await expect(line(p, day(4), "Riya", "Extra")).toHaveCount(1);
    await expect(line(p, day(4), "Kabir")).toHaveCount(0);
    // 131: the host cancels; 132: the parent sends On leave. Both through the app's own database calls.
    as(host.id, `select public.batch_cancel_set('${chess}', '${day(3)}')`);
    as(neha.id, `select public.notice_send('${riya}', 'leave', '${day(1)}', '${day(1)}', null)`);
    as(host.id, `select public.batch_cancel_set('${yoga}', '${day(2)}')`);
    await activities(p);
    await openAll(p);
    await expect(line(p, day(3), "Riya")).toContainText("Cancelled");
    await expect(line(p, day(1), "Riya")).toContainText("On leave");
    await expect(line(p, day(2), "Trial")).toContainText("Cancelled");
    // The trial's own card says it too, and stops showing the address.
    const card = p.getByTestId("my-trial").filter({ hasText: YOGA });
    await expect(card).toContainText("The class that day is cancelled");
    await expect(card.getByTestId("my-trial-address")).toHaveCount(0);
    // A trial line goes to its card on this page; a class line opens the class.
    await line(p, day(2), "Trial").getByRole("link").click();
    await expect(card).toBeInViewport();
    await line(p, day(1), "Riya").getByRole("link").click();
    await p.waitForURL((u) => u.pathname === `/activities/${riya}`);
    // Nobody else's: on the screen's data and from the database directly.
    const mine = as(neha.id, "select public.my_week()");
    expect(mine).toContain("Riya");
    expect(mine).not.toMatch(/Zoya|B2-1187|98765|Iyer|Gupta/);
    for (const m of [host.mobile, neha.mobile, tina.mobile]) expect(mine).not.toContain(m);
    const hers = as(tina.id, "select public.my_week()");
    expect(hers).toContain("Zoya");
    expect(hers).not.toMatch(/Riya|Kabir|Trial/);
    expect(as(asha.id, "select public.my_week()")).toBe("[]");
    expect(as(host.id, "select public.my_week()")).toBe("[]");
    expect(as(null, "select public.my_week()")).toContain("permission denied");
    expect(as(neha.id, `select private.week_of('${tina.id}', now())`)).toContain("permission denied");
  });

  test("S13f-3 · an event she is going to: only while Events is on", async () => {
    test.setTimeout(900_000);
    const release = await holdLock("s13d1-events", { waitMs: 850_000, staleMs: 850_000 });
    try {
      const name = `Craft ${RUN}`;
      const event = uuid(sql(`insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, price)
        values ('${page}', ${q(name)}, 'workshop', '${day(1)}', '${day(1)}', '10:00', '11:00', 'home', '5-7', 0) returning id`));
      sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${event}', '${tina.id}', 'going', 1, 1)`);
      setEvents("off");
      await activities(tina.page);
      await expect(tina.page.getByTestId("this-week")).toHaveCount(0);
      expect(as(tina.id, "select public.my_week()")).not.toContain(name);
      sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'events', true) on conflict (profile_id, tool) do update set enabled = true`);
      setEvents("on");
      await activities(tina.page); // now two different things
      await line(tina.page, day(1), name).getByRole("link").click();
      await tina.page.waitForURL((u) => u.pathname === `/event/${event}`);
      await activities(tina.page);
      await expect(line(tina.page, day(1), name)).toContainText(`10 AM${name} · going`);
    } finally {
      setEvents("off");
      release();
    }
  });

  test("S13f-4 · a tower shows from 3 people of it, to signed-in people only, never how many", { tag: "@critical" }, async ({ browser, baseURL }, info) => {
    test.setTimeout(120_000);
    // Each phone has a word of its own, so the two runs never count each other's people.
    const [term, word] = info.project.name.startsWith("iPhone") ? ["pickles", "Pickles"] : ["candles", "Candles"];
    sql(`delete from public.demand_request where term = '${term}'`);
    const ask = (tower: string) =>
      sql(`with u as (insert into auth.users (id, phone, phone_confirmed_at, aud, role)
             values (gen_random_uuid(), '917' || lpad(floor(random() * 1e9)::bigint::text, 9, '0'), now(), 'authenticated', 'authenticated') returning id)
           select id from u`)
        .split("\n")
        .forEach((id) => sql(`update public.profile set tower_id = (select id from public.tower where code = '${tower}') where id = '${uuid(id)}';
          insert into public.demand_request (profile_id, text, term) values ('${id}', '${term} ${RUN}', '${term}')`));
    ["A6", "A6", "B9"].forEach(ask);
    const chip = (p: Page) => p.getByTestId("asking-terms").getByRole("listitem").filter({ hasText: word });
    await asha.page.goto("/ideas");
    await expect(asha.page.getByRole("heading", { level: 2, name: "What neighbours are asking for" })).toBeVisible();
    await expect(chip(asha.page)).toHaveText(`${word} · 3 neighbours asked`);
    ask("A6");
    // The wording itself ("3 or more from Tower {code}") travels with every page's texts; a filled-in tower must not.
    const filled = /or more from Tower [AB]\d|asking-tower"/;
    expect(await (await asha.page.goto("/ideas"))!.text()).toMatch(filled); // the check does see one when it is there
    await expect(chip(asha.page)).toHaveText(`${word} · 4 neighbours asked3 or more from Tower A6`);
    await asha.page.goto("/search");
    await expect(asha.page.getByTestId("search-input")).toBeVisible(); // focus() does nothing while the page is still arriving
    await asha.page.getByTestId("search-input").focus();
    await expect(chip(asha.page)).toContainText("3 or more from Tower A6");
    // Signed out: the same count, no tower on the screen or in what was sent.
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const guest = await context.newPage();
    for (const url of ["/", "/search", "/ideas"]) {
      const res = await guest.goto(url);
      const html = await res!.text();
      expect(html, url).not.toMatch(filled);
      expect(html, url).toContain(`${word} · 4 neighbours asked`);
      if (url === "/ideas") await expect(chip(guest)).toHaveText(`${word} · 4 neighbours asked`);
    }
    expect(as(null, "select public.demand_terms()")).not.toContain("tower");
    // Nobody's words, for anyone.
    expect(as(asha.id, "select public.demand_terms()")).not.toContain(RUN);
    await context.close();
    sql(`delete from public.demand_request where term = '${term}'`);
  });

  test("133 · Hindi and Bigger text at 320 px: My activities and Ideas fit; no axe problems", async ({ browser, baseURL }, info) => {
    test.setTimeout(200_000);
    sql(`update public.batch set name = 'Bharatanatyam and Kathak storytelling ${RUN}' where id = '${chess}'`);
    sql(`update public.student set child_first_name = 'Venkatanarasimharajuvaripeta' where id = (select student_id from public.enrollment where id = '${kabir}')`);
    const term = info.project.name.startsWith("iPhone") ? "pickles" : "candles";
    sql(`with p as (select id from public.profile where id in ('${host.id}', '${neha.id}', '${tina.id}', '${asha.id}')),
              t as (update public.profile set tower_id = (select id from public.tower where code = 'B2') where id in (select id from p) returning id)
         insert into public.demand_request (profile_id, text, term) select id, '${term} ${RUN}', '${term}' from t`);
    for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
      const c = await sameUser(browser, baseURL!, neha, { width: 320, ...o });
      for (const [url, ready] of [["/activities", "this-week"], ["/ideas", "ideas-asking"], ["/search", "zero-click"]] as const) {
        await c.page.goto(url);
        if (url === "/search") {
          await expect(c.page.getByTestId("search-input")).toBeVisible();
          await c.page.getByTestId("search-input").focus();
        }
        await expect(c.page.getByTestId(ready)).toBeVisible();
        if (url === "/activities") await openAll(c.page);
        await settled(c.page);
        // The screen fades in (R1, 120 ms): read its colours when it stands there whole, as a person does.
        await animationsDone(c.page.locator("body"));
        if (label === "en") expect((await new AxeBuilder({ page: c.page }).include(`[data-testid="${ready}"]`).analyze()).violations.map((v) => v.id), url).toEqual([]);
        expect(await noHorizontalOverflow(c.page), `${label} ${url}`).toBe(true);
        await expectFits(c.page, info, `${label} ${url.slice(1)}`);
        if (process.env.SHOTS) await c.page.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${label}-${url.slice(1)}.png`, fullPage: true });
      }
      await c.context.close();
    }
    sql(`delete from public.demand_request where term = '${term}'`);
  });
});
