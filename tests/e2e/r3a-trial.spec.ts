import AxeBuilder from "@axe-core/playwright";
import type { Browser, BrowserContext, Locator, Page, Request } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, emailCode, FAKE_SMS_CODE, hasLocalSupabase, randomMobile, returning, settled, signInWithMobile, toChoices, repaired } from "./helpers";
import { addDays, digits, expectFits, q, sql, tag, uuid, type Person } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R3a, part 2 · the host's page and the trial that remembers.
 *  1. A neighbour opens a link, fills the trial sheet, signs in and is done: 5 screens, taps counted, nothing typed twice.
 *  2. Nothing about a child leaves the phone before the parent has an account and has agreed.
 *  3. The waiting request is gone on Cancel, at sign-out, after a day, and for anybody else who signs in.
 *  4. Other ways in: coming back later, an account that exists, one that stopped halfway, email (a mobile is asked for).
 *  5. A day that is gone, a lost answer, a double tap: never another day by itself, never two requests.
 *  6. The page: the facts on the first screen, the photo band, old links, PLAN.md part 18 rows 11, 12, 13, 24 and 26.
 * The rules of a trial themselves: s10-trials.spec.ts and pgTAP s10_trials.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const KEY = "aangan.trial.v1";
const ADULT = "I am 18 or older";
const TERMS = "I accept the Terms of Use and Privacy Notice";
const FLAT = "B2-1507";

type Host = { host: Person; name: string; id: string; code: string; batch: string; link: string; /** The first day a trial can be booked for: a date, fixed here. */ first: string };

/**
 * A live class page with a free trial, a class at 23:00 every day (so that today's is open too) and seats.
 * R4b: these tests used to wait up to 70 minutes for a new day in India, and GitHub stopped them first. From 22:45 on
 * today's class is about to begin, so the class doesn't run on today's weekday then, and the first day is tomorrow. Either
 * way `first` is one fixed date: midnight may pass while a test runs, and the date it looks for stays the same.
 */
