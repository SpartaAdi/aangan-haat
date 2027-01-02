import type { Browser, BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, FAKE_SMS_CODE, hasLocalSupabase, noHorizontalOverflow, randomMobile, returning, settled, toChoices } from "./helpers";
import { sql, tag } from "./phone-helpers";
import { newBatch, newPage } from "./r2b-seed";

/**
 * F3 · joining without fear (Aditya, 2 Jan 2027).
 *  A7 · two short screens: the name and the tower, then the choices. One form, one save: nothing typed reaches the
 *       server before the yes. Back (ours and the phone's own) keeps the name and the ticks.
 *  A20 · "Cancel" asks first: "Stop signing in?", with "Go on" as the big button and "Stop and delete" as a plain line.
 *        Going on loses nothing. Stopping deletes a half-made account and never one that has agreed.
 *        (That an unread list of choices never counts as "never agreed": src/lib/auth/never-agreed.test.ts.)
 *  A6 · the trial sheet: the child's consent tick is in view without scrolling; where it can't be (a small phone, Hindi,
 *       Bigger text) the sheet says "More below". Never ticked for anybody.
 * The choices themselves, what is logged for each, and the slow phone: r3a-signup.spec.ts (R3a-2 to R3a-7).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const ADULT = "I am 18 or older";
const TERMS = "I accept the Terms of Use and Privacy Notice";
const KEY = "aangan.trial.v1";
const users = (mobile: string) => sql(`select count(*) from auth.users where phone = '91${mobile}'`);
const profile = (mobile: string, what: string) => sql(`select ${what} from public.profile p left join public.tower t on t.id = p.tower_id where p.phone = '91${mobile}'`);
const consents = (mobile: string) => sql(`select count(*) from public.consent c join public.profile p on p.id = c.profile_id where p.phone = '91${mobile}'`);
const square = (p: Page, label: string) => p.getByLabel(label).locator("xpath=following-sibling::label[1]");

/** A new person, up to the name screen. */
async function toName(context: BrowserContext, baseURL: string) {
  await returning(context, baseURL);
  const p = await context.newPage();
  const mobile = randomMobile();
  await p.goto("/signin");
  await settled(p);
  await p.locator("input[name=target]").fill(mobile);
  await p.locator("form:has(input[name=target]) button[type=submit]").click();
  await p.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  await settled(p);
  return { p, mobile };
}

