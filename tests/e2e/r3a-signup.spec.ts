import type { Browser, BrowserContext, Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { FAKE_SMS_CODE, hasLocalSupabase, noHorizontalOverflow, randomMobile, returning, settled, toChoices } from "./helpers";
import { addDays, istToday, layoutProblems, sql, tag, uuid } from "./phone-helpers";
import { newBatch, newPage } from "./r2b-seed";

/**
 * Redesign R3a, part 1 · sign-in with the mobile number first, then name, optional tower and the choices in one form.
 * F3 (A7): that form is two short screens now, the name and tower first, "Next", then the choices. Still one save.
 *  1. The way in, counted: a visitor saves a page and ends on Saved (PLAN.md part 18, row 36).
 *  2. What is logged for each choice is what was logged before R3a: which text, which language, yes or no, one row each.
 *  3. Words and ticks from before the page's scripts have loaded are kept, and the button works without them.
 *  4. Whoever stopped halfway goes on where they stopped; whoever agreed is never asked again.
 *  5. The tower may be left out, and nobody sees it who couldn't before.
 *  6. On a slow connection the screen is there before the page's code (iPhones showed a white screen until R3a).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const RUN = tag();
const ADULT = "I am 18 or older";
const TERMS = "I accept the Terms of Use and Privacy Notice";
const HI = { first: "पहला नाम", adult: "मेरी उम्र 18 साल या उससे ज़्यादा है", terms: "मैं इस्तेमाल की शर्तें और प्राइवेसी नोटिस मानता/मानती हूँ", go: "सहमत हूँ, आगे बढ़ें" };

/** Every choice this account has logged, oldest first: "adult_declaration|true|launch-1|en". */
const logged = (mobile: string) =>
  sql(`select string_agg(concat_ws('|', c.purpose, c.granted::text, c.text_version, c.locale), ' ' order by c.purpose) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}'`);
const row = (mobile: string, what: string) => sql(`select ${what} from public.profile p left join public.tower t on t.id = p.tower_id where p.phone = '91${mobile}'`);
const counted = () => {
  let taps = 0;
  return { tap: async (l: Locator) => { taps++; await l.click(); }, taps: () => taps };
};
/** The visible square of a choice: what a finger hits. */
const square = (p: Page, label: string) => p.getByLabel(label).locator("xpath=following-sibling::label[1]");

/** A new person, up to the name screen. */
async function toName(context: BrowserContext, baseURL: string, o: { locale?: "en" | "hi"; next?: string } = {}) {
  await returning(context, baseURL, o.locale ?? "en");
  const p = await context.newPage();
  const mobile = randomMobile();
  await p.goto(`/signin${o.next ? `?next=${encodeURIComponent(o.next)}` : ""}`);
  await settled(p);
  await p.locator("input[name=target]").fill(mobile);
  await p.locator("form:has(input[name=target]) button[type=submit]").click();
  await p.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  return { p, mobile };
}
/** The page's script files wait until `go` (or never come). */
async function slowScripts(p: Page) {
  let go!: () => void;
  const gate = new Promise<void>((d) => (go = d));
  await p.route("**/_next/static/chunks/**", async (r) => (await gate, r.continue()));
  return () => go();
}

test("R3a-1 · a visitor saves a page: heart → mobile → code → name → ticks → Saved, with the page in it: 6 taps", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  const name = `Kathak ${RUN}`;
  const id = newPage(host.id, "class", "dance", name);
  newBatch(id, `Evening ${RUN}`);
  const code = sql(`select page_code from public.business where id = '${id}'`);
  const context = await browser.newContext(); // a phone that never opened Aangan
  const p = await context.newPage();
  const { tap, taps } = counted();
  await p.goto("/");
  await settled(p);
  await tap(p.locator(`#c-${code}`).getByTestId("save-heart"));
  await p.waitForURL("**/signin?**");
  await settled(p);
  await expect(p.getByTestId("signin-for")).toHaveText("To save pages");
  const mobile = randomMobile();
  await p.getByLabel("Mobile number").fill(mobile);
  await tap(p.getByRole("button", { name: "Send code by SMS" }));
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE); // the last digit sends it
  await p.waitForURL("**/signin/name");
  await settled(p);
  await p.getByLabel("First name").fill("Neha");
  await tap(p.getByTestId("signup-next")); // F3 (A7): two short screens, so one tap more than the 5 of R3a
  await tap(square(p, ADULT));
  await tap(square(p, TERMS));
  await tap(p.getByRole("button", { name: "Agree and continue" }));
  await p.waitForURL((u) => u.pathname === "/saved");
  await expect(p.getByTestId("saved-list")).toContainText(name);
  expect(taps()).toBe(6);
  expect(sql(`select count(*) from public.saved_listing s join public.profile p on p.id = s.profile_id where p.phone = '91${mobile}'`)).toBe("1");
  // Mobile and Google people alike: this phone doesn't ask for the language again after a sign-in.
  await expect(p.getByTestId("hindi-offer")).toHaveCount(0);
  await context.close();
  sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${id}'`);
});

