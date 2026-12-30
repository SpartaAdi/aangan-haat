import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, settled, untilLive } from "./helpers";
import { crossedMidnightCheck, digits, istToday, notNearIstMidnight, sql, tag, uuid, type Person } from "./phone-helpers";
import { excel, openConsole, passPage } from "./journey-helpers";
import { beforeSignIn, checkAndSend, next, onStep, pageOf, sendFlat } from "./setup-helpers";

/** R5a, journey 4 · a neighbour's kitchen: set-up, the FSSAI number, Aditya's check, an order on WhatsApp, the order log. */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

/** What the phone hands to WhatsApp, word for word. */
async function toWhatsApp(p: Page) {
  const sent: string[] = [];
  await p.context().route("https://wa.me/**", (r) => (sent.push(decodeURIComponent(r.request().url())), r.fulfill({ body: "WhatsApp" })));
  return sent;
}
/** The host's own call past every screen. */
const force = (h: Person, biz: string) => () =>
  sql(`begin; set local role authenticated; set local request.jwt.claims = '${JSON.stringify({ sub: uuid(h.id), role: "authenticated" })}'; select public.business_publish('${uuid(biz)}'); rollback;`);

test("J4 · a food host: menu, FSSAI number and declaration, not live before Aditya's check, an order on WhatsApp, the order log to paid", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  await notNearIstMidnight(15);
  const [RUN, TODAY] = [tag(), istToday()];
  const [bad, good] = ["22420000000019", "22420000000027"];
  // The first name makes the page's name: of this run only, or the second round meets two.
  const cook = await fastSignIn(browser, baseURL!, `Sunita${RUN}`, `Rao${RUN}`, true);
  const p = cook.page;

  // 1 · The set-up with the first dish, the number and all six lines, and off it goes to Aditya.
  await beforeSignIn(p, "food");
  await sendFlat(p);
  await onStep(p, "food");
  await untilLive(p.locator("#fssai"));
  await p.locator("#fssai").fill(bad);
  for (let i = 1; i <= 6; i++) await p.getByTestId(`decl-${i}`).check();
  await next(p);
  await checkAndSend(p, { bio: "Home food for twelve years, less oil and fresh every morning." });
  const biz = pageOf(cook.id);
  const [id, name] = [uuid(biz.id), String(biz.name)];
  expect(sql(`select b.status || ' ' || b.fssai_status || ' ' || b.fssai_no || ' ' || (select string_agg(d.text_version, ',') from public.food_declaration d where d.business_id = b.id and d.accepted_by = '${uuid(cook.id)}') from public.business b where b.id = '${id}'`)).toBe(`draft pending ${bad} food-1`);

  // 2 · Page, photos and flat pass. The number isn't checked: no Go live, not even past the screens.
  const desk = await openConsole(browser, baseURL!);
  await passPage(desk.page, { page: name, person: `Rao${RUN}` });
  await p.goto("/host");
  await expect(p.getByTestId("checking-fssai")).toBeVisible();
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  expect(force(cook, id)).toThrow(/checklist not done/);

  // 3 · Aditya doesn't find the number: the host reads it, sends the right one, and that one is checked.
  const a = desk.page;
  const row = a.getByTestId("fssai-row").filter({ hasText: name });
  await a.goto("/admin/fssai");
  await settled(a);
  await expect(row.getByTestId("fssai-no")).toHaveText(bad);
  await row.getByTestId("fssai-reason").selectOption("not_found");
  await row.getByTestId("fssai-reject").click();
  await a.waitForURL("**/admin/fssai?ok=1");
  await expect(row).toHaveCount(0);
  await p.goto("/host");
  await expect(p.getByTestId("left-fssai")).toBeVisible();
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  await p.goto("/host/food/fssai");
  await expect(p.getByTestId("fssai-status")).toHaveAttribute("data-status", "rejected");
  await expect(p.getByTestId("fssai-status")).toContainText("Not accepted: this number wasn't found on FoSCoS");
  await p.getByLabel("Your 14-digit FSSAI number").fill(good);
  await p.getByTestId("fssai-submit").click();
  await expect(p.getByTestId("fssai-status")).toHaveAttribute("data-status", "pending");
  expect(force(cook, id)).toThrow(/checklist not done/);
  await a.goto("/admin/fssai");
  await settled(a);
  await expect(row.getByTestId("fssai-no")).toHaveText(good);
  await row.getByTestId("fssai-approve").click();
  await a.waitForURL("**/admin/fssai?ok=1");
  await expect(row).toHaveCount(0);
  expect(sql(`select fssai_status || ' ' || fssai_no from public.business where id = '${id}'`)).toBe(`checked ${good}`);
  expect(sql(`select string_agg(decision || ' ' || fssai_no, ', ' order by at) from public.fssai_check where business_id = '${id}'`)).toBe(`submitted ${bad}, rejected ${bad}, submitted ${good}, checked ${good}`);
  expect(Number(sql(`select count(*) from public.audit_log where actor_id = '${uuid(desk.id)}' and action like 'fssai%'`))).toBe(2);
  await desk.context.close();

  // 4 · Live. A second dish; the page says the number is on file, and nothing about safe or approved.
  await p.goto("/host");
  await expect(p.getByTestId("edit-fssai")).toContainText(good);
  await expect(p.getByTestId("edit-declaration")).toContainText(/Agreed on \d{1,2} [A-Z][a-z]{2}/);
  await p.getByTestId("go-live").click();
  await expect(p.getByTestId("live-now")).toBeVisible({ timeout: 20_000 });
  await p.goto("/host/food/menu/item");
  await p.getByLabel("Item name").fill("Besan laddoo");
  await p.getByLabel("Price (₹)").fill("40");
  await p.getByTestId("mark-veg").check();
  await p.getByTestId("allergen-milk").check();
  await p.getByTestId("save-item").click();
  await p.waitForURL(/\/host\/food\/menu\?saved=1/);

  // 5 · A neighbour orders: WhatsApp opens with the whole order. Aangan keeps nothing of it.
  const kavya = await fastSignIn(browser, baseURL!, "Kavya", "Nair");
  sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${uuid(kavya.id)}'`);
  const k = kavya.page;
  const wa = await toWhatsApp(k);
  await k.goto(`/p/${String(biz.page_code)}`);
  await expect(k.getByTestId("fssai-chip")).toContainText(good);
  expect(await k.locator("main").innerText()).not.toMatch(/verified|approved|certified|trusted|\bsafe\b/i);
  await untilLive(k.getByTestId("food-order"));
  await k.getByTestId("food-order").click();
  const dish = (n: string) => k.getByTestId("food-sheet-item").filter({ hasText: n }).getByTestId("food-more");
  await dish("Paneer thali").click();
  await dish("Paneer thali").click();
  await dish("Besan laddoo").click();
  await k.getByTestId("food-pickup").fill("Today 7 PM");
  await k.getByTestId("food-send").click();
  await expect.poll(() => wa.length).toBe(1);
  expect(wa[0]).toContain(`wa.me/91${digits(cook.mobile)}?text=`);
  for (const line of ["2 × Paneer thali", "₹360", "1 × Besan laddoo", "Total: ₹400", "Pickup: Today 7 PM", "From: B2-102"]) expect(wa[0]).toContain(line);
  expect(sql(`select count(*) from public.food_order where business_id = '${id}'`)).toBe("0");

  // 6 · The cook writes it down, cooks, hands it over and marks it paid. A second order stays open.
  const write = async (who: string, thali: string, laddoo: string | null) => {
    await p.goto("/host/today");
    await untilLive(p.getByTestId("tile-orders"));
    await p.getByTestId("tile-orders").click();
    await p.waitForURL("**/host/food/orders/new**");
    await settled(p);
    await p.getByLabel("Customer's first name").fill(who);
    await p.getByLabel("Tower").selectOption("B2");
    await p.getByLabel("How many Paneer thali").fill(thali);
    if (laddoo) await p.getByLabel("How many Besan laddoo").fill(laddoo);
    await p.getByTestId("save-order").click();
    await p.waitForURL(/added=1|\/host\/today/);
  };
  await write("Kavya", "2", "1");
  await write("Ravi", "1", null);
  await p.goto(`/host/food/orders?d=${TODAY}`);
  await expect(p.getByTestId("prep-row").filter({ hasText: "Paneer thali" }).getByTestId("prep-qty")).toHaveText("3");
  const order = p.getByTestId("order-row").filter({ hasText: "Kavya" });
  await order.getByTestId("order-collected").click();
  await expect(order).toHaveAttribute("data-status", "collected");
  await p.goto("/host/food/payments");
  const owed = p.getByTestId("unpaid-list").getByTestId("fee-row");
  await expect(owed).toHaveCount(2);
  await untilLive(owed.filter({ hasText: "Kavya" }).getByTestId("pay-ask"));
  await owed.filter({ hasText: "Kavya" }).getByTestId("pay-ask").click();
  await owed.filter({ hasText: "Kavya" }).getByTestId("pay-upi").click();
  await expect(owed).toHaveCount(1);
  expect(sql(`select string_agg(concat_ws(' ', customer_name, status, paid_method, (select sum(qty * price_paise) / 100 from public.food_order_line l where l.order_id = o.id)), ', ' order by customer_name) from public.food_order o where business_id = '${id}'`)).toBe("Kavya collected upi 400, Ravi open 180");

  // 7 · The orders as Excel; a mistaken order goes only after a question.
  await p.goto(`/host/food/orders?d=${TODAY}`);
  const rows = (await excel(p, p.getByTestId("food-export"))).map((r) => r.join(" "));
  expect(rows.filter((r) => r.includes("Kavya") && /upi/i.test(r)).length, rows.join("\n")).toBeGreaterThan(0);
  expect(rows.some((r) => r.includes("Ravi"))).toBe(true);
  const ravi = p.getByTestId("order-row").filter({ hasText: "Ravi" });
  await ravi.getByTestId("order-row-open").click();
  await ravi.getByTestId("order-delete-ask").click();
  expect(sql(`select count(*) from public.food_order where business_id = '${id}'`)).toBe("2");
  await ravi.getByTestId("order-delete").click();
  await expect(ravi).toHaveCount(0);
  expect(sql(`select string_agg(customer_name, ',') from public.food_order where business_id = '${id}'`)).toBe("Kavya");
  await Promise.all([cook.context.close(), kavya.context.close()]);
});