async function classPage(browser: Browser, baseURL: string, o: { cap?: number; to?: string; days?: string } = {}): Promise<Host> {
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  const ist = new Date(Date.now() + 330 * 60_000);
  const [today, late] = [ist.toISOString().slice(0, 10), ist.getUTCHours() * 60 + ist.getUTCMinutes() >= 22 * 60 + 45];
  const first = late ? addDays(today, 1) : today;
  const days = o.days ?? `{${[1, 2, 3, 4, 5, 6, 7].filter((d) => !late || d !== (ist.getUTCDay() || 7)).join()}}`;
  sql(`update public.profile set flat_no = '${FLAT}', flat_status = 'verified' where id = '${host.id}'`);
  const name = `Kathak ${tag()}`;
  const id = newPage(host.id, "class", "dance", name);
  sql(`update public.business set offers_trial = true, published_at = now() - interval '40 days', host_answers = '{"smoke_free":true,"pets":false,"camera":true}' where id = '${id}'`);
  const batch = newBatch(id, "Beginners", { fee: 1800, cap: o.cap ?? 8, from: "23:00", to: "23:45", days });
  if (o.to) sql(`update public.batch set age_band_to = '${o.to}' where id = '${batch}'`);
  const code = sql(`select page_code from public.business where id = '${id}'`);
  return { host, name, id, code, batch, link: `/p/${code}`, first };
}
const visitor = async (browser: Browser, baseURL: string, locale: "en" | "hi" = "en") => {
  const context = await browser.newContext();
  await returning(context, baseURL, locale);
  return { context, page: await context.newPage() };
};
/** The sheet, filled in. The class is for one age group, so that group is chosen already. */
async function fill(p: Page, child: string, o: { tick?: boolean } = {}) {
  await expect(p.getByTestId("trial-sheet")).toBeVisible();
  await p.getByTestId("trial-child-name").fill(child);
  if (o.tick !== false) await p.getByTestId("trial-consent-box").check();
}
const open = async (p: Page, link: string) => {
  await p.goto(link);
  await settled(p);
  await p.getByTestId("trial-book").click();
};
const agree = async (p: Page, button = "Agree and send request") => {
  await p.waitForURL((u) => u.pathname === "/signin/name");
  // F3 (A7): two short screens. After a reload on the second one a browser may have kept the name: then she is still there.
  if (await p.getByTestId("signup-step1").isVisible()) {
    await p.getByLabel("First name").fill("Neha");
    await p.getByLabel("Last name").fill("Gupta");
    await toChoices(p);
  }
  await p.getByLabel(ADULT).check({ force: true });
  await p.getByLabel(TERMS).check({ force: true });
  await p.getByRole("button", { name: button }).click();
};
const withEmail = async (p: Page, email: string) => {
  await settled(p);
  await p.getByLabel("Email address").fill(email);
  await p.locator("form:has(input[type=email]) button[type=submit]").click();
  await p.locator("input[autocomplete=one-time-code]").fill(await emailCode(email));
};
/** What a screen reader would stumble over (WCAG A and AA). */
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`);
const kept = (p: Page) => p.evaluate((k) => localStorage.getItem(k), KEY);
const idOf = (mobile: string) => sql(`select id from public.profile where phone = '91${digits(mobile)}'`);
/** This page's trial requests: "requested Riya 5-7 2026-12-28". */
const requests = (biz: string) => sql(`select coalesce(string_agg(concat_ws(' ', status, child_first_name, age_band, slot_date), ', ' order by created_at), '') from public.trial_request where business_id = '${biz}'`);
/** Every row, in any table, that holds this text. */
const anywhere = (text: string) =>
  Number(sql(`select sum((xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I t where t::text like %L', table_schema, table_name, ${q(`%${text}%`)}), false, true, '')))[1]::text::int)
              from information_schema.tables where table_schema in ('public', 'private', 'auth') and table_type = 'BASE TABLE'`));
/** The counts this phone hands over (src/lib/adapters/analytics/track.ts), over all screens. */
async function countEvents(context: BrowserContext) {
  const seen: { event: string; props?: Record<string, unknown> }[] = [];
  await context.exposeBinding("__counted", (_, e) => void seen.push(e));
  await context.addInitScript(() => window.addEventListener("aangan-track", (e) => (window as unknown as { __counted: (d: unknown) => void }).__counted((e as CustomEvent).detail)));
  return seen;
}
const cookieBody = async (r: Request) => `${r.method()} ${r.url()}\n${JSON.stringify(await r.allHeaders().catch(() => r.headers()))}\n${r.postData() ?? ""}`;

test("R3a2-1 · a link, 5 screens, one request: nothing about the child leaves the phone before the parent has agreed", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  const child = `Zar${tag()}`; // a name no other row or file holds
  const events = await countEvents(context);
  // Everything this phone sends, from its first request on: address, headers with cookies, body.
  const sent: Promise<string>[] = [];
  context.on("request", (r) => void sent.push(cookieBody(r)));
  const early = async () => {
    const all = await Promise.all(sent);
    expect(all.length).toBeGreaterThan(10); // it did listen
    for (const one of all)
      for (const secret of [child, encodeURIComponent(`"5-7"`), `"5-7"`, h.batch]) expect(one, one.slice(0, 200)).not.toContain(secret);
  };
  let taps = 0;
  const tap = async (l: Locator) => (taps++, await l.click());

  // 1 · the page, from a WhatsApp link
  await p.goto(`${h.link}?s=wa`);
  await settled(p);
  await expect(p.getByTestId("trial-book")).toContainText(/Book free trial/);
  await expect(p.getByText("Free trial · no payment now. Only neighbours who sign in can see the host's number.")).toBeVisible();
  await tap(p.getByTestId("trial-book"));
  // 2 · the trial sheet: batch and day are chosen; the name, the tick
  const sheet = p.getByTestId("trial-sheet");
  await expect(sheet).toBeVisible();
  const day = p.getByTestId("trial-slot").first();
  await expect(day).toHaveAttribute("aria-pressed", "true");
  await expect(p.getByText("Next, you sign in. Nothing is sent before that.")).toBeVisible();
  await tap(p.getByTestId("trial-child-name"));
  await p.keyboard.type(child);
  // No tick, no request, and no sign-in either.
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "consent");
  expect(await kept(p)).toBeNull();
  await expect(p.getByTestId("trial-consent")).toContainText(`I'm ${child}'s parent or guardian.`);
  await expect(p.getByTestId("trial-consent")).toContainText("shares them with Meera for this trial");
  await expect(p.getByTestId("trial-consent-box")).not.toBeChecked();
  await tap(p.getByTestId("trial-consent-box"));
  await tap(p.getByTestId("trial-request"));
  // 3 · the mobile number, under what they are booking
  await p.waitForURL("**/signin?**");
  expect(p.url()).not.toContain(child);
  await settled(p);
  await expect(p.getByTestId("signin-for")).toContainText(`Trial at ${h.name}`);
  await expect(p.getByTestId("signin-trial")).toContainText("11–11:45 PM · Beginners");
  await expect(p.getByTestId("signin-for")).toContainText("Your request goes to Meera once you're signed in.");
  await expect(p.getByTestId("signin-for")).not.toContainText(child); // someone may look over a shoulder
  const mobile = randomMobile();
  await tap(p.getByLabel("Mobile number"));
  await p.keyboard.type(mobile);
  await tap(p.getByRole("button", { name: "Send code by SMS" }));
  // 4 · the code
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  // 5 · name and choices
  await p.waitForURL("**/signin/name");
  await settled(p);
  await expect(p.getByTestId("signin-trial")).toContainText("Beginners");
  await tap(p.getByLabel("First name"));
  await p.keyboard.type("Neha");
  await tap(p.getByLabel("Last name"));
  await p.keyboard.type("Gupta");
  await tap(p.getByTestId("signup-next")); // F3 (A7): the second of the two short screens
  await expect(p.getByTestId("signup-step2")).toBeVisible();
  for (const label of [ADULT, TERMS]) await expect(p.getByLabel(label)).not.toBeChecked();
  await expect(p.getByRole("switch")).not.toBeChecked(); // alerts
  for (const label of [ADULT, TERMS]) await tap(p.getByLabel(label).locator("xpath=following-sibling::label[1]"));
  await early();
  expect(anywhere(child), "nothing of it is in the database either").toBe(0);
  expect(requests(h.id)).toBe("");
  expect(events.filter((e) => e.event === "trial_requested")).toHaveLength(0);
  await tap(p.getByRole("button", { name: "Agree and send request" }));
  // Sent, without another tap
  const done = p.getByTestId("trial-sent");
  await expect(done).toBeVisible();
  await expect(done).toContainText(`${child} · ${h.name}`);
  await expect(done).toContainText("Meera answers in My classes.");
  // 11 as planned (PLAN.md part 8), and one more to put the finger into the box for the last name.
  expect(taps).toBeLessThanOrEqual(12);

  const id = uuid(idOf(mobile));
  const trial = uuid(sql(`select id from public.trial_request where requester_id = '${id}'`));
  expect(requests(h.id)).toBe(`requested ${child} 5-7 ${h.first}`);
  // Each choice in its own row: the same text, language and order of things as before R3a.
  expect(sql(`select string_agg(concat_ws('|', purpose, granted, text_version, locale, subject_ref::text = '${trial}'), ' ' order by purpose) from public.consent where profile_id = '${id}'`)).toBe(
    "adult_declaration|t|launch-1|en alerts|f|launch-1|en child_data|t|child-1|en|t terms_privacy|t|launch-1|en",
  );
  // The parent agreed to the terms before the child's name arrived.
  expect(sql(`select (select max(decided_at) from public.consent where profile_id = '${id}' and purpose = 'terms_privacy') < (select created_at from public.trial_request where id = '${trial}')`)).toBe("t");
  expect(await kept(p), "gone from the phone as soon as it is sent").toBeNull();
  await expect.poll(() => events.filter((e) => e.event === "trial_requested")).toEqual([{ event: "trial_requested", props: { from: "link" } }]);
  // Back or a reload brings neither the sheet nor a second request.
  await expect.poll(() => p.url()).not.toContain("trial=");
  await p.reload();
  await settled(p);
  await expect(p.getByTestId("trial-sheet")).toHaveCount(0);
  expect(requests(h.id)).toBe(`requested ${child} 5-7 ${h.first}`);
  await context.close();
});

test("R3a2-2 · Cancel, sign-out, a day later, or someone else signing in: the phone forgets", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  const wait = async () => {
    await open(p, h.link);
    await fill(p, "Riya");
    await p.getByTestId("trial-request").click();
    await p.waitForURL("**/signin?**");
    await settled(p);
    expect(await kept(p)).toContain("Riya");
  };
  // Closed before "Request trial": nothing was kept.
  await open(p, h.link);
  await fill(p, "Riya");
  await p.keyboard.press("Escape");
  await expect(p.getByTestId("trial-sheet")).toHaveCount(0);
  expect(await kept(p)).toBeNull();

  // Cancel: back on the host's page, and nothing is left on the phone.
  await wait();
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.waitForURL((u) => u.pathname.startsWith(h.link));
  await settled(p);
  await expect.poll(() => kept(p)).toBeNull();
  await p.getByTestId("trial-book").click();
  await expect(p.getByTestId("trial-child-name")).toHaveValue("");

  // A day later it is gone, on any screen.
  await wait();
  await p.evaluate(([k, d]) => localStorage.setItem(k!, JSON.stringify({ ...JSON.parse(localStorage.getItem(k!)!), at: Date.now() - Number(d) })), [KEY, String(86_400_000 + 5_000)]);
  await p.goto("/");
  await settled(p);
  await expect.poll(() => kept(p)).toBeNull();

  // Somebody signs in on this phone who didn't come from this trial: it is not used for them, and it is deleted.
  await wait();
  await p.goto("/signin?next=/saved");
  const other = randomMobile();
  await signInWithMobile(p, other);
  await agree(p, "Agree and continue");
  await p.waitForURL("**/saved");
  await settled(p);
  expect(await kept(p)).toBeNull();
  await open(p, h.link);
  await expect(p.getByTestId("trial-sheet")).toBeVisible();
  await expect(p.getByTestId("trial-child-name")).toHaveValue("");
  expect(requests(h.id)).toBe("");

  // Sign-out. (Kept again by the account itself: it has a mobile, so set by hand what a lost connection would leave.)
  await p.evaluate(([k, v]) => localStorage.setItem(k!, v!), [
    KEY,
    JSON.stringify({ at: Date.now(), code: h.code, to: h.link, page: h.name, host: "Meera", batch: h.batch, batchName: "Beginners", date: h.first, start: "23:00", end: "23:45", child: { name: "Riya", band: "5-7" }, tick: "en", from: "link" }),
  ]);
  await p.goto("/profile");
  await settled(p);
  await p.locator('[data-more-row="sign-out"]').click();
  await p.waitForURL((u) => u.pathname === "/");
  await settled(p);
  await expect.poll(() => kept(p)).toBeNull();
  await context.close();
});

test("R3a2-3 · back after more than half an hour: everything is filled in, the child's tick is empty, two taps send it", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!, { to: "8-10" });
  const { context, page: p } = await visitor(browser, baseURL!);
  await open(p, h.link);
  await expect(p.getByTestId("trial-band").filter({ hasText: "5–7" })).toHaveAttribute("aria-pressed", "false"); // a range: nobody can know it
  await p.getByTestId("trial-band").filter({ hasText: "8–10" }).click();
  await p.getByTestId("trial-slot").nth(1).click();
  const day = await p.getByTestId("trial-slot").nth(1).textContent();
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  const mobile = randomMobile();
  await signInWithMobile(p, mobile);
  await p.waitForURL("**/signin/name");
  await settled(p);
  await p.getByLabel("First name").fill("Neha");
  await toChoices(p); // F3 (A7): the button that sends is on the second of the two short screens
  await expect(p.getByRole("button", { name: "Agree and send request" })).toBeVisible();
  // They put the phone away here. 40 minutes later the button no longer promises to send, and nothing is sent by itself.
  await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), at: Date.now() - 40 * 60_000 })), KEY);
  await p.reload();
  await settled(p);
  await agree(p, "Agree and continue");
  await p.waitForURL((u) => u.pathname.startsWith(h.link));
  await expect(p.getByTestId("trial-sheet")).toBeVisible();
  await expect(p.getByTestId("trial-child-name")).toHaveValue("Riya");
  await expect(p.getByTestId("trial-band").filter({ hasText: "8–10" })).toHaveAttribute("aria-pressed", "true");
  await expect(p.getByTestId("trial-slot").filter({ hasText: day! })).toHaveAttribute("aria-pressed", "true");
  await expect(p.getByTestId("trial-consent-box")).not.toBeChecked();
  expect(requests(h.id)).toBe("");
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "consent");
  expect(requests(h.id)).toBe("");
  await p.getByTestId("trial-consent-box").check();
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(requests(h.id)).toMatch(/^requested Riya 8-10 \d{4}-\d{2}-\d{2}$/);
  await context.close();
});

test("R3a2-4 · an account that agreed long ago is asked nothing again: code, and the request is out", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const old = await fastSignIn(browser, baseURL!, "Kavita", "Shah");
  await old.context.close();
  const before = sql(`select count(*) from public.consent where profile_id = '${old.id}'`);
  const { context, page: p } = await visitor(browser, baseURL!);
  await open(p, h.link);
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  const seen: string[] = [];
  p.on("framenavigated", (f) => f === p.mainFrame() && seen.push(new URL(f.url()).pathname));
  await signInWithMobile(p, old.mobile);
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(seen.filter((x) => /name|consent|mobile|finish/.test(x))).toEqual([]);
  expect(requests(h.id)).toBe(`requested Riya 5-7 ${h.first}`);
  expect(Number(sql(`select count(*) from public.consent where profile_id = '${old.id}'`))).toBe(Number(before) + 1); // the child's own
  await context.close();
});

test("R3a2-5 · stopped halfway, then the trial: goes on where they stopped, and the next person on this phone gets nothing of it", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  // A code, then the app is closed on the name screen.
  await p.goto("/signin");
  const first = randomMobile();
  await signInWithMobile(p, first);
  await p.waitForURL("**/signin/name");
  // The host's page opens as for everybody, and so does the sheet.
  await open(p, h.link);
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin/name"); // no second code
  await settled(p);
  await expect(p.getByTestId("signin-for")).toContainText(h.name);
  expect(requests(h.id)).toBe("");
  // Stops again, looks at the page: their words are still there.
  await open(p, h.link);
  await expect(p.getByTestId("trial-child-name")).toHaveValue("Riya");
  // The session ends without a sign-out (another phone's owner opens this one): someone else signs in and stops at the name.
  await context.clearCookies({ name: /^sb-/ });
  await p.goto("/signin");
  await signInWithMobile(p, randomMobile());
  await p.waitForURL("**/signin/name");
  await open(p, h.link);
  await expect(p.getByTestId("trial-sheet")).toBeVisible();
  await expect(p.getByTestId("trial-child-name")).toHaveValue("");
  expect(await kept(p)).toBeNull();
  expect(requests(h.id)).toBe("");
  await context.close();
});

test("R3a2-6 · with an email a mobile is still asked for: the first button doesn't claim to send, the mobile does", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  await open(p, h.link);
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  await settled(p);
  await p.getByRole("link", { name: "Continue with email" }).click();
  await p.waitForURL("**/signin/email**");
  await settled(p);
  await expect(p.getByTestId("signin-for")).toContainText(h.name);
  const email = `r3a2-${tag()}@example.com`;
  await withEmail(p, email);
  await agree(p, "Agree and continue");
  await p.waitForURL("**/signin/mobile");
  await settled(p);
  await expect(p.getByTestId("signin-for")).toContainText(h.name);
  await expect(p.getByRole("heading", { name: "Add your mobile number" })).toBeVisible();
  await expect(p.getByRole("button", { name: /skip/i })).toHaveCount(0);
  expect(requests(h.id)).toBe("");
  const mobile = randomMobile();
  await p.getByLabel("Mobile number").fill(mobile);
  await p.locator("form:has(input[type=tel]) button[type=submit]").click();
  await p.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(requests(h.id)).toBe(`requested Riya 5-7 ${h.first}`);
  await context.close();
});

test("R3a2-7 · Cancel on the mobile step: signed in stays signed in, back on the page, nothing sent", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  // Someone who signed in with an email some time ago and never added a mobile.
  const { context, page: p } = await visitor(browser, baseURL!);
  const email = `r3a2-${tag()}@example.com`;
  await p.goto("/signin/email");
  await withEmail(p, email);
  await agree(p, "Agree and continue");
  await p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  await open(p, h.link);
  await fill(p, "Riya");
  await expect(p.getByTestId("trial-need-mobile")).toBeVisible();
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin/mobile");
  await settled(p);
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.waitForURL((u) => u.pathname.startsWith(h.link));
  await settled(p);
  await expect.poll(() => kept(p)).toBeNull();
  expect(sql(`select count(*) from auth.users where email = '${email}'`)).toBe("1");
  await p.goto("/profile");
  await expect(p.getByText("Neha Gupta").first()).toBeVisible();
  expect(requests(h.id)).toBe("");
  await context.close();
});

test("R3a2-8 · the day is gone after signing in: said so, the words are kept, and no other day is booked by itself", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const h = await classPage(browser, baseURL!);
  const old = await fastSignIn(browser, baseURL!, "Kavita", "Shah");
  await old.context.close();
  const { context, page: p } = await visitor(browser, baseURL!);
  await open(p, h.link);
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${h.batch}', '${h.first}')`);
  await signInWithMobile(p, old.mobile);
  await p.waitForURL((u) => u.pathname.startsWith(h.link));
  await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "slot");
  await expect(p.getByTestId("trial-child-name")).toHaveValue("Riya");
  await settled(p);
  expect(requests(h.id), "nothing goes out without a tap").toBe("");
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(requests(h.id)).toMatch(/^requested Riya 5-7 /);
  expect(requests(h.id)).not.toContain(h.first);

  // Gone while the sheet stands open: the same words, from the database's answer.
  const h2 = await classPage(browser, baseURL!);
  await open(p, h2.link);
  await p.getByTestId("trial-other-child").click();
  await fill(p, "Kabir");
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${h2.batch}', '${h2.first}')`);
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "slot");
  await expect(p.getByTestId("trial-child-name")).toHaveValue("Kabir");
  await expect(p.getByTestId("trial-consent-box")).toBeChecked();
  expect(requests(h2.id)).toBe("");
  // The whole class is gone by the time they are back: a plain line on the page.
  sql(`update public.business set offers_trial = false where id = '${h2.id}'`);
  await p.goto(`${h2.link}?trial=send`);
  await expect(p.getByTestId("trial-gone")).toBeVisible();
  await context.close();
});