test("R3a-2 · each choice is logged as before: its own row, launch-1, the language on the screen, alerts only when switched on", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const en = await browser.newContext();
  const a = await toName(en, baseURL!);
  // Nothing is chosen for them, and nothing is logged while they look, type or tick.
  for (const label of [ADULT, TERMS]) await expect(a.p.getByLabel(label)).not.toBeChecked();
  await a.p.getByLabel("First name").fill("Asha");
  await toChoices(a.p);
  for (const label of [ADULT, TERMS]) await expect(a.p.getByLabel(label)).not.toBeChecked();
  await expect(a.p.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  // One tick is not enough, whichever it is, and says so at the box.
  const go = a.p.getByRole("button", { name: "Agree and continue" });
  await a.p.getByLabel(ADULT).check({ force: true });
  await go.click();
  await expect(a.p.getByText("Please accept the Terms of Use and Privacy Notice to continue.")).toBeVisible();
  await square(a.p, ADULT).click(); // a second tap takes the tick away again
  await expect(a.p.getByLabel(ADULT)).not.toBeChecked();
  await a.p.getByLabel(TERMS).check({ force: true });
  await go.click();
  await expect(a.p.getByText("Aangan Haat accounts are for adults (18+).")).toBeVisible();
  expect(logged(a.mobile)).toBe("");
  expect(row(a.mobile, "coalesce(p.full_name, '-')"), "not even the name before they agree").toBe("-");
  await square(a.p, ADULT).click();
  await expect(a.p.getByLabel(ADULT)).toBeChecked();
  const before = sql("select now()");
  await go.click();
  await a.p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(logged(a.mobile)).toBe("adult_declaration|true|launch-1|en alerts|false|launch-1|en terms_privacy|true|launch-1|en");
  expect(sql(`select bool_and(c.decided_at >= '${before}' and c.decided_at <= now()) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${a.mobile}'`)).toBe("t");
  await en.close();

  const hi = await browser.newContext();
  const b = await toName(hi, baseURL!, { locale: "hi" });
  await b.p.getByLabel(HI.first).fill("आशा");
  await toChoices(b.p);
  await b.p.getByLabel(HI.adult).check({ force: true });
  await b.p.getByLabel(HI.terms).check({ force: true });
  await b.p.getByRole("switch").click();
  await expect(b.p.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await b.p.getByRole("button", { name: HI.go }).click();
  await b.p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(logged(b.mobile)).toBe("adult_declaration|true|launch-1|hi alerts|true|launch-1|hi terms_privacy|true|launch-1|hi");
  await hi.close();
});

test("R3a-3 · “हिंदी में पढ़ें” on this screen keeps what was typed and ticked, and the Hindi text is what gets logged", { tag: "@critical" }, async ({ context, baseURL }) => {
  const { p, mobile } = await toName(context, baseURL!);
  await settled(p);
  await p.getByLabel("First name").fill("Asha");
  await toChoices(p);
  await p.getByLabel(ADULT).check({ force: true });
  await p.getByRole("button", { name: "हिंदी में पढ़ें" }).click();
  await expect(p.getByTestId("signup-step2")).toBeVisible(); // F3: she stays on the second screen
  await expect(p.getByLabel(HI.first)).toHaveValue("Asha");
  await expect(p.getByLabel(HI.adult)).toBeChecked();
  await expect(p.getByLabel(HI.terms)).not.toBeChecked();
  await p.getByLabel(HI.terms).check({ force: true });
  await p.getByRole("button", { name: HI.go }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(logged(mobile)).toBe("adult_declaration|true|launch-1|hi alerts|false|launch-1|hi terms_privacy|true|launch-1|hi");
});

test("R3a-4 · a slow phone: name, tower and ticks made before the page is ready are all saved", { tag: "@critical" }, async ({ context, baseURL }) => {
  const { p, mobile } = await toName(context, baseURL!);
  const go = await slowScripts(p);
  await p.goto("/signin/name", { waitUntil: "commit" });
  await p.getByLabel("First name").fill("Kavita");
  await p.getByLabel("Last name").fill("Rao");
  await p.getByLabel("Your tower").selectOption("A4");
  await toChoices(p); // "Next" is a plain link: it works before the page is ready
  await square(p, ADULT).click();
  await square(p, TERMS).click();
  await expect(p.getByLabel(ADULT)).toBeChecked();
  go();
  await settled(p);
  await expect(p.getByLabel("First name")).toHaveValue("Kavita");
  await expect(p.getByLabel("Your tower")).toHaveValue("A4");
  for (const label of [ADULT, TERMS]) await expect(p.getByLabel(label)).toBeChecked();
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(row(mobile, "concat_ws('|', p.full_name, t.code)")).toBe("Kavita Rao|A4");
  expect(logged(mobile)).toBe("adult_declaration|true|launch-1|en alerts|false|launch-1|en terms_privacy|true|launch-1|en");
});

test("R3a-5 · the button works before the page is ready too, and still not without both ticks", { tag: "@critical" }, async ({ context, baseURL }) => {
  const { p, mobile } = await toName(context, baseURL!);
  await slowScripts(p); // no script file ever arrives
  await p.goto("/signin/name", { waitUntil: "commit" });
  await p.getByLabel("First name").fill("Kavita");
  await toChoices(p);
  await square(p, ADULT).click();
  const button = p.getByRole("button", { name: "Agree and continue" });
  await button.click(); // the phone itself stops this: a needed tick is missing
  expect(await p.getByLabel(TERMS).evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  expect(logged(mobile)).toBe("");
  await square(p, TERMS).click();
  await button.click();
  await expect.poll(() => logged(mobile)).toBe("adult_declaration|true|launch-1|en alerts|false|launch-1|en terms_privacy|true|launch-1|en");
  expect(row(mobile, "p.full_name")).toBe("Kavita");
  await expect(p).not.toHaveURL(/\/signin\/name/);
});

test("R3a-12 · slow connection: the screen is drawn before the page's code has arrived, also on an iPhone", async ({ context, baseURL }) => {
  await returning(context, baseURL!);
  const p = await context.newPage();
  await slowScripts(p); // no script file ever arrives
  for (const path of ["/", "/signin", "/signin/email", "/terms"]) {
    await p.goto(path, { waitUntil: "commit" });
    await expect(p.getByRole("heading", { level: 1 }).first(), path).toBeVisible();
    // Something is on the glass: a browser that draws nothing yet never gives a frame.
    expect(await Promise.race([p.evaluate(() => new Promise((d) => requestAnimationFrame(() => d("drawn")))), new Promise((d) => setTimeout(() => d("white screen"), 5000))]), path).toBe("drawn");
  }
});

test("R3a-6 · stopped halfway: a name but no yes gets the choices alone; a yes but no name gets the name alone, never the ticks again", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const c1 = await browser.newContext();
  const { p, mobile } = await toName(c1, baseURL!, { next: "/saved" });
  sql(`update public.profile set full_name = 'Asha Menon' where phone = '91${mobile}'`);
  await p.goto("/profile");
  await expect(p).toHaveURL(/\/signin\/consent$/);
  await expect(p.getByLabel("First name")).toHaveCount(0);
  for (const label of [ADULT, TERMS]) await expect(p.getByLabel(label)).not.toBeChecked();
  await expect(p.getByTestId("consent-contact-line")).toBeVisible();
  await p.getByLabel(ADULT).check({ force: true });
  await p.getByLabel(TERMS).check({ force: true });
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin/consent"));
  expect(row(mobile, "p.full_name")).toBe("Asha Menon");
  expect(logged(mobile)).toBe("adult_declaration|true|launch-1|en alerts|false|launch-1|en terms_privacy|true|launch-1|en");
  await c1.close();

  const who = await fastSignIn(browser, baseURL!, "Ravi", "Mehta");
  sql(`update public.profile set full_name = null where id = '${who.id}'`);
  const had = logged(who.mobile);
  await who.page.goto("/profile");
  await expect(who.page).toHaveURL(/\/signin\/name$/);
  await expect(who.page.getByRole("checkbox")).toHaveCount(0);
  await expect(who.page.getByRole("switch")).toHaveCount(0);
  await who.page.getByLabel("First name").fill("Ravi");
  await who.page.getByRole("button", { name: "Continue" }).click();
  await who.page.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(row(who.mobile, "p.full_name")).toBe("Ravi");
  expect(logged(who.mobile), "nothing is logged a second time").toBe(had);
  await who.context.close();
});

/** Runs a query as a signed-in person, or as a visitor (row rules apply). */
const as = (uid: string | null, query: string) =>
  sql(uid
    ? `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${query}`
    : `set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false); ${query}`).split("\n").at(-1)!;

test("R3a-7 · the tower is optional, says why, and nobody sees it who couldn't before", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  // Left out: the account is complete, and nothing asks again.
  const c1 = await browser.newContext();
  const a = await toName(c1, baseURL!);
  await expect(a.p.getByText("Your tower · optional")).toBeVisible();
  await expect(a.p.getByText("So pages from your tower come first.")).toBeVisible();
  await expect(a.p.getByText("Public pages show your name and tower — never your flat number.")).toBeVisible();
  expect(await a.p.getByLabel("Your tower").locator("option").count()).toBe(31); // "Choose" and the 30 towers
  await a.p.getByLabel("First name").fill("Asha");
  await toChoices(a.p);
  await a.p.getByLabel(ADULT).check({ force: true });
  await a.p.getByLabel(TERMS).check({ force: true });
  await a.p.getByRole("button", { name: "Agree and continue" }).click();
  await a.p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(row(a.mobile, "coalesce(t.code, 'none')")).toBe("none");
  await c1.close();

  // Given: saved, and used for what the line says.
  const c2 = await browser.newContext();
  const b = await toName(c2, baseURL!);
  await b.p.getByLabel("First name").fill("Neha");
  await b.p.getByLabel("Your tower").selectOption("A5");
  await toChoices(b.p);
  await b.p.getByLabel(ADULT).check({ force: true });
  await b.p.getByLabel(TERMS).check({ force: true });
  await b.p.getByRole("button", { name: "Agree and continue" }).click();
  await b.p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(row(b.mobile, "t.code")).toBe("A5");
  await b.p.goto("/");
  await expect(b.p.getByTestId("view-summary")).toContainText("A5 first");
  // Not on the phone any more: the next person to sign in here gets neither the box filled in nor the tower saved.
  expect(await b.p.evaluate(() => localStorage.getItem("aangan.resident.v1"))).toBeNull();
  await b.p.goto("/profile");
  await b.p.getByRole("button", { name: "Sign out" }).click();
  await b.p.waitForURL((u) => u.pathname === "/");
  const next = randomMobile();
  await b.p.goto("/signin");
  await settled(b.p);
  await b.p.getByLabel("Mobile number").fill(next);
  await b.p.getByRole("button", { name: "Send code by SMS" }).click();
  await b.p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await b.p.waitForURL("**/signin/name");
  await settled(b.p);
  await expect(b.p.getByLabel("Your tower")).toHaveValue("");
  await expect(b.p.getByLabel("First name")).toHaveValue("");
  expect(row(next, "coalesce(t.code, 'none')")).toBe("none");

  // Neha asks for a free trial. The host sees what she saw before R3a: no tower of Neha's, on no screen of the trial.
  const neha = uuid(sql(`select id from public.profile where phone = '91${b.mobile}'`));
  const host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-204', flat_status = 'verified' where id = '${host.id}'`);
  const page = newPage(host.id, "class", "dance", `Tower test ${RUN}`);
  sql(`update public.business set offers_trial = true where id = '${page}'`);
  const batch = newBatch(page, `Batch ${RUN}`);
  expect(as(neha, `select public.trial_request_create('${batch}', '${addDays(istToday(), 2)}', false, 'Riya', '5-7', 'child-1', 'en') ->> 'ok'`)).toBe("true");
  expect(sql(`select count(*) from public.trial_request where requester_id = '${neha}'`)).toBe("1");
  const h = host.page;
  for (const path of ["/host/today", "/host/trials"]) {
    await h.goto(path);
    await settled(h);
    await expect(h.locator("main"), path).not.toContainText("A5");
  }
  await expect(h.locator("main")).toContainText("Riya");
  // The database says the same: her row is hers alone.
  expect(as(host.id, `select count(*) from public.profile where id = '${neha}'`)).toBe("0");
  expect(() => as(null, `select count(*) from public.profile where id = '${neha}'`)).toThrow(/permission denied for table profile/);
  await c2.close();
  await host.context.close();
  sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${page}'`);
});

test("R3a-8 · who used Google on this phone finds it first; everybody else the mobile number; another way in ends that", async ({ context, baseURL }) => {
  await returning(context, baseURL!);
  const p = await context.newPage();
  const order = async () => {
    await p.goto("/signin");
    await settled(p);
    return (await p.locator("main form:has(input[name=target]) button[type=submit], main a[href^='/auth/google'], main a[href^='/signin/']").allTextContents()).map((x) => x.trim());
  };
  expect(await order()).toEqual(["Send code by SMS", "Continue with Google", "Continue with email"]);
  // Face ID was used here once, but this phone can't do it now: no button, and no lone "or" where it would stand.
  await context.addCookies([{ name: "ah_pk", value: "1", url: baseURL! }]);
  await order();
  await expect(p.getByRole("button", { name: "Sign in with Face ID / fingerprint" })).toHaveCount(0);
  await expect(p.getByText("or", { exact: true }).filter({ visible: true })).toHaveCount(1);
  await context.clearCookies({ name: "ah_pk" });
  await context.addCookies([{ name: "ah_go", value: "1", url: baseURL! }]);
  expect(await order()).toEqual(["Continue with Google", "Send code by SMS", "Continue with email"]);
  await p.getByLabel("Mobile number").fill(randomMobile());
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  expect((await context.cookies()).find((c) => c.name === "ah_go")).toBeUndefined();
});

test("R3a-9 · someone who reads Hindi signs in on a new phone: Hindi is back by itself", async ({ browser, baseURL }) => {
  const who = await fastSignIn(browser, baseURL!, "Sunita", "Devi", false, { locale: "hi" });
  const context = await browser.newContext(); // no language chosen here
  const p = await context.newPage();
  await p.goto("/signin");
  await settled(p);
  await expect(p.locator("html")).toHaveAttribute("lang", "en");
  await p.getByLabel("Mobile number").fill(who.mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await p.waitForURL((u) => u.pathname === "/");
  await expect(p.locator("html")).toHaveAttribute("lang", "hi");
  await context.close();
  await who.context.close();
});

test("R3a-10 · the old address of the mobile box opens sign-in and still knows where the person was going", async ({ context, baseURL }) => {
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/signin/phone?as=host&next=%2Fjoin%2Fabc");
  expect(new URL(p.url()).pathname + new URL(p.url()).search).toBe("/signin?as=host&next=%2Fjoin%2Fabc");
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Sign in to save your page");
  await expect(p.getByTestId("signin-for")).toBeVisible();
});

async function look(browser: Browser, baseURL: string, o: { width: number; locale: "en" | "hi"; large: boolean }) {
  const context = await browser.newContext({ viewport: { width: o.width, height: 640 } });
  if (o.large) await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL }]);
  const { p } = await toName(context, baseURL, { locale: o.locale, next: "/saved" });
  await settled(p);
  const fits = async (screen: string) => {
    const problems = await layoutProblems(p, { narrow: o.width < 360 });
    expect(problems.errors, `${screen} ${JSON.stringify(o)}`).toEqual([]);
    expect(await noHorizontalOverflow(p), screen).toBe(true);
  };
  // F3 (A7): two short screens, each with every message it can show. Three messages, as before.
  await p.getByTestId("signup-next").click({ force: true }); // no name yet: it says so, and stays (the tap lands on the box around the link)
  await expect(p.getByTestId("signup-step1")).toBeVisible();
  await expect(p.getByRole("main").getByRole("alert")).toHaveCount(1);
  await fits("name");
  await p.getByLabel(o.locale === "hi" ? HI.first : "First name").fill("Kamala");
  await toChoices(p);
  await p.getByRole("button", { name: o.locale === "hi" ? HI.go : "Agree and continue" }).click();
  await expect(p.getByRole("main").getByRole("alert")).toHaveCount(2);
  await fits("choices");
  await context.close();
}
test("R3a-11 · name and choices fit with every message shown: 320 and 390 px, Hindi, Bigger text", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  await look(browser, baseURL!, { width: 320, locale: "hi", large: true });
  await look(browser, baseURL!, { width: 320, locale: "en", large: true });
  await look(browser, baseURL!, { width: 390, locale: "hi", large: false });
});

test("R3a-13 · the longest name the two boxes take is saved, and doesn't push Home or Profile wider than the phone", async ({ context, baseURL }) => {
  const { p, mobile } = await toName(context, baseURL!, { next: "/profile" });
  await p.setViewportSize({ width: 320, height: 640 });
  await settled(p);
  // As someone types it: the boxes themselves stop at their limit.
  await p.getByLabel("First name").pressSequentially("W".repeat(45));
  await p.getByLabel(/^Last name/).pressSequentially("M".repeat(45));
  await toChoices(p);
  await square(p, ADULT).click();
  await square(p, TERMS).click();
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => u.pathname === "/profile");
  expect(row(mobile, "char_length(p.full_name)")).toBe("80");
  for (const path of ["/profile", "/profile/name", "/"]) {
    await p.goto(path);
    await settled(p);
    expect(await noHorizontalOverflow(p), path).toBe(true);
  }
});
