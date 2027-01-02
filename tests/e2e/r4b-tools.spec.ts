import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { comingFestival } from "../../src/lib/host/festivals";
import { extraOn, frames, newVisit, staysAway, undoIsGone } from "./extra-tools";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, hasLocalSupabase, localEnv, settled, untilLive, watchRequests } from "./helpers";
import { addDays, crossedMidnightCheck, digits, expectFits, istToday, notNearIstMidnight, sameUser, sql, tag, type Person } from "./phone-helpers";
import { newBatch, newOrder, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R4b, part 1 · Extra tools (PLAN.md part 12; Aditya, 28 Dec 2026). Every test makes its own host.
 *  1. Turn on: 3 taps from More to the tool's first step. "New" until opened. Off deletes nothing.
 *  2. Nobody loses a tool they use today, or a poster they have today.
 *  3. The moment of need: each tool is offered on its own screen, with the host's own reason, one question in a visit.
 *  4. The regular reminder: only back on Today after a finished job; never on opening the app, on Mark attendance,
 *     without a connection, or while something waits. "Not now" rests it, "Don't remind me" is for good.
 *     (The calendar itself, 14 days, 5 days of work, 15 and 30 days, runs with a set clock in pgTAP: r4b_host_extra.)
 *  5. Today looks the same with every tool On.
 *  6. Only the owner reads or changes the choice. Levels, Families and Events with Aangan's own switch Off: their own specs.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.afterEach(crossedMidnightCheck);
test.beforeAll(async () => {
  await notNearIstMidnight(8);
  // A new database starts the 14 days today. Moved back once for the whole run and never put back: both phones do the
  // same, and it only matters for a page that went live more than 14 days ago, which no other file's Today has.
  sql(`update private.app_setting set value = '2026-01-01T00:00:00Z' where key = 'extra_tools_since'`);
});

const env = localEnv();
const TODAY = istToday();
const ALL = ["waitlist", "second_class", "pause_fee", "discounts", "fee_types", "poster"] as const;
const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await untilLive(l); await l.click(); }, taps: () => taps };
};
const tool = (p: Page, k: string) => p.getByTestId(`tool-${k}`);
const offer = (p: Page) => p.locator('[data-testid^="offer-"]').filter({ has: p.getByTestId("offer-turn-on") });
const sheet = (p: Page) => p.getByTestId("tool-reminder");
const row = (who: Person, k: string, what: string) => sql(`select ${what} from public.host_extra where profile_id = '${who.id}' and tool = '${k}'`);
const toast = (p: Page, text: string | RegExp) => p.locator("[data-sonner-toast]").filter({ hasText: text }).first();
/** A question that must NOT come: the screen has loaded every part and answered every call it makes by itself. */
const decided = async (p: Page, go: () => Promise<unknown>) => {
  const idle = watchRequests(p);
  await go();
  await settled(p);
  await idle();
};

