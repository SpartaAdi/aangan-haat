import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, notNearIstMidnight, sql, tag, uuid, type Person } from "./phone-helpers";
import { MONTH, NAMES, TODAY, newBatch, newDue, newPage, newStudent } from "./r2b-seed";
import { openMessage, otherTime, pickDay, tellParents } from "./tell-helpers";

test.afterEach(crossedMidnightCheck);

/**
 * Redesign R2b, part 2 · Message, Change time and Extra class (docs/plans/redesign/PLAN.md §5, §15, §18). Whom a message
 * reached is read from the database, never only from the screen. Part 18 rows 17, 19, 23, 28 and 29 are faults the
 * prototype had: one test each. Every main job counts its taps.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const DANCE = `Meera dance ${RUN}`;
const MUSIC = `Meera music ${RUN}`;
const dow = (d: string) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const MONDAY = addDays(TODAY, 8 - dow(TODAY));
let host: Person;
let other: Person;
let neha: Person;
let ravi: Person;
let dance = "";
let music = "";
let kathak = "";
let junior = "";
let vocal = "";
let farida = "";

const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await l.click(); }, done: async (p: Page) => { taps++; await tellParents(p); }, taps: () => taps };
};
/** Whose parents the newest message of a page went to: "Kathak Aarav". */
const told = (page: string) =>
  sql(`select coalesce(string_agg(split_part(x.name, ' ', 1) || ' ' || s.child_first_name, ',' order by x.name, s.child_first_name), '') from public.host_message_to t
       join public.enrollment e on e.id = t.enrollment_id join public.student s on s.id = e.student_id join public.batch x on x.id = e.batch_id
       where t.message_id = (select id from public.host_message where business_id = '${page}' order by created_at desc limit 1)`);
const messages = (page: string, more = "") => Number(sql(`select count(*) from public.host_message where business_id = '${page}' ${more}`));
const weekly = (batch: string) => sql(`select concat_ws(' ', start_time, end_time, day_times::text) from public.batch where id = '${batch}'`);
const at = (batch: string, day: string) => sql(`select private.batch_start_on('${batch}', '${day}')`);
/** Today → Message, live. */
const fromToday = async (p: Page) => {
  await p.goto("/host/today");
  await untilLive(p.getByTestId("tile-message"));
  const job = counted();
  await job.tap(p.getByTestId("tile-message"));
  await p.waitForURL((u) => u.pathname === "/host/message");
  await untilLive(p.getByTestId("msg-kind-own")); // F4: the five choices
  await expect(p.getByTestId("msg-send")).toHaveCount(0);
  return job;
};
const useDance = async (p: Page) => {
  await p.goto(`/host/go/page/${dance}?to=message`);
  await settled(p);
};

test.beforeAll(async () => {
  await notNearIstMidnight(15);
});

