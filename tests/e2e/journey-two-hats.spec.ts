import { expect, test } from "./fixtures";
import { cantCome, hasLocalSupabase, untilLive } from "./helpers";
import { crossedMidnightCheck, istToday, notNearIstMidnight, sameUser, sql, tag, uuid } from "./phone-helpers";
import { hostOf } from "./journey-helpers";
import { dueOf, newBatch, newOrder, newPage, newStudent } from "./r2b-seed";

/** R5a, journey 3 · one neighbour with a class page and a kitchen, whose own child goes to somebody else's class. */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

for (const at of ["a phone", "a computer, 1280 px"] as const)
  test(`J3 · one person, host of a class and a kitchen and a parent, the same day on ${at}: work, over to the child, and back`, { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    await notNearIstMidnight(25);
    const [RUN, TODAY] = [tag(), istToday()];
    const child = `Vivaan${RUN}`;
    // Names of this run only: Home also lists the pages of other tests, and one of their hosts is a Sana too.
    const [AARAV, DIYA, SANA, KAPIL] = ["Aarav", "Diya", "Sana", "Kapil"].map((n) => `${n}${RUN}`) as [string, string, string, string];
    const meera = await hostOf(browser, baseURL!, "Meera", "Iyer");
    const kavita = await hostOf(browser, baseURL!, "Kavita", "Shah");
    const dance = newPage(meera.id, "class", "dance", `Meera Kathak ${RUN}`, "meera@okaxis");
    const kitchen = newPage(meera.id, "food", "tiffin", `Meera Kitchen ${RUN}`, "meera@okaxis");
    const batch = newBatch(dance, `Kathak ${RUN}`);
    const [aarav] = [AARAV, DIYA].map((n) => newStudent(dance, batch, n));
    const [sana, kapil] = [newOrder(kitchen, SANA, "Rajma rice", 2, 14000, TODAY), newOrder(kitchen, KAPIL, "Rajma rice", 1, 14000, TODAY)];
    const chess = newPage(kavita.id, "class", "chess", `Kavita Chess ${RUN}`, "kavita@okaxis");
    const chessBatch = newBatch(chess, `Chess ${RUN}`, { fee: 1100, from: "23:40", to: "23:55" });
    const hers = newStudent(chess, chessBatch, child, { parent: "Meera Iyer", profile: meera.id, phone: meera.mobile });
    const wide = at === "a phone" ? null : await sameUser(browser, baseURL!, meera, { width: 1280, height: 860, locale: "en", large: false });
    const p = wide?.page ?? meera.page;
    const main = p.locator("main");

    // 1 · The app opens on her work: the class and the kitchen on one Today. Her own child is one line of its own.
    await p.goto("/");
    await p.waitForURL("**/host/today");
    await expect(main).toContainText(`Kathak ${RUN}`);
    await expect(main).toContainText("Rajma rice");
    const own = p.getByTestId("your-child");
    await expect(own).toContainText(`${child} · Chess ${RUN}`);
    await expect(main.getByText(child)).toHaveCount(1);

    // 2 · Work: attendance, one order handed over, one fee and one order paid.
    await untilLive(p.getByTestId("tile-attendance"));
    await p.getByTestId("tile-attendance").click();
    await untilLive(p.getByTestId("all-present"));
    await p.getByTestId("all-present").click();
    await expect(p.getByTestId("att-done")).toBeVisible();
    await expect.poll(() => sql(`select string_agg(status, ',') from public.attendance where batch_id = '${batch}' and session_date = '${TODAY}'`)).toBe("present,present");
    await p.getByTestId("att-done").click();
    await p.waitForURL("**/host/today");
    const order = p.getByTestId("order-row").filter({ hasText: SANA });
    await order.getByTestId("order-collected").click();
    await expect.poll(() => sql(`select status from public.food_order where id = '${sana}'`)).toBe("collected");
    await p.goto("/host/fees");
    const fee = p.getByTestId("fees-due").getByTestId("fee-row").filter({ hasText: AARAV });
    await untilLive(fee.getByTestId("pay-ask"));
    await fee.getByTestId("pay-ask").click();
    await fee.getByTestId("pay-cash").click();
    await expect.poll(() => dueOf(aarav!.id)).toBe("paid cash 1500");
    await p.goto("/host/food/payments");
    const owed = p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: SANA });
    await untilLive(owed.getByTestId("pay-ask"));
    await owed.getByTestId("pay-ask").click();
    await owed.getByTestId("pay-upi").click();
    await expect(owed).toHaveCount(0);
    expect(sql(`select string_agg(customer_name || ' ' || status || ' ' || coalesce(paid_method, '-'), ', ' order by customer_name desc) from public.food_order where id in ('${sana}', '${kapil}')`)).toBe(`${SANA} collected upi, ${KAPIL} open -`);

    // 3 · Over to the other side with one tap: her child's day, and nothing of her customers and students.
    await p.goto("/host/today");
    await untilLive(p.getByTestId("mode-pill"));
    await p.getByTestId("mode-pill").click();
    await p.waitForURL((u) => u.pathname === "/");
    const day = p.getByTestId("child-day");
    await expect(day).toContainText(child);
    await expect(day).toContainText(`Chess ${RUN}`);
    for (const other of [AARAV, DIYA, SANA, KAPIL]) await expect(main).not.toContainText(other);
    expect(sql(`select last_mode from public.profile where id = '${uuid(meera.id)}'`)).toBe("resident");
    await (await cantCome(p)).getByTestId("btn-absent").click();
    await expect(p.getByTestId("notice-status")).toHaveText("Sent to Kavita");
    await p.getByTestId("note-done").click();
    await untilLive(p.getByTestId("day-pay"));
    await p.getByTestId("day-pay").click();
    await expect(p.getByTestId("parent-pay")).toHaveAttribute("href", /pa=kavita(@|%40)okaxis.*am=1100/);
    await p.getByTestId("parent-said").click();
    await expect.poll(() => dueOf(hers.id)).toBe("due 1100 said");

    // 4 · The other host has both; Meera's own work stands as she left it, and her child is not in it.
    await kavita.page.goto("/host/today");
    await expect(kavita.page.locator("main")).toContainText(child);
    await kavita.page.goto("/host/fees");
    await expect(kavita.page.getByTestId("fees-said")).toContainText(child);
    await untilLive(p.getByTestId("mode-pill"));
    await p.getByTestId("mode-pill").click();
    await p.waitForURL("**/host/today");
    await expect(main).toContainText(KAPIL);
    await expect.poll(async () => (await main.getByText(child).count()) - (await own.getByText(child).count()), "only in her own child's line").toBe(0);
    for (const url of ["/host/students", "/host/fees"]) {
      await p.goto(url);
      await expect(main).toContainText(DIYA);
      await expect(main, url).not.toContainText(child);
    }
    expect(sql(`select count(*) from public.attendance where enrollment_id = '${hers.id}'`), "she can't mark her child in another host's class").toBe("0");
    await wide?.context.close();
    await Promise.all([meera.context.close(), kavita.context.close()]);
  });