/** A page from before the Host Agreement's tick asks for that tick first: these hosts have ticked it. */
const agreed = (id: string) => sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${id}', private.host_agreement_version(), 'en') on conflict do nothing`);
/** A host with a class page that has been live for 40 days, a batch of two that is full, and four days of attendance. */
async function busyHost(browser: import("@playwright/test").Browser, baseURL: string, o: { name?: string; batch?: string; kids?: [string, string] } = {}) {
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const page = newPage(host.id, "class", "dance", o.name ?? `Kathak ${tag()}`);
  sql(`update public.business set published_at = now() - interval '40 days' where id = '${page}'`);
  agreed(host.id);
  const batch = newBatch(page, o.batch ?? "Beginners", { cap: 2, from: "06:00", to: "07:00" });
  const kids = (o.kids ?? ["Aarav", "Diya"]).map((n) => newStudent(page, batch, n));
  for (let d = 1; d <= 4; d++)
    sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_at)
         select e.batch_id, e.id, e.student_id, '${addDays(TODAY, -d)}', 'present', '${addDays(TODAY, -d)} 12:00+05:30' from public.enrollment e where e.id = '${kids[0]!.id}'`);
  return { host, p: host.page, page, batch, kids };
}
/** Today → Mark attendance → everyone → back to Today: a finished job, inside the app. */
async function job(p: Page, before?: () => Promise<unknown>) {
  await p.goto("/host/today");
  await settled(p);
  await p.getByTestId("tile-attendance").click();
  await p.waitForURL("**/host/attendance/**");
  const all = p.getByTestId("all-present");
  await untilLive(all);
  await all.click();
  await expect(p.getByTestId("att-done")).toBeVisible();
  await before?.();
  await p.getByTestId("att-done").click();
  await p.mouse.move(2, 2); // The finger is off the glass. A pointer resting on the message would stop its clock.
  await p.waitForURL((u) => u.pathname === "/host/today");
}
/** ★ R4b-b: the reminder comes only after a rest on Today, as long as the line with "Undo" used to stay (F4: REST_MS). */
const comes = (p: Page) => expect(sheet(p)).toBeVisible({ timeout: 15_000 });
const again = (batch: string) => sql(`delete from public.attendance where batch_id = '${batch}' and session_date = '${TODAY}'`);

test("R4b-1 · host_extra: signed out, a parent and another host get nothing and can change nothing; the owner reads only her own", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const [host, other, parent] = [await fastSignIn(browser, baseURL!, "Meera", "Iyer", true), await fastSignIn(browser, baseURL!, "Kavita", "Shah", true), await fastSignIn(browser, baseURL!, "Neha", "Gupta")];
  for (const h of [host, other]) newPage(h.id, "class", "dance", `Kathak ${tag()}`);
  const as = (uid: string | null, query: string) => {
    try {
      return sql(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claims', '{"role":"${uid ? "authenticated" : "anon"}"${uid ? `,"sub":"${uid}"` : ""}}', false); ${query}`).split("\n").at(-1)!;
    } catch (e) {
      return String((e as { stderr?: string }).stderr ?? e);
    }
  };
  as(host.id, `select public.host_extra_set('waitlist', true)`);
  as(other.id, `select public.host_extra_set('poster', true)`);
  expect(extraOn(host.id, "waitlist")).toBe("true");
  // Through the web address the phones use, signed out.
  for (const [path, body] of [["host_extra?select=*", null], ["rpc/host_extras", {}], ["rpc/host_extra_reminder", {}], ["rpc/host_extra_set", { p_tool: "waitlist", p_on: false }], ["rpc/host_extra_answer", { p_tool: "waitlist", p_answer: "never" }], ["rpc/host_extra_offer", { p_tool: "waitlist" }], ["rpc/host_extra_used", { p_tool: "waitlist" }]] as const) {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { method: body ? "POST" : "GET", headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY!, "content-type": "application/json" }, body: body && JSON.stringify(body) });
    expect(res.status, path).toBeGreaterThanOrEqual(400);
  }
  for (const uid of [other.id, parent.id]) {
    expect(as(uid, `select count(*) from public.host_extra where profile_id = '${host.id}'`)).toBe("0");
    for (const write of [`insert into public.host_extra (profile_id, tool, is_on) values ('${host.id}', 'poster', true)`, `update public.host_extra set is_on = false where profile_id = '${host.id}'`, `delete from public.host_extra where profile_id = '${host.id}'`]) expect(as(uid, write), write).toContain("permission denied");
  }
  expect(as(host.id, `update public.host_extra set is_on = false where profile_id = '${host.id}'`), "not even by the owner, only through the functions").toContain("permission denied");
  expect(as(host.id, `select string_agg(tool, ',') from public.host_extra where is_on`)).toBe("waitlist");
  expect(as(parent.id, `select public.host_extra_set('poster', true)`), "a tool belongs to a page").toContain("hosts only");
  expect(extraOn(host.id, "waitlist")).toBe("true");
  // The parent's own phone: no Extra tools screen.
  await parent.page.goto("/host/more/tools");
  await settled(parent.page);
  await expect(parent.page.getByTestId("tools-list")).toHaveCount(0);
});

