import type { Browser, Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { staysAway } from "./extra-tools";
import { animationsDone, hasLocalSupabase, randomMobile, settled, untilLive, watchRequests } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, layoutProblems, notNearIstMidnight, sameUser, sql, tag, type Person } from "./phone-helpers";
import { MONTH, NAMES, TODAY, dueOf, newBatch, newDue, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R4b, part 2 · a wide screen (PLAN.md part 7, "Desktop"; src/app/wide.css). Every test makes its own people.
 *  1. The tabs stand on the left from 1024 px, at the bottom below it, never both, and never on paper.
 *  2. Today in two columns, Students with the open one beside the list, Fees as a table, Home three cards in a row.
 *  3. The student beside the list: the same card, the same rights as on a phone. Another host, the child's parent and
 *     somebody signed out get nothing; after sign-out it is gone.
 *  4. One address shows the same on a phone and on a computer, and Back works on both.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.afterEach(crossedMidnightCheck);
test.beforeAll(async () => {
  await notNearIstMidnight(8);
});

const WIDE = { width: 1280, height: 860 };
const nav = (p: Page) => p.locator("nav.pb-nav");
const beside = (p: Page) => p.getByTestId("beside");
const card = (p: Page) => p.getByTestId("student-card");
const box = async (l: Locator) => (await l.boundingBox())!;
const openAt = async (p: Page, url: string) => {
  await p.goto(url);
  await settled(p);
  await animationsDone(p.locator("body"), { subtree: true });
};

type Host = Person & { biz: string; batch: string; kid: { id: string; phone: string }; parent: string };
/** A host with one class page, two batches, four children in the first, one open fee and one that is paid. */
async function classHost(browser: Browser, baseURL: string, o: { page?: string; batch?: string; child?: string; parent?: Person } = {}): Promise<Host> {
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = newPage(host.id, "class", "dance", o.page ?? `Kathak ${tag()}`, "meera@okaxis");
  sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${host.id}', private.host_agreement_version(), 'en') on conflict do nothing`);
  const batch = newBatch(biz, o.batch ?? "Beginners");
  const juniors = newBatch(biz, "Juniors", { from: "18:00", to: "19:00", fee: 12500 });
  const parent = o.parent ? "Neha Sharma" : "Neha Rao";
  const kid = newStudent(biz, batch, o.child ?? "Diya", { parent, profile: o.parent?.id, phone: o.parent?.mobile });
  const others = ["Aarav", "Kabir", "Tara"].map((n) => newStudent(biz, n === "Kabir" ? juniors : batch, n));
  newDue(biz, kid.id, MONTH, 1500);
  const paid = newDue(biz, others[0]!.id, MONTH, 1500);
  sql(`update public.due set status = 'paid', paid_method = 'cash', marked_at = now() where id = '${paid}'`);
  newDue(biz, others[1]!.id, MONTH, 12500);
  sql(`insert into public.attendance (enrollment_id, student_id, batch_id, session_date, status) select e.id, e.student_id, e.batch_id, '${addDays(TODAY, -1)}', 'present' from public.enrollment e where e.batch_id = '${batch}' and e.joined_on < '${addDays(TODAY, -1)}'`);
  return { ...host, biz, batch, kid, parent };
}
const onWide = (browser: Browser, baseURL: string, who: Person, o: { width?: number; height?: number; locale?: "en" | "hi"; large?: boolean } = {}) =>
  sameUser(browser, baseURL, who, { width: o.width ?? WIDE.width, height: o.height ?? WIDE.height, locale: o.locale ?? "en", large: o.large ?? false });

test("D-1 the tabs: on the left from 1024 px, at the bottom below it, one bar only, none on paper", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const host = await classHost(browser, baseURL!);
  sql(`insert into public.host_extra (profile_id, tool, is_on, on_at, opened_at) values ('${host.id}', 'poster', true, now(), now()) on conflict (profile_id, tool) do update set is_on = true`);
  for (const n of NAMES.slice(5)) newStudent(host.biz, host.batch, n); // from nine names on there is a find box
  const { page: p, context } = await onWide(browser, baseURL!, host, { width: 1024, height: 768 });
  /** Where the bar is, and that no other one is there. The page's own words never stand under it. */
  const at = async (side: "left" | "bottom") => {
    await expect(nav(p)).toHaveCount(1);
    const size = p.viewportSize()!;
    await expect.poll(async () => { const b = await box(nav(p)); return side === "left" ? b.height === size.height && b.width < 300 && b.y === 0 : b.width === size.width && Math.round(b.y + b.height) === size.height; }, { message: `the bar is not (only) ${side} at ${size.width} px` }).toBe(true);
    const b = await box(nav(p));
    const main = await box(p.locator("main"));
    if (side === "left") expect(main.x).toBeGreaterThanOrEqual(b.x + b.width);
    else expect(main.x).toBeLessThan(b.x + b.width);
  };
  await openAt(p, "/host/students");
  await at("left");
  const words = await nav(p).getByRole("link").allInnerTexts();
  // Turned to upright, made narrower, and wide again: the same bar moves.
  await p.setViewportSize({ width: 768, height: 1024 });
  await at("bottom");
  expect(await nav(p).getByRole("link").allInnerTexts()).toEqual(words);
  await p.setViewportSize({ width: 1023, height: 800 });
  await at("bottom");
  await p.setViewportSize({ width: 1440, height: 900 });
  await at("left");
  // Typing hides the bar on a phone. Beside the page it stays, and the first click on it counts.
  await p.setViewportSize(WIDE);
  await untilLive(p.getByTestId("find-student"));
  await p.getByTestId("find-student").click();
  await p.keyboard.type("Ka");
  await expect(p.getByTestId("student-row")).toHaveCount(1);
  await nav(p).getByRole("link", { name: "Today" }).click();
  await p.waitForURL("**/host/today");
  await at("left");
  // A resident's tabs do the same.
  await openAt(p, "/profile");
  await at("left");
  await p.setViewportSize({ width: 390, height: 844 });
  await at("bottom");
  // On paper: no tabs, and the poster has the whole width.
  await p.setViewportSize(WIDE);
  await openAt(p, "/host/poster");
  await p.emulateMedia({ media: "print" });
  await expect(nav(p)).toBeHidden();
  const sheet = await box(p.getByTestId("poster"));
  expect(Math.abs(sheet.x + sheet.width / 2 - WIDE.width / 2), "the poster is not in the middle of the paper").toBeLessThanOrEqual(1);
  await context.close();
});