test("R3a2-9 · an answer that got lost, and two quick taps: one request, and it says Request sent", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const who = await fastSignIn(browser, baseURL!, "Kavita", "Shah");
  const events = await countEvents(who.context);
  const p = who.page;
  await open(p, h.link);
  await fill(p, "Riya");
  // The request arrives, the answer doesn't.
  let lost = 0;
  await p.route((u) => u.pathname.startsWith("/p/"), async (r) => {
    if (r.request().method() !== "POST" || lost) return r.continue();
    lost++;
    await r.fetch();
    await r.abort("connectionreset");
  });
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "offline");
  expect(requests(h.id)).toBe(`requested Riya 5-7 ${h.first}`);
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(requests(h.id)).toBe(`requested Riya 5-7 ${h.first}`);
  expect(events.filter((e) => e.event === "trial_requested")).toHaveLength(1);

  const h2 = await classPage(browser, baseURL!);
  await open(p, h2.link);
  await p.getByTestId("trial-other-child").click();
  await fill(p, "Kabir");
  await p.getByTestId("trial-request").evaluate((b: HTMLButtonElement) => (b.click(), b.click()));
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(requests(h2.id)).toBe(`requested Kabir 5-7 ${h2.first}`);
  await who.context.close();
});

test("R3a2-10 · ticked in Hindi is logged as Hindi, whatever language the later screens are in", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const old = await fastSignIn(browser, baseURL!, "Kavita", "Shah"); // reads English
  await old.context.close();
  const { context, page: p } = await visitor(browser, baseURL!, "hi");
  await open(p, h.link);
  await expect(p.getByTestId("trial-consent")).toContainText("अभिभावक");
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  await settled(p);
  await p.locator("input[name=target]").fill(old.mobile);
  await p.locator("form:has(input[name=target]) button[type=submit]").click();
  await p.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(sql(`select text_version || '|' || locale from public.consent where profile_id = '${old.id}' and purpose = 'child_data'`)).toBe("child-1|hi");
  await context.close();
});

