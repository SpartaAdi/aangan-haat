import type { Request } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { FAKE_SMS_CODE, cantCome, emailCode, hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile, untilLive } from "./helpers";
import { crossedMidnightCheck, digits, istToday, notNearIstMidnight, q, sql, tag, uuid } from "./phone-helpers";
import { hostOf } from "./journey-helpers";
import { dueOf, newBatch, newPage } from "./r2b-seed";

/** R5a, journey 2 · a neighbour gets a WhatsApp link and becomes a class parent: one story per way to sign in. */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

/** Every row, in any table, that holds this text. */
const anywhere = (text: string) =>
  Number(sql(`select sum((xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I t where t::text like %L', table_schema, table_name, ${q(`%${text}%`)}), false, true, '')))[1]::text::int)
              from information_schema.tables where table_schema in ('public', 'private', 'auth') and table_type = 'BASE TABLE'`));

for (const way of ["mobile", "email"] as const)
  test(`J2 · a new parent, signed in by ${way}: the link, the trial, yes, enrolled, can't come and back, attendance, paid`, { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(25); // the class of the story is today at 11:40 PM
    const [RUN, TODAY] = [tag(), istToday()];
    const [child, FLAT] = [`Zar${RUN}`, "B2-1507"];
    const meera = await hostOf(browser, baseURL!, "Meera", "Iyer");
    sql(`update public.profile set flat_no = '${FLAT}', flat_status = 'verified' where id = '${meera.id}'`);
    const biz = newPage(meera.id, "class", "dance", `Kathak ${RUN}`, "meera@okaxis");
    sql(`update public.business set offers_trial = true, published_at = now() - interval '40 days' where id = '${biz}'`);
    const batch = newBatch(biz, `Beginners ${RUN}`, { fee: 1800, cap: 8, from: "23:40", to: "23:55", days: "{1,2,3,4,5,6,7}" });
    const code = sql(`select page_code from public.business where id = '${biz}'`);
    const h = meera.page;

    // 1 · The link, signed out: the page, the trial typed. Until the yes nothing about the child leaves the phone.
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const p = await context.newPage();
    const sent: Promise<string>[] = [];
    context.on("request", (r: Request) => void sent.push(r.allHeaders().catch(() => r.headers()).then((x) => `${r.url()}\n${JSON.stringify(x)}\n${r.postData() ?? ""}`)));
    await p.goto(`/p/${code}?s=wa`);
    await settled(p);
    await p.getByTestId("trial-book").click();
    await p.getByTestId("trial-child-name").fill(child);
    await p.getByTestId("trial-consent-box").check();
    await p.getByTestId("trial-request").click();
    await p.waitForURL("**/signin?**");
    await settled(p);
    const mobile = randomMobile();
    if (way === "mobile") await signInWithMobile(p, mobile);
    else {
      await p.getByRole("link", { name: "Continue with email" }).click();
      await p.waitForURL("**/signin/email**");
      await settled(p);
      const email = `j2-${RUN}@example.com`;
      await p.getByLabel("Email address").fill(email);
      await p.locator("form:has(input[type=email]) button[type=submit]").click();
      await p.locator("input[autocomplete=one-time-code]").fill(await emailCode(email));
    }
    await p.waitForURL("**/signin/name");
    await settled(p);
    const early = await Promise.all(sent);
    expect(early.length).toBeGreaterThan(10);
    expect(early.filter((r) => r.includes(child)).map((r) => r.slice(0, 200)), "nothing about the child before the yes").toEqual([]);
    expect(anywhere(child)).toBe(0);
    await nameAndConsent(p, "Neha", "Gupta", way === "mobile" ? "Agree and send request" : "Agree and continue");
    if (way === "email") {
      // The host answers on WhatsApp, so a mobile is asked for before the request goes.
      await p.waitForURL("**/signin/mobile");
      await settled(p);
      await p.getByLabel("Mobile number").fill(mobile);
      await p.locator("form:has(input[type=tel]) button[type=submit]").click();
      await p.locator("input[autocomplete=one-time-code]").fill(FAKE_SMS_CODE);
    }
    await expect(p.getByTestId("trial-sent")).toContainText(`${child} · Kathak ${RUN}`);
    const neha = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
    expect(sql(`select concat_ws(' ', status, child_first_name, slot_date) from public.trial_request where business_id = '${biz}'`)).toBe(`requested ${child} ${TODAY}`);
    expect(sql(`select string_agg(purpose || ' ' || granted || ' ' || text_version, ', ' order by purpose) from public.consent where profile_id = '${neha}' and purpose <> 'alerts'`)).toBe("adult_declaration true launch-1, child_data true child-1, terms_privacy true launch-1");

    // 2 · The host says yes on Trial requests; only now Neha sees the flat.
    await p.goto("/activities");
    await expect(p.getByTestId("my-trial")).toHaveAttribute("data-state", "requested");
    expect(await p.content()).not.toContain(FLAT);
    await h.goto("/host/today");
    await untilLive(h.getByTestId("today-trials"));
    await h.getByTestId("today-trials").click();
    await h.waitForURL("**/host/trials");
    await untilLive(h.getByTestId("trial-accept"));
    await h.getByTestId("trial-accept").click();
    await expect(h.getByTestId("trial-request-done")).toHaveAttribute("data-done", "accepted");
    await p.reload();
    await expect(p.getByTestId("my-trial")).toHaveAttribute("data-state", "accepted");
    await expect(p.getByTestId("my-trial-address")).toContainText(FLAT);

    // 3 · The class has been (time is the one thing made by hand): the host adds the child to the class.
    sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${batch}', '${TODAY}', '00:00', '00:30')`);
    sql(`update public.trial_request set slot_start = '00:00', slot_end = '00:30' where business_id = '${biz}'`);
    await h.goto("/host/trials");
    await untilLive(h.getByTestId("trial-enrol"));
    await h.getByTestId("trial-enrol").click();
    await expect(h.getByTestId("trial-request-done")).toHaveAttribute("data-done", "enrolled");
    sql(`delete from public.batch_time_change where batch_id = '${batch}'`);
    const e = uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' and e.status = 'active' and s.parent_profile_id = '${neha}' and s.child_first_name = '${child}'`));

    // 4 · Home: today's class. Can't come: told, read by the host, taken back, gone for the host.
    const told = () => sql(`select count(*) from public.attendance_notice where enrollment_id = '${e}' and cancelled_at is null`);
    await p.goto("/");
    const day = p.getByTestId("child-day");
    await expect(day.getByTestId("day-open")).toContainText(child);
    await (await cantCome(p)).getByTestId("btn-absent").click();
    await expect(p.getByTestId("notice-status")).toHaveText("Sent to Meera");
    expect(told()).toBe("1");
    await p.getByTestId("note-done").click();
    await h.goto("/host/today");
    await expect(h.locator("main")).toContainText(child);
    await day.getByTestId("day-back").click();
    await expect(day.getByTestId("cant-come")).toBeVisible();
    expect(told()).toBe("0");
    await h.reload();
    await expect(h.getByTestId("tile-attendance")).toBeVisible();
    await expect(h.locator("main")).not.toContainText(child);

    // 5 · The host marks; Neha sees it from Home.
    await h.goto(`/host/attendance/${batch}/${TODAY}`);
    await untilLive(h.getByTestId("all-present"));
    await h.getByTestId("all-present").click();
    await expect.poll(() => sql(`select status from public.attendance where enrollment_id = '${e}' and session_date = '${TODAY}'`)).toBe("present");
    await p.goto("/");
    await untilLive(day.getByTestId("day-open"));
    await day.getByTestId("day-open").click();
    await expect(p.locator("main")).toContainText("Came to 1 of 1 marked");

    // 6 · Pay by UPI straight to the host, "I've paid", and only the host's yes makes it paid.
    expect(dueOf(e)).toBe("due 1800");
    await p.goto("/");
    await untilLive(p.getByTestId("day-pay"));
    await p.getByTestId("day-pay").click();
    const upi = new URL((await p.getByTestId("parent-pay").getAttribute("href"))!);
    expect([upi.protocol, upi.searchParams.get("pa"), Number(upi.searchParams.get("am"))]).toEqual(["upi:", "meera@okaxis", 1800]);
    await p.getByTestId("parent-said").click();
    await expect(p.getByTestId("day-fee")).toHaveCount(0);
    expect(dueOf(e)).toBe("due 1800 said");
    await h.goto("/host/fees");
    const row = h.getByTestId("fees-said").getByTestId("fee-row");
    await expect(row).toContainText(child);
    await untilLive(row.getByTestId("pay-ask"));
    await row.getByTestId("pay-ask").click();
    await row.getByTestId("pay-upi").click();
    await expect.poll(() => dueOf(e)).toContain("paid upi 1800");
    await p.goto(`/activities/${e}`);
    await expect(p.getByTestId("parent-due-paid")).toContainText("Paid");

    // 7 · Another neighbour's phone never carries the child, the flat or the parent's number.
    const other = await fastSignIn(browser, baseURL!, "Kavya", "Rao");
    for (const at of [`/p/${code}`, "/", "/updates", `/activities/${e}`]) {
      const body = await (await other.page.request.get(at)).text();
      for (const secret of [child, FLAT, mobile]) expect(body, `${at}: ${secret}`).not.toContain(secret);
    }
    await other.page.goto(`/activities/${e}`);
    await expect(other.page.getByTestId("history")).toHaveCount(0);
    await Promise.all([context.close(), meera.context.close(), other.context.close()]);
  });
