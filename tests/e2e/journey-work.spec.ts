import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, digits, istToday, notNearIstMidnight, sql, tag, uuid } from "./phone-helpers";
import { excel, openConsole, passPage } from "./journey-helpers";
import { beforeSignIn, checkAndSend, pageOf, sendFlat } from "./setup-helpers";

/** R5a, journey 5 · a tailor and a diya maker: the page, a request on WhatsApp, the job, paid, sold out, away. */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

for (const kind of ["service", "made"] as const)
  test(`J5 · a ${kind === "made" ? "made-at-home" : "service"} host: set-up, live, a request on WhatsApp, the job, paid${kind === "made" ? ", sold out" : ""}, away and back`, { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(15);
    const [RUN, TODAY] = [tag(), istToday()];
    const thing = kind === "made" ? "Clay diya, set of 6" : "Blouse stitching";
    // The first name makes the page's name ("Leela…'s Candles"): of this run only, or the second round meets two.
    const host = await fastSignIn(browser, baseURL!, `Leela${RUN}`, `Das${RUN}`, true);
    const p = host.page;

    // 1 · The set-up to the last tap, Aditya's yes, live.
    await beforeSignIn(p, kind);
    await sendFlat(p);
    await checkAndSend(p, { bio: "I make every piece by hand at home and have done so for eight years." });
    const biz = pageOf(host.id);
    const [id, name, code] = [uuid(biz.id), String(biz.name), String(biz.page_code)];
    const desk = await openConsole(browser, baseURL!);
    await passPage(desk.page, { page: name, person: `Das${RUN}` });
    await desk.context.close();
    await p.goto("/host");
    await p.getByTestId("go-live").click();
    await expect(p.getByTestId("live-now")).toBeVisible({ timeout: 20_000 });
    const stock = () => sql(`select coalesce(stock::text, '-') from public.catalog_item where business_id = '${id}'`);

    // 2 · A neighbour asks for two: WhatsApp opens with everything the host needs. Nothing is stored.
    const kavya = await fastSignIn(browser, baseURL!, "Kavya", "Nair");
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${uuid(kavya.id)}'`);
    const k = kavya.page;
    const wa: string[] = [];
    await kavya.context.route("https://wa.me/**", (r) => (wa.push(decodeURIComponent(r.request().url())), r.fulfill({ body: "WhatsApp" })));
    if (kind === "made") sql(`update public.catalog_item set stock = 3 where business_id = '${id}'`);
    await k.goto(`/p/${code}`);
    await expect(k.locator("main")).not.toContainText("1507");
    await untilLive(k.getByTestId("catalog-request"));
    await k.getByTestId("catalog-request").click();
    const item = k.getByTestId("req-item").filter({ hasText: thing });
    await item.getByTestId("req-more").click();
    await item.getByTestId("req-more").click();
    if (kind === "service") await k.getByTestId("req-date").fill(addDays(TODAY, 3));
    await k.getByTestId("req-send").click();
    await expect.poll(() => wa.length).toBe(1);
    expect(wa[0]).toContain(`wa.me/91${digits(host.mobile)}?text=`);
    for (const line of [name, `2 × ${thing}`, "₹360", "From: B2-102"]) expect(wa[0]).toContain(line);
    expect(sql(`select count(*) from public.catalog_job where business_id = '${id}'`)).toBe("0");

    // 3 · The host writes it down from Today, does it, and marks it paid.
    await p.goto("/host/today");
    await untilLive(p.getByTestId("tile-jobs"));
    await p.getByTestId("tile-jobs").click();
    await p.waitForURL("**/host/catalog/jobs/new**");
    await settled(p);
    await p.getByLabel("Customer's first name").fill("Kavya");
    await p.getByLabel("Tower").selectOption("B2");
    await p.getByLabel(`How many ${thing}`).fill(kind === "made" ? "3" : "2");
    await p.getByTestId("save-job").click();
    await p.waitForURL(/added=1/);
    const job = p.getByTestId("job-row").filter({ hasText: "Kavya" });
    await job.getByTestId("job-done").click();
    await expect(job).toHaveAttribute("data-status", "done");
    await p.goto("/host/catalog/payments");
    const owed = p.getByTestId("unpaid-list").getByTestId("fee-row");
    await untilLive(owed.getByTestId("pay-ask"));
    await owed.getByTestId("pay-ask").click();
    await owed.getByTestId("pay-cash").click();
    await expect(owed).toHaveCount(0);
    const total = kind === "made" ? 540 : 360;
    expect(sql(`select concat_ws(' ', customer_name, status, paid_method, (select sum(qty * price_paise) / 100 from public.catalog_job_line l where l.job_id = j.id)) from public.catalog_job j where business_id = '${id}'`)).toBe(`Kavya done cash ${total}`);
    await p.goto("/host/catalog/jobs");
    const rows = (await excel(p, p.getByTestId("catalog-export"))).map((r) => r.join("|"));
    expect(rows.filter((r) => r.includes("Kavya") && r.includes(`|${thing}|${total / 180}|180|`) && /cash/i.test(r)), rows.join("\n")).toHaveLength(1);

    // 4 · Made at home: all three are gone, and the page says so. Deleting asks first, then the stock is back.
    if (kind === "made") {
      expect(stock()).toBe("0");
      await k.goto(`/p/${code}`);
      await expect(k.getByTestId("public-catalog-item").getByTestId("item-stock")).toHaveText("Sold out");
      await job.getByTestId("job-row-open").click();
      await job.getByTestId("job-delete-ask").click();
      expect(stock()).toBe("0");
      await job.getByTestId("job-delete").click();
      await expect(job).toHaveCount(0);
      expect(stock()).toBe("3");
    }

    // 5 · Away until tomorrow: neighbours read it and can't ask; back again with one tap.
    await p.goto("/host/catalog/away");
    await p.getByTestId("away-date").fill(addDays(TODAY, 1));
    await p.getByTestId("away-save").click();
    await p.waitForURL(/away=1/);
    await k.goto(`/p/${code}`);
    await expect(k.getByTestId("public-away")).toContainText("Away until");
    await expect(k.getByTestId("catalog-request")).toHaveCount(0);
    await p.goto("/host/catalog/away");
    await p.getByTestId("away-off").click();
    await expect.poll(() => sql(`select away_until is null from public.business where id = '${id}'`)).toBe("t");
    await k.goto(`/p/${code}`);
    await expect(k.getByTestId("catalog-request")).toBeEnabled();
    await Promise.all([host.context.close(), kavya.context.close()]);
  });