test("D-2 Today, Fees and Home use the width; below 1024 px one column as before", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const host = await classHost(browser, baseURL!);
  sql(`update public.due set parent_said_at = now() where enrollment_id = '${host.kid.id}'`);
  const { page: p, context } = await onWide(browser, baseURL!, host);
  await openAt(p, "/host/today");
  const lead = p.getByTestId("host-today").getByRole("heading").first();
  const [classes, waits] = [await box(lead), await box(p.getByTestId("waiting"))];
  expect(waits.x, "what waits is not beside the classes").toBeGreaterThan(classes.x + 300);
  expect(await box(p.getByTestId("tile-fees")).then((b) => b.x)).toBeGreaterThan(classes.x + 300);
  await p.setViewportSize({ width: 1023, height: 860 });
  expect(Math.abs((await box(p.getByTestId("waiting"))).x - (await box(lead)).x)).toBeLessThan(60);

  // Fees: one line for each fee, the amounts under each other to the last digit. Marking one works as on a phone.
  await p.setViewportSize(WIDE);
  await openAt(p, "/host/fees");
  await expect(p.getByTestId("fee-heads").first()).toBeVisible();
  const sums = p.getByTestId("fees-due").locator(".num-value");
  const said = p.getByTestId("fee-row").filter({ hasText: "Diya" });
  const kabir = p.getByTestId("fee-row").filter({ hasText: "Kabir" });
  await expect(sums).toHaveText(["₹1,500", "₹12,500"]);
  const right = (b: { x: number; width: number }) => b.x + b.width;
  const head = await box(p.getByTestId("fee-heads").first().locator("span").nth(1));
  for (const i of [0, 1]) expect(Math.abs(right(head) - right(await box(sums.nth(i))))).toBeLessThanOrEqual(1);
  expect((await box(kabir)).height).toBeLessThan(90);
  await expect(said).toContainText("Neha Rao");
  // As on a phone before: no line of headings, a hairline between the two rows and none above the first. (Before anything is
  // marked: a paid row leaves the list while it is being looked at.)
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(p.getByTestId("fee-heads").first()).toBeHidden();
  // F4: the two children are in two batches, so each stands first under its own batch's name: two headings, no line above either.
  await expect(p.getByTestId("fees-batch").locator("h3")).toHaveCount(2);
  expect(await p.getByTestId("fees-due").getByTestId("fee-row").evaluateAll((all) => all.map((r) => getComputedStyle(r).borderTopWidth))).toEqual(["0px", "0px"]);
  await p.setViewportSize(WIDE);
  await untilLive(kabir.getByRole("button", { name: /Mark paid/ }));
  await kabir.getByRole("button", { name: /Mark paid/ }).click();
  const read = watchRequests(p);
  await kabir.getByRole("button", { name: "Cash", exact: true }).click();
  await expect.poll(() => dueOf(host.kid.id)).toContain("said");
  await expect.poll(() => sql(`select count(*) from public.due where business_id = '${host.biz}' and status = 'paid' and paid_method = 'cash'`)).toBe("2");
  await read(); // the list is read again after a payment: only then another address

  // Home: three cards in a row. (Three pages of this host's own, so it doesn't lean on what else is there.)
  for (const n of ["one", "two"]) newPage(host.id, "food", "home_food", `Kitchen ${n} ${tag()}`);
  sql(`update public.profile set last_mode = 'resident' where id = '${host.id}'`);
  await p.setViewportSize(WIDE);
  await openAt(p, "/");
  const cards = p.getByTestId("feed-card");
  await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(3);
  await animationsDone(p.getByTestId("feed"), { subtree: true }); // the first six slide in, 30 ms apart
  const cells = await p.getByTestId("feed").locator(":scope > li").evaluateAll((l) => l.slice(0, 3).map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
  expect(cells[1]).toEqual(cells[0]);
  expect(cells[2]).toEqual(cells[0]);
  await context.close();
});