test("R4b-2 · More → Extra tools → the switch: On in 3 taps and she stays on the list, the first step is the next tap; New until opened; Undo and Off delete nothing", async ({ browser, baseURL }) => {
  const { host, p, batch } = await busyHost(browser, baseURL!);
  await p.goto("/host/today");
  const c = counted();
  await c.tap(p.getByTestId("host-tab-more"));
  await p.waitForURL("**/host/more");
  await expect(p.getByTestId("more-tools")).toContainText("Waitlist, poster and more");
  await c.tap(p.getByTestId("more-tools"));
  await p.waitForURL("**/host/more/tools");
  await expect(p.getByText("Free, like everything here.")).toHaveCount(1);
  await expect(p.locator("main")).not.toContainText(/locked|unlock|upgrade|premium|₹/i);
  // F4 (A15): every tool is a switch, also while Off; nothing on this list jumps to another screen.
  await expect(p.getByRole("switch")).toHaveCount(await p.locator('[data-testid^="tool-"][data-on]').count());
  for (const sw of await p.getByRole("switch").all()) await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(p.getByTestId("tool-first")).toHaveCount(0);
  await c.tap(tool(p, "waitlist").getByTestId("tool-turn-on"));
  expect(c.taps()).toBe(3);
  await expect(toast(p, "Waitlist is on")).toBeVisible();
  await expect.poll(() => extraOn(host.id, "waitlist")).toBe("true");
  expect(new URL(p.url()).pathname, "she stays on the list").toBe("/host/more/tools");
  await expect(tool(p, "waitlist").getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await expect(tool(p, "waitlist").getByTestId("tool-note")).toHaveText("On the batch"); // where the tool is now
  await expect(p.getByTestId("tool-first")).toHaveCount(1);
  await c.tap(tool(p, "waitlist").getByTestId("tool-first")); // its first step: one tap away
  await p.waitForURL((u) => u.pathname === `/host/batches/${batch}/waitlist`); // the full batch, where a waitlist starts
  await expect(p.getByTestId("wait-empty")).toBeVisible();
  expect(c.taps()).toBe(4);

  // Discounts waits on a student's card: the row says where, and "New" stays until it was opened there.
  await p.goto("/host/more/tools");
  await expect(tool(p, "waitlist").getByTestId("tool-new")).toHaveCount(0); // opened a moment ago
  await untilLive(tool(p, "discounts").getByTestId("tool-turn-on"));
  await tool(p, "discounts").getByTestId("tool-turn-on").click();
  await expect(tool(p, "discounts").getByTestId("tool-note")).toHaveText("On the student's card");
  await expect(tool(p, "discounts").getByText("New")).toBeVisible();
  await expect.poll(() => extraOn(host.id, "discounts")).toBe("true");
  await p.reload();
  await expect(tool(p, "discounts").getByText("New")).toBeVisible();
  await p.goto("/host/students");
  await untilLive(p.getByTestId("student-row").first());
  await p.getByTestId("student-row").filter({ hasText: "Aarav" }).click();
  await expect(p.getByTestId("student-card")).toHaveAttribute("data-ready", "yes");
  await p.getByTestId("card-discount").click();
  await expect.poll(() => row(host, "discounts", "opened_at is not null")).toBe("t");
  await p.goto("/host/more/tools");
  await expect(tool(p, "discounts").getByText("New")).toHaveCount(0);

  // Off: gone from its screens, nothing deleted, one tap back.
  await untilLive(tool(p, "waitlist").getByRole("switch"));
  await tool(p, "waitlist").getByRole("switch").click();
  await expect(toast(p, "Off. Nothing is deleted.")).toBeVisible();
  await expect.poll(() => extraOn(host.id, "waitlist")).toBe("false");
  await toast(p, "Off. Nothing is deleted.").getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => extraOn(host.id, "waitlist")).toBe("true");
  await expect(tool(p, "waitlist").getByRole("switch")).toHaveAttribute("aria-checked", "true");
});