test("setup: a host with two class pages, another host, two parents", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  other = await fastSignIn(browser, baseURL!, "Farida", "Khan", true);
  neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma");
  ravi = await fastSignIn(browser, baseURL!, "Ravi", "Nair");
  for (const h of [host, other]) sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${h.id}'`);
  dance = newPage(host.id, "class", "dance", DANCE, "meera@okaxis");
  music = newPage(host.id, "class", "music", MUSIC);
  farida = newPage(other.id, "class", "art", `Farida art ${RUN}`);
  kathak = newBatch(dance, `Kathak ${RUN}`, { from: "17:00", to: "18:00" });
  junior = newBatch(dance, `Junior ${RUN}`, { from: "19:00", to: "20:00" });
  vocal = newBatch(music, `Vocal ${RUN}`, { from: "11:00", to: "12:00" });
  newStudent(dance, kathak, "Aarav", { profile: neha.id });
  newStudent(dance, kathak, "Bina");
  newStudent(dance, junior, "Chhavi");
  newStudent(music, vocal, "Dev", { profile: ravi.id });
  newStudent(farida, newBatch(farida, `Colours ${RUN}`), "Esha");
  // Extra times On: her classes run every day, so an extra one is a second one.
  sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'scheduling', true)`);
  await useDance(host.page);
});

test("R2b2-1 · a message goes only to the parents of the page and the batch shown; another host and another parent see nothing", { tag: "@critical" }, async () => {
  const p = host.page;
  const secret = `Ghungroos please ${RUN}`;
  await openMessage(p);
  await p.locator(`[data-testid="msg-batch"][data-v="${kathak}"]`).click();
  await p.getByTestId("msg-text").fill(secret);
  await expect(p.getByTestId("msg-send")).toHaveText("Send to 2 parents");
  await tellParents(p);
  const address = p.url();
  expect(told(dance)).toBe("Kathak Aarav,Kathak Bina");
  expect(sql(`select string_agg(parent_profile_id::text, ',') from public.host_message_to where message_id = (select id from public.host_message where business_id = '${dance}' order by created_at desc limit 1)`), "one parent on Aangan").toBe(neha.id);

  // "All my classes" is this page's classes: the music page's parents hear nothing.
  await openMessage(p);
  await p.locator('[data-testid="msg-batch"][data-v="all"]').click();
  await expect(p.getByTestId("msg-all-classes")).toContainText(DANCE);
  await p.getByTestId("msg-text").fill(`Happy new year ${RUN}`);
  await expect(p.getByTestId("msg-send")).toHaveText("Send to 3 parents");
  await tellParents(p);
  expect(told(dance)).toBe("Junior Chhavi,Kathak Aarav,Kathak Bina");
  expect(messages(music)).toBe(0);

  // The other page is chosen by its own button, and then only its parents are told.
  // Until R2b a tap on it changed the page in use but not the screen; so it is tapped to and fro.
  await openMessage(p);
  for (const [name, id] of [[MUSIC, music], [DANCE, dance], [MUSIC, music]] as const) {
    await p.getByTestId("door-switch").getByRole("link", { name }).click();
    await expect(p.getByTestId("door-switch").getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    // F4: the other page opens on its five choices; "Write my own" there writes to that page.
    await expect(p.getByTestId("msg-send")).toHaveCount(0);
    await p.getByTestId("msg-kind-own").click();
    await expect(p.locator('input[name="page"]')).toHaveValue(id);
  }
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("msg-text").fill(`Sa re ga ${RUN}`);
  await tellParents(p);
  expect(told(music)).toBe("Vocal Dev");

  // Neha reads hers; Ravi reads his and nothing of the dance page; Farida gets nowhere with the address.
  const shows = async (who: Person, path: string, text: string) => {
    await who.page.goto(path);
    await settled(who.page);
    return (await who.page.locator("body").innerText()).includes(text);
  };
  expect(await shows(neha, "/updates", secret)).toBe(true);
  expect(await shows(ravi, "/updates", `Sa re ga ${RUN}`)).toBe(true);
  expect(await shows(ravi, "/updates", secret)).toBe(false);
  for (const who of [other, neha, ravi]) {
    expect(await shows(who, address, secret), "only who sent it").toBe(false);
    expect(who.page.url()).not.toContain("/sent");
  }
  // The very same post, with the other host's sign-in: nothing goes out.
  await useDance(p);
  await openMessage(p);
  await p.getByTestId("msg-text").fill(`Mine ${RUN}`);
  const [sent] = await Promise.all([p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/host/message")), tellParents(p)]);
  const before = messages(dance);
  const headers = { ...sent.headers(), cookie: (await other.context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") };
  await other.context.request.post(sent.url(), { headers, data: sent.postDataBuffer()! });
  expect(messages(dance)).toBe(before);
  expect(messages(farida)).toBe(0);
});

test("R2b2-2 · a double tap, a lost connection, a lost answer: one message, one extra class; the words stay", { tag: "@critical" }, async () => {
  const p = host.page;
  const body = `Once only ${RUN}`;
  const one = () => messages(dance, `and body = '${body}'`);
  await openMessage(p);
  await p.getByTestId("msg-text").fill(body);
  // No signal: a plain sentence, and every word is still there.
  await p.route("**/host/message**", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await p.getByTestId("msg-send").click();
  await expect(p.getByTestId("msg-problem")).toBeVisible();
  await expect(p.getByTestId("msg-text")).toHaveValue(body);
  expect(one()).toBe(0);
  await p.unroute("**/host/message**");
  // Sent, but the answer never came back: the second tap finds the first message.
  await p.route("**/host/message**", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    await r.fetch();
    await r.abort();
  });
  await p.getByTestId("msg-send").click();
  await expect.poll(one).toBe(1);
  await expect(p.getByTestId("msg-problem")).toBeVisible();
  await p.unroute("**/host/message**");
  await p.getByTestId("msg-send").dblclick();
  await p.waitForURL((u) => u.pathname === "/host/message/sent");
  expect(one()).toBe(1);
  // Back, and the same tap again: still the same message.
  await p.goBack();
  await p.waitForURL((u) => u.pathname === "/host/message");

  const day = addDays(TODAY, 3);
  const extras = () => sql(`select count(*) from public.batch_extra_slot where batch_id = '${kathak}' and session_date = '${day}'`);
  const before = messages(dance);
  await p.goto(`/host/today/extra?batch=${kathak}&date=${day}`);
  await untilLive(p.getByTestId("msg-send"));
  await p.route("**/host/today/extra**", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    await r.fetch();
    await r.abort();
  });
  await p.getByTestId("msg-send").click();
  await expect.poll(extras).toBe("1");
  await expect(p.getByTestId("msg-problem")).toBeVisible();
  await p.unroute("**/host/today/extra**");
  await p.getByTestId("msg-send").dblclick();
  await p.waitForURL((u) => u.pathname === "/host/message/sent");
  expect(extras()).toBe("1");
  expect(messages(dance)).toBe(before + 1);
});

test("R2b2-3 · words typed before the page's code has loaded are sent, also when it never loads", { tag: "@critical" }, async () => {
  const p = host.page;
  for (const never of [false, true]) {
    const body = `${never ? "No code" : "Early words"} ${RUN}`;
    let go!: () => void;
    const gate = new Promise<void>((d) => (go = d));
    await p.route("**/_next/static/chunks/**", async (r) => (await gate, never ? r.abort() : r.continue()));
    if (never) go();
    await p.goto("/host/message", { waitUntil: "domcontentloaded" });
    // F4: the five choices come first. Each is a real address, so "Write my own" opens without the page's code too.
    await p.getByTestId("msg-kind-own").click();
    // (Not "load": the page's code is held back on purpose, and "load" would wait for it.)
    await p.waitForURL((u) => u.pathname === "/host/message" && u.searchParams.get("kind") === "own", { waitUntil: "domcontentloaded" });
    await p.getByTestId("msg-text").fill(body);
    await p.locator(`[data-testid="msg-batch"][data-v="${junior}"]`).click();
    if (!never) {
      go();
      await untilLive(p.getByTestId("msg-send"));
      await expect(p.getByTestId("msg-text")).toHaveValue(body);
      await expect(p.getByTestId("msg-send")).toHaveText("Send to 1 parent");
    }
    await p.getByTestId("msg-send").click();
    await p.waitForURL((u) => u.pathname === "/host/message/sent");
    expect(sql(`select body from public.host_message where business_id = '${dance}' order by created_at desc limit 1`)).toBe(body);
    expect(told(dance), "the batch she picked early").toBe("Junior Chhavi");
    await p.unroute("**/_next/static/chunks/**");
  }
});

test("R2b2-4 · No class: 3 taps from Today; the next class is chosen, both parents told, and it can come back", async () => {
  const p = host.page;
  const job = await fromToday(p);
  await job.tap(p.getByTestId("msg-kind-no"));
  const batch = await p.locator('input[name="batch"]:checked').inputValue();
  const day = await p.getByTestId("day-chip").locator("input:checked").inputValue();
  await expect(p.getByTestId("msg-ready")).not.toBeEmpty();
  await job.done(p);
  expect(job.taps()).toBe(3);
  expect(sql(`select count(*) from public.batch_cancel where batch_id = '${batch}' and session_date = '${day}'`)).toBe("1");
  expect(sql(`select count(*) from public.batch_cancel c join public.batch b on b.id = c.batch_id where b.business_id in ('${dance}', '${music}')`), "nothing else").toBe("1");
  await p.getByTestId("msg-on-after-all").click();
  await tellParents(p);
  expect(sql(`select count(*) from public.batch_cancel where batch_id = '${batch}'`)).toBe("0");
});

test("R2b2-4b · own words: 3 taps from Today, the next batch is chosen already", async () => {
  const p = host.page;
  const words = `Bring a water bottle ${RUN}`;
  const job = await fromToday(p);
  await job.tap(p.getByTestId("msg-kind-own")); // F4: this tap also puts the cursor in the box
  await expect(p.getByTestId("msg-text")).toBeFocused();
  await p.keyboard.type(words);
  await job.done(p);
  expect(job.taps()).toBe(3);
  expect(sql(`select count(*) from public.host_message where business_id = '${dance}' and body = '${words}'`)).toBe("1");
});

test("R2b2-5 · part 18, rows 17, 19 and 23 · Only this day: 4 taps, only that day; the message is ready; “on Aangan · on WhatsApp”, never “everybody gets an alert”", async () => {
  const p = host.page;
  const was = weekly(kathak);
  const job = await fromToday(p);
  if ((await p.locator('input[name="batch"]:checked').inputValue()) !== kathak) await p.locator(`[data-testid="msg-batch"][data-v="${kathak}"]`).click(); // late in the evening the next batch is another one
  await job.tap(p.getByTestId("msg-kind-time"));
  await p.waitForURL((u) => u.pathname === `/host/batches/${kathak}/time`);
  await untilLive(p.getByTestId("msg-send"));
  const day = await p.getByTestId("day-chip").locator("input:checked").inputValue();
  await job.tap(p.locator('[data-testid="time-chip"][data-v="18:00-19:00"]'));
  // Row 19: ready before the tap, with the new and the usual time.
  await expect(p.getByTestId("msg-ready")).toContainText("6–7 PM");
  await expect(p.getByTestId("msg-ready")).toContainText("5–6 PM");
  // Row 23.
  await expect(p.getByTestId("msg-reach")).toHaveText("1 on Aangan · 1 on WhatsApp");
  await job.done(p);
  expect(job.taps()).toBe(4);
  await expect(p.getByTestId("msg-sent-app")).toHaveText("Sent in the app to 1 parent");
  await expect(p.locator("main")).not.toContainText(/alert/i);
  await expect(p.getByTestId("msg-body")).toContainText("6–7 PM");
  // Row 17: that one date, and the weekly time is untouched.
  expect(weekly(kathak)).toBe(was);
  expect(sql(`select string_agg(session_date::text || ' ' || start_time, ',') from public.batch_time_change where batch_id = '${kathak}'`)).toBe(`${day} 18:00`);
  expect(told(dance)).toBe("Kathak Aarav,Kathak Bina");
  sql(`delete from public.batch_time_change where batch_id = '${kathak}'`);
});

test("R2b2-6 · part 18, row 29 · Every week: 5 taps; this week keeps its times, the message and every screen say from which Monday", { tag: "@critical" }, async () => {
  const p = host.page;
  const code = sql(`select page_code from public.business where id = '${dance}'`);
  await p.goto(`/host/message?batch=${kathak}`);
  await untilLive(p.getByTestId("msg-kind-time"));
  const job = counted();
  await job.tap(p.getByTestId("msg-kind-time")); // after "Message" on Today
  await p.waitForURL((u) => u.pathname === `/host/batches/${kathak}/time`);
  await untilLive(p.getByTestId("msg-send"));
  await job.tap(p.getByTestId("time-scope-pick").nth(1));
  await job.tap(p.locator('[data-testid="time-chip"][data-v="18:00-19:00"]'));
  const from = sql(`select to_char('${MONDAY}'::date, 'Dy, FMDD Mon')`);
  await expect(p.getByTestId("time-scope-note")).toContainText(from);
  await expect(p.getByTestId("msg-ready")).toContainText(from);
  await expect(p.getByTestId("msg-ready")).toContainText("6–7 PM");
  await job.done(p);
  expect(1 + job.taps()).toBe(5);
  await expect(p.getByTestId("msg-did")).toContainText(from);
  for (let d = TODAY; d < MONDAY; d = addDays(d, 1)) expect(at(kathak, d), `${d} is this week`).toBe("17:00");
  for (const n of [0, 3, 6, 20]) expect(at(kathak, addDays(MONDAY, n))).toBe("18:00");
  expect(sql(`select count(*) from public.batch_time_change where batch_id = '${kathak}'`)).toBe("0");
  // Today, the attendance sheet, the parent and the public page: the old time now, the new one from Monday.
  await p.goto("/host/today");
  await expect(p.getByTestId("today-batch").filter({ hasText: `Kathak ${RUN}` })).toContainText("5–6 PM");
  await neha.page.goto("/activities");
  await expect(neha.page.locator("main")).toContainText(from);
  await p.goto(`/p/${code}`);
  await expect(p.getByTestId("public-from").first()).toContainText(from);
  // And back again before Monday: nothing waits any more.
  await p.goto(`/host/batches/${kathak}/time`);
  await expect(p.getByTestId("time-waiting")).toContainText(from);
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("time-scope-pick").nth(1).click();
  await otherTime(p, "17:00", "18:00");
  await tellParents(p);
  expect(sql(`select times_before is null from public.batch where id = '${kathak}'`)).toBe("t");
  expect(at(kathak, MONDAY)).toBe("17:00");
});

test("R2b2-7 · part 18, row 28 · Extra class: 2 taps to reach, 3 to finish; a second one leaves the other batch's alone, a third stands on Today", { tag: "@critical" }, async () => {
  const p = host.page;
  sql(`delete from public.batch_extra_slot where batch_id in ('${kathak}', '${junior}')`);
  const theirs = uuid(sql(`insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time) values ('${junior}', '${TODAY}', '21:00', '22:00') returning id`));
  const job = await fromToday(p);
  await job.tap(p.getByTestId("msg-kind-extra"));
  await p.waitForURL((u) => u.pathname === "/host/today/extra");
  await untilLive(p.getByTestId("msg-send"));
  expect(job.taps(), "to reach").toBe(2);
  const batch = await p.locator('input[name="batch"]:checked, input[name="batch"][type="hidden"]').first().inputValue();
  await job.done(p);
  expect(job.taps(), "to finish").toBe(3);
  expect(sql(`select count(*) from public.batch_extra_slot where batch_id = '${batch}' and id <> '${theirs}'`)).toBe("1");
  await expect(p.getByTestId("msg-share-wa")).toBeVisible();
  await expect(p.getByTestId("msg-share-copy")).toBeVisible();
  // Two more for one batch today.
  for (const [a, b] of [["20:00", "21:00"], ["21:00", "22:00"]] as const) {
    await p.goto(`/host/today/extra?batch=${kathak}&date=${TODAY}`);
    await untilLive(p.getByTestId("msg-send"));
    await otherTime(p, a, b);
    await tellParents(p);
  }
  expect(sql(`select count(*) from public.batch_extra_slot where id = '${theirs}'`), "the other batch's class").toBe("1");
  await p.goto("/host/today");
  const list = p.locator("main");
  await expect(list).toContainText("8–9 PM");
  await expect(list).toContainText("9–10 PM");
  expect(sql(`select string_agg(start_time, ',' order by start_time) from public.batch_extra_slot where session_date = '${TODAY}' and batch_id = '${kathak}'`)).toBe("20:00,21:00");
  sql(`delete from public.batch_extra_slot where batch_id in ('${kathak}', '${junior}')`);
});

test("R2b2-8 · Holiday: 3 taps and the dates; only this page's classes are off", async () => {
  const p = host.page;
  const [a, b] = [addDays(TODAY, 20), addDays(TODAY, 21)];
  const job = await fromToday(p);
  await job.tap(p.getByTestId("msg-kind-hol"));
  await p.getByTestId("msg-from").fill(a);
  await p.getByTestId("msg-to-date").fill(b);
  await p.locator('[data-testid="msg-batch"][data-v="all"]').click();
  await expect(p.getByTestId("msg-holiday-days")).toHaveText("4 class days off");
  await job.done(p);
  expect(job.taps(), "without the dates, which only she knows").toBe(3);
  expect(sql(`select count(*) from public.batch_cancel where batch_id in ('${kathak}', '${junior}') and session_date in ('${a}', '${b}')`)).toBe("4");
  expect(sql(`select count(*) from public.batch_cancel where batch_id = '${vocal}'`)).toBe("0");
});

test("R2b2-9 · ★8 Last time: 3 taps; only the host's own words to the whole batch, and a date that is over is said first", { tag: "@critical" }, async () => {
  const p = host.page;
  const old = addDays(TODAY, -6);
  const said = sql(`select to_char('${old}'::date, 'Dy, FMDD Mon')`);
  sql(`delete from public.host_message where business_id = '${dance}'`);
  const put = (body: string, own: string, days: number, batch = kathak) => sql(`insert into public.host_message (business_id, batch_id, kind, body, created_by, created_at, own_to_all) values ('${dance}', '${batch}', 'custom', '${body}', '${host.id}', now() - interval '${days} days', ${own})`);
  put(`Shoes on ${said}, please. ${RUN}`, "true", 8);
  put(`Aarav: fee is late ${RUN}`, "null", 2); // to one parent
  put(`For Junior ${RUN}`, "true", 1, junior);
  await p.goto(`/host/message?batch=${kathak}`);
  await untilLive(p.getByTestId("msg-last")); // F4: on the start screen, under the five choices: still one tap
  const job = counted();
  await expect(p.getByTestId("msg-last")).toContainText(`Shoes on ${said}`);
  await expect(p.locator("main")).not.toContainText("fee is late");
  await job.tap(p.getByTestId("msg-last"));
  await expect(p.getByTestId("msg-text")).toHaveValue(`Shoes on ${said}, please. ${RUN}`);
  await expect(p.getByTestId("msg-old")).toContainText(`This date is over: ${said}`);
  await p.getByTestId("msg-text").fill(`Shoes on Friday, please. ${RUN}`);
  await expect(p.getByTestId("msg-old")).toHaveCount(0);
  await job.done(p);
  expect(1 + job.taps(), "Message, Last time, Send").toBe(3);
  expect(told(dance)).toBe("Kathak Aarav,Kathak Bina");
  // The other batch has its own, the other host has none of it.
  await p.goto(`/host/message?batch=${junior}`);
  await expect(p.getByTestId("msg-last")).toContainText(`For Junior ${RUN}`);
  await other.page.goto("/host/message");
  await expect(other.page.getByTestId("msg-kinds")).toBeVisible();
  await expect(other.page.getByTestId("msg-last")).toHaveCount(0);
  await untilLive(other.page.getByTestId("msg-kind-own"));
  await other.page.getByTestId("msg-kind-own").click();
  await expect(other.page.getByTestId("msg-text")).toBeVisible();
  await expect(other.page.getByTestId("msg-last")).toHaveCount(0);
});

test("R2b2-10 · 20 messages today: the class is saved all the same, and the message is there for WhatsApp and Copy; her own words stay in the box", async () => {
  const p = host.page;
  sql(`select count(public.rate_limit_hit('message_send', md5('${host.id}'), 20, 86400)) from generate_series(1, 20)`); // the app's own counter
  const before = messages(dance);
  const day = addDays(TODAY, 9);
  await p.goto(`/host/message?kind=cancel&batch=${kathak}`);
  await pickDay(p, day);
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("msg-send").click();
  await expect(p.getByTestId("tell-saved")).toHaveAttribute("data-why", "busy");
  expect(sql(`select count(*) from public.batch_cancel where batch_id = '${kathak}' and session_date = '${day}'`)).toBe("1");
  expect(messages(dance)).toBe(before);
  expect(decodeURIComponent((await p.getByTestId("msg-share-wa").getAttribute("href"))!)).toContain("wa.me");
  await expect(p.getByTestId("msg-share-copy")).toBeVisible();
  await openMessage(p);
  await p.getByTestId("msg-text").fill(`One too many ${RUN}`);
  await p.getByTestId("msg-send").click();
  await expect(p.getByTestId("msg-problem")).toBeVisible();
  await expect(p.getByTestId("msg-text")).toHaveValue(`One too many ${RUN}`);
  sql(`delete from public.host_message where business_id = '${dance}'; delete from public.batch_cancel where batch_id = '${kathak}'`);
});

test("R2b2-11 · R2b-a · Remind all goes on where the host stopped; gone the next day, gone after sign-out, nothing for another account on this phone", { tag: "@critical" }, async () => {
  const p = host.page;
  const fees: string[] = [];
  for (const name of NAMES.slice(0, 4)) fees.push(newDue(dance, newStudent(dance, kathak, name).id, MONTH, 1500));
  newDue(farida, newStudent(farida, sql(`select id from public.batch where business_id = '${farida}' limit 1`), "Zoya").id, MONTH, 900);
  await host.context.route("https://wa.me/**", (r) => r.fulfill({ body: "WhatsApp" }));
  const asked: string[] = [];
  p.on("request", (r) => asked.push(`${r.url()} ${r.postData() ?? ""}`));
  const start = async (page = dance) => {
    await p.goto(`/host/fees?p=${page}`);
    await untilLive(p.getByTestId("remind-all"));
    await p.getByTestId("remind-all").click();
    return p.getByTestId("remind");
  };
  const send = async () => {
    const [tab] = await Promise.all([host.context.waitForEvent("page"), p.getByTestId("remind-next").click()]);
    await tab.close();
  };
  const all = Number(await (await start()).getAttribute("data-of"));
  // A double tap opens WhatsApp for the same parent; the next one is not jumped over.
  await p.getByTestId("remind-next").dblclick();
  await expect(p.getByTestId("remind")).toHaveAttribute("data-at", "2");
  await expect.poll(() => host.context.pages().length).toBeGreaterThan(1);
  for (const tab of host.context.pages()) if (tab !== p) await tab.close();
  await expect(p.getByTestId("remind")).toHaveAttribute("data-at", "2");
  await send();
  await expect(p.getByTestId("remind")).toHaveAttribute("data-at", "3");
  const stored = () => p.evaluate(() => Object.fromEntries(Object.entries(window.localStorage).filter(([k]) => /remind|opened|told/i.test(k))));
  const kept = await stored();
  expect(Object.keys(kept)).toEqual(["aangan.opened"]);
  const v = JSON.parse(kept["aangan.opened"]!) as { day: string; ids: string[] };
  expect(Object.keys(v).sort(), "today and ids, no name, number or amount").toEqual(["day", "ids"]);
  expect(v.day).toBe(TODAY);
  expect(v.ids).toHaveLength(2);
  for (const id of v.ids) expect(sql(`select count(*) from public.due where id = '${uuid(id)}' and business_id = '${dance}'`)).toBe("1");
  // The phone closed Aangan while WhatsApp was open: the same place, the first two are not asked again.
  await expect(await start()).toHaveAttribute("data-of", String(all - 2));
  await expect(p.getByTestId("remind-today")).toContainText("already opened for 2 parents today");
  expect(asked.filter((a) => a.includes("aangan.opened") || a.includes(kept["aangan.opened"]!)), "never sent to us").toEqual([]);

  // The next day.
  await p.clock.setFixedTime(new Date(Date.now() + 24 * 3600_000));
  await expect(await start()).toHaveAttribute("data-of", String(all));
  await expect(p.getByTestId("remind-today")).toHaveCount(0);
  expect(await stored(), "gone from the phone too").toEqual({});
  await p.clock.setFixedTime(new Date());

  // Sign-out, and what an older version of the app had left behind.
  await start();
  await send();
  await p.evaluate(() => window.localStorage.setItem("aangan.told.x.2026-12-01", '["a"]'));
  expect(Object.keys(await stored())).toHaveLength(2);
  await p.goto("/host/more");
  await untilLive(p.getByRole("button", { name: "Sign out" }));
  await p.getByRole("button", { name: "Sign out" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/host"));
  await settled(p);
  await expect.poll(stored).toEqual({});
  // Someone else on the same phone.
  await host.context.clearCookies();
  await host.context.addCookies(await other.context.cookies());
  await expect(await start(farida)).toHaveAttribute("data-at", "1");
  await expect(p.getByTestId("remind-today")).toHaveCount(0);
});
