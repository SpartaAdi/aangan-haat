import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, emailCode, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { neverNamed } from "./extra-tools";
import { totp } from "./totp";

/**
 * S13d1 run 1 · Events, workshops and camps (docs/PHONE-TESTS.md 125 … 128), against the LOCAL Supabase. Every rule of the
 * database (who may read what, each limit, each deletion path) is proven in supabase/tests/database/s13d1_events.test.sql;
 * this file taps through the screens. The admin switch is app-wide, so the iPhone and Pixel runs take turns; Off at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });
test.afterEach(crossedMidnightCheck);

const RUN = tag();
const TODAY = istToday();
const DAY = addDays(TODAY, 7);
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
let release: (() => void) | undefined;
let host: Person; // a class page
let neha: Person;
let tina: Person;
let other: Person; // another host, her own Events on
let maker: Person; // an event page only
let admin: Page;
let classPage = "";
let classCode = "";
let eventPage = "";
let workshop = "";

const setSwitch = (v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key = 'events'`);
const setTool = (who: Person, on: boolean) => sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${who.id}', 'events', ${on}) on conflict (profile_id, tool) do update set enabled = ${on}`);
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
const page = (owner: Person, type: "class" | "event", category: string, name: string) =>
  uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
            values ('${owner.id}', '${type}', '${category}', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak and craft for children.', 'Every day · evening', now(), 'live', now()) returning id`));
const add = (business: string, name: string, o: { seats?: number | null; day?: string; band?: string; price?: number } = {}) =>
  uuid(sql(`insert into public.event (business_id, name, kind, start_date, end_date, start_time, end_time, place, age_band, seats, price)
            values ('${business}', ${q(name)}, 'workshop', '${o.day ?? DAY}', '${o.day ?? DAY}', '16:00', '18:00', 'home', '${o.band ?? "5-7"}', ${o.seats ?? "null"}, ${o.price ?? 0}) returning id`));
const going = (event: string) => Number(sql(`select coalesce(sum(adults + children), 0) from public.event_rsvp where event_id = '${event}' and answer = 'going'`));
const gone = async (p: Page, id: string) => {
  await p.goto(`/event/${id}`);
  await expect(p.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
};
const moreRows = (p: Page) => p.locator("main [data-more-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-more-row")!));
const fillForm = async (p: Page, o: { name: string; date?: string; from?: string; to?: string; seats?: string; kids?: boolean }) => {
  await p.getByTestId("kind-workshop").check();
  await p.locator("#name").fill(o.name);
  await p.locator("#start_date").fill(o.date ?? DAY);
  await p.locator("#start_time").fill(o.from ?? "16:00");
  await p.locator("#end_time").fill(o.to ?? "18:00");
  await p.getByTestId(o.kids === false ? "who-adults" : "who-kids").check();
  if (o.seats !== undefined) await p.locator("#seats").fill(o.seats);
};

test.describe("S13d1 · Events, workshops and camps", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s13d1-events", { waitMs: 850_000, staleMs: 850_000 });
    setSwitch("off");
  });
  test.afterAll(() => {
    if (!release) return;
    setSwitch("off");
    release();
  });

  test("setup: hosts, neighbours and an admin", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    maker = await fastSignIn(browser, baseURL!, "Farah", "Khan", true);
    other = await fastSignIn(browser, baseURL!, "Rekha", "Nair", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    tina = await fastSignIn(browser, baseURL!, "Tina", "Rozario");
    const boss = await fastSignIn(browser, baseURL!, "Aditya", "Test");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-1902', flat_status = 'verified' where id in ('${host.id}', '${maker.id}', '${other.id}')`);
    sql(`update public.profile set tower_id = (select id from public.tower where code = 'A4'), flat_no = 'A4-1707' where id in ('${neha.id}', '${tina.id}')`);
    classPage = page(host, "class", "dance", `Meena's Kathak ${RUN}`);
    classCode = sql(`select page_code from public.business where id = '${classPage}'`);
    eventPage = page(maker, "event", "workshop", `Farah's craft days ${RUN}`);
    page(other, "class", "chess", `Rekha chess ${RUN}`);
    setTool(other, true);

    admin = boss.page;
    sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
    const address = `events-${boss.mobile}@example.com`;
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

  test("S13d1-1 · Off means Off: screens, addresses and the database, whichever switch is Off", { tag: "@critical" }, async () => {
    const h = host.page;
    const hidden = add(classPage, `Hidden ${RUN}`, { seats: 5 });
    const onEventPage = add(eventPage, `Hidden too ${RUN}`);
    const form = `'{"name":"Clay","kind":"event","start_date":"${DAY}","start_time":"16:00","end_time":"17:00","place":"home","age_band":"adults"}'::jsonb`;
    const nothing = async () => {
      await h.goto("/host/more");
      await expect(h.getByTestId("more-tools")).toBeVisible();
      await expect(h.locator("main [data-more-row]").last()).toBeVisible();
      await expect(h.getByTestId("more-events")).toHaveCount(0);
      const rows = await moreRows(h);
      for (const url of ["/host/events", `/host/events/new?p=${classPage}`, `/host/events/${hidden}`, `/host/events/${hidden}/edit`]) {
        await h.goto(url);
        await h.waitForURL((u) => u.pathname === "/host/more");
      }
      await gone(neha.page, hidden);
      await neha.page.goto(`/p/${classCode}`);
      await expect(neha.page.getByRole("heading", { level: 1 })).toContainText("Kathak");
      await expect(neha.page.getByTestId("coming-up")).toHaveCount(0);
      expect(as(host.id, `select public.host_event_save('${classPage}', null, ${form})`)).toContain("off");
      expect(as(neha.id, `select public.event_rsvp_set('${hidden}', 'going', 1, 0) ->> 'ok'`)).not.toBe("true");
      expect(as(null, `select coalesce(public.event_info('${hidden}')::text, 'nothing')`)).toBe("nothing");
      expect(as(null, `select public.public_page('${classCode}') ? 'events'`)).toBe("f");
      expect(going(hidden)).toBe(0);
      return rows;
    };
    setSwitch("off");
    sql(`delete from public.host_tool where profile_id = '${host.id}'`);
    const before = await nothing();
    // Aangan's own Off, hers already On: the same, and her switch isn't offered.
    setTool(host, true);
    expect(await nothing()).toEqual(before);
    await neverNamed(h, host.id, "events", "Neighbours say Going");
    expect(as(host.id, "select public.host_tool_set('events', true)")).toContain("not available");
    // An event page looks as it always did.
    await maker.page.goto("/host");
    await expect(maker.page.getByTestId("edit-photos")).toBeVisible();
    await expect(maker.page.getByTestId("edit-events")).toHaveCount(0);
    await gone(neha.page, onEventPage);
    // Aangan's On, hers Off.
    setTool(host, false);
    setSwitch("on");
    expect(await nothing()).toEqual(before);
    setSwitch("off");
    sql(`delete from public.event where id in ('${hidden}', '${onEventPage}')`);
  });

  test("S13d1-2 · admin turns it On in words; it is in the audit log", { tag: "@critical" }, async () => {
    setSwitch("off");
    await admin.goto("/admin/pages");
    await expect(admin.getByTestId("switch-events")).toContainText("Events are Off");
    await untilLive(admin.getByTestId("turn-events"));
    await admin.getByTestId("turn-events").click();
    await expect(admin.getByTestId("switch-events")).toContainText("Events are On");
    expect(sql(`select value from private.app_setting where key = 'events'`)).toBe("on");
    expect(Number(sql(`select count(*) from public.audit_log where action = 'settings.events' and at > now() - interval '2 minutes'`))).toBeGreaterThanOrEqual(1);
  });

  test("S13d1-3 · 125: Extra tools → Your events → a workshop with 2 seats; on her page with the tower, no flat", { tag: "@critical" }, async () => {
    const h = host.page;
    setSwitch("on");
    sql(`delete from public.host_tool where profile_id = '${host.id}'`);
    await h.goto("/host/more/tools");
    const on = h.getByTestId("tool-events").getByTestId("tool-turn-on");
    await untilLive(on);
    await on.click();
    await h.getByTestId("tool-events").getByTestId("tool-first").click(); // F4: its first step is one tap away
    await h.waitForURL((u) => u.pathname === "/host/events");
    await expect.poll(() => sql(`select enabled from public.host_tool where profile_id = '${host.id}' and tool = 'events'`)).toBe("t");
    await h.goto("/host/more");
    // R2a: no "Families & events" heading; the row stands right under Extra tools.
    await expect(h.getByTestId("more-group-tools").getByTestId("more-events")).toBeVisible();
    await h.getByTestId("more-events").click();
    await h.waitForURL((u) => u.pathname === "/host/events");
    await expect(h.getByTestId("events-empty")).toBeVisible();
    await h.getByTestId("event-add").click();
    await h.waitForURL((u) => u.pathname === "/host/events/new");
    // 5 hours with children: refused in words, and everything she typed is still there.
    await fillForm(h, { name: `Clay ${RUN}`, from: "10:00", to: "15:00", seats: "2" });
    await expect(h.getByTestId("kid-ages")).toBeVisible();
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("food-error")).toHaveText("With children, at most 4 hours a day.");
    await expect(h.locator("#name")).toHaveValue(`Clay ${RUN}`);
    await expect(h.locator("#seats")).toHaveValue("2");
    await expect(h.getByTestId("who-kids")).toBeChecked();
    // A phone number in the name: refused.
    await h.locator("#end_time").fill("12:00");
    await h.locator("#name").fill("Clay, call 9811122233");
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("food-error")).toContainText("“9811122233” looks like a phone number");
    await h.locator("#name").fill(`Clay ${RUN}`);
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("event-note")).toHaveText("Saved. It's on your page.");
    workshop = uuid(sql(`select id from public.event where business_id = '${classPage}' and status = 'on'`));
    await neha.page.goto(`/p/${classCode}`);
    const row = neha.page.getByTestId("coming-up-event");
    await expect(row).toContainText(`Clay ${RUN}`);
    await expect(row).toContainText("Tower B2");
    await expect(row).toContainText("2 seats left");
    for (const url of [`/p/${classCode}`, `/event/${workshop}`]) {
      const html = await (await neha.page.request.get(url)).text();
      for (const secret of ["B2-1902", host.mobile, "Iyer"]) expect(html, `${url} ${secret}`).not.toContain(secret);
    }
  });

  test("S13d1-4 · 126: Going in 3 taps; You're going in My classes; signed out it says Full and names nobody", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const p = neha.page;
    setSwitch("on");
    setTool(host, true);
    sql(`delete from public.event_rsvp where event_id = '${workshop}'`);
    await p.goto(`/event/${workshop}`);
    await expect(p.getByTestId("going-notice")).toHaveText("The host will see your first name, tower, number of people and mobile number.");
    // Three taps: children, 1, Going. Nothing else is asked.
    await expect(p.getByTestId("going-form").locator("input:not([type=hidden]), textarea")).toHaveCount(0);
    await p.getByTestId("children").selectOption("1");
    await p.getByTestId("going").click();
    await expect(p.getByTestId("going-now")).toContainText("You're going");
    await expect(p.getByTestId("going-now")).toContainText("1 adult, 1 child");
    await p.goto("/activities");
    await expect(p.getByTestId("my-event")).toContainText(`Clay ${RUN}`);
    await expect(p.getByTestId("my-event")).toContainText("1 adult, 1 child");
    const out = await browser.newContext(); // brand new: no language chosen yet, still the event itself
    const guest = await out.newPage();
    await guest.goto(new URL(`/event/${workshop}`, baseURL).toString());
    await expect(guest.getByTestId("event-seats")).toHaveText("Full");
    await expect(guest.getByTestId("language-bar")).toBeVisible();
    await expect(guest.getByTestId("event-signin")).toHaveText("Sign in to say you're interested");
    const html = await (await guest.request.get(new URL(`/event/${workshop}`, baseURL).toString())).text();
    for (const secret of ["Neha", "Gupta", neha.mobile, "A4-1707", "Tower A4", "1 child"]) expect(html, secret).not.toContain(secret);
    await guest.getByTestId("language-bar").getByRole("button", { name: "हिंदी" }).click();
    await expect(guest.getByTestId("event-seats")).toHaveText("भर गया");
    await expect(guest.getByTestId("language-bar")).toHaveCount(0);
    await out.close();
    // Full: Tina can only be interested, and the host gets a number, never her name.
    await tina.page.goto(`/event/${workshop}`);
    await expect(tina.page.getByTestId("going")).toHaveCount(0);
    await tina.page.getByTestId("interested").click();
    await expect(tina.page.getByTestId("interested-now")).toBeVisible();
    // The way back after adding a mobile: an event's own address only.
    const via = async (next: string) => (await p.request.get(`/trial/mobile?next=${encodeURIComponent(next)}`, { maxRedirects: 0 })).headers()["set-cookie"] ?? "";
    expect(decodeURIComponent(await via(`/event/${workshop}`))).toContain(`"next":"/event/${workshop}"`);
    expect(decodeURIComponent(await via(`https://evil.example/event/${workshop}`))).toContain(`"next":"/"`);
  });

  test("S13d1-5 · the last seat goes to one person, also when both tap at the same moment", { tag: "@critical" }, async () => {
    setSwitch("on");
    setTool(host, true);
    // In the database, ten times over, each pair on two real connections.
    for (let i = 0; i < 10; i++) {
      const e = add(classPage, `Race ${RUN} ${i}`, { seats: 1, band: "adults" });
      const call = `select public.event_rsvp_set('${e}', 'going', 1, 0)`;
      const r = await Promise.all([asAsync(neha.id, call), asAsync(tina.id, call)]);
      expect(r.filter((x) => JSON.parse(x).ok === true), r.join(" | ")).toHaveLength(1);
      expect(going(e)).toBe(1);
      sql(`delete from public.event where id = '${e}'`);
    }
    // On two phones.
    const e = add(classPage, `Last seat ${RUN}`, { seats: 1, band: "adults" });
    const both = [neha.page, tina.page];
    await Promise.all(both.map((p) => p.goto(`/event/${e}`)));
    await Promise.all(both.map((p) => p.getByTestId("going").click()));
    await Promise.all(both.map((p) => expect(p.getByTestId("going-now").or(p.getByTestId("event-problem"))).toBeVisible()));
    expect(going(e)).toBe(1);
    const lost = (await neha.page.getByTestId("going-now").count()) ? tina.page : neha.page;
    await expect(lost.getByTestId("event-problem")).toHaveText("It just filled up. You can still say Interested.");
    await expect(lost.getByTestId("interested")).toBeVisible();
    sql(`delete from public.event where id = '${e}'`);
  });

  test("S13d1-6 · 127: only the host sees who's coming: first name, tower, how many, WhatsApp", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const h = host.page;
    setSwitch("on");
    setTool(host, true);
    sql(`delete from public.event_rsvp where event_id = '${workshop}'; insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${workshop}', '${neha.id}', 'going', 1, 1), ('${workshop}', '${tina.id}', 'interested', 0, 0)`);
    await h.goto("/host/events");
    await expect(h.getByTestId("host-event")).toContainText("2 people coming");
    await h.getByTestId("host-event").click();
    await expect(h.getByTestId("goer")).toHaveCount(1);
    await expect(h.getByTestId("goer")).toContainText("Neha");
    await expect(h.getByTestId("goer")).toContainText("Tower A4 · 1 adult, 1 child");
    await expect(h.getByTestId("event-people")).toHaveText("2");
    await expect(h.getByTestId("event-counts")).toContainText("1 interested");
    // The reminder has a line for her flat; what she types goes only into the WhatsApp link.
    await untilLive(h.getByTestId("event-copy"));
    await expect(h.getByTestId("event-text")).toHaveValue(/Flat: ___/);
    await expect(h.getByTestId("fill-flat")).toBeVisible();
    const sent: string[] = [];
    h.on("request", (r) => {
      if (/onlyonthisphone/i.test(`${r.url()} ${r.postData() ?? ""}`)) sent.push(r.url());
    });
    await h.getByTestId("event-text").fill("Flat: onlyonthisphone");
    await expect(h.getByTestId("fill-flat")).toHaveCount(0);
    expect(await h.getByTestId("goer-wa").getAttribute("href")).toBe(`https://wa.me/91${neha.mobile}?text=${encodeURIComponent("Flat: onlyonthisphone")}`);
    await h.reload();
    await expect(h.getByTestId("event-text")).not.toHaveValue(/onlyonthisphone/);
    expect(sent).toEqual([]);
    const html = await (await h.request.get(`/host/events/${workshop}`)).text();
    for (const secret of ["Gupta", "A4-1707", "Tina", "Rozario", tina.mobile, "B2-1902"]) expect(html, secret).not.toContain(secret);
    // Everyone else: nothing, on screen and straight from the database.
    for (const who of [neha, tina, other]) {
      await who.page.goto(`/host/events/${workshop}`);
      await expect(who.page.getByTestId("goer")).toHaveCount(0);
      expect(as(who.id, `select coalesce(public.host_event('${workshop}')::text, 'nothing')`)).not.toContain("Neha");
      expect(as(who.id, "select count(*) from public.event_rsvp")).toContain("permission denied");
      expect(as(who.id, "select count(*) from public.event")).toContain("permission denied");
    }
    expect(as(null, `select public.host_event('${workshop}')`)).toContain("permission denied");
    expect(as(tina.id, `select public.event_info('${workshop}')`)).not.toContain("Neha");
    const out = await browser.newContext();
    await returning(out, baseURL!);
    const guest = await out.newPage();
    await guest.goto(new URL(`/host/events/${workshop}`, baseURL).toString());
    await guest.waitForURL((u) => u.pathname === "/signin");
    await out.close();
    await admin.goto("/admin/pages");
    await expect(admin.getByTestId("admin-events")).toBeVisible();
    await admin.getByTestId("admin-events").locator("summary").click();
    await expect(admin.getByTestId("admin-events")).toContainText("2 going, 1 interested");
    await expect(admin.getByTestId("admin-events")).not.toContainText("Neha");
  });

  test("S13d1-7 · change the time: the message is ready; seats can't go below who's coming", async () => {
    const h = host.page;
    setSwitch("on");
    setTool(host, true);
    await h.goto(`/host/events/${workshop}`);
    await h.getByTestId("event-edit").click();
    await h.waitForURL((u) => u.pathname.endsWith("/edit"));
    await expect(h.locator("#name")).toHaveValue(`Clay ${RUN}`);
    await h.locator("#seats").fill("1");
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("food-error")).toHaveText("2 people are coming. Seats can't go below that.");
    await h.locator("#seats").fill("4");
    await h.locator("#start_time").fill("11:00");
    await h.locator("#end_time").fill("13:00");
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("event-note")).toContainText("Tell the people coming");
    await expect(h.getByTestId("msg-change")).toHaveAttribute("aria-checked", "true");
    await expect(h.getByTestId("event-text")).toHaveValue(/has changed\. It's now .*11 AM–1 PM/);
    // Only the words changed: nothing to tell.
    await h.goto(`/host/events/${workshop}/edit`);
    await h.locator("#about").fill("Bring an apron.");
    await h.getByTestId("event-save").click();
    await expect(h.getByTestId("event-note")).toHaveText("Saved. It's on your page.");
  });

  test("S13d1-8 · 128: cancel: the message opens; people going see Cancelled, nobody else sees it", { tag: "@critical" }, async () => {
    const h = host.page;
    setSwitch("on");
    setTool(host, true);
    const e = add(classPage, `Diya painting ${RUN}`, { seats: 9 });
    sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${e}', '${neha.id}', 'going', 1, 0)`);
    await h.goto(`/host/events/${e}`);
    await h.getByTestId("event-cancel").locator("summary").click();
    await h.getByTestId("event-cancel-yes").click();
    await expect(h.getByTestId("event-note")).toHaveText("Cancelled. Tell the people who were coming.");
    await expect(h.getByTestId("event-text")).toHaveValue(new RegExp(`Diya painting ${RUN} .* is cancelled`));
    await expect(h.getByTestId("event-edit")).toHaveCount(0);
    await neha.page.goto("/activities");
    await expect(neha.page.getByTestId("my-event").filter({ hasText: "Diya painting" })).toContainText("Cancelled by the host.");
    await neha.page.goto(`/event/${e}`);
    await expect(neha.page.getByTestId("event-status")).toHaveText("Cancelled by the host.");
    await expect(neha.page.getByTestId("going")).toHaveCount(0);
    // R5a: what she had said stands as the past, never as "You're going".
    await expect(neha.page.getByTestId("going-now").getByRole("heading")).toHaveText("You had said you're coming");
    await gone(tina.page, e);
    await tina.page.goto(`/p/${classCode}`);
    await expect(tina.page.getByTestId("coming-up")).not.toContainText("Diya painting");
  });

  test("R3b-11 · ★ R1-a: an event that is over or cancelled shows no price and asks nobody to pay; a cancelled one with a price says who to ask", { tag: "@critical" }, async ({ browser, baseURL }) => {
    setSwitch("on");
    const p = tina.page;
    const make = (name: string, price: number) => {
      const id = add(eventPage, `${name} ${RUN}`, { price });
      sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${id}', '${tina.id}', 'going', 1, 0)`);
      return id;
    };
    const [on, off, free, over] = [make("Clay", 350), make("Off", 350), make("Free off", 0), make("Over", 350)];
    const cancel = (id: string) => sql(`update public.event set status = 'cancelled', cancelled_at = now() where id = '${id}'`);
    cancel(off);
    cancel(free);
    sql(`update public.event set start_date = '${addDays(TODAY, -2)}', end_date = '${addDays(TODAY, -2)}' where id = '${over}'`);
    // One that still happens: the price and who gets the money, as before.
    await p.goto(`/event/${on}`);
    await expect(p.getByTestId("event-price")).toContainText("₹350");
    await expect(p.getByTestId("event-price")).toContainText("Pay the host directly.");
    await expect(p.getByTestId("event-paid-ask")).toHaveCount(0);
    for (const [id, ask] of [[off, true], [free, false], [over, false]] as const) {
      await p.goto(`/event/${id}`);
      await expect(p.getByTestId("event-when")).toBeVisible();
      await expect(p.getByTestId("event-price")).toHaveCount(0);
      await expect(p.locator("main")).not.toContainText(/₹|Pay the host|refund/i);
      if (ask) await expect(p.getByTestId("event-paid-ask")).toHaveText("Already paid? Ask Farah.");
      else await expect(p.getByTestId("event-paid-ask")).toHaveCount(0);
    }
    const hi = await sameUser(browser, baseURL!, tina, { width: 320, locale: "hi", large: true });
    await hi.page.goto(`/event/${off}`);
    await expect(hi.page.getByTestId("event-paid-ask")).toHaveText("पैसे दे चुके हैं? Farah से पूछ लें।");
    expect(await noHorizontalOverflow(hi.page)).toBe(true);
    await hi.context.close();
    sql(`delete from public.event where id in ('${on}', '${off}', '${free}', '${over}')`);
  });

  test("S13d1-9 · the answer is in her own download (also when Off); she takes it back and the seats open", { tag: "@critical" }, async () => {
    setSwitch("on");
    setTool(host, true);
    const e = add(classPage, `Rangoli ${RUN}`, { seats: 3 });
    const p = neha.page;
    await p.goto(`/event/${e}`);
    await p.getByTestId("adults").selectOption("2");
    await p.getByTestId("going").click();
    await expect(p.getByTestId("going-now")).toBeVisible();
    setSwitch("off");
    const mine = `select x ->> 'answer' || ' ' || (x ->> 'adults') from jsonb_array_elements(public.my_data_export() -> 'my_events') x where x ->> 'event' = 'Rangoli ${RUN}'`;
    expect(as(neha.id, mine)).toBe("going 2");
    expect(as(host.id, `select (public.my_data_export() -> 'events')::text`)).not.toContain("Neha");
    await p.goto("/activities");
    await settled(p);
    await expect(p.locator("main")).toBeVisible();
    await expect(p.getByTestId("my-event")).toHaveCount(0);
    setSwitch("on");
    await p.goto("/activities");
    const row = p.getByTestId("my-event").filter({ hasText: "Rangoli" });
    await row.getByTestId("my-event-cancel").locator("summary").click();
    await row.getByTestId("my-event-cancel-yes").click();
    await expect(row).toHaveCount(0);
    expect(going(e)).toBe(0);
  });

  test("S13d1-10 · an event page needs only Aangan's switch: Your page → Your events; paused hides it all", async () => {
    setSwitch("on");
    const m = maker.page;
    await m.goto("/host");
    await m.getByTestId("edit-events").click();
    await m.waitForURL((u) => u.pathname === "/host/events");
    await m.getByTestId("event-add").click();
    await fillForm(m, { name: `Block printing ${RUN}`, kids: false });
    await m.getByTestId("event-save").click();
    await expect(m.getByTestId("event-note")).toBeVisible();
    const e = uuid(sql(`select id from public.event where business_id = '${eventPage}' and status = 'on'`));
    await tina.page.goto(`/event/${e}`);
    await expect(tina.page.getByTestId("children")).toHaveCount(0); // adults only
    await tina.page.getByTestId("going").click();
    await expect(tina.page.getByTestId("going-now")).toBeVisible();
    sql(`update public.business set status = 'paused', status_reason = 'other' where id = '${eventPage}'`);
    await gone(neha.page, e);
    await tina.page.goto(`/event/${e}`);
    await expect(tina.page.getByTestId("event-status")).toContainText("page is paused");
    await m.goto("/host/events");
    await expect(m.getByTestId("events-not-live")).toBeVisible();
    await expect(m.getByTestId("event-add")).toHaveCount(0);
    await m.goto(`/host/events/${e}`);
    await expect(m.getByTestId("goer")).toContainText("Tina");
    sql(`update public.business set status = 'live', status_reason = null where id = '${eventPage}'`);
  });

  test("S13d1-11 · long names, many people: fits 320 px in English, Hindi and Bigger text; no axe problems", async ({ browser, baseURL }, info) => {
    test.setTimeout(280_000);
    setSwitch("on");
    setTool(host, true);
    const long = add(classPage, `Bharatanatyam and Kathak storytelling for beginners ${RUN}`, { seats: 500, price: 100000 });
    sql(`update public.event set kind = 'camp', end_date = '${addDays(DAY, 13)}', age_band = '2-4', age_band_to = '11-13', about = ${q("Bring an apron, water and a small towel. ".repeat(7).trim())} where id = '${long}'`);
    sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${long}', '${neha.id}', 'going', 6, 6), ('${long}', '${tina.id}', 'going', 1, 0)`);
    sql(`update public.profile set full_name = 'Venkatanarasimharajuvaripeta Rao' where id = '${tina.id}'`);
    const shot = async (p: Page, name: string) => {
      await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((x) => x.finished.catch(() => null))));
      expect(await noHorizontalOverflow(p), name).toBe(true);
      await expectFits(p, info, name);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name.replace(/\W+/g, "-")}.png`, fullPage: true, clip: { x: 0, y: 0, width: 320, height: Math.min(3000, await p.evaluate(() => document.documentElement.scrollHeight)) } });
    };
    for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
      const [h, r, x] = await Promise.all([host, neha, other].map((who) => sameUser(browser, baseURL!, who, { width: 320, ...o })));
      const see = async (p: Page, url: string, ready: string, name: string) => {
        await p.goto(url);
        await expect(p.getByTestId(ready).first()).toBeVisible();
        await settled(p);
        // The screen fades in (R1, 120 ms): read its colours when it stands there whole, as a person does.
        await animationsDone(p.locator("body"));
        // Every rule on the new screens; WCAG A + AA on the older ones (More has never had a main heading).
        const axe = new AxeBuilder({ page: p });
        if (["more", "tools", "activities", "page"].includes(name)) axe.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
        if (label === "en") expect((await axe.analyze()).violations.map((v) => v.id), name).toEqual([]);
        await shot(p, `${label} ${name}`);
      };
      await see(h!.page, "/host/more", "more-events", "more");
      await see(h!.page, "/host/more/tools", "tool-events", "tools");
      await see(h!.page, "/host/events", "host-event", "events");
      await see(h!.page, `/host/events/${long}`, "goer", "one event");
      await see(h!.page, `/host/events/${long}/edit`, "event-form", "edit");
      await see(h!.page, `/host/events/new?p=${classPage}&e=hours&name=Clay&kind=camp&who=kids&place=clubhouse&from=5-7`, "food-error", "new with a problem");
      await see(x!.page, "/host/events", "events-empty", "events empty");
      await see(x!.page, `/event/${long}`, "going", "public");
      await see(r!.page, `/event/${long}`, "going-now", "public going");
      await see(r!.page, "/activities", "my-event", "activities");
      await see(r!.page, `/p/${classCode}`, "coming-up", "page");
      await Promise.all([h, r, x].map((c) => c!.context.close()));
    }
  });
});