test("R4b-3 · nobody loses a tool: the old Scheduling switch keeps three On, a kitchen keeps its poster, tiffin list and special menu; hidden, the orders still show", async ({ browser, baseURL }) => {
  const { host, p } = await busyHost(browser, baseURL!);
  sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'scheduling', true)`);
  await p.goto("/host/more/tools");
  for (const k of ALL) await expect(tool(p, k)).toHaveAttribute("data-on", String(["waitlist", "second_class", "pause_fee"].includes(k)));
  await expect(p.getByText("New", { exact: true })).toHaveCount(0); // they know them

  const cook = await fastSignIn(browser, baseURL!, "Sana", "Khan", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${cook.id}'`);
  const kitchen = newPage(cook.id, "food", "tiffin", `Sana's kitchen ${tag()}`);
  agreed(cook.id);
  // Live before the release, with a tiffin plan and a customer, and a menu from Diwali.
  sql(`update public.business set published_at = '2025-11-01' where id = '${kitchen}';
       insert into public.menu_drop (business_id, name, ends_on, order_by) values ('${kitchen}', 'Diwali box', '${addDays(TODAY, -40)}', now() - interval '42 days')`);
  const plan = sql(`insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('${kitchen}', 'Lunch', 1, '{1,2,3,4,5,6,7}', 300000) returning id`);
  sql(`insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, flat, start_on) values ('${plan}', '${kitchen}', 'Kapil', (select id from public.tower where code = 'B7'), '304', '${addDays(TODAY, -5)}')`);
  const k = cook.page;
  await k.goto("/host/more/tools");
  await expect(k.getByTestId("tools-list").locator("li")).toHaveCount(3); // only what fits a kitchen
  for (const t of ["tiffin_list", "special_menu", "poster"]) await expect(tool(k, t)).toHaveAttribute("data-on", "true");
  await k.goto("/host");
  await expect(k.getByTestId("poster-link")).toBeVisible();
  await expect(k.getByTestId("edit-drop")).toBeVisible();
  await k.goto("/host/food/orders");
  await expect(k.getByTestId("tiffin-link")).toBeVisible();
  // Hidden: the link goes, tomorrow's tiffins are still on the list of what to cook.
  await k.goto("/host/more/tools");
  await untilLive(tool(k, "tiffin_list").getByRole("switch"));
  await tool(k, "tiffin_list").getByRole("switch").click();
  await expect.poll(() => extraOn(cook.id, "tiffin_list")).toBe("false");
  await k.goto(`/host/food/orders?d=${addDays(TODAY, 1)}`);
  await expect(k.getByTestId("prep-tiffin")).toHaveAttribute("data-n", "1");
  await expect(k.getByTestId("tiffin-link")).toHaveCount(0);
  expect(sql(`select count(*) from public.tiffin_subscriber where business_id = '${kitchen}'`)).toBe("1");
});

test("R4b-4 · the moment of need for a class: a second class, a fee of 0, two children of one family; one question in a visit", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const { host, p, page, batch, kids } = await busyHost(browser, baseURL!);
  // The full batch asks for a waitlist, and then nothing else asks in this visit.
  await p.goto(`/host/batches/${batch}`);
  await expect(p.getByTestId("offer-waitlist")).toBeVisible();
  await decided(p, () => p.goto("/host/today/extra"));
  await staysAway(offer(p));

  // This batch has class every day, so Extra class has no free day to offer.
  await newVisit(p);
  await p.goto("/host/today/extra");
  const second = p.getByTestId("offer-second_class");
  await expect(second).toContainText("Add a second one");
  await second.getByTestId("offer-turn-on").click();
  await expect(p.getByTestId("extra-who")).toBeVisible(); // it opens right here
  await staysAway(second);
  expect(new URL(p.url()).pathname).toBe("/host/today/extra");
  expect(extraOn(host.id, "second_class")).toBe("true");

  await newVisit(p);
  await p.goto("/host/batches/new");
  await untilLive(p.getByTestId("batch-name"));
  await p.getByTestId("batch-name").fill("Weekend workshop");
  await staysAway(p.getByTestId("offer-fee_types"));
  await p.getByTestId("fee").fill("0");
  await expect(p.getByTestId("offer-fee_types")).toContainText("Not a monthly fee?");
  await p.getByTestId("offer-fee_types").getByTestId("offer-turn-on").click();
  await expect(p.getByTestId("fee-cycle")).toBeVisible();
  await expect(p.getByTestId("batch-name"), "nothing typed is lost").toHaveValue("Weekend workshop");
  expect(extraOn(host.id, "fee_types")).toBe("true");

  // Diya's mother also brings Aarav.
  sql(`update public.student set parent_phone = '${digits(kids[0]!.phone)}' where business_id = '${page}'`);
  await newVisit(p);
  await p.goto("/host/students");
  await untilLive(p.getByTestId("student-row").first());
  const later = sql(`select s.child_first_name from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' order by (e.joined_on, e.created_at) desc, e.id limit 1`);
  await p.getByTestId("student-row").filter({ hasText: later }).click();
  const sibling = p.getByTestId("offer-discounts");
  await expect(sibling).toContainText("are from one family");
  await sibling.getByTestId("offer-turn-on").click();
  await expect(p.getByTestId("discount-part")).toBeVisible();
  expect(extraOn(host.id, "discounts")).toBe("true");
  expect(sql(`select count(*) from public.enrollment where batch_id = '${batch}' and (discount_pct is not null or discount_off is not null)`), "asked, not given").toBe("0");
});