test("R3a2-11 · a slow phone: a tap before the page's code has arrived goes through sign-in and comes back to the open sheet", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  // The page's code is held back, as on a slow connection, until the number is typed.
  let arrive = () => {};
  const late = new Promise<void>((r) => (arrive = r));
  await p.route("**/_next/static/chunks/**", async (r) => {
    await late;
    await r.continue().catch(() => undefined); // the page it was for may be gone by then
  });
  await p.goto(h.link, { waitUntil: "commit" });
  await p.getByTestId("trial-book").click({ noWaitAfter: true });
  await p.waitForURL("**/signin?**", { waitUntil: "commit" });
  await expect(p.getByTestId("signin-for")).toContainText(h.name);
  const mobile = randomMobile();
  await p.getByLabel("Mobile number").fill(mobile);
  await expect(p.getByRole("button", { name: "Send code by SMS" })).toBeDisabled(); // can't put the number into the address
  arrive();
  // The mobile typed before the code has arrived is not lost.
  await expect(p.getByRole("button", { name: "Send code by SMS" })).toBeEnabled();
  await expect(p.getByLabel("Mobile number")).toHaveValue(mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await agree(p, "Agree and continue"); // nothing was filled in, so nothing is sent
  await p.waitForURL((u) => u.pathname.startsWith(h.link));
  await expect(p.getByTestId("trial-sheet")).toBeVisible();
  expect(requests(h.id)).toBe("");
  await context.close();
});

