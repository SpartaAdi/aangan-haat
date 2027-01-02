import type { Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { cantCome, hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile, untilLive } from "./helpers";
import { crossedMidnightCheck, expectNothingPrivate, notNearIstMidnight, recordResponses, sql, tag, uuid, type Person } from "./phone-helpers";
import { MONTH, newBatch, newDue, newPage, newStudent } from "./r2b-seed";

/**
 * Redesign R3b · who may see a child's day (Home shows children's data for the first time; PLAN.md 3d, brief "Children's data").
 *  1. The linked parent: first name only, their own child, their own fee, never kept by a shared cache.
 *  2. Another parent of the same class, the host in resident view and a signed-out visitor get nothing of it, not even in
 *     the page's source.
 *  3. A child the host typed in, before the parent said yes: one line on Home, no name, no class, no fee.
 *  4. A shared phone: after sign-out, and when somebody else signs in, no saved copy, no Back and no missing network
 *     brings the child's day back.
 *  5. The child's name never travels in an address, to analytics or in an error report.
 * The database's own rules are in supabase/tests/database/r3b_my_day.test.sql.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.afterEach(crossedMidnightCheck);

const FLAT = "A3-7061";
/** Names nobody else has, letters only. */
const kidName = () => `Riya${tag()}`;
/** A live class that runs until the end of the day, its host, and one parent with one child in it. */
async function family(browser: import("@playwright/test").Browser, baseURL: string) {
  await notNearIstMidnight(10);
  const run = tag();
  const child = kidName();
  const host = await fastSignIn(browser, baseURL, "Meera", "Iyer", true);
  const neha = await fastSignIn(browser, baseURL, "Neha", "Gupta");
  sql(`update public.profile set flat_no = '${FLAT}', tower_id = (select id from public.tower where code = 'A3') where id = '${neha.id}'`);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', flat_no = 'B2-1187', tower_id = (select id from public.tower where code = 'B2') where id = '${host.id}'`);
  const biz = newPage(host.id, "class", "dance", `Kathak ${run}`, "meera@okaxis");
  const batch = newBatch(biz, `Evening ${run}`, { from: "00:00", to: "23:59", fee: 1537 });
  const riya = newStudent(biz, batch, child, { parent: "Neha", profile: neha.id, phone: neha.mobile });
  newDue(biz, riya.id, MONTH, 1537);
  return { run, child, host, neha, biz, batch, riya };
}
const home = async (p: Page) => {
  await p.goto("/");
  await expect(p.getByTestId("search-form")).toBeVisible();
  await settled(p);
};
/** Everything of this app the phone has kept for "no network", as one text. */
const kept = (p: Page) =>
  p.evaluate(async () => {
    let all = "";
    for (const name of await caches.keys()) {
      const c = await caches.open(name);
      for (const r of await c.keys()) if (!/\/_next\/static\//.test(r.url)) all += `${name} ${r.url}\n${await (await c.match(r))!.clone().text()}\n`;
    }
    return all;
  });
const closeAll = (...who: Person[]) => Promise.all(who.map((w) => w.context.close()));

test("R3b-P1 · Home shows a child's day to their own parent only: not to another parent of the class, the host in resident view or a visitor", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await family(browser, baseURL!);
  const tina = await fastSignIn(browser, baseURL!, "Tina", "Rozario");
  const other = `Zoya${tag()}`;
  newStudent(f.biz, f.batch, other, { parent: "Tina", profile: tina.id, phone: tina.mobile });
  sql(`update public.profile set last_mode = 'resident' where id = '${f.host.id}'`);

  // Their own parent: the first name, the class, the fee. No flat, no number, no surname, no UPI ID, no other child.
  const mine = recordResponses(f.neha.page);
  const [answer] = await Promise.all([f.neha.page.waitForResponse((r) => new URL(r.url()).pathname === "/" && r.request().resourceType() === "document"), home(f.neha.page)]);
  const day = f.neha.page.getByTestId("child-day");
  await expect(day.getByTestId("day-kid")).toHaveCount(1);
  await expect(day).toContainText(f.child);
  await expect(day.getByTestId("day-fee")).toContainText("₹1,537");
  await expectNothingPrivate(mine, [other, f.host.mobile, f.neha.mobile, tina.mobile, FLAT, "B2-1187", "meera@okaxis", "Iyer", "Rozario"]);
  // No shared cache may keep it.
  const cache = answer.headers()["cache-control"] ?? "";
  expect(cache, "Home's cache rule").toMatch(/no-store|private/);
  expect(cache).not.toMatch(/public|s-maxage/);

  // Another parent of the same class: her own child, nothing of this family.
  const hers = recordResponses(tina.page);
  await home(tina.page);
  await expect(tina.page.getByTestId("child-day")).toContainText(other);
  await expectNothingPrivate(hers, [f.child, FLAT, f.neha.mobile, f.host.mobile, "Gupta"]);

  // The host in resident view: no child at all, though both come to the class.
  const theirs = recordResponses(f.host.page);
  await home(f.host.page);
  await expect(f.host.page.getByTestId("child-day")).toHaveCount(0);
  await expectNothingPrivate(theirs, [f.child, other, FLAT, f.neha.mobile, tina.mobile]);

  // Nobody signed in.
  const ctx = await browser.newContext();
  await returning(ctx, baseURL!);
  const g = await ctx.newPage();
  const guest = recordResponses(g);
  await home(g);
  await expect(g.getByTestId("child-day")).toHaveCount(0);
  await expectNothingPrivate(guest, [f.child, other, FLAT, f.neha.mobile, f.host.mobile, tina.mobile]);
  // The class screen of this child: not for another parent, not for the host as a resident, not for a visitor.
  for (const p of [tina.page, f.host.page, g]) {
    const read = recordResponses(p);
    await p.goto(`/activities/${f.riya.id}`);
    await settled(p);
    await expectNothingPrivate(read, [f.child, FLAT, f.neha.mobile]);
  }
  // F4: the recorders from Home are still listening on these three phones, so they saw the class screen as well. Read
  // them once more, for the same secrets, before the phones close. (Without this a body that such a recorder was still
  // fetching when its phone closed failed the test on the Android engine: "Request context disposed".)
  await expectNothingPrivate(hers, [f.child, FLAT, f.neha.mobile, f.host.mobile, "Gupta"]);
  await expectNothingPrivate(theirs, [f.child, other, FLAT, f.neha.mobile, tina.mobile]);
  await expectNothingPrivate(guest, [f.child, other, FLAT, f.neha.mobile, f.host.mobile, tina.mobile]);
  await ctx.close();
  await closeAll(f.host, f.neha, tina);
});

test("R3b-P2 · a child the host typed in: until the parent says yes, Home has one line without a name, class or fee; after the yes the day appears", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const f = await family(browser, baseURL!);
  const asha = await fastSignIn(browser, baseURL!, "Asha", "Menon");
  const typed = `Kabir${tag()}`;
  const e = newStudent(f.biz, f.batch, typed, { parent: "Asha", phone: asha.mobile });
  newDue(f.biz, e.id, MONTH, 1537);
  const linked = () => sql(`select (s.parent_profile_id is not null)::text from public.student s join public.enrollment x on x.student_id = s.id where x.id = '${e.id}'`);
  const p = asha.page;
  const read = recordResponses(p);
  await home(p);
  await expect(p.getByTestId("day-asks")).toHaveText(/^One question about a class\s*Answer$/);
  for (const id of ["day-kid", "day-next", "day-fee", "cant-come"]) await expect(p.getByTestId(id), id).toHaveCount(0);
  for (const s of [f.run, "1,537", "Meera"]) await expect(p.getByTestId("child-day"), s).not.toContainText(s);
  await expectNothingPrivate(read, [typed, f.child]); // the class page itself is public and stands in the normal list
  expect(linked()).toBe("false");

  // One tap to the question, in full; the yes needs the tick, as before.
  await p.getByTestId("day-asks").click();
  await p.waitForURL("**/activities");
  const yes = p.getByTestId("match-yes");
  await untilLive(yes);
  await yes.click(); // without the tick: it asks for it, and nothing is linked
  await expect(p.getByTestId("match-consent-needed")).toBeVisible();
  expect(linked()).toBe("false");
  await p.getByTestId("match-consent").getByRole("checkbox").check();
  await yes.click();
  await expect.poll(linked).toBe("true");
  await expect(p.getByTestId("match-card")).toHaveCount(0); // the screen has taken the answer in
  await settled(p);
  await home(p);
  await expect(p.getByTestId("child-day").getByTestId("day-kid")).toContainText(typed);
  await expect(p.getByTestId("day-asks")).toHaveCount(0);
  await expect(p.getByTestId("child-day")).not.toContainText(f.child);
  await closeAll(f.host, f.neha, asha);
});