test("D-3 the open student stands beside the list: one tap, the same card, the list stays in use; made narrower it is the sheet", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const host = await classHost(browser, baseURL!);
  const { page: p, context } = await onWide(browser, baseURL!, host);
  await openAt(p, "/host/today");
  await nav(p).getByRole("link", { name: "Students" }).click();
  await p.waitForURL("**/host/students");
  await expect(p.getByTestId("beside-hint")).toBeVisible();
  const row = (n: string) => p.getByTestId("student-row").filter({ hasText: n });
  await untilLive(row("Diya"));
  await row("Diya").click();
  await expect(beside(p).getByRole("heading", { name: "Diya" })).toBeVisible();
  await expect(card(p)).toHaveAttribute("data-ready", "yes");
  await expect(p.getByTestId("beside-hint")).toBeHidden();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  const [list, side] = [await box(row("Diya")), await box(beside(p))];
  expect(side.x).toBeGreaterThanOrEqual(list.x + list.width);
  await expect(row("Diya")).toHaveAttribute("aria-current", "true");
  await expect(p).toHaveURL(new RegExp(`[?&]s=${host.kid.id}`));
  const text = await card(p).innerText();

  // Another name, one click: the list was never covered. Its address follows, also after a batch is chosen.
  await row("Kabir").click();
  await expect(beside(p).getByRole("heading", { name: "Kabir" })).toBeVisible();
  await expect(p).not.toHaveURL(new RegExp(host.kid.id));
  await row("Diya").click();
  await expect(beside(p).getByRole("heading", { name: "Diya" })).toBeVisible();
  await p.getByTestId("batch-chips").getByRole("link", { name: "Beginners" }).click();
  await expect(p).toHaveURL(new RegExp(`b=${host.batch}.*s=${host.kid.id}`));

  // The same address, opened new: the same card. On a phone the same words, in the sheet.
  const address = p.url();
  await openAt(p, address);
  await expect(card(p)).toHaveAttribute("data-ready", "yes");
  expect(await card(p).innerText()).toBe(text);
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(p.getByRole("dialog", { name: "Diya" })).toBeVisible();
  await expect(beside(p)).toHaveCount(0);
  await expect(card(p)).toHaveAttribute("data-ready", "yes");
  expect(await card(p).innerText()).toBe(text);
  await p.setViewportSize(WIDE);
  await expect(beside(p)).toBeVisible();
  await expect(p.getByRole("dialog")).toHaveCount(0);

  // Closed with ✕ or Escape: the address forgets the student, the keyboard is back on the name.
  await p.getByTestId("beside-close").click();
  await expect(beside(p)).toHaveCount(0);
  await expect(p).not.toHaveURL(/[?&]s=/);
  await row("Tara").click();
  await expect(beside(p)).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(beside(p)).toHaveCount(0);
  await expect(row("Tara")).toBeFocused();
  await context.close();
});