test("R3a2-12 · the name screen works without the page's code too: the form is posted, and the waiting request still goes out", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  await open(p, h.link);
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  await signInWithMobile(p, randomMobile());
  await p.waitForURL("**/signin/name");
  await p.route("**/_next/static/chunks/**", (r) => r.abort());
  await p.goto("/signin/name", { waitUntil: "commit" });
  await repaired(p); // F3 (A29): the page tries once more by itself; the files are lost again, and it stays as it is
  await p.getByLabel("First name").fill("Neha");
  await toChoices(p); // a plain link: it works without the page's scripts
  for (const label of [ADULT, TERMS]) await p.getByLabel(label).locator("xpath=following-sibling::label[1]").click();
  await p.unrouteAll({ behavior: "ignoreErrors" });
  await p.getByRole("button", { name: "Agree and send request" }).click();
  await expect(p.getByTestId("trial-sent")).toBeVisible();
  expect(requests(h.id)).toBe(`requested Riya 5-7 ${h.first}`);
  await context.close();
});

test("R3a2-13 · trial_requested says link, app or unknown, and nothing more", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const who = await fastSignIn(browser, baseURL!, "Kavita", "Shah");
  const events = await countEvents(who.context);
  const p = who.page;
  const words = ["poster", "app", "unknown"] as const;
  for (const [i, way] of words.entries()) {
    const h = await classPage(browser, baseURL!);
    if (way === "poster") await p.goto(`${h.link}?s=qr`);
    if (way === "unknown") await p.goto(h.link);
    if (way === "app") {
      await p.goto(`/search?q=${encodeURIComponent(h.name)}`);
      await settled(p);
      await p.getByTestId("feed-card").filter({ hasText: h.name }).getByRole("link").first().click();
      await p.waitForURL((u) => u.pathname.startsWith(h.link));
    }
    await settled(p);
    await p.getByTestId("trial-book").click();
    // The sheet's code comes on the tap: first the sheet, then ask it whether it offers a child it already knows (from the second request on).
    await expect(p.getByTestId("trial-sheet")).toBeVisible();
    if (await p.getByTestId("trial-other-child").count()) await p.getByTestId("trial-other-child").click();
    await fill(p, ["Riya", "Kabir", "Diya"][i]!);
    await p.getByTestId("trial-request").click();
    await expect(p.getByTestId("trial-sent")).toBeVisible();
    await expect.poll(() => events.filter((e) => e.event === "trial_requested").at(-1)).toEqual({ event: "trial_requested", props: { from: { poster: "link", app: "app", unknown: "unknown" }[way] } });
  }
  expect(events.filter((e) => e.event === "trial_requested")).toHaveLength(3);
  await who.context.close();
});