test("R3b-P3 · the child's name is in no address and in nothing sent anywhere but this app; the host is told once", { tag: "@critical" }, async ({ browser, baseURL }) => {
  const f = await family(browser, baseURL!);
  const p = f.neha.page;
  const out: string[] = [];
  const own = new URL(baseURL!).origin;
  p.on("request", (r) => {
    out.push(decodeURIComponent(r.url()));
    if (new URL(r.url()).origin !== own || /\/api\/(errors?|report|track)|ingest|monitoring/.test(r.url())) out.push(r.postData() ?? "");
  });
  await home(p);
  await (await cantCome(p)).getByTestId("btn-absent").click();
  await expect(p.getByTestId("notice-status")).toHaveText("Sent to Meera");
  await p.getByTestId("note-done").click();
  await p.getByTestId("day-pay").click();
  await expect(p.getByTestId("parent-pay")).toBeVisible();
  await p.keyboard.press("Escape");
  await p.getByTestId("day-open").click();
  await p.waitForURL(`**/activities/${f.riya.id}`);
  await settled(p);
  expect(out.length).toBeGreaterThan(5);
  for (const s of [f.child, "1537", "1,537", FLAT]) expect(out.filter((x) => x.includes(s)), s).toEqual([]);
  expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${f.riya.id}'`)).toBe("1");
  await closeAll(f.host, f.neha);
});