test("D-4 Back leaves Students in one step, on a computer and on a phone", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const host = await classHost(browser, baseURL!);
  for (const size of [WIDE, { width: 390, height: 844 }]) {
    const { page: p, context } = await onWide(browser, baseURL!, host, size);
    await openAt(p, "/host/today");
    await nav(p).getByRole("link", { name: "Students" }).click();
    await p.waitForURL("**/host/students");
    const row = p.getByTestId("student-row").filter({ hasText: "Diya" });
    await untilLive(row);
    await row.click();
    await expect(card(p)).toHaveAttribute("data-ready", "yes");
    await p.goBack();
    await p.waitForURL("**/host/today");
    await expect(p.getByTestId("host-today")).toBeVisible();
    await expect(card(p)).toHaveCount(0);
    await context.close();
  }
});

test("D-5 the student beside the list: another host, the child's parent and a signed-out visitor get nothing; gone after sign-out", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const other = await classHost(browser, baseURL!);
  const guest = await browser.newContext({ viewport: WIDE });
  const stranger = await onWide(browser, baseURL!, other);
  // Neha's number is invented so that its last five digits stand nowhere on these pages before she exists: the app's own
  // file names are full of digits ("fba49402c26.js" was read as her number once, R5a). The check below stays as strict.
  let before = "";
  for (const ctx of [stranger.context, guest]) {
    const q = await ctx.newPage();
    await openAt(q, "/host/students?s=11111111-1111-4111-8111-111111111111");
    before += await q.content();
    await q.close();
  }
  let mobile = randomMobile();
  while (before.includes(mobile.slice(-5))) mobile = randomMobile();
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma", false, { mobile });
  const child = `Dia${tag()}`;
  const host = await classHost(browser, baseURL!, { child, parent: neha });
  const { page: p, context } = await onWide(browser, baseURL!, host);
  // What the card asks the server for, word for word.
  const asked: { action: string; body: string; type: string }[] = [];
  p.on("request", (r) => {
    const action = r.headers()["next-action"];
    if (action && r.postData()?.includes(host.kid.id)) asked.push({ action, body: r.postData()!, type: r.headers()["content-type"]! });
  });
  const url = `/host/students?s=${host.kid.id}`;
  await openAt(p, "/host/today");
  await openAt(p, url);
  await expect(card(p)).toHaveAttribute("data-ready", "yes");
  await expect(beside(p)).toContainText(child);
  await expect(beside(p)).toContainText(neha.mobile.slice(-5));
  expect(asked.length, "the check itself saw what the card asks for").toBeGreaterThan(0);
  const replay = (ctx: typeof context, a: (typeof asked)[number]) =>
    ctx.request.post(`${baseURL}${url}`, { headers: { "next-action": a.action, "content-type": a.type, accept: "text/x-component", origin: baseURL! }, data: a.body });
  const secrets = [child, neha.mobile, neha.mobile.slice(-5), "Neha Sharma"];
  // Proof: the host's own replay brings the number.
  expect(await (await replay(context, asked[0]!)).text()).toContain(neha.mobile.slice(-5));

  const parent = await onWide(browser, baseURL!, neha);
  for (const [who, ctx, theirs] of [["another host", stranger.context, false], ["the parent", parent.context, true], ["signed out", guest, false]] as const) {
    const q = await ctx.newPage();
    await openAt(q, url);
    await expect(beside(q), who).toHaveCount(0);
    await expect(card(q), who).toHaveCount(0);
    // The parent's own screens may name their own child; the host's list and the card never come.
    if (!theirs) for (const s of secrets) expect((await q.content()).includes(s), `${who}: "${s}" in the page`).toBe(false);
    await expect(q.getByTestId("student-row").filter({ hasText: child }), who).toHaveCount(0);
    for (const a of asked) {
      const said = await (await replay(ctx, a)).text().catch(() => "");
      for (const s of theirs ? secrets.slice(0, 3) : secrets) expect(said.includes(s), `${who}: "${s}" in an answer`).toBe(false);
    }
    await q.close();
  }

  // Signed out in another tab: back on this one, the card is gone, and Back doesn't bring it.
  const second = await context.newPage();
  await openAt(second, "/profile");
  await second.getByRole("button", { name: "Sign out" }).click();
  await second.waitForURL((u) => !u.pathname.startsWith("/profile"));
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForURL(/\/signin/);
  await expect(card(p)).toHaveCount(0);
  await p.goBack();
  await staysAway(card(p));
  for (const s of secrets) expect((await p.content()).includes(s), `after sign-out: "${s}"`).toBe(false);
  await Promise.all([context, guest, parent.context, stranger.context].map((c) => c.close()));
});