test("R4b-5 · the moment of need for a kitchen: the same customer on 5 days, 3 openings from her links; Not now rests it, Don't remind me ends it for every tool", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const cook = await fastSignIn(browser, baseURL!, "Sana", "Khan", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${cook.id}'`);
  const kitchen = newPage(cook.id, "food", "tiffin", `Sana's kitchen ${tag()}`);
  const p = cook.page;
  for (let d = 0; d < 4; d++) newOrder(kitchen, "Kapil", "Dal and rice", 1, 12000, addDays(TODAY, -d));
  await decided(p, () => p.goto("/host/food/orders"));
  await staysAway(offer(p)); // four days: no reason yet
  newOrder(kitchen, "Kapil", "Dal and rice", 1, 12000, addDays(TODAY, -4));
  await p.reload();
  await expect(p.getByTestId("offer-tiffin_list")).toContainText("Kapil ordered on 5 days in two weeks");
  await p.getByTestId("offer-not-now").click();
  await staysAway(p.getByTestId("offer-tiffin_list"));
  await expect.poll(() => row(cook, "tiffin_list", "no_count || ' ' || (quiet_until between now() + interval '14 days' and now() + interval '16 days')")).toBe("1 true");
  await newVisit(p);
  await decided(p, () => p.reload());
  await staysAway(offer(p));

  sql(`insert into public.page_open_count (business_id, source, n) values ('${kitchen}', 'wa', 3)`);
  await newVisit(p);
  await p.goto("/host");
  // Two weeks before a festival the special menu comes first.
  const festival = comingFestival(TODAY);
  const first = p.getByTestId(festival ? "offer-special_menu" : "offer-poster");
  await expect(first).toContainText(festival ? "is coming up" : "Opened 3 times from shared links");
  // Without a network: it says so, the question stays, and nothing was turned on.
  await p.context().setOffline(true);
  await first.getByTestId("offer-turn-on").click();
  await expect(p.getByText("Couldn't save. Try again.")).toBeVisible();
  await p.context().setOffline(false);
  await expect(first.getByTestId("offer-turn-on")).toBeEnabled();
  expect(sql(`select count(*) from public.host_extra where profile_id = '${cook.id}' and is_on`)).toBe("0");
  await first.getByTestId("offer-never").click();
  await staysAway(offer(p));
  await expect(toast(p, "Extra tools stays in More")).toBeVisible();
  await expect.poll(() => row(cook, "reminder", "quiet_until = 'infinity'")).toBe("t");
  // For good, and for every tool: also after every rest has ended.
  sql(`update public.host_extra set quiet_until = now() - interval '1 day' where profile_id = '${cook.id}' and tool <> 'reminder'`);
  for (const at of ["/host", "/host/food/orders"]) {
    await newVisit(p);
    await decided(p, () => p.goto(at));
    await staysAway(offer(p), at);
  }
  await p.goto("/host/more/tools"); // still there to turn on
  await expect(tool(p, "tiffin_list").getByTestId("tool-turn-on")).toBeVisible();
});

