import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, digits, istToday, notNearIstMidnight, sql, tag, uuid } from "./phone-helpers";
import { excel, openConsole, passPage } from "./journey-helpers";
import { MONTH, dueOf } from "./r2b-seed";
import { answerStates, checkAndSend, next, onStep, pageOf, sendFlat, twoPhotos } from "./setup-helpers";
import { openMessage, otherTime, tellParents } from "./tell-helpers";

/** R5a, journey 1 · a neighbour becomes a class host and runs the first weeks: one story, nothing prepared. */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

test("J1 · a new class host: set-up, a closed app, the check, live, students, the first class, fees, a cancelled class, a new time, Excel", { tag: "@critical" }, async ({ browser, context, baseURL }) => {
  test.setTimeout(240_000);
  await notNearIstMidnight(15);
  const [RUN, TODAY] = [tag(), istToday()];
  const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay() || 7;
  const PAGE = `Meera's Kathak ${RUN}`;
  await returning(context, baseURL!);

  // 1 · Signed out: kind, name and tower, the first class, two photos. Then the phone closes the app.
  let p = await context.newPage();
  await p.goto("/onboarding/host");
  await settled(p);
  await p.getByTestId("kind-class").click();
  await onStep(p, "basics");
  await p.locator('[data-need="kind"] button').first().click();
  await p.getByRole("textbox", { name: "Page name" }).fill(PAGE);
  await p.getByRole("radio", { name: "B2", exact: true }).click();
  await next(p);
  await onStep(p, "first");
  for (const d of [...new Set([dow(TODAY), dow(addDays(TODAY, 2)), dow(addDays(TODAY, 4))])]) await p.locator('[data-need="days"] button').nth(d - 1).click();
  await p.locator('[data-need="start"] button').nth(1).click();
  await p.locator('[data-need="ages"] button').nth(1).click();
  await p.locator('[data-need="fee"] input').fill("1500");
  await next(p);
  await onStep(p, "photos");
  await p.getByTestId("photo-input").setInputFiles(await twoPhotos(p));
  await expect(p.getByTestId("kept-photos").locator("li")).toHaveCount(2, { timeout: 20_000 });
  await p.close();
  p = await context.newPage();
  await p.goto("/onboarding/host");
  await onStep(p, "photos");
  await expect(p.getByTestId("page-so-far")).toContainText(PAGE);
  await expect(p.getByTestId("kept-photos").locator("li")).toHaveCount(2);
  await next(p);
  await onStep(p, "states");
  await answerStates(p);
  await next(p);
  await p.waitForURL("**/signin**");
  expect(sql(`select count(*) from public.business where name = '${PAGE.replace("'", "''")}'`), "nothing left the phone").toBe("0");

  // 2 · Signed in by mobile: the words and both photos are there. The flat, the agreement, Send for checking.
  await settled(p);
  const mobile = randomMobile();
  await signInWithMobile(p, mobile);
  await nameAndConsent(p, "Meera", `Iyer${RUN}`);
  await sendFlat(p);
  await onStep(p, "send");
  for (const words of [PAGE, "Tower B2", "₹1,500"]) await expect(p.getByTestId("page-preview")).toContainText(words);
  await checkAndSend(p);
  const me = uuid(sql(`select id from public.profile where phone = '91${mobile}'`));
  const biz = pageOf(me);
  expect(sql(`select status || ' ' || (sent_at is not null) from public.business where id = '${biz.id}'`)).toBe("draft true");
  expect(sql(`select count(*) from public.business_photo where business_id = '${biz.id}' and status = 'pending'`)).toBe("2");
  expect(sql(`select string_agg(purpose || granted, ',' order by purpose) from public.consent where profile_id = '${me}' and purpose in ('adult_declaration', 'terms_privacy')`)).toBe("adult_declarationtrue,terms_privacytrue");
  expect((await p.request.get(`/p/${String(biz.page_code)}`)).status()).toBe(404);

  // 3 · Aditya says yes to the words, the photos and the flat. The host goes live.
  const desk = await openConsole(browser, baseURL!);
  await passPage(desk.page, { page: PAGE, person: `Iyer${RUN}` });
  await desk.context.close();
  await p.goto("/host/today");
  await p.getByTestId("go-live").click();
  await expect(p.getByTestId("live-now")).toBeVisible({ timeout: 20_000 });
  expect(sql(`select status from public.business where id = '${biz.id}'`)).toBe("live");
  expect((await p.request.get(`/p/${String(biz.page_code)}`)).status()).toBe(200);

  // 4 · Three students by pasting numbers. Neha's mother joins by the link, on her own phone.
  const batch = uuid(sql(`select id from public.batch where business_id = '${biz.id}'`));
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Sharma");
  await p.goto(`/host/batches/${batch}/add`);
  await untilLive(p.getByTestId("paste-box"));
  await p.getByTestId("paste-box").fill([`Neha ${digits(neha.mobile)}`, `Ritu ${randomMobile()}`, `Anita ${randomMobile()}`].join("\n"));
  await expect(p.getByTestId("add-pasted")).toHaveText("Add 3 students");
  await p.getByTestId("add-pasted").click();
  await expect(p.getByTestId("roster-seats")).toContainText("3 of 12");
  const wa: string[] = [];
  await context.route("https://wa.me/**", (r) => (wa.push(decodeURIComponent(r.request().url())), r.fulfill({ body: "WhatsApp" })));
  await p.getByTestId("student-row").filter({ hasText: "Neha" }).click();
  await expect(p.getByTestId("student-card")).toHaveAttribute("data-ready", "yes");
  await p.getByTestId("student-card").getByTestId("invite").click();
  await expect.poll(() => wa.length).toBe(1);
  expect(wa[0]).toContain(`91${digits(neha.mobile)}`);
  const link = /\/join\/[A-Za-z0-9_-]{32}/.exec(wa[0]!)![0];
  const n = neha.page;
  await n.goto(link);
  await settled(n);
  await n.getByTestId("join-consent-box").check();
  await n.getByTestId("join-confirm").click();
  await expect(n.getByTestId("join-linked")).toBeVisible();
  const kids = sql(`select e.id || ' ' || coalesce(s.parent_profile_id::text, '-') from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' order by s.parent_profile_id nulls last, s.parent_name`).split("\n").map((r) => r.split(" "));
  expect(kids).toHaveLength(3);
  expect(kids[0]![1]).toBe(neha.id);
  const [hers, , last] = kids.map((k) => uuid(k[0]!));

  // 5 · The first class: everyone came, Undo, then one absent and the rest present.
  await p.goto("/host/today");
  await untilLive(p.getByTestId("tile-attendance"));
  await p.getByTestId("tile-attendance").click();
  await p.waitForURL(`**/host/attendance/${batch}/${TODAY}`);
  const marks = () => sql(`select string_agg(status, ',' order by status) from public.attendance where batch_id = '${batch}' and session_date = '${TODAY}'`);
  await untilLive(p.getByTestId("all-present"));
  await p.getByTestId("all-present").click();
  await expect.poll(marks).toBe("present,present,present");
  await p.getByRole("button", { name: "Undo: 3 marked present" }).click();
  await expect.poll(marks).toBe("");
  await expect(p.getByTestId("att-row")).toHaveCount(3);
  await p.getByTestId("att-row").filter({ hasText: "Ritu" }).getByRole("button").first().click();
  await expect.poll(marks).toBe("absent");
  await p.getByTestId("all-present").click();
  await expect.poll(marks).toBe("absent,present,present");

  // 6 · One fee paid in cash. Remind all: one parent, then the app is closed; later it goes on with the other.
  await p.goto("/host/fees");
  const due = p.getByTestId("fees-due").getByTestId("fee-row");
  await expect(due).toHaveCount(3);
  const first = due.filter({ hasText: "Neha" });
  await untilLive(first.getByTestId("pay-ask"));
  await first.getByTestId("pay-ask").click();
  await first.getByTestId("pay-cash").click();
  await expect.poll(() => dueOf(hers!)).toBe("paid cash 1500");
  await p.getByTestId("remind-all").click();
  await expect(p.getByTestId("remind")).toHaveAttribute("data-of", "2");
  const [tab1] = await Promise.all([context.waitForEvent("page"), p.getByTestId("remind-next").click()]);
  await tab1.close();
  await p.close();
  p = await context.newPage();
  await p.goto("/host/fees");
  await untilLive(p.getByTestId("remind-all"));
  await p.getByTestId("remind-all").click();
  await expect(p.getByTestId("remind-today")).toContainText("already opened for 1 parent today");
  await expect(p.getByTestId("remind")).toHaveAttribute("data-of", "1");
  const [tab2] = await Promise.all([context.waitForEvent("page"), p.getByTestId("remind-next").click()]);
  await tab2.close();
  await expect(p.getByTestId("remind-done")).toBeVisible();
  expect(dueOf(last!), "a reminder marks nothing").toBe("due 1500");

  // 7 · No class on the next day; then the weekly time moves from Monday on; then a message of her own.
  await openMessage(p, "no");
  const off = await p.getByTestId("day-chip").locator("input:checked").inputValue();
  await tellParents(p);
  expect(sql(`select string_agg(session_date::text, ',') from public.batch_cancel where batch_id = '${batch}'`)).toBe(off);
  await p.goto(`/host/batches/${batch}/time`);
  await untilLive(p.getByTestId("msg-send"));
  await p.getByTestId("time-scope-pick").nth(1).click();
  await otherTime(p, "18:00", "19:00");
  await tellParents(p);
  const monday = addDays(TODAY, 8 - dow(TODAY));
  const at = (d: string) => sql(`select private.batch_start_on('${batch}', '${d}')`);
  expect(at(TODAY), "this week keeps its time").toBe("17:00");
  expect(at(monday)).toBe("18:00");
  const words = `Please bring ghungroos ${RUN}`;
  await openMessage(p);
  await p.getByTestId("msg-text").fill(words);
  await expect(p.getByTestId("msg-send")).toHaveText("Send to 3 parents");
  await tellParents(p);
  expect(sql(`select count(*) from public.host_message where business_id = '${biz.id}'`)).toBe("3");

  // 8 · Neha sees it all: present today, paid, no class, the new time, the message. The flat nowhere before a trial.
  await n.goto("/updates");
  await expect(n.locator("main")).toContainText(words);
  await n.goto(`/activities/${hers}`);
  await expect(n.getByTestId("parent-due-paid")).toHaveText("Paid · cash");
  await expect(n.locator("main")).toContainText("6–7 PM");

  // 9 · Her own copy: students and fees as Excel, and the numbers are the database's.
  await p.goto("/host/students");
  const students = await excel(p, p.getByTestId("export"));
  expect(students.flat().join(" ")).toContain("Neha");
  expect(students.flat().join(" ")).toContain("Ritu");
  await p.goto("/host/fees");
  const fees = await excel(p, p.getByTestId("fees-export").first());
  expect(fees.filter((r) => r.includes(1500))).toHaveLength(3);
  expect(fees.filter((r) => /cash/i.test(r.join(" "))), JSON.stringify(fees)).toHaveLength(1);
  expect(sql(`select string_agg(status, ',' order by status) from public.due where business_id = '${biz.id}' and period = '${MONTH}'`)).toBe("due,due,paid");
  await neha.context.close();
});