test("F3-40 · two short screens, one save: nothing she types reaches us before the yes; Back keeps the name and the ticks", { tag: "@critical" }, async ({ context, baseURL }) => {
  test.setTimeout(90_000);
  const { p, mobile } = await toName(context, baseURL!);
  const first = `Zub${tag()}`; // a name no other row or request holds
  // Everything this phone sends from here on.
  const sent: string[] = [];
  context.on("request", (r) => void sent.push(`${r.method()} ${r.url()}\n${r.postData() ?? ""}`));

  // Screen 1: the name and the tower. The choices are not on it.
  await expect(p.getByTestId("signup-step1")).toBeVisible();
  await expect(p.getByTestId("signup-step2")).toBeHidden();
  await expect(p.getByText("Step 1 of 2")).toBeVisible();
  // Not without a first name: it says so and stays. (With an empty name the tap lands on the box around the link.)
  await p.getByTestId("signup-next").click({ force: true });
  await expect(p.getByText("Please add your first name.")).toBeVisible();
  await expect(p.getByTestId("signup-step2")).toBeHidden();
  await p.getByLabel("First name").fill(first);
  await p.getByLabel("Last name").fill("Khan");
  await p.getByLabel("Your tower").selectOption("B7");
  // The keyboard's own "Go" means Next, not "send".
  await p.getByLabel("Last name").press("Enter");
  await expect(p.getByTestId("signup-step2")).toBeVisible();
  await expect(p.getByTestId("signup-step1")).toBeHidden();
  await expect(p.getByText("Step 2 of 2")).toBeVisible();
  await expect(p.getByRole("heading", { level: 1, name: "Before you start" })).toBeFocused();
  expect(await p.evaluate(() => window.scrollY)).toBe(0);
  // The choices: each its own, none made for her.
  for (const label of [ADULT, TERMS]) await expect(p.getByLabel(label)).not.toBeChecked();
  await expect(p.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  await square(p, ADULT).click();

  // Our Back, then Next; the phone's Back, then its Forward: the name, the tower and the tick are all still there.
  await p.getByTestId("signup-back").click();
  await expect(p.getByTestId("signup-step1")).toBeVisible();
  await expect(p.getByLabel("First name")).toHaveValue(first);
  await expect(p.getByLabel("Your tower")).toHaveValue("B7");
  await toChoices(p);
  await expect(p.getByLabel(ADULT)).toBeChecked();
  await p.goBack();
  await expect(p.getByTestId("signup-step1")).toBeVisible();
  await expect(p).toHaveURL(/\/signin\/name$/);
  await expect(p.getByLabel("First name")).toHaveValue(first);
  await p.goForward();
  await expect(p.getByTestId("signup-step2")).toBeVisible();
  await expect(p.getByLabel(ADULT)).toBeChecked();
  await expect(p.getByLabel(TERMS)).not.toBeChecked();
  // "Read in Hindi" on the second screen: she stays on it, with her tick.
  await p.getByRole("button", { name: "हिंदी में पढ़ें" }).click();
  await expect(p.getByText("कदम 2 / 2")).toBeVisible();
  await expect(p.getByTestId("signup-step2")).toBeVisible();
  await expect(p.getByRole("checkbox").first()).toBeChecked();
  await p.getByRole("button", { name: "Read in English" }).click();
  await expect(p.getByText("Step 2 of 2")).toBeVisible();
  await expect(p.getByLabel(ADULT)).toBeChecked();

  // Up to here: not one request carried the name, and the account row holds neither name, tower nor any choice.
  expect(sent.length, "it did listen").toBeGreaterThan(1);
  for (const one of sent) expect(one, one.slice(0, 160)).not.toContain(first);
  expect(profile(mobile, "concat_ws('|', coalesce(p.full_name, '-'), coalesce(t.code, '-'))")).toBe("-|-");
  expect(consents(mobile)).toBe("0");

  // The yes: all of it is saved together.
  await square(p, TERMS).click();
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin/name"));
  expect(profile(mobile, "concat_ws('|', p.full_name, t.code)")).toBe(`${first} Khan|B7`);
  expect(consents(mobile)).toBe("3");
});

test("F3-41 · Cancel asks first; “Go on” loses nothing; “Stop and delete” leaves nothing of a new account", { tag: "@critical" }, async ({ context, baseURL }) => {
  test.setTimeout(90_000);
  const { p, mobile } = await toName(context, baseURL!);
  expect(users(mobile)).toBe("1");
  await p.getByLabel("First name").fill("Kamala");
  await p.getByLabel("Your tower").selectOption("A2");
  await toChoices(p);
  await square(p, ADULT).click();

  // The habit tap at the top left: a question, not a deletion.
  const ask = p.getByTestId("stop-ask");
  await expect(ask).toBeHidden();
  await p.getByTestId("signin-cancel").click();
  await expect(ask).toBeVisible();
  await expect(ask.getByRole("heading", { name: "Stop signing in?" })).toBeVisible();
  await expect(ask).toContainText("You haven't agreed to anything yet, so we keep nothing. Next time you need a new code.");
  await expect(ask).not.toContainText("trial"); // no request is waiting
  // "Go on" is the big one and has the focus; "Stop and delete" is a plain line below it.
  const [go, stop] = [p.getByTestId("stop-go-on"), p.getByTestId("stop-delete")];
  await expect(go).toHaveText("Go on");
  await expect(go).toBeFocused();
  await expect(stop).toHaveText("Stop and delete");
  await animationsDone(ask, { subtree: true }); // the sheet slides up
  const [goBox, stopBox] = [(await go.boundingBox())!, (await stop.boundingBox())!];
  expect(goBox.y + goBox.height).toBeLessThanOrEqual(stopBox.y);
  expect(goBox.height).toBeGreaterThanOrEqual(48);
  expect(stopBox.height).toBeGreaterThanOrEqual(44);
  expect(await go.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(await stop.evaluate((el) => getComputedStyle(el).backgroundColor));
  expect(users(mobile), "asking deletes nothing").toBe("1");

  // Three ways to go on: the button, Escape, a tap beside the sheet. Each time everything is as she left it.
  const same = async (how: string) => {
    await expect(ask, how).toBeHidden();
    await expect(p.getByTestId("signup-step2"), how).toBeVisible();
    await expect(p.getByLabel(ADULT), how).toBeChecked();
    await expect(p.getByLabel(TERMS), how).not.toBeChecked();
    await expect(p.getByLabel("First name"), how).toHaveValue("Kamala");
    await expect(p.getByLabel("Your tower"), how).toHaveValue("A2");
    expect(users(mobile), how).toBe("1");
    await expect(p, how).toHaveURL(/\/signin\/name#choices$/);
  };
  await go.click();
  await same("Go on");
  await p.getByTestId("signin-cancel").click();
  await expect(ask).toBeVisible();
  await p.keyboard.press("Escape");
  await same("Escape");
  await p.getByTestId("signin-cancel").click();
  await expect(ask).toBeVisible();
  await p.mouse.click(20, 20); // the dimmed part above the sheet
  await same("a tap beside the sheet");

  // "Stop and delete": signed out, on Home, and not a row of her is left.
  await p.getByTestId("signin-cancel").click();
  await stop.click();
  await p.waitForURL((u) => u.pathname === "/");
  expect(users(mobile)).toBe("0");
  expect(sql(`select count(*) from public.profile where phone = '91${mobile}'`)).toBe("0");
  await p.goto("/profile");
  await expect(p.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("F3-42 · an account that has agreed is never deleted by Cancel, and is not even asked", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  // Agreed long ago; the name went missing. She is asked for the name alone.
  const who = await fastSignIn(browser, baseURL!, "Ravi", "Mehta");
  sql(`update public.profile set full_name = null where id = '${who.id}'`);
  const had = consents(who.mobile);
  expect(Number(had)).toBeGreaterThanOrEqual(2);
  const p = who.page;
  await p.goto("/profile");
  await expect(p).toHaveURL(/\/signin\/name$/);
  await settled(p);
  // No question and no "Stop and delete" for her: Cancel only signs out.
  await expect(p.getByTestId("stop-ask")).toHaveCount(0);
  await expect(p.getByTestId("stop-delete")).toHaveCount(0);
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.waitForURL((u) => u.pathname === "/");
  expect(users(who.mobile)).toBe("1");
  expect(consents(who.mobile)).toBe(had);
  await p.goto("/profile");
  await expect(p.getByRole("link", { name: "Sign in" })).toBeVisible(); // signed out, nothing more
  await who.context.close();

  // The same on the choices screen of someone whose choices were logged under an older wording: plain Cancel, no deletion.
  const old = await fastSignIn(browser, baseURL!, "Lata", "Rao");
  sql(`update public.consent set text_version = 'pilot-1' where profile_id = '${old.id}'`);
  await old.page.goto("/profile");
  await settled(old.page);
  await expect(old.page.getByTestId("stop-delete")).toHaveCount(0);
  expect(users(old.mobile)).toBe("1");
  await old.context.close();
});

/** A live class page with a free trial and a class every day. */
async function classPage(browser: Browser, baseURL: string) {
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  sql(`update public.profile set flat_no = 'B2-204', flat_status = 'verified' where id = '${host.id}'`);
  const name = `Kathak ${tag()}`;
  const id = newPage(host.id, "class", "dance", name);
  sql(`update public.business set offers_trial = true, published_at = now() - interval '40 days' where id = '${id}'`);
  newBatch(id, "Beginners", { fee: 1800, cap: 8, from: "17:00", to: "18:00", days: "{1,2,3,4,5,6,7}" });
  return { host, id, name, link: `/p/${sql(`select page_code from public.business where id = '${id}'`)}` };
}

test("F3-43 · with a trial waiting, the question says the request goes too; stopping takes her back to the page with nothing kept", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await classPage(browser, baseURL!);
  const context = await browser.newContext();
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto(h.link);
  await settled(p);
  await p.getByTestId("trial-book").click();
  await p.getByTestId("trial-child-name").fill("Riya");
  await p.getByTestId("trial-consent-box").check();
  await p.getByTestId("trial-request").click();
  await p.waitForURL("**/signin?**");
  await settled(p);
  const mobile = randomMobile();
  await p.getByLabel("Mobile number").fill(mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  await settled(p);
  expect(await p.evaluate((k) => localStorage.getItem(k), KEY)).toContain("Riya");

  await p.getByTestId("signin-cancel").click();
  const ask = p.getByTestId("stop-ask");
  await expect(ask).toContainText("Your trial request goes too.");
  // Going on: the request still waits on the phone.
  await p.getByTestId("stop-go-on").click();
  expect(await p.evaluate((k) => localStorage.getItem(k), KEY)).toContain("Riya");
  expect(users(mobile)).toBe("1");
  // Stopping: back on the host's page, the phone has forgotten the request, the half-made account is gone, nothing was sent.
  await p.getByTestId("signin-cancel").click();
  await p.getByTestId("stop-delete").click();
  await p.waitForURL((u) => u.pathname.startsWith(h.link));
  await settled(p);
  await expect.poll(() => p.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  expect(users(mobile)).toBe("0");
  expect(sql(`select count(*) from public.trial_request where business_id = '${h.id}'`)).toBe("0");
  await context.close();
  await h.host.context.close();
  sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${h.id}'`);
});

test("F3-44 · before the page's scripts have come: Next works, and Cancel deletes nothing", { tag: "@critical" }, async ({ context, baseURL }) => {
  const { p, mobile } = await toName(context, baseURL!);
  await p.route("**/_next/static/chunks/**", () => {}); // no script file ever arrives
  await p.goto("/signin/name", { waitUntil: "commit" });
  await expect(p.getByTestId("signup-step1")).toBeVisible();
  // Without a first name "Next" takes no tap.
  await p.getByTestId("signup-next").click({ force: true });
  await expect(p.getByTestId("signup-step2")).toBeHidden();
  await p.getByLabel("First name").fill("Kavita");
  await p.getByTestId("signup-next").click();
  await expect(p.getByTestId("signup-step2")).toBeVisible();
  await expect(p.getByTestId("signup-step1")).toBeHidden();
  // The habit tap on Cancel: nothing is deleted without the question, and the question needs the scripts.
  await p.getByTestId("signin-cancel").click();
  await expect(p.getByTestId("stop-ask")).toBeHidden();
  await expect(p).toHaveURL(/\/signin\/name#choices$/);
  expect(users(mobile)).toBe("1");
  await expect(p.getByLabel("First name")).toHaveValue("Kavita");
});

const BOX_EN = "I'm my child's parent or guardian. I agree that Aangan keeps my child's first name and age group, and shares them with Meera for this trial. Attendance is kept only if we join. I can remove us any time.";
const BOX_HI = "मैं मेरे बच्चे का/की माता-पिता या अभिभावक हूँ। मैं सहमत हूँ कि Aangan मेरे बच्चे का पहला नाम और उम्र रखेगा, और इस ट्रायल के लिए Meera के साथ शेयर करेगा। अटेंडेंस तभी रखी जाएगी जब हम क्लास जॉइन करें। मैं कभी भी हमें हटा सकता/सकती हूँ।";

test("F3-45 · the trial sheet: the consent tick is in view without scrolling; on a small phone it says “More below”; never ticked for anybody", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const h = await classPage(browser, baseURL!);
  const open = async (o: { width: number; height: number; locale: "en" | "hi"; large?: boolean }) => {
    const context = await browser.newContext({ viewport: { width: o.width, height: o.height } });
    await returning(context, baseURL!, o.locale);
    if (o.large) await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL! }]);
    const p = await context.newPage();
    await p.goto(h.link);
    await settled(p);
    await p.getByTestId("trial-book").click();
    await expect(p.getByTestId("trial-sheet")).toBeVisible();
    const box = p.getByTestId("trial-consent-box");
    // The words are the recorded ones, and the box is empty.
    await expect(p.getByTestId("trial-consent")).toContainText(o.locale === "hi" ? BOX_HI : BOX_EN);
    await expect(box).not.toBeChecked();
    return { context, p, box };
  };
  /** Is the whole tick square on the glass, above the sheet's button? */
  const inView = (p: Page) =>
    p.evaluate(() => {
      const tick = document.querySelector('[data-testid="trial-consent-box"]')!.getBoundingClientRect();
      const button = document.querySelector('[data-testid="trial-request"]')!.getBoundingClientRect();
      const area = document.querySelector('[data-testid="trial-sheet"]')!.parentElement!.getBoundingClientRect();
      return tick.top >= area.top && tick.bottom <= Math.min(area.bottom, button.top);
    });

  // An ordinary phone, English and Hindi: the tick is there when the sheet opens, and nothing points below.
  for (const locale of ["en", "hi"] as const) {
    const { context, p } = await open({ width: 390, height: 844, locale });
    await expect.poll(() => inView(p), locale).toBe(true);
    await expect(p.getByTestId("trial-more-below")).toHaveCount(0);
    expect(await noHorizontalOverflow(p), locale).toBe(true);
    await context.close();
  }

  // The smallest phone, in Hindi, and with Bigger text: it can't all fit, so the sheet says that something is below.
  for (const large of [false, true]) {
    const { context, p, box } = await open({ width: 320, height: 568, locale: "hi", large });
    const more = p.getByTestId("trial-more-below");
    await expect(more).toBeVisible();
    await expect(more).toHaveText("नीचे और है");
    // (rounded: while the sheet is still sliding in, the engine reports 43.99997 for a 44 px button)
    expect(Math.round((await more.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
    expect(await inView(p)).toBe(false);
    // One tap brings the tick up, and the pointer goes away. It ticked nothing.
    await more.click();
    await expect.poll(() => inView(p)).toBe(true);
    await expect(more).toHaveCount(0);
    await expect(box).not.toBeChecked();
    // The days and the age groups each stay in one row that moves sideways; the sheet itself is no wider than the phone.
    expect(await noHorizontalOverflow(p)).toBe(true);
    for (const row of ["trial-days", "trial-bands"]) expect((await p.getByTestId(row).boundingBox())!.height, row).toBeLessThan(large ? 80 : 64);
    // Without the tick the request doesn't go, as before.
    await p.getByTestId("trial-child-name").fill("Riya");
    await p.getByTestId("trial-request").click();
    await expect(p.getByTestId("trial-problem")).toHaveAttribute("data-problem", "consent");
    await expect(p).not.toHaveURL(/signin/);
    await context.close();
  }
  await h.host.context.close();
  sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${h.id}'`);
});