test("R4b-6 · the reminder: not on opening the app, not on Mark attendance, not offline, not while a trial waits; back on Today after a job it gives one reason", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { host, p, page, batch } = await busyHost(browser, baseURL!);
  await decided(p, () => p.goto("/host/today"));
  await staysAway(sheet(p));

  // A trial waits: the job is done, and nothing asks.
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const trial = sql(`insert into public.trial_request (batch_id, business_id, requester_id, child_first_name, age_band, child_key, slot_date, slot_start, slot_end, status)
                     values ('${batch}', '${page}', '${neha.id}', 'Ishaan', '5-7', 'k${tag()}', '${addDays(TODAY, 2)}', '06:00', '07:00', 'requested') returning id`);
  await decided(p, () => job(p));
  await undoIsGone(p);
  await staysAway(sheet(p));
  sql(`delete from public.trial_request where id = '${trial}'`);

  // The app opened again, with the same finished job behind her: still nothing.
  await decided(p, () => p.goto("/host/today"));
  await undoIsGone(p);
  await staysAway(sheet(p));

  // No connection when she comes back: nothing.
  again(batch);
  await decided(p, () => job(p, () => p.evaluate(() => Object.defineProperty(navigator, "onLine", { value: false, configurable: true }))));
  await undoIsGone(p);
  await staysAway(sheet(p));
  await expect.poll(() => row(host, "reminder", "count(*)"), "and its 15 days have not begun").toBe("0");

  // Everything right: a job, back on Today. On Mark attendance itself nothing asks.
  again(batch);
  await newVisit(p);
  await job(p, async () => {
    await expect(p.getByTestId("att-undo")).toBeVisible(); // F4: the one Undo stays here
    await undoIsGone(p, true);
    await staysAway(sheet(p));
  });
  await comes(p);
  await expect(sheet(p)).toHaveAttribute("data-tool", "waitlist");
  await expect(sheet(p)).toContainText("Beginners is full: 2 of 2");
  await expect.poll(() => row(host, "reminder", "quiet_until between now() + interval '14 days' and now() + interval '16 days'")).toBe("t");
  await sheet(p).getByTestId("reminder-turn-on").click();
  await p.waitForURL((u) => u.pathname === `/host/batches/${batch}/waitlist`); // 1 tap, on its first step
  expect(extraOn(host.id, "waitlist")).toBe("true");
});

test("R4b-7 · the reminder's answers: Not now rests 15 days, a later one 30; Don't remind me is for good", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { host, p, batch } = await busyHost(browser, baseURL!);
  const rested = () => sql(`update public.host_extra set quiet_until = now() - interval '1 minute' where profile_id = '${host.id}' and quiet_until <> 'infinity'`);
  const back = async () => {
    again(batch);
    await newVisit(p);
    await job(p);
  };
  await back();
  await comes(p);
  await sheet(p).getByTestId("reminder-not-now").click();
  await expect(sheet(p)).toBeHidden();
  await expect.poll(() => row(host, "reminder", "no_count || ' ' || (quiet_until < now() + interval '16 days')")).toBe("1 true");
  // The same day, another job, another visit: it stays away.
  await decided(p, back);
  await undoIsGone(p);
  await staysAway(sheet(p));

  rested();
  await back();
  await comes(p);
  await sheet(p).getByTestId("reminder-not-now").click();
  await expect.poll(() => row(host, "reminder", "no_count || ' ' || (quiet_until > now() + interval '29 days')")).toBe("2 true");

  rested();
  await back();
  await comes(p);
  await sheet(p).getByTestId("reminder-never").click();
  await expect(sheet(p)).toBeHidden();
  await expect.poll(() => row(host, "reminder", "quiet_until = 'infinity'")).toBe("t");
  rested();
  await decided(p, back);
  await undoIsGone(p);
  await staysAway(sheet(p));
  await expect(p.getByTestId("today-batch").or(p.locator('[data-lead="1"]')).first()).toBeVisible();
});

test("R4b-8 · On but not used for a month: one offer to hide it; Keep it never asks again, and nothing is deleted", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const { host, p, batch } = await busyHost(browser, baseURL!);
  sql(`update public.batch set capacity = 9 where id = '${batch}';
       insert into public.host_extra (profile_id, tool, is_on, on_at, opened_at, used_at) select '${host.id}', t, true, now() - interval '50 days', now() - interval '45 days', now() - interval '31 days' from unnest('{fee_types,poster}'::text[]) t`);
  await job(p);
  await comes(p);
  await expect(sheet(p)).toHaveAttribute("data-hide", "true");
  await expect(sheet(p)).toContainText("Per-class and one-time fees: not used for a month");
  await sheet(p).getByTestId("reminder-keep").click();
  await expect.poll(() => row(host, "fee_types", "is_on || ' ' || (quiet_until = 'infinity')")).toBe("true true");
  sql(`update public.host_extra set quiet_until = now() - interval '1 minute' where profile_id = '${host.id}' and tool = 'reminder'`);
  again(batch);
  await newVisit(p);
  await job(p);
  await comes(p);
  await expect(sheet(p)).toHaveAttribute("data-tool", "poster");
  await sheet(p).getByTestId("reminder-hide").click();
  await expect(toast(p, "Off. Nothing is deleted.")).toBeVisible();
  await expect.poll(() => extraOn(host.id, "poster")).toBe("false");
  expect(extraOn(host.id, "fee_types")).toBe("true");
});