test("R3a2-14 · after Request sent: one real alert as an example, no child's name; Not now rests it; a visit asks only once", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const who = await fastSignIn(browser, baseURL!, "Kavita", "Shah");
  const p = who.page;
  await open(p, h.link);
  await fill(p, "Riya");
  await p.getByTestId("trial-request").click();
  const done = p.getByTestId("trial-sent");
  await expect(done).toBeVisible();
  const card = p.getByTestId("alerts-card");
  await expect(card).toContainText("Get an alert when Meera answers?");
  const example = card.getByTestId("alert-example");
  await expect(example).toContainText("Example");
  await expect(example).toContainText(/Meera accepted your trial · Beginners · \w{3} 11 PM/);
  await expect(card).not.toContainText("Riya");
  expect(sql(`select count(*) from public.consent where profile_id = '${who.id}' and purpose = 'alerts' and granted`)).toBe("0"); // asking is not answering
  await card.getByTestId("alerts-not-now").click();
  await expect(card).toHaveCount(0);
  await expect(done.getByRole("link", { name: "See My classes" })).toBeVisible();
  await who.context.close();
});

test("R3a2-15 · a stranger's first screen, 320 px: who, ages, days, price with its unit, tower, seats, and one main button", async ({ browser, baseURL }, info) => {
  test.setTimeout(150_000);
  const h = await classPage(browser, baseURL!, { cap: 5 });
  for (const n of ["Aarav", "Diya"]) newStudent(h.id, h.batch, n);
  sql(`insert into public.business_photo (business_id, status, sort, width, height, moved_at) values ('${h.id}', 'live', 0, 800, 600, now()), ('${h.id}', 'live', 1, 800, 600, now())`);
  const { context, page: p } = await visitor(browser, baseURL!);
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: width === 320 ? 568 : 760 });
    await p.goto(h.link);
    await settled(p);
    const bar = await p.getByTestId("trial-book").evaluate((e) => e.closest(".fixed")!.getBoundingClientRect().top);
    const batch = p.getByTestId("public-batch").first();
    for (const fact of [p.getByRole("heading", { level: 1 }), p.getByText("Tower B2"), batch.getByText("5–7 yrs"), batch.getByText("₹1,800"), batch.getByText("per month"), batch.getByText("3 seats left"), batch.getByText("11–11:45 PM")]) {
      const box = (await fact.boundingBox())!;
      expect(box.y + box.height, `${width}: ${await fact.textContent()}`).toBeLessThanOrEqual(bar + 1);
    }
    // PLAN.md part 18, row 13: WhatsApp is an icon and its word; row 26: it needs a sign-in, and says so.
    const wa = p.getByTestId("signin-to-message");
    await expect(wa).toHaveText("WhatsApp");
    await expect(wa.locator("svg")).toHaveCount(1);
    await expect(wa).toHaveAttribute("href", /^\/signin\?next=/);
    // The two stand side by side, also with Bigger text (below).
    const [a, b] = [(await p.getByTestId("trial-book").boundingBox())!, (await wa.boundingBox())!];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    // The photo: about a fifth of the screen, and all of it one tap away.
    const photo = (await p.getByTestId("photo").first().boundingBox())!;
    expect(photo.height).toBeLessThanOrEqual((width === 320 ? 568 : 760) * 0.23);
    await expectFits(p, info, `host page ${width}`);
  }
  expect(await axe(p)).toEqual([]);
  await p.getByTestId("photo").first().click();
  await expect(p.getByTestId("photo-viewer")).toBeVisible();
  await p.getByTestId("photo-close").click();
  await expect(p.getByTestId("photo-viewer")).toBeHidden();
  // Row 12: "On Aangan since …" under the name. Row 11: the legal links at the foot.
  await expect(p.getByText(/^On Aangan since \w+ \d{4}/)).toBeVisible();
  const foot = p.getByTestId("legal-footer");
  for (const [name, href] of [["Terms", "/terms"], ["Privacy", "/privacy"], ["Complaints", "/contact"], ["Host Agreement", "/host-agreement"]] as const) await expect(foot.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  // A signed-out person never gets the number, the flat or the surname.
  const html = (await p.content())
    .replace(/\/_next\/static\/[^"'\s\\]+/g, "").replace(/nonce="[^"]*"/g, "")
    .replace(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|[0-9a-f]{40,}|\b1[78]\d{11}\b/g, ""); // ids and moments in time: "1507" can stand in them by chance
  for (const secret of [digits(h.host.mobile), FLAT, "1507", "Iyer", "Aarav", "Diya"]) expect(html).not.toContain(secret);
  // Hindi with Bigger text.
  await context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }, { name: "aangan_text", value: "large", url: baseURL! }]);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goto(h.link);
  await settled(p);
  await expectFits(p, info, "host page 320 hi large");
  const [a, b] = [(await p.getByTestId("trial-book").boundingBox())!, (await p.getByTestId("signin-to-message").boundingBox())!];
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  await context.close();
});

