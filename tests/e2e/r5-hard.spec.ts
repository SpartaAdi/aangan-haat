import type { Browser, Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { animationsDone, cantCome, hasLocalSupabase, noHorizontalOverflow, settled, untilLive } from "./helpers";
import { hostOf } from "./journey-helpers";
import { addDays, crossedMidnightCheck, digits, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { dueOf, NAMES, newBatch, newOrder, newPage, newStudent, TODAY } from "./r2b-seed";

/**
 * R5a, part C · the daily jobs (mark attendance, a fee, an order, the parent's "Can't come?" and "I've paid") under each
 * hard condition. Each test makes its own people and reads the database after every job.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.beforeEach(() => notNearIstMidnight(10));
test.afterEach(crossedMidnightCheck);

type Day = { run: string; host: Person; neha: Person; biz: string; kitchen: string; batch: string; kids: { id: string; phone: string }[]; riya: { id: string; phone: string }; order: string };

/** A host with a class of `n` and a kitchen with an order, and a parent whose child is in the class. */
async function aDay(browser: Browser, baseURL: string, o: { n?: number; names?: string[]; page?: string } = {}): Promise<Day> {
  const run = tag();
  const host = await hostOf(browser, baseURL, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL, "Neha", "Gupta");
  const biz = newPage(host.id, "class", "dance", o.page ?? `Kathak ${run}`, `asha${run}@okaxis`);
  const kitchen = newPage(host.id, "food", "tiffin", `Kitchen ${run}`, `asha${run}@okaxis`);
  const batch = newBatch(biz, `Kathak ${run}`, { from: "00:01", to: "23:58", cap: 200 }); // on now, whatever the hour
  const kids = (o.names ?? NAMES.slice(0, o.n ?? 3)).map((n) => newStudent(biz, batch, n));
  const riya = newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile) });
  return { run, host, neha, biz, kitchen, batch, kids, riya, order: newOrder(kitchen, "Sana", "Rajma rice", 2, 14000, TODAY) };
}
const marks = (d: Day) => sql(`select coalesce(string_agg(status || ' ' || n, ', ' order by status), 'none') from (select status, count(*) n from public.attendance where batch_id = '${d.batch}' and session_date = '${TODAY}' group by status) x`);
const orderIs = (d: Day) => sql(`select status || ' ' || coalesce(paid_method, '-') from public.food_order where id = '${d.order}'`);
const notices = (d: Day) => sql(`select coalesce(string_agg(kind, ' ' order by kind), 'none') from public.attendance_notice where enrollment_id = '${d.riya.id}' and cancelled_at is null`);
const close = (d: Day, ...more: { context: { close(): Promise<void> } }[]) => Promise.all([d.host, d.neha, ...more].map((x) => x.context.close()));

/** The day itself, the way a person does it; `look` runs on every screen once it stands. */
async function theDay(d: Day, h: Page, r: Page, look: (p: Page, label: string) => Promise<void> = async () => undefined) {
  // The parent first: her note stands on the host's sheet.
  await r.goto("/");
  await expect(r.getByTestId("child-day")).toContainText("Riya");
  await look(r, "parent home");
  const sheet = await cantCome(r);
  await animationsDone(sheet);
  await look(r, "can't come");
  await sheet.getByTestId("btn-absent").click();
  await expect.poll(() => notices(d)).toBe("absent");
  await r.getByTestId("note-done").click();
  await untilLive(r.getByTestId("day-pay"));
  await r.getByTestId("day-pay").click();
  await r.getByTestId("parent-said").click();
  await expect.poll(() => dueOf(d.riya.id)).toBe("due 1500 said");

  await h.goto("/host/today");
  await untilLive(h.getByTestId("tile-attendance"));
  await look(h, "today");
  await h.getByTestId("tile-attendance").click();
  await h.waitForURL("**/host/attendance/**");
  const aarav = h.getByTestId("att-row").filter({ hasText: "Aarav" }).getByRole("button").first();
  await untilLive(aarav);
  await look(h, "attendance");
  await aarav.click(); // the first tap on a name says absent, the second takes it back
  await expect.poll(() => marks(d)).toBe("absent 1");
  await h.mouse.move(1, 1); // a resting mouse holds the Undo bar on the screen; a finger doesn't
  await aarav.click();
  await expect.poll(() => marks(d)).toBe("present 1");
  await untilLive(h.getByTestId("all-present"));
  await h.getByTestId("all-present").click();
  await expect.poll(() => marks(d)).toBe(`absent 1, present ${d.kids.length}`); // Riya's parent said so
  await h.goto("/host/fees");
  const fee = h.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Aarav" });
  await untilLive(fee.getByTestId("pay-ask"));
  await look(h, "fees");
  await fee.getByTestId("pay-ask").click();
  await fee.getByTestId("pay-cash").click();
  await expect.poll(() => dueOf(d.kids[0]!.id)).toBe("paid cash 1500");
  await h.goto("/host/today");
  const row = h.getByTestId("order-row").filter({ hasText: "Sana" });
  await untilLive(row.getByTestId("order-collected"));
  await row.getByTestId("order-collected").click();
  await expect.poll(() => orderIs(d)).toBe("collected -");
}