/** ★ R4b-b · `back`: marks a class and stands on Today again, a new visit. `unasked`: no question came, and it doesn't count as asked. */
function askedLater(host: Person, p: Page, batch: string) {
  const back = async () => {
    again(batch);
    await newVisit(p);
    await job(p);
    await expect(p.getByTestId("host-today")).toBeVisible();
  };
  const unasked = async (why: string, /** She stands on Mark attendance, where Undo stays (F4). */ onSheet = false) => {
    await undoIsGone(p, onSheet);
    await staysAway(sheet(p), why);
    expect(row(host, "reminder", "count(*)"), `${why}: its 15 days have not begun`).toBe("0");
    expect(await p.evaluate(() => JSON.parse(localStorage.getItem("aangan.prompts.v1") ?? "{}").asked ?? ""), `${why}: the visit's place is free`).not.toContain("tools");
  };
  return { back, unasked };
}

test("R4b-11 · the reminder never meets Undo: Undo stays in Mark attendance's bar, free to tap the whole time; the question comes on Today after a rest; a touch or leaving keeps it away and doesn't count", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { host, p, batch } = await busyHost(browser, baseURL!);
  const { back, unasked } = askedLater(host, p, batch);
  const marked = () => sql(`select count(*) from public.attendance where batch_id = '${batch}' and session_date = '${TODAY}' and status is not null`);

  // F4: she changes her mind while the stamp stands there. Undo is in the button bar, a tap on it lands on it, and no
  // question comes on this screen, however long she looks at it.
  again(batch);
  await newVisit(p);
  await job(p, async () => {
    const undo = p.getByTestId("att-undo");
    await expect(undo).toBeVisible();
    for (let look = 0; look < 40; look++) {
      const there = await undo.evaluate((b) => { const r = b.getBoundingClientRect(); return { free: b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), sheet: !!document.querySelector('[data-testid="tool-reminder"]'), toast: !!document.querySelector("[data-sonner-toast]") }; });
      expect(there, `look ${look}`).toEqual({ free: true, sheet: false, toast: false });
      await frames(p, 9);
    }
  });
  // Back on Today no Undo is left to reach for, and the question still rests first, as long as the line used to stay.
  await expect(p.locator("[data-undo], [data-sonner-toast]")).toHaveCount(0);
  await staysAway(sheet(p), "right after coming back");
  await comes(p); // and only now the question
  expect(row(host, "reminder", "count(*)")).toBe("1");
  sql(`delete from public.host_extra where profile_id = '${host.id}'`);

  // Undo itself: the marks go back, she is still on Mark attendance, and nobody asks.
  again(batch);
  await newVisit(p);
  await job(p, async () => {
    await expect.poll(marked).toBe("2");
    await p.getByTestId("att-undo").click();
    await expect.poll(marked).toBe("0");
    await expect(p.getByTestId("att-said")).toHaveText("Undone");
    await staysAway(sheet(p), "after Undo");
    expect(row(host, "reminder", "count(*)"), "after Undo: its 15 days have not begun").toBe("0");
    await p.getByTestId("all-present").click();
  });
  await p.getByTestId("today-date").click();
  await unasked("after Undo and a touch");

  // A touch anywhere, also one that does nothing.
  await back();
  await p.getByTestId("today-date").click();
  await unasked("after a touch");

  // A touch well into the rest, when she has looked at Today for a while: the finger was on its way.
  await back();
  await staysAway(sheet(p), "while she rests");
  await staysAway(sheet(p), "while she rests");
  await p.getByTestId("today-date").click();
  await unasked("after a touch late in the rest");

  // She goes on to Fees, or puts the app away.
  await back();
  await p.getByTestId("tile-fees").click();
  await p.waitForURL("**/host/fees");
  await unasked("after leaving");
  await back();
  await p.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });
  await unasked("after putting the app away");

  // None of that counted: the next finished job may bring it.
  await back();
  await comes(p);
  await expect.poll(() => row(host, "reminder", "quiet_until > now() + interval '14 days'")).toBe("t");
});

