import "./clock";
import { fastSignIn } from "../../../tests/e2e/fast-signin";
import { expect, test } from "../../../tests/e2e/fixtures";
import { settled } from "../../../tests/e2e/helpers";
import { hostOf } from "../../../tests/e2e/journey-helpers";
import { digits, sql, tag } from "../../../tests/e2e/phone-helpers";
import { newBatch, newDue, newPage, newStudent } from "../../../tests/e2e/r2b-seed";

/** How to run it: shift.sh beside this file, with "2026-12-31 23:58:45 +0530" (the set-up takes about 40 seconds). */
const toMidnight = () => 86_400_000 - ((Date.now() + 330 * 60_000) % 86_400_000);

test("31 December, two minutes to midnight, to 1 January: marks, fees and every open screen", async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const make = browser.newContext.bind(browser);
  browser.newContext = async (...a: Parameters<typeof make>) => {
    const c = await make(...a);
    await c.clock.install({ time: Date.now() });
    return c;
  };
  const RUN = tag();
  const host = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(host.id, "class", "dance", `Kathak ${RUN}`, `asha${RUN}@okaxis`);
  const late = newBatch(biz, `Late ${RUN}`, { from: "22:30", to: "23:59" });
  const early = newBatch(biz, `Early ${RUN}`, { from: "07:00", to: "08:00", fee: 900 });
  const aarav = newStudent(biz, late, "Aarav", { joined: "2026-11-10" });
  newStudent(biz, late, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile), joined: "2026-12-05" });
  newStudent(biz, early, "Diya", { joined: "2026-12-02" });
  newDue(biz, aarav.id, "2026-11-01", 1500);
  const dues = () => sql(`select string_agg(s.child_first_name || ' ' || to_char(d.period, 'Mon') || ' ' || d.status, ', ' order by d.period, s.child_first_name) from public.due d join public.enrollment e on e.id = d.enrollment_id join public.student s on s.id = e.student_id where d.business_id = '${biz}'`);
  const marks = () => sql(`select coalesce(string_agg(s.child_first_name || ' ' || a.session_date || ' ' || a.status, ', ' order by a.session_date, s.child_first_name), 'none') from public.attendance a join public.enrollment e on e.id = a.enrollment_id join public.student s on s.id = e.student_id where s.business_id = '${biz}'`);
  const open = async (path: string) => {
    const p = await host.context.newPage();
    await p.goto(path);
    await settled(p);
    return p;
  };
  const today = host.page;
  await today.goto("/host/today");
  const sheet = await open(`/host/attendance/${late}/2026-12-31`);
  const fees = await open("/host/fees");
  const home = neha.page;
  await home.goto("/");
  await settled(home);
  await expect(today.getByTestId("today-date")).toHaveText("Thu, 31 Dec");
  await expect(sheet.locator("main")).toContainText("Today · Thu, 31 Dec");
  await expect(fees.locator("main")).toContainText("December 2026");
  expect(dues()).toBe("Aarav Nov due, Aarav Dec due, Diya Dec due, Riya Dec due");
  expect(toMidnight(), "start shift.sh again at 23:58:45").toBeLessThan(120_000);
  await new Promise((r) => setTimeout(r, toMidnight() + 6000));

  // The class ran until midnight: a mark on the open sheet belongs to the 31st.
  await sheet.getByTestId("att-row").filter({ hasText: "Aarav" }).getByRole("button").first().click();
  await expect.poll(marks).toBe("Aarav 2026-12-31 absent");
  // A fee marked paid on the open screen is December's; then the screen moves on to January, with one fee each.
  const line = fees.getByTestId("fees-due").locator("li").filter({ hasText: "Aarav" });
  await line.getByTestId("pay-ask").click();
  await line.getByTestId("pay-upi").click();
  await expect(fees.locator("main")).toContainText("January 2027");
  expect(dues()).toBe("Aarav Nov due, Aarav Dec paid, Diya Dec due, Riya Dec due, Aarav Jan due, Diya Jan due, Riya Jan due");
  await expect(fees.getByTestId("fees-earlier")).toContainText("not paid yet 3");
  // The app comes out of the pocket: every open screen is about the new day.
  for (const p of [today, sheet, home]) await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(sheet.locator("main")).toContainText("Thu, 31 Dec");
  await expect(sheet.locator("main")).not.toContainText("Today ·");
  await expect(sheet.getByTestId("att-row").filter({ hasText: "Aarav" }), "what she marked stays").toHaveAttribute("data-status", "absent");
  await expect(home.getByTestId("child-day")).toContainText("Today · 10:30–11:59 PM");
  await expect(home.getByTestId("child-day")).not.toContainText("Tomorrow");
  await expect(home.getByTestId("child-day")).toContainText("January fee");
  await expect(today.getByTestId("today-date")).toHaveText("Fri, 1 Jan");
  await today.getByRole("link", { name: /Mark attendance/ }).first().click();
  await expect(today.locator("main")).toContainText("Today · Fri, 1 Jan");
  await today.getByTestId("all-present").click();
  await expect.poll(marks).toBe("Aarav 2026-12-31 absent, Diya 2027-01-01 present");
});