const fits = async (p: Page, label: string) => {
  await settled(p);
  expect(await noHorizontalOverflow(p), `${label}: nothing sticks out sideways`).toBe(true);
};

for (const c of [
  { name: "320 px, Hindi, Bigger text", o: { width: 320, height: 568, locale: "hi", large: true } },
  { name: "browser text at 200%", o: { width: 393, height: 740, locale: "en", large: false }, zoom: true },
  { name: "reduced motion", o: { width: 393, height: 740, locale: "en", large: false }, still: true },
] as const) {
  test(`R5-20 · the day with ${c.name}`, async ({ browser, baseURL, browserName }) => {
    test.skip("zoom" in c && browserName !== "chromium", "Android's Chrome setting; an iPhone's Safari narrows the page instead, see 320 px");
    test.setTimeout(120_000);
    const d = await aDay(browser, baseURL!);
    const [h, r] = [await sameUser(browser, baseURL!, d.host, c.o), await sameUser(browser, baseURL!, d.neha, c.o)];
    for (const x of [h, r]) {
      if ("zoom" in c) await (await x.context.newCDPSession(x.page)).send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
      if ("still" in c) await x.page.emulateMedia({ reducedMotion: "reduce" });
    }
    await theDay(d, h.page, r.page, fits);
    await close(d, h, r);
  });
}