test("R4b-12 · a key, the wheel or the phone's Back keeps the reminder away too, and doesn't count", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { host, p, batch } = await busyHost(browser, baseURL!);
  const { back, unasked } = askedLater(host, p, batch);
  await back();
  await p.keyboard.press("Tab");
  await unasked("after a key");
  await back();
  await p.evaluate(() => void document.body.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 40 })));
  await unasked("after the wheel");
  await back();
  await p.evaluate(() => history.back()); // Leaving without a touch: the swipe from the edge.
  await expect(p.getByTestId("host-today")).toHaveCount(0);
  await expect(p.getByTestId("att-undo")).toBeVisible(); // Back's kept copy of Mark attendance still offers Undo
  await unasked("after Back", true);
  await back();
  await comes(p); // the check itself finds a question that is there
});

test("R4b-9 · Today never grows: with every tool On it has the same words, the same buttons and the same height", async ({ browser, baseURL }) => {
  const { host, p } = await busyHost(browser, baseURL!);
  const look = async () => {
    await decided(p, () => p.goto("/host/today"));
    await animationsDone(p.locator("body"), { subtree: true });
    return p.evaluate(() => {
      const main = document.querySelector("main")!;
      return { text: main.innerText, links: [...main.querySelectorAll("a,button")].map((e) => e.getAttribute("href") ?? e.textContent), height: Math.round(main.getBoundingClientRect().height) };
    });
  };
  const off = await look();
  sql(`insert into public.host_extra (profile_id, tool, is_on, on_at) select '${host.id}', t, true, now() from unnest(array[${ALL.map((k) => `'${k}'`).join()}]) t on conflict (profile_id, tool) do update set is_on = true`);
  expect(await look()).toEqual(off);
});

test("R4b-10 · 320 px, Hindi, Bigger text, the longest names: Extra tools, the offers and the reminder fit and read well", async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000);
  const { host, page, batch } = await busyHost(browser, baseURL!, { name: "Bharatanatyam Mohiniyattam Kuchipudi Odissi Kathakali Class", batch: "Intermediate children evening special ones", kids: ["Venkatanarasimharajuvaripeta", "Lakshmi"] });
  const kitchen = newPage(host.id, "food", "tiffin", `Kitchen ${tag()}`);
  for (let d = 0; d < 5; d++) newOrder(kitchen, "Venkatanarasimharajuvaripeta Rao", "Dal and rice", 1, 12000, addDays(TODAY, -d));
  sql(`insert into public.page_open_count (business_id, source, n) values ('${page}', 'wa', 240);
       update public.student set parent_phone = '9811100000' where business_id = '${page}'`);
  for (const [locale, large] of [["en", false], ["hi", false], ["hi", true]] as const) {
    const label = `${locale}${large ? "-large" : ""}`;
    const { context, page: p } = await sameUser(browser, baseURL!, host, { width: 320, height: 640, locale, large });
    const fits = async (what: string, on?: Locator) => {
      if (on) await expect(on, what).toBeVisible();
      await settled(p);
      await animationsDone(p.locator("body"), { subtree: true });
      await expectFits(p, info, `${label} ${what}`);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "")}-${label}-${what}.png`, scale: "css" });
      expect((await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`), what).toEqual([]);
    };
    const visit = async (url: string) => {
      await p.goto(url);
      await settled(p);
      await newVisit(p);
      await p.reload();
    };
    await p.goto("/host/more/tools");
    await fits("tools-off", p.getByTestId("tools-list"));
    sql(`insert into public.host_extra (profile_id, tool, is_on, on_at) select '${host.id}', t, true, now() from unnest('{waitlist,second_class,pause_fee,discounts,fee_types,poster,tiffin_list,special_menu}'::text[]) t on conflict (profile_id, tool) do update set is_on = true, opened_at = null`);
    await p.reload();
    await expect(tool(p, "poster").getByRole("switch")).toBeVisible();
    await fits("tools-on", p.getByTestId("tools-list"));
    sql(`delete from public.host_extra where profile_id = '${host.id}'; delete from public.host_tool where profile_id = '${host.id}'; delete from public.profile_feature where profile_id = '${host.id}'`);
    await visit(`/host/batches/${batch}`);
    await fits("offer-batch", p.getByTestId("offer-waitlist"));
    await visit("/host/food/orders");
    await fits("offer-orders", p.getByTestId("offer-tiffin_list"));
    again(batch);
    await newVisit(p);
    await job(p);
    await comes(p);
    await fits("reminder", sheet(p));
    await sheet(p).getByTestId("reminder-not-now").click();
    sql(`delete from public.host_extra where profile_id = '${host.id}'`);
    await context.close();
  }
});