test("D-6 nothing cut off at 1024 px, in Hindi with Bigger text and the longest names the database takes", async ({ browser, baseURL }, info) => {
  test.setTimeout(150_000);
  const long = (s: string, n: number) => [...s.repeat(9)].slice(0, n).join("").trim();
  const host = await classHost(browser, baseURL!, { page: long("कथक भरतनाट्यम और बॉलीवुड ", 60), batch: long("शनिवार रविवार की सुबह ", 60), child: "Lakshminarayani Venkatasubrama" });
  sql(`update public.due set parent_said_at = now() where enrollment_id = '${host.kid.id}'`);
  const { page: p, context } = await onWide(browser, baseURL!, host, { width: 1024, height: 768, locale: "hi", large: true });
  for (const [name, url] of [["today", "/host/today"], ["students", "/host/students"], ["student", `/host/students?s=${host.kid.id}`], ["fees", "/host/fees"], ["my page", "/host"], ["more", "/host/more"], ["batch", `/host/batches/${host.batch}`], ["mark", `/host/attendance/${host.batch}/${TODAY}`], ["message", "/host/message"], ["profile", "/profile"]] as const) {
    await openAt(p, url);
    if (name === "student") await expect(card(p)).toHaveAttribute("data-ready", "yes");
    await expectFits(p, info, `${name}, 1024 px, Hindi, Bigger text`);
  }
  sql(`update public.profile set last_mode = 'resident' where id = '${host.id}'`);
  await openAt(p, "/");
  // Other files' pages stand on Home too, some named with one 38-letter word that fits no column, on a phone neither.
  const { errors } = await layoutProblems(p);
  expect(errors.filter((e) => !/^word split across lines: "[^\s"]{30,}"/.test(e)), "home, 1024 px, Hindi, Bigger text").toEqual([]);
  await context.close();
});