test("R5-21 · the day on slow 4G with a slow phone: every job is saved", async ({ browser, baseURL, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can slow the network down");
  test.setTimeout(240_000);
  const d = await aDay(browser, baseURL!);
  for (const x of [d.host, d.neha]) {
    const cdp = await x.context.newCDPSession(x.page);
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  await theDay(d, d.host.page, d.neha.page);
  await close(d);
});

test("R5-22 · the network goes halfway: each job says so, nothing is half saved, and the same tap works once it is back", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const d = await aDay(browser, baseURL!);
  const [h, r] = [d.host.page, d.neha.page];
  const off = (p: Page, on: boolean) => p.context().setOffline(on);
  // An order on Today.
  await h.goto("/host/today");
  const collected = h.getByTestId("order-row").filter({ hasText: "Sana" }).getByTestId("order-collected");
  await untilLive(collected);
  await off(h, true);
  await collected.click();
  await expect(h.getByTestId("error-screen")).toContainText("Check your internet");
  expect(orderIs(d)).toBe("open -");
  await off(h, false);
  await h.reload();
  await untilLive(collected);
  await collected.click();
  await expect.poll(() => orderIs(d)).toBe("collected -");
  // The parent says "I've paid".
  await r.goto("/");
  await untilLive(r.getByTestId("day-pay"));
  await r.getByTestId("day-pay").click();
  await untilLive(r.getByTestId("parent-said"));
  await off(r, true);
  await r.getByTestId("parent-said").click();
  await expect(r.getByTestId("parent-said")).toHaveText("Couldn't save. Check your internet and try again.");
  expect(dueOf(d.riya.id)).toBe("due 1500");
  await off(r, false);
  await r.getByTestId("parent-said").click();
  await expect.poll(() => dueOf(d.riya.id)).toBe("due 1500 said");
  await close(d);
});

test("R5-23 · double taps: one note, one mark, an order that stays collected, one trial answer, one child in the class", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const d = await aDay(browser, baseURL!);
  const [h, r] = [d.host.page, d.neha.page];
  const sheet = await (async () => { await r.goto("/"); return cantCome(r); })();
  await sheet.getByTestId("btn-absent").dblclick();
  await expect(r.getByTestId("notice-status")).toBeVisible();
  expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${d.riya.id}'`), "one note").toBe("1");
  // "Collected" is a switch: the second half of a double tap must not switch it back.
  await h.goto("/host/today");
  const collected = h.getByTestId("order-row").filter({ hasText: "Sana" }).getByTestId("order-collected");
  await untilLive(collected);
  await collected.dblclick();
  await expect.poll(() => orderIs(d)).toBe("collected -");
  await settled(h);
  expect(orderIs(d)).toBe("collected -");
  // Everybody present, twice.
  await h.goto(`/host/attendance/${d.batch}/${TODAY}`);
  await untilLive(h.getByTestId("all-present"));
  await h.getByTestId("all-present").dblclick();
  await expect.poll(() => marks(d)).toBe(`absent 1, present ${d.kids.length}`);
  await settled(h);
  expect(marks(d)).toBe(`absent 1, present ${d.kids.length}`);
  // A trial, accepted and enrolled with two quick taps each.
  sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status)
       values ('${d.biz}', '${d.batch}', '${addDays(TODAY, 1)}', '00:01', '23:58', '${uuid(d.neha.id)}', false, 'Tara', '5-7', 'tara', 'requested')`);
  await h.goto("/host/trials");
  await untilLive(h.getByTestId("trial-accept"));
  await h.getByTestId("trial-accept").dblclick();
  await expect.poll(() => sql(`select status from public.trial_request where batch_id = '${d.batch}'`)).toBe("accepted");
  sql(`update public.trial_request set slot_date = slot_date - 2 where batch_id = '${d.batch}'`);
  await h.goto("/host/trials");
  await untilLive(h.getByTestId("trial-enrol"));
  await h.getByTestId("trial-enrol").dblclick();
  await expect(h.getByTestId("trial-request-done")).toHaveAttribute("data-done", "enrolled");
  expect(sql(`select count(*) from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${d.batch}' and s.child_first_name = 'Tara'`), "Tara once").toBe("1");
  await close(d);
});

