import type { Browser, Page } from "@playwright/test";
import { newVisit, staysAway } from "./extra-tools";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, holdLock, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, notNearIstMidnight, sameUser, sql, tag } from "./phone-helpers";
import { MONTH, TODAY, newBatch, newDue, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R4b, part 2 · one tip on a quiet Today (PLAN.md part 12, place 5), at most every 15 days.
 * A published tip shows to every host, so it is published only for the moment a page is opened, under the same lock as
 * s13a-helpers (which counts the published ones). Which of several tips it is: src/lib/insights/tip.test.ts.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.describe.configure({ mode: "serial" });
test.afterEach(crossedMidnightCheck);
let release: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(900_000);
  await notNearIstMidnight(8);
  release = await holdLock("s13a-tips", { waitMs: 900_000, staleMs: 900_000 });
  drafts();
});
test.afterAll(() => {
  if (hasLocalSupabase && release) drafts();
  release?.();
});

const drafts = () => sql(`update public.growth_tip set status = 'draft', published_at = null where status <> 'draft'`);
const SLUG = "share-after-first";
const card = (p: Page) => p.getByTestId("today-tip");
/** Opens Today; the tip is published only until the page has arrived. */
async function today(p: Page, published = true) {
  if (published) sql(`update public.growth_tip set status = 'published', published_at = now() where slug = '${SLUG}'`);
  await p.goto("/host/today");
  drafts();
  await settled(p);
}
/** A host with a class page and a class that doesn't meet today: nothing to mark, nobody waits. */
async function quietHost(browser: Browser, baseURL: string) {
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = newPage(host.id, "class", "dance", `Kathak ${tag()}`, "meera@okaxis");
  sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${host.id}', private.host_agreement_version(), 'en') on conflict do nothing`);
  const inTwoDays = new Date(`${addDays(TODAY, 2)}T00:00:00Z`).getUTCDay() || 7;
  const batch = newBatch(biz, "Beginners", { days: `{${inTwoDays}}` });
  const kid = newStudent(biz, batch, "Diya");
  // Not a new host: a class was marked before.
  sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) select e.batch_id, e.id, e.student_id, '${addDays(TODAY, -5)}', 'present' from public.enrollment e where e.id = '${kid.id}'`);
  return { host, p: host.page, biz, batch, kid };
}

test("T-1 a quiet Today shows one published tip in full; OK puts it away; the next one comes after 15 days", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { p } = await quietHost(browser, baseURL!);
  const [title, body] = [sql(`select title_en from public.growth_tip where slug = '${SLUG}'`), sql(`select body_en from public.growth_tip where slug = '${SLUG}'`)];
  // No tip published: Today is as always.
  await today(p, false);
  await staysAway(card(p), "a draft");
  await newVisit(p);

  await today(p);
  await expect(card(p)).toBeVisible();
  await expect(card(p)).toContainText(title);
  await expect(card(p)).toContainText(body);
  // The tip is the last thing on Today, below everything there is to do.
  const under = await card(p).evaluate((el) => [...document.querySelectorAll("[data-testid^=tile-]")].every((x) => x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
  expect(under).toBe(true);
  // It stands for the whole visit, until OK.
  await today(p);
  await expect(card(p)).toBeVisible();
  await untilLive(p.getByTestId("tip-ok"));
  await p.getByTestId("tip-ok").click();
  await expect(card(p)).toHaveCount(0);
  await today(p);
  await staysAway(card(p), "after OK, the same visit");

  // The home-screen card would take its turn on the third day: turned down for good, so only the tip is asked here.
  await p.evaluate(() => {
    const m = JSON.parse(localStorage.getItem("aangan.prompts.v1")!);
    localStorage.setItem("aangan.prompts.v1", JSON.stringify({ ...m, no: { ...m.no, install: [2, 0] } }));
  });
  const in_ = (days: number) => p.clock.setSystemTime(new Date(Date.now() + days * 86_400_000));
  await in_(14);
  await today(p);
  await staysAway(card(p), "14 days later");
  await in_(15.1);
  await today(p);
  await expect(card(p)).toBeVisible();
  // What the phone remembers: that and when, never which tip (Privacy › On your phone).
  expect(await p.evaluate(() => localStorage.getItem("aangan.prompts.v1"))).not.toContain(SLUG);
  await p.getByTestId("tip-all").click();
  await p.waitForURL("**/host/tips");
});

test("T-2 it stays away: a class within the hour, a fee somebody says is paid, another question in this visit", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { p, biz, batch, kid } = await quietHost(browser, baseURL!);
  const at = (min: number) => new Date(Date.now() + (330 + min) * 60_000).toISOString().slice(11, 16);
  // In 50 minutes; late in the evening sooner, so that the class still ends before midnight in India (R5a).
  const ist = new Date(Date.now() + 330 * 60_000);
  const soon = Math.min(50, 24 * 60 - (ist.getUTCHours() * 60 + ist.getUTCMinutes()) - 5);
  const other = newBatch(biz, "Juniors", { from: at(soon), to: at(soon + 3) });
  newStudent(biz, other, "Kabir");
  await today(p);
  await staysAway(card(p), "a class within the hour");
  sql(`update public.batch set active = false, archived_at = now() where id = '${other}'`);
  await newVisit(p);

  // Opening Today made this month's fee already.
  const due = sql(`select id from public.due where enrollment_id = '${kid.id}' and period = '${MONTH}'`) || newDue(biz, kid.id, MONTH, 1500);
  sql(`update public.due set parent_said_at = now() where id = '${due}'`);
  await today(p);
  await expect(p.getByTestId("waiting")).toContainText("Diya");
  await staysAway(card(p), "somebody waits for an answer");
  sql(`update public.due set status = 'paid', paid_method = 'cash', marked_at = now() where id = '${due}'`);
  await newVisit(p);

  await p.evaluate((now) => localStorage.setItem("aangan.prompts.v1", JSON.stringify({ days: 1, day: "", asked: "tools:waitlist", quiet: now + 600_000, no: {} })), Date.now());
  await today(p);
  await staysAway(card(p), "a tool asked in this visit");
  // Proof that it was only those three: with none of them left, it comes.
  await newVisit(p);
  await today(p);
  await expect(card(p)).toBeVisible();
  expect(batch).toBeTruthy();
});

test("T-3 the tip in Hindi with Bigger text at 320 px: nothing cut off, and the bar at the bottom covers none of it", async ({ browser, baseURL }, info) => {
  test.setTimeout(90_000);
  const { host } = await quietHost(browser, baseURL!);
  const { page: p, context } = await sameUser(browser, baseURL!, host, { width: 320, height: 640, locale: "hi", large: true });
  await today(p);
  await expect(card(p)).toBeVisible();
  await expectFits(p, info, "tip on Today, 320 px, Hindi, Bigger text");
  await p.getByTestId("tip-ok").scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const [ok, bar] = [(await p.getByTestId("tip-ok").boundingBox())!, (await p.locator("nav.pb-nav").boundingBox())!];
  expect(ok.y + ok.height).toBeLessThanOrEqual(bar.y);
  await context.close();
});