test.describe("a shared phone", () => {
  // The installed app keeps screens for a weak signal: these tests need it as people have it.
  test.use({ serviceWorkers: "allow" });

  /** The phone with a saved copy of the child's day: proven to be there, or the rest would prove nothing. */
  async function withCopy(p: Page, child: string) {
    await p.goto("/");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    // A busy phone's worker may take charge only of the next load, so each round loads again. The copy itself is the proof.
    await expect(async () => {
      await p.reload();
      await settled(p);
      expect(await p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
      expect(await kept(p)).toContain(child);
    }).toPass({ timeout: 45_000 });
  }
  /** Nothing of the child is left: in what the phone kept, on Home and My classes without a network, and behind Back. */
  async function nothingLeft(p: Page, child: string) {
    await expect.poll(async () => (await kept(p)).includes(child)).toBe(false);
    await p.context().setOffline(true);
    for (const path of ["/", "/activities"]) {
      await p.goto(path).catch(() => {}); // no saved copy: the offline screen, or the phone's own error
      expect(await p.content(), `${path} without a network`).not.toContain(child);
    }
    await p.context().setOffline(false);
  }

  test("R3b-P4 · sign out: the saved copies go, Back and no network show nothing of the child, nor does the next person's Home", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    const f = await family(browser, baseURL!);
    const p = f.neha.page;
    await withCopy(p, f.child);
    await p.goto("/profile");
    await settled(p);
    await p.getByRole("button", { name: "Sign out" }).click();
    await expect.poll(async () => (await p.context().cookies()).some((c) => /auth-token/.test(c.name))).toBe(false);
    await settled(p);
    await p.goBack().catch(() => {});
    await settled(p);
    await expect(p.getByText(f.child)).toHaveCount(0);
    await nothingLeft(p, f.child);

    // Somebody else on the same phone: their own Home, and still nothing of the child without a network.
    await p.goto("/signin/phone");
    await signInWithMobile(p, randomMobile());
    await nameAndConsent(p, "Ravi", "Nair");
    await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
    await home(p);
    await expect(p.getByTestId("child-day")).toHaveCount(0);
    expect(await p.content()).not.toContain(f.child);
    await nothingLeft(p, f.child);
    await closeAll(f.host, f.neha);
  });

  test("R3b-P5 · nobody signed out: when another person signs in on the phone, the first family's saved screens go", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    const f = await family(browser, baseURL!);
    const p = f.neha.page;
    await withCopy(p, f.child);
    // The sign-in is gone from the phone (it ran out, or the cookies were cleared); the saved screens are still there.
    const cookies = await p.context().cookies();
    await p.context().clearCookies();
    await p.context().addCookies(cookies.filter((c) => !/auth-token|screens/.test(c.name)));
    await p.goto("/signin/phone");
    await signInWithMobile(p, randomMobile());
    await nameAndConsent(p, "Ravi", "Nair");
    await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
    await home(p);
    await expect(p.getByTestId("child-day")).toHaveCount(0);
    await nothingLeft(p, f.child);
    expect(uuid(sql(`select id from public.profile where id = '${f.neha.id}'`))).toBe(f.neha.id); // the first account is untouched
    await closeAll(f.host, f.neha);
  });
});