test("R5-24 · Back after a job: the screen before it shows what was done, never the old state", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const d = await aDay(browser, baseURL!);
  const [h, r] = [d.host.page, d.neha.page];
  await h.goto("/host/today");
  await untilLive(h.getByTestId("tile-fees"));
  await expect(h.getByTestId("tile-fees")).toContainText("4 fees, 1 food payment not paid yet");
  await h.getByTestId("tile-fees").click();
  await h.waitForURL("**/host/fees**");
  const fee = h.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: "Aarav" });
  await untilLive(fee.getByTestId("pay-ask"));
  await fee.getByTestId("pay-ask").click();
  await fee.getByTestId("pay-cash").click();
  await expect.poll(() => dueOf(d.kids[0]!.id)).toBe("paid cash 1500");
  await h.goBack();
  await h.waitForURL("**/host/today");
  await expect(h.getByTestId("tile-fees")).toContainText("3 fees");
  await untilLive(h.getByTestId("tile-attendance"));
  await h.getByTestId("tile-attendance").click();
  await untilLive(h.getByTestId("all-present"));
  await h.getByTestId("all-present").click();
  await expect.poll(() => marks(d)).toBe("present 4");
  await h.goBack();
  await h.waitForURL("**/host/today");
  await expect(h.locator("main")).toContainText("All marked for today");
  // Back once more, and once forward: the sheet stands as she left it, and nothing offers to mark everybody again.
  await h.goForward();
  await h.waitForURL("**/host/attendance/**");
  await expect(h.getByTestId("att-counter")).toHaveText("4 present · 0 absent · 0 not marked");
  await expect(h.getByTestId("all-present")).toHaveCount(0);
  // One absent, the rest present, off to Today by the tab, and Back: the absent child stays absent, on the screen and in the database.
  await h.getByTestId("att-row").filter({ hasText: "Diya" }).getByRole("button").first().click();
  await expect.poll(() => marks(d)).toBe("absent 1, present 3");
  await settled(h);
  await h.locator('nav a[href="/host/today"]').first().click();
  await h.waitForURL("**/host/today");
  await settled(h);
  await h.goBack();
  await h.waitForURL("**/host/attendance/**");
  await expect(h.getByTestId("att-row").filter({ hasText: "Diya" })).toHaveAttribute("data-status", "absent");
  await expect(h.getByTestId("att-counter")).toHaveText("3 present · 1 absent · 0 not marked");
  await expect(h.getByTestId("all-present")).toHaveCount(0);
  expect(marks(d)).toBe("absent 1, present 3");
  // The parent: a note sent, a look at the class, and back.
  await r.goto("/");
  await (await cantCome(r)).getByTestId("btn-leave").waitFor();
  await r.keyboard.press("Escape");
  await untilLive(r.getByTestId("day-open").first());
  await r.getByTestId("day-open").first().click();
  await r.waitForURL("**/activities/**");
  await r.goBack();
  await expect(r.getByTestId("child-day")).toContainText("Riya");
  await expect(r.getByTestId("cant-come-sheet")).toHaveCount(0);
  await close(d);
});

test("R5-25 · the session ends halfway: nothing is saved in silence, the app asks to sign in and comes back to the same screen", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const d = await aDay(browser, baseURL!);
  const h = d.host.page;
  const out = () => d.host.context.clearCookies({ name: /^sb-/ });
  await h.goto(`/host/attendance/${d.batch}/${TODAY}`);
  await untilLive(h.getByTestId("all-present"));
  const cookies = await d.host.context.cookies();
  await out();
  await h.getByTestId("all-present").click();
  await expect(h.locator("[data-sonner-toast], [role=alert], form input[type=tel]").first()).toBeVisible();
  expect(marks(d), "nothing saved").toBe("none");
  await h.reload();
  await h.waitForURL("**/signin**");
  expect(new URL(h.url()).searchParams.get("next")).toBe(`/host/attendance/${d.batch}/${TODAY}`);
  await d.host.context.addCookies(cookies);
  await h.goto(new URL(h.url()).searchParams.get("next")!);
  await untilLive(h.getByTestId("all-present"));
  await h.getByTestId("all-present").click();
  await expect.poll(() => marks(d)).toBe("present 4");
  await close(d);
});

test("R5-26 · two phones mark the same class: the last tap counts, both see the same after a look, no name twice", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const d = await aDay(browser, baseURL!);
  const two = await sameUser(browser, baseURL!, d.host, { width: 393, locale: "en", large: false });
  const [a, b] = [d.host.page, two.page];
  const url = `/host/attendance/${d.batch}/${TODAY}`;
  await Promise.all([a.goto(url), b.goto(url)]);
  await Promise.all([a, b].map((p) => untilLive(p.getByTestId("all-present"))));
  await Promise.all([a, b].map((p) => p.getByTestId("all-present").click()));
  await expect.poll(() => marks(d)).toBe("present 4");
  const aarav = (p: Page) => p.getByTestId("att-row").filter({ hasText: "Aarav" });
  await aarav(b).getByRole("button").first().click();
  await expect.poll(() => marks(d)).toBe("absent 1, present 3");
  await a.reload();
  await expect(aarav(a)).toHaveAttribute("data-status", "absent");
  expect(sql(`select count(*) from public.attendance where batch_id = '${d.batch}' and session_date = '${TODAY}'`)).toBe("4");
  await close(d, two);
});

