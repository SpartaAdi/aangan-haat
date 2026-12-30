import type { Browser } from "@playwright/test";
import { expect, test } from "./fixtures";
import { FAKE_SMS_CODE, hasLocalSupabase, localEnv, randomMobile, returning } from "./helpers";
import { hostOf } from "./journey-helpers";
import { crossedMidnightCheck, digits, notNearIstMidnight, sql, tag, uuid } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";
import { beforeSignIn, checkAndSend, sendFlat } from "./setup-helpers";
import { fastSignIn } from "./fast-signin";

/**
 * R5a, journey 7 · the nightly clean-up, met by people who came through the real sign-in screens. The rest of the privacy
 * story (my data, taking a child back, a report, deleting the account and its wait) is one story in s12a-privacy.spec.ts.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

/** Someone types the code from the SMS and closes the app at the name and the two ticks. */
async function leftHalfway(browser: Browser, baseURL: string, mobile: string) {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  await page.goto("/signin/phone");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.locator("form:has(input[type=tel]) button[type=submit]").click();
  await page.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
  await page.waitForURL("**/signin/name");
  await context.close();
}

test("J7 · the nightly clean-up: who stopped at the ticks goes after 7 days; a waiting host, a parent with a child and last week's visitor stay", { tag: "@critical" }, async ({ browser, baseURL, request }) => {
  test.setTimeout(180_000);
  await notNearIstMidnight(15);
  const RUN = tag();
  const account = (mobile: string) => sql(`select id from auth.users where phone = '91${digits(mobile)}'`);
  const [gone, recent] = [randomMobile(), randomMobile()];
  await leftHalfway(browser, baseURL!, gone);
  await leftHalfway(browser, baseURL!, recent);
  const stopped = uuid(account(gone));
  expect(sql(`select count(*) from public.consent where profile_id = '${stopped}' and granted`)).toBe("0");

  // A host whose page has been waiting for Aditya for two months.
  const host = await fastSignIn(browser, baseURL!, "Leela", `Das${RUN}`, true);
  await beforeSignIn(host.page, "made");
  await sendFlat(host.page);
  await checkAndSend(host.page);
  // A parent whose child is in a class, not opened for two months. A child typed in by the host for the number that goes.
  const meera = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const page = newPage(meera.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(page, `Kathak ${RUN}`);
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const child = newStudent(page, batch, "Diya", { parent: "Neha Gupta", profile: neha.id, phone: neha.mobile });
  const typed = newStudent(page, batch, "Kabir", { phone: digits(gone) });

  const back = (id: string, days: number) => {
    const t = `- interval '${days} days'`;
    sql(`update auth.users set created_at = created_at ${t}, updated_at = updated_at ${t}, last_sign_in_at = last_sign_in_at ${t}, confirmation_sent_at = confirmation_sent_at ${t} where id = '${uuid(id)}';
         update public.profile set last_sign_in_at = last_sign_in_at ${t} where id = '${uuid(id)}'`);
  };
  const night = async () => {
    const run = await request.get("/api/cron/verification-expiry", { headers: { connection: "close", authorization: `Bearer ${localEnv().CRON_SECRET}` } });
    expect(run.status()).toBe(200);
  };
  back(stopped, 6);
  back(account(recent), 1);
  back(host.id, 60);
  back(neha.id, 60);
  await night();
  expect(account(gone), "six days: still there").toBe(stopped);
  back(stopped, 1);
  sql(`update auth.users set created_at = created_at - interval '1 minute', updated_at = updated_at - interval '1 minute' where id = '${stopped}'`);
  await night();
  expect(account(gone), "seven days: gone").toBe("");
  expect(sql(`select count(*) from public.profile where id = '${stopped}'`)).toBe("0");
  for (const mobile of [recent, host.mobile, neha.mobile, meera.mobile]) expect(account(mobile), "stays").not.toBe("");
  expect(sql(`select status from public.enrollment where id = '${child.id}'`)).toBe("active");
  expect(sql(`select status from public.enrollment where id = '${typed.id}'`), "the host's own list is untouched").toBe("active");
  expect(Number(sql(`select count(*) from public.verification_request where profile_id = '${uuid(host.id)}' and status = 'pending'`)), "the paper is deleted after 30 days, not before").toBe(1);
  // They all still get in; the one who went starts afresh.
  await host.page.goto("/host");
  await expect(host.page.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");
  await neha.page.goto("/");
  await expect(neha.page.locator("main")).toContainText("Diya");
  await leftHalfway(browser, baseURL!, gone);
  expect(account(gone)).not.toBe(stopped);
  await Promise.all([host.context.close(), meera.context.close(), neha.context.close()]);
});