test("R3a2-16 · only the next real class days with a free seat can be chosen; a full class can't", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!); // every day
  const full = newBatch(h.id, "Full one", { cap: 1, from: "22:00", to: "22:30" });
  newStudent(h.id, full, "Aarav");
  const day = (n: number) => sql(`select '${h.first}'::date + ${n}`);
  sql(`insert into public.batch_cancel (batch_id, session_date) values ('${h.batch}', '${day(1)}')`);
  const { context, page: p } = await visitor(browser, baseURL!);
  await open(p, h.link);
  await expect(p.getByTestId("trial-sheet")).toBeVisible();
  await expect(p.getByTestId("trial-batch")).toHaveCount(0); // one class left to choose, so nothing to choose
  const slots = p.getByTestId("trial-slot");
  await expect(slots).toHaveCount(3);
  for (const [i, n] of [0, 2, 3].entries()) await expect(slots.nth(i)).toContainText(new RegExp(`, ${Number(day(n).slice(8))} `));
  await expect(p.getByTestId("public-batch").filter({ hasText: "Full one" }).getByTestId("public-seats")).toHaveText("Full");
  await context.close();
});

test("R3a2-17 · every address handed out before still opens the same page", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const { context, page: p } = await visitor(browser, baseURL!);
  const slug = new URL((await p.goto(h.link))!.url()).pathname;
  for (const [address, sheet] of [
    [h.link, false],
    [`${h.link}?s=qr`, false],
    [`${h.link}/an-old-name?s=wa`, false],
    [`${h.link}?trial=1`, true],
    [`${h.link}/an-old-name?trial=1`, true],
    [`${slug}?trial=1&s=wa`, true],
    [`${slug}?from=host`, false],
  ] as const) {
    await p.goto(address);
    await settled(p);
    expect(new URL(p.url()).pathname, address).toBe(slug);
    await expect(p.locator("h1"), address).toHaveText(h.name); // an open sheet hides the page from getByRole
    await expect(p.getByTestId("trial-sheet"), address).toHaveCount(sheet ? 1 : 0);
    await expect.poll(() => new URL(p.url()).search.replace("?from=host", ""), { message: address }).toBe(""); // Back or a reload starts nothing again
  }
  await context.close();
});