for (const n of [0, 1, 12, 200]) {
  test(`R5-27 · a class with ${n} student${n === 1 ? "" : "s"}: attendance, fees, students and message open, count right and fit`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const RUN = tag();
    const host = await hostOf(browser, baseURL!, "Asha", "Menon");
    const biz = newPage(host.id, "class", "dance", `Kathak ${RUN}`, `asha${RUN}@okaxis`);
    const batch = newBatch(biz, `Kathak ${RUN}`, { from: "00:01", to: "23:58", cap: 200 });
    if (n)
      sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
             select '${biz}', (9000000000 + g * 7919 + ${Math.floor(Math.random() * 9e8)})::text, 'Parent ' || g, 'Kid' || chr(65 + g % 26) || chr(97 + g / 26), '5-7', 'host_only' from generate_series(0, ${n - 1}) g returning id)
           insert into public.enrollment (batch_id, student_id, joined_on, status) select '${batch}', id, '${TODAY}'::date - 40, 'active' from s`);
    const p = host.page;
    await p.goto("/host/today");
    await fits(p, `today ${n}`);
    await p.goto(`/host/attendance/${batch}/${TODAY}`);
    await expect(p.getByTestId("att-row")).toHaveCount(n);
    if (n) {
      await untilLive(p.getByTestId("all-present"));
      await p.getByTestId("all-present").click();
      await expect.poll(() => sql(`select count(*) from public.attendance where batch_id = '${batch}' and status = 'present'`), { timeout: 15_000 }).toBe(String(n));
    }
    await fits(p, `attendance ${n}`);
    await p.goto("/host/fees");
    await settled(p);
    if (n) await expect(p.locator("main")).toContainText(`₹${(n * 1500).toLocaleString("en-IN")}`);
    expect(Number(sql(`select count(*) from public.due where business_id = '${biz}'`))).toBe(n);
    await fits(p, `fees ${n}`);
    await p.goto("/host/students");
    await fits(p, `students ${n}`);
    await p.goto("/host/message");
    await fits(p, `message ${n}`);
    await host.context.close();
  });
}

test("R5-28 · very long names, in Hindi with Bigger text at 320 px: every daily screen of host and parent fits, and the jobs work", async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const long = "Venkatanarasimharajuvaripeta";
  const d = await aDay(browser, baseURL!, { names: ["Aarav", long, "Annapoorneshwari Subramaniam"], page: "Annapoorna Balasubramaniam's Bharatanatyam and Carnatic musi" });
  sql(`update public.student set parent_name = ${q(`${long} Balasubramaniam Krishnamurthy`)} where business_id = '${d.biz}' and parent_name <> 'Neha';
       update public.batch set name = ${q("Advanced Bharatanatyam and Carnatic theory, weekend evenings")} where id = '${d.batch}'`);
  const o = { width: 320, height: 568, locale: "hi", large: true } as const;
  const [h, r] = [await sameUser(browser, baseURL!, d.host, o), await sameUser(browser, baseURL!, d.neha, o)];
  await theDay(d, h.page, r.page, fits);
  for (const url of ["/host/students", "/host/message", "/host/trials", "/host"]) {
    await h.page.goto(url);
    await fits(h.page, url);
  }
  await r.page.goto("/activities");
  await fits(r.page, "my classes");
  // Home: the three chips stay on one line and slide.
  await r.page.goto("/");
  await expect(r.page.getByTestId("chips")).toBeVisible();
  const tops = await r.page.locator('[data-testid="chips"] > li').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(tops.length).toBe(3);
  expect(new Set(tops).size, "on one line").toBe(1);
  await fits(r.page, "Home");
  await close(d, h, r);
});

test("R5-29 · at 1280 px with the keyboard only: attendance and a fee, the focus always to be seen", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const d = await aDay(browser, baseURL!);
  const h = await sameUser(browser, baseURL!, d.host, { width: 1280, height: 860, locale: "en", large: false });
  const p = h.page;
  /** Tab until the control holds the focus; on the way every stop shows a ring or an outline. */
  const tabTo = async (id: string, max = 60) => {
    for (let i = 0; i < max; i++) {
      await p.keyboard.press("Tab");
      const at = await p.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        return { id: e.dataset.testid ?? "", text: (e.innerText || e.getAttribute("aria-label") || "").slice(0, 40), seen: s.outlineStyle !== "none" || s.boxShadow !== "none" };
      });
      if (!at) continue;
      expect(at.seen, `focus can't be seen on “${at.text}” (${at.id})`).toBe(true);
      if (at.id === id) return;
    }
    throw new Error(`no way to ${id} with ${max} tabs`);
  };
  await p.goto(`/host/attendance/${d.batch}/${TODAY}`);
  await untilLive(p.getByTestId("all-present"));
  await tabTo("all-present");
  await p.keyboard.press("Enter");
  await expect.poll(() => marks(d)).toBe("present 4");
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("pay-ask").first());
  await tabTo("pay-ask");
  await p.keyboard.press("Enter");
  await expect(p.getByTestId("pay-cash").first()).toBeVisible();
  await tabTo("pay-cash");
  await p.keyboard.press("Enter");
  await expect.poll(() => sql(`select count(*) from public.due where business_id = '${d.biz}' and status = 'paid' and paid_method = 'cash'`)).toBe("1");
  await close(d, h);
});

test("R5-30 · installed on the home screen: opens on the right side, no browser is asked for, the day works", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const d = await aDay(browser, baseURL!);
  const manifest = await (await d.host.page.request.get("/manifest.webmanifest")).json();
  expect([manifest.display, manifest.scope ?? "/"]).toEqual(["standalone", "/"]);
  for (const x of [d.host, d.neha]) {
    await x.context.addInitScript(() => {
      Object.defineProperty(navigator, "standalone", { get: () => true });
      const real = window.matchMedia.bind(window);
      window.matchMedia = (m: string) => (/display-mode:\s*standalone/.test(m) ? ({ matches: true, media: m, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => true } as unknown as MediaQueryList) : real(m));
    });
  }
  await d.host.page.goto(manifest.start_url);
  await d.host.page.waitForURL("**/host/today**");
  await theDay(d, d.host.page, d.neha.page);
  await close(d);
});

test("R5-31 · the network goes at Save: every form keeps what was typed and says so, and the same tap saves once it is back", async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const RUN = tag();
  const host = await hostOf(browser, baseURL!, "Asha", "Menon");
  const biz = newPage(host.id, "class", "dance", `Kathak ${RUN}`, `asha${RUN}@okaxis`);
  const batch = newBatch(biz, `Kathak ${RUN}`);
  const kitchen = newPage(host.id, "food", "tiffin", `Kitchen ${RUN}`, `asha${RUN}@okaxis`);
  const craft = newPage(host.id, "made", "crafts", `Craft ${RUN}`, `asha${RUN}@okaxis`);
  sql(`insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values ('${kitchen}', 'Rajma rice', 12000, 'veg', '{none}');
       insert into public.host_extra (profile_id, tool, is_on) values ('${uuid(host.id)}', 'tiffin', true) on conflict do nothing`);
  const p = host.page;
  type Form = { url: string; type: [box: string, words: string][]; more?: () => Promise<unknown>; save: string; saved: string };
  const forms: Form[] = [
    { url: `/host/food/menu/item?b=${kitchen}`, type: [["[name=name]", "Meera dal"], ["[name=price]", "90"], ["[name=unit]", "bowl"]], more: async () => (await p.locator("[name=veg][value=veg]").check(), p.locator("[name=allergens][value=none]").check()), save: "save-item", saved: `select count(*) from public.menu_item where business_id = '${kitchen}' and name = 'Meera dal'` },
    { url: `/host/food/orders/new?b=${kitchen}`, type: [["[name=name]", "Kapil"], ["[data-testid=order-qty]", "2"]], more: () => p.locator("[name=tower]").selectOption("B2"), save: "save-order", saved: `select count(*) from public.food_order where business_id = '${kitchen}' and customer_name = 'Kapil'` },
    { url: `/host/food/tiffin?b=${kitchen}`, type: [["[data-testid=plan-name]", "Lunch"], ["[data-testid=plan-price]", "3000"]], save: "plan-save", saved: `select count(*) from public.tiffin_plan where business_id = '${kitchen}' and name = 'Lunch'` },
    { url: `/host/catalog/item?b=${craft}`, type: [["[name=name]", "Meera bowl"], ["[name=price]", "90"], ["[name=stock]", "4"]], save: "save-catalog-item", saved: `select count(*) from public.catalog_item where business_id = '${craft}' and name = 'Meera bowl'` },
    { url: `/host/batches/${batch}/edit`, type: [["[data-testid=batch-name]", "Kathak evening"]], save: "save-batch", saved: `select count(*) from public.batch where id = '${batch}' and name = 'Kathak evening'` },
  ];
  for (const f of forms) {
    await p.goto(f.url);
    const save = p.getByTestId(f.save);
    await untilLive(save);
    for (const [box, words] of f.type) await p.locator(box).first().fill(words);
    await f.more?.();
    await p.context().setOffline(true);
    await save.click();
    await expect(p.getByText("Couldn't save. Check your internet and try again.").first(), f.url).toBeVisible();
    for (const [box, words] of f.type) await expect(p.locator(box).first(), f.url).toHaveValue(words);
    expect(sql(f.saved), f.url).toBe("0");
    await p.context().setOffline(false);
    await save.click();
    await expect.poll(() => sql(f.saved), f.url).toBe("1");
    await settled(p);
  }
  // After a Save without a network, one with a mistake says what is missing (not the "didn't open" screen).
  await p.goto(`/host/food/menu/item?b=${kitchen}`);
  await untilLive(p.getByTestId("save-item"));
  await p.locator("[name=name]").fill("Kheer");
  await p.locator("[name=price]").fill("60");
  await p.locator("[data-testid=item-form]").evaluate((f) => void ((f as HTMLFormElement).noValidate = true));
  await p.context().setOffline(true);
  await p.getByTestId("save-item").click();
  await expect(p.getByText("Couldn't save. Check your internet and try again.")).toBeVisible();
  await p.context().setOffline(false);
  await p.getByTestId("save-item").click();
  await expect(p.getByText("Pick Veg or Contains egg").first()).toBeVisible();
  await expect(p.locator("[name=name]")).toHaveValue("Kheer");
  await host.context.close();
});