test("R3a2-18 · every screen of the trial fits and reads well: 320 px, English, Hindi, Bigger text, the longest names the database takes", async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000);
  const h = await classPage(browser, baseURL!, { to: "11-13" });
  const long = "Bharatanatyam Mohiniyattam Kuchipudi Odissi Kathakali Classes"; // 60 letters, as many as a page's name may have
  sql(`update public.business set name = ${q(long.slice(0, 60))} where id = '${h.id}'; update public.batch set name = 'Intermediate children evening special ones' where id = '${h.batch}'; update public.profile set full_name = 'Venkatanarasimharajuvaripeta Rao' where id = '${h.host.id}'`);
  for (const [locale, large] of [["en", false], ["hi", false], ["hi", true]] as const) {
    const name = `${locale}${large ? " large" : ""}`;
    const { context, page: p } = await visitor(browser, baseURL!, locale);
    if (large) await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL! }]);
    await p.setViewportSize({ width: 320, height: 568 });
    const fits = async (what: string) => {
      await settled(p);
      await animationsDone(p.locator("body"), { subtree: true });
      await expectFits(p, info, `${name}: ${what}`);
      if (locale === "en") expect(await axe(p), what).toEqual([]);
    };
    await p.goto(h.link);
    await fits("page");
    await p.getByTestId("trial-book").click();
    await fill(p, "Venkatanarasimharajuvaripeta".slice(0, 28), { tick: false });
    await fits("sheet");
    await p.getByTestId("trial-request").click();
    await expect(p.getByTestId("trial-problem")).toBeVisible();
    await fits("sheet with a message");
    await p.getByTestId("trial-band").first().click();
    await p.getByTestId("trial-consent-box").check();
    await p.getByTestId("trial-request").click();
    await p.waitForURL("**/signin?**");
    await fits("mobile");
    const mobile = randomMobile();
    await p.locator("input[name=target]").fill(mobile);
    await p.locator("form:has(input[name=target]) button[type=submit]").click();
    await expect(p.locator("input[autocomplete=one-time-code]")).toBeVisible();
    await fits("code");
    await p.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
    await p.waitForURL("**/signin/name");
    await fits("name");
    await p.locator("input[autocomplete=given-name]").fill("Neha");
    await toChoices(p);
    await fits("choices");
    for (const box of await p.locator("form input[type=checkbox][required]").all()) await box.check({ force: true });
    await p.locator("form:has(input[autocomplete=given-name]) button[type=submit]").last().click();
    await expect(p.getByTestId("trial-sent")).toBeVisible();
    await fits("sent");
    await context.close();
  }
  expect(sql(`select count(*) from public.trial_request where business_id = '${h.id}'`)).toBe("3");
});