test("R5-32 · the app comes out of the pocket: Today shows a parent's note that came meanwhile; the next morning no screen still says yesterday, and what is marked or typed stays", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const d = await aDay(browser, baseURL!);
  const back = (p: Page) => p.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  const h = d.host.page;
  await h.goto("/host/today");
  await untilLive(h.getByTestId("tile-attendance"));
  await expect(h.locator("main")).not.toContainText("Riya");
  sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, created_by)
       select b.business_id, b.id, e.id, e.student_id, 'absent', '${TODAY}', '${TODAY}', '${d.neha.id}' from public.enrollment e join public.batch b on b.id = e.batch_id where e.id = '${d.riya.id}'`);
  await back(h);
  await expect(h.locator("main")).toContainText("Riya");

  // The sheet and a half-written message, still open the next day. The phone's own clock says so (R5a, src/lib/visit.ts).
  await h.context().clock.install();
  await h.goto(`/host/attendance/${d.batch}/${TODAY}`);
  await settled(h);
  await h.getByTestId("att-row").filter({ hasText: "Aarav" }).getByRole("button").first().click();
  await expect.poll(() => marks(d)).toBe("absent 1");
  const bio = await h.context().newPage();
  await bio.goto(`/host/food/menu/item?page=${d.kitchen}`);
  await settled(bio);
  await bio.locator("input[type=text], input:not([type])").first().fill("Lemon rice");
  const asked = (p: Page) => p.waitForRequest((r) => r.headers()["rsc"] === "1" && new URL(r.url()).pathname === new URL(p.url()).pathname, { timeout: 4000 }).then(() => "asked again", () => "left alone");
  for (const p of [h, bio]) {
    const sameDay = asked(p);
    await back(p);
    expect(await sameDay, "the same day: nothing to ask").toBe("left alone");
  }
  await h.context().clock.setSystemTime(Date.now() + 86_400_000);
  for (const p of [h, bio]) {
    const nextDay = asked(p);
    await back(p);
    expect(await nextDay, "a new day").toBe("asked again");
    await settled(p);
  }
  await expect(h.getByTestId("att-row").filter({ hasText: "Aarav" })).toHaveAttribute("data-status", "absent");
  await expect(bio.locator("input[type=text], input:not([type])").first()).toHaveValue("Lemon rice");
  await close(d);
});

test("R5-46 · the bar with the button stands at the bottom edge from the first moment of a screen, also while the screen is still coming in", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const run = tag();
  const host = await hostOf(browser, baseURL!, "Asha", "Menon");
  const biz = newPage(host.id, "class", "dance", `Kathak ${run}`, `asha${run}@okaxis`);
  const batch = newBatch(biz, `Kathak ${run}`);
  for (const n of NAMES.slice(0, 3)) newStudent(biz, batch, n);
  const setter = await hostOf(browser, baseURL!, "Reena", "Shah");
  sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, status)
       values ('${setter.id}', 'class', 'dance', 'Draft ${run}', 'tower', (select id from public.tower where code = 'B2'), '{everyone}', 'draft')`);
  const code = sql(`select page_code from public.business where id = '${biz}'`);

  /** Every bar pinned to the screen: which one, and where it stands. */
  const bars = (p: Page) =>
    p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((e) => getComputedStyle(e).position === "fixed" && !!e.querySelector("button, a") && e.getBoundingClientRect().height > 0)
        .map((e) => {
          const r = e.getBoundingClientRect();
          return `${e.querySelector("button, a")!.textContent}: ${Math.round(r.top)} to ${Math.round(r.bottom)}`;
        }),
    );
  /** Whose, which screen, how many bars, and whether the part with the bar fades in (the last two stand at once). */
  const screens: [Person, string, number, boolean][] = [
    ...["photos", "states", "flat", "send"].map((s): [Person, string, number, boolean] => [setter, `/onboarding/setup?s=${s}`, 1, true]),
    [host, `/host/batches/${batch}`, 2, true],
    [host, `/host/batches/${batch}/add`, 2, true],
    [host, `/host/attendance/${batch}/${TODAY}`, 2, false],
    [host, `/p/${code}`, 1, false],
  ];
  for (const who of [setter, host]) {
    // The same screen twice: once as it is at rest, once held in the very first moment of its way in.
    const held = await who.context.newPage();
    await held.addInitScript(() => {
      const css = new CSSStyleSheet();
      css.replaceSync("main, main * { animation-play-state: paused !important; }");
      document.adoptedStyleSheets = [css];
    });
    for (const [, path, n, fades] of screens.filter(([w]) => w === who)) {
      for (const p of [who.page, held]) {
        await p.goto(path);
        await settled(p);
        expect(new URL(p.url()).pathname + new URL(p.url()).search, "the screen itself").toContain(path);
      }
      await animationsDone(who.page.locator("body"), { subtree: true });
      const rest = await bars(who.page);
      expect(rest.length, `${path}: ${rest.join(" · ")}`).toBe(n);
      if (fades) expect(await held.evaluate(() => document.getAnimations().some((a) => a.playState === "paused")), `${path}: the check really holds the screen`).toBe(true);
      expect(await bars(held), path).toEqual(rest);
    }
    await who.context.close();
  }
});
