import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { istToday, crossedMidnightCheck, notNearIstMidnight, q, sql, tag, uuid, type Person } from "./phone-helpers";
import { sendAndGoLive } from "./setup-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S11a · Food bridge — against the LOCAL Supabase.
 * Gate (@critical): a food page can't go live without a checked FSSAI number, every declaration line AND (S11a Part F) one menu item on; with all three
 * it publishes and shows "FSSAI reg. no. on file". Menu rules (veg/egg + allergens required, no meat/fish).
 * Order on WhatsApp (the link, not a send), the seller's order log → prep list → paid, Food Today tiles.
 * The admin's Approve is simulated in SQL here (the admin screen needs TOTP; pgTAP s11a_food covers the function).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const NAME = `Meera's Kitchen ${RUN}`;
const FSSAI = "12345678901234";
let host: Person;
let resident: Person;
const ids = { biz: "", code: "", cake: "", laddoo: "", classBiz: "" };

const banned = /verified|approved|certified|trusted|\bsafe\b/i;

/** Nothing on My page can put it live, and the database refuses a call that goes past the screens. */
async function notLive(p: Page) {
  await expect(p.getByTestId("draft-state")).toBeVisible();
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  const claims = JSON.stringify({ sub: uuid(host.id), role: "authenticated" });
  expect(() => sql(`begin; set local role authenticated; set local request.jwt.claims = '${claims}'; select public.business_publish('${uuid(ids.biz)}'); rollback;`)).toThrow(/checklist not done/);
}

async function addItem(p: Page, o: { name: string; price: string; unit?: string; mark?: "veg" | "egg"; allergens?: string[]; max?: string }) {
  await p.goto("/host/food/menu/item");
  await p.getByLabel("Item name").fill(o.name);
  await p.getByLabel("Price (₹)").fill(o.price);
  if (o.unit) await p.getByLabel("Per (optional)").fill(o.unit);
  if (o.mark) await p.getByTestId(`mark-${o.mark}`).check();
  for (const a of o.allergens ?? []) await p.getByTestId(`allergen-${a}`).check();
  if (o.max) await p.getByLabel("Most you can make in a day (optional)").fill(o.max);
  await p.getByTestId("save-item").click();
}

test.describe("S11a · food page gate", { tag: "@critical" }, () => {
  test("setup: a food host with a ready draft (basics done), a resident with a flat", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(10);
    host = await fastSignIn(browser, baseURL!, "Meera", "Rao", true);
    resident = await fastSignIn(browser, baseURL!, "Kavya", "Nair");
    ids.biz = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at)
           values ('${host.id}', 'food', 'cakes_bakes', ${q(NAME)}, 'tower', (select id from public.tower where code = 'A3'), '{everyone}',
                   'Home baker for ten years. Eggless options every day.', 'Orders by noon, pickup after 5 PM',
                   '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now()) returning id`),
    );
    ids.code = sql(`select page_code from public.business where id = '${ids.biz}'`);
    sql(`insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at)
         select '${ids.biz}', 'live', 800, 600, 'pre', now(), now() from generate_series(1, 2)`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    // S12b: these hosts have ticked the Host Agreement (its own screen is tested in host-page.spec).
    sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${host.id}', 'launch-1', 'en')`);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'A3-401', tower_id = (select id from public.tower where code = 'A3') where id = '${host.id}'`);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${resident.id}'`);
  });

  test("FSSAI: the guide links to FoSCoS; a 14-digit number goes to 'being checked'; Publish stays blocked", async () => {
    const p = host.page;
    await p.goto("/host");
    await expect(p.getByTestId("left-fssai")).toBeVisible();
    await expect(p.getByTestId("left-declaration")).toBeVisible();
    await p.goto("/host/food/fssai");
    await expect(p.getByTestId("foscos-link")).toHaveAttribute("href", "https://foscos.fssai.gov.in");
    await expect(p.getByTestId("fssai-guide")).toContainText("Basic Registration (Form A)");
    await expect(p.getByTestId("fssai-guide")).not.toContainText(/no renewal|hygiene/i);
    await p.getByLabel("Your 14-digit FSSAI number").fill("1234 5678");
    await p.getByTestId("fssai-submit").click();
    await expect(p.getByTestId("food-error")).toContainText("Enter all 14 digits");
    await p.getByLabel("Your 14-digit FSSAI number").fill("1234 5678 9012 34");
    await p.getByTestId("fssai-submit").click();
    await expect(p.getByTestId("fssai-status")).toHaveAttribute("data-status", "pending");
    expect(sql(`select fssai_status || ' ' || fssai_no from public.business where id = '${ids.biz}'`)).toBe(`pending ${FSSAI}`);
    // R4a: what waits for Aangan stands apart from what she still has to do, and there is nothing to go live with.
    await p.goto("/host");
    await expect(p.getByTestId("checking-fssai")).toBeVisible();
    await expect(p.getByTestId("left-fssai")).toHaveCount(0);
    await expect(p.getByTestId("left-declaration")).toContainText("Food Seller Declaration");
    await notLive(p);
  });

  test("declaration: one line unticked is refused; all six are logged as food-1", async () => {
    const p = host.page;
    await p.goto("/host/food/declaration");
    for (let i = 1; i <= 5; i++) await p.getByTestId(`decl-${i}`).check();
    await p.getByTestId("decl-accept").click();
    // The browser refuses the form (every box is required) and the server would too: nothing is logged.
    await expect(p).toHaveURL(/\/host\/food\/declaration/);
    expect(sql(`select count(*) from public.food_declaration where business_id = '${ids.biz}'`)).toBe("0");
    await p.getByTestId("decl-6").check();
    await p.getByTestId("decl-accept").click();
    await p.waitForURL(/\/host\?declared=1/);
    expect(sql(`select text_version || ' ' || (accepted_by = '${host.id}')::text from public.food_declaration where business_id = '${ids.biz}'`)).toBe("food-1 true");
    // Still not live-able: the number isn't checked yet. The database says so too.
    expect(sql(`select (private.checklist(b) ->> 'can_publish') from public.business b where id = '${ids.biz}'`)).toBe("false");
    await expect(p.getByTestId("left-declaration")).toHaveCount(0);
    await notLive(p);
  });

  test("after the check: Publish works; the page shows 'FSSAI reg. no. on file' and no banned badge word", async () => {
    // Admin "Found on FoSCoS" (admin_fssai_decide does exactly this, plus audit_log).
    sql(`update public.business set fssai_status = 'checked' where id = '${ids.biz}';
         insert into public.fssai_check (business_id, fssai_no, decision) values ('${ids.biz}', '${FSSAI}', 'checked')`);
    const p = host.page;
    await p.goto("/host/food/fssai");
    await expect(p.getByTestId("fssai-status")).toHaveAttribute("data-status", "checked");
    // S11a Part F (S11a-M10): FSSAI checked + declaration ticked, but no menu item on → still blocked, server too.
    await p.goto("/host");
    await expect(p.getByTestId("left-first")).toContainText("Add your first item");
    await notLive(p);
    expect(sql(`select (private.checklist(b) ->> 'can_publish') from public.business b where id = '${ids.biz}'`)).toBe("false");
    await addItem(p, { name: "Nankhatai", price: "250", unit: "500 g", mark: "veg", allergens: ["milk", "gluten"] });
    await expect(p.getByTestId("item-saved")).toBeVisible();
    await sendAndGoLive(p, ids.biz);
    expect(sql(`select status from public.business where id = '${ids.biz}'`)).toBe("live");
    await resident.page.goto(`/p/${ids.code}`);
    await expect(resident.page.getByTestId("fssai-chip")).toContainText(`FSSAI reg. no. on file`);
    await expect(resident.page.getByTestId("fssai-chip")).toContainText(FSSAI);
    expect(await resident.page.locator("main").innerText()).not.toMatch(banned);
    // Q4: her last item switched off → the page stays live and says "Menu coming soon" (never auto-unpublished).
    await p.goto("/host/food/menu");
    await p.getByTestId("menu-item").filter({ hasText: "Nankhatai" }).getByTestId("item-toggle").click();
    await expect(p.getByTestId("menu-item").filter({ hasText: "Nankhatai" })).toHaveAttribute("data-on", "0");
    expect(sql(`select status from public.business where id = '${ids.biz}'`)).toBe("live");
    await resident.page.goto(`/p/${ids.code}`);
    await expect(resident.page.getByTestId("menu-soon")).toHaveText("Menu coming soon");
  });

  test("logged out: no order log, no declarations, no FSSAI checks through the API", async ({ playwright }) => {
    const env = (await import("./helpers")).localEnv();
    const api = await playwright.request.newContext({ baseURL: env.SUPABASE_URL, extraHTTPHeaders: { apikey: env.SUPABASE_PUBLISHABLE_KEY! } });
    for (const t of ["food_order", "food_order_line", "food_declaration", "fssai_check"]) {
      const r = await api.get(`/rest/v1/${t}?select=*`);
      const body = r.ok() ? ((await r.json()) as unknown[]) : [];
      expect(body, t).toEqual([]);
    }
    await api.dispose();
  });
});

test.describe("S11a · menu, order on WhatsApp, order log", () => {
  test("menu: allergens required; chicken refused; an egg cake is saved with its marks", async () => {
    const p = host.page;
    await addItem(p, { name: "Plain cake", price: "300", mark: "veg" });
    await expect(p.getByTestId("food-error")).toContainText("Tick the allergens");
    await expect(p.getByLabel("Item name")).toHaveValue("Plain cake"); // what she typed comes back
    await addItem(p, { name: "Chicken biryani", price: "250", mark: "veg", allergens: ["none"] });
    await expect(p.getByTestId("food-error")).toContainText("“Chicken” can't go on Aangan yet");
    await addItem(p, { name: "Chocolate cake", price: "450", unit: "500 g", mark: "egg", allergens: ["egg", "milk", "gluten"] });
    await p.waitForURL(/\/host\/food\/menu\?saved=1/);
    await addItem(p, { name: "Besan laddoo", price: "40", unit: "1 piece", mark: "veg", allergens: ["milk"], max: "5" });
    const cake = p.getByTestId("menu-item").filter({ hasText: "Chocolate cake" });
    await expect(cake.getByTestId("veg-mark")).toHaveAttribute("data-mark", "egg");
    await expect(cake.getByTestId("item-allergens")).toContainText("Milk, Egg, Wheat (gluten)");
    ids.cake = uuid(sql(`select id from public.menu_item where business_id = '${ids.biz}' and name = 'Chocolate cake'`));
    ids.laddoo = uuid(sql(`select id from public.menu_item where business_id = '${ids.biz}' and name = 'Besan laddoo'`));
    expect(sql(`select count(*) from public.menu_item where business_id = '${ids.biz}' and name ilike '%chicken%'`)).toBe("0");
  });

  test("resident: Order on WhatsApp opens WhatsApp with items, total, pickup and their flat; nothing stored", async () => {
    const p = resident.page;
    await p.goto(`/p/${ids.code}`);
    await expect(p.getByTestId("public-item")).toHaveCount(2);
    await expect(p.getByTestId("public-item").filter({ hasText: "Chocolate cake" })).toContainText("Host states: contains milk, egg, wheat (gluten)"); // R3a: said as the host's own words
    await expect(p.getByTestId("public-item").filter({ hasText: "Chocolate cake" })).toContainText("Contains egg");
    const before = sql(`select count(*) from public.food_order`);
    let wa = "";
    await p.route(/https:\/\/wa\.me\/.*/, (r) => {
      wa = r.request().url();
      return r.fulfill({ status: 200, body: "ok" });
    });
    await p.getByTestId("food-order").click();
    const sheet = p.getByTestId("food-sheet");
    await sheet.getByTestId("food-sheet-item").filter({ hasText: "Chocolate cake" }).getByTestId("food-more").click();
    const laddoo = sheet.getByTestId("food-sheet-item").filter({ hasText: "Besan laddoo" });
    for (let i = 0; i < 3; i++) await laddoo.getByTestId("food-more").click();
    await expect(sheet.getByTestId("food-flat")).toHaveValue("B2-102");
    await p.getByTestId("food-send").click();
    await expect(p.getByTestId("food-sheet-problem")).toContainText("Add when you'll pick it up");
    await sheet.getByTestId("food-pickup").fill("Sat 5 PM");
    await p.getByTestId("food-send").click();
    await expect.poll(() => wa).toMatch(/^https:\/\/wa\.me\/91\d{10}\?text=/);
    const text = decodeURIComponent(wa.split("text=")[1]!);
    expect(text).toContain("1 × Chocolate cake (500 g) — ₹450");
    expect(text).toContain("3 × Besan laddoo (1 piece) — ₹120");
    expect(text).toContain("Total: ₹570");
    expect(text).toContain("Pickup: Sat 5 PM");
    expect(text).toContain("From: B2-102");
    expect(sql(`select count(*) from public.food_order`)).toBe(before);
  });

  test("resident: Order again refills from this phone; custom order goes to WhatsApp with the date and note", async () => {
    const p = resident.page;
    let wa = "";
    await p.route(/https:\/\/wa\.me\/.*/, (r) => {
      wa = r.request().url();
      return r.fulfill({ status: 200, body: "ok" });
    });
    await p.goto(`/p/${ids.code}`);
    await p.getByTestId("food-order").click();
    await p.getByTestId("food-again").click();
    await expect(p.getByTestId("food-sheet-item").filter({ hasText: "Besan laddoo" }).getByTestId("food-qty")).toHaveText("3");
    await p.keyboard.press("Escape");
    await p.getByTestId("food-custom").click();
    await p.getByTestId("food-custom-date").fill("24 Dec");
    await p.getByTestId("food-custom-note").fill("Write Happy Birthday Riya");
    await p.getByTestId("food-send").click();
    await expect.poll(() => wa).toContain("text=");
    const text = decodeURIComponent(wa.split("text=")[1]!);
    expect(text).toContain("Date: 24 Dec");
    expect(text).toContain("Note: Write Happy Birthday Riya");
  });

  test("host: Food Today tiles; log 3 orders → prep list sums; '2 left'; Ready, Collected, Paid; Payments lists the rest", async () => {
    // S11b Part 0: 15 page loads + 3 saves. 8.7 s locally, but it ran past the 30 s default on a busy CI WebKit
    // (main, run 49919453868, no request left open: the time simply ran out). The S-INFRA rule lets a long test ask.
    test.setTimeout(60_000);
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.getByTestId("food-lead")).toContainText("No orders yet");
    await expect(p.getByTestId("tile-orders")).toBeVisible();
    await expect(p.getByTestId("tile-payments")).toBeVisible();
    await expect(p.getByTestId("tile-food-message")).toBeVisible();
    await expect(p.getByTestId("tile-attendance")).toHaveCount(0);
    const today = istToday();
    const orders: Array<[string, string, number, number]> = [
      ["Asha", "B2", 1, 1],
      ["Ravi", "A1", 0, 2],
      ["Neel", "B7", 1, 0],
    ];
    for (const [name, tower, cake, laddoo] of orders) {
      await p.goto(`/host/food/orders/new?d=${today}`);
      await p.getByLabel("Customer's first name").fill(name);
      await p.getByLabel("Tower").selectOption(tower);
      if (cake) await p.getByLabel("How many Chocolate cake").fill(String(cake));
      if (laddoo) await p.getByLabel("How many Besan laddoo").fill(String(laddoo));
      await p.getByTestId("save-order").click();
      await p.waitForURL(/\/host\/food\/orders\?d=.*added=1/);
    }
    const prep = p.getByTestId("prep-list");
    await expect(prep.getByTestId("prep-row").filter({ hasText: "Chocolate cake" }).getByTestId("prep-qty")).toHaveText("2");
    await expect(prep.getByTestId("prep-row").filter({ hasText: "Besan laddoo" }).getByTestId("prep-qty")).toHaveText("3");
    // Max 5 laddoos a day, 3 logged → "2 left" on the menu and the public page.
    await p.goto("/host/food/menu");
    await expect(p.getByTestId("menu-item").filter({ hasText: "Besan laddoo" }).getByTestId("item-left")).toHaveText("2 left today");
    await resident.page.goto(`/p/${ids.code}`);
    await expect(resident.page.getByTestId("public-item").filter({ hasText: "Besan laddoo" }).getByTestId("public-left")).toHaveText("2 left today");

    await p.goto(`/host/food/orders?d=${today}`);
    const asha = p.getByTestId("order-row").filter({ hasText: "Asha" });
    // R2a: Collected is one tap in the row; Ready and how they paid open with a tap on the row (2 taps in all).
    // The second folding part in the row is the question before Delete (R5a).
    const openRow = () => asha.locator("details").first().evaluate((d) => ((d as HTMLDetailsElement).open ? null : (d.querySelector("summary") as HTMLElement).click()));
    await openRow();
    await asha.getByTestId("order-ready").click();
    await expect(p.getByTestId("order-row").filter({ hasText: "Asha" })).toHaveAttribute("data-status", "ready");
    await p.getByTestId("order-row").filter({ hasText: "Asha" }).getByTestId("order-collected").click();
    await expect(p.getByTestId("order-row").filter({ hasText: "Asha" })).toHaveAttribute("data-status", "collected");
    await openRow();
    await p.getByTestId("order-row").filter({ hasText: "Asha" }).getByTestId("order-paid-upi").click();
    await expect(p.getByTestId("order-row").filter({ hasText: "Asha" })).toHaveAttribute("data-paid", "1");
    await p.goto("/host/food/payments");
    await expect(p.getByTestId("unpaid-list").getByTestId("fee-row")).toHaveCount(2);
    await expect(p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Asha" })).toHaveCount(0);
    await p.getByTestId("unpaid-list").getByTestId("fee-row").first().getByTestId("fee-open").click();
    const ask = await p.getByTestId("pay-sheet").getByTestId("ask-wa").getAttribute("href");
    expect(decodeURIComponent(ask!)).toContain(NAME);
  });

  test("host: Excel export downloads the orders", async () => {
    const p = host.page;
    await p.goto("/host/food/orders");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.getByTestId("food-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/^aangan-food-orders-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  test("a class page beside the kitchen: Today shows both, whichever page is in use; still three actions (R2a)", async ({ baseURL }) => {
    const p = host.page;
    ids.classBiz = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience)
           values ('${host.id}', 'class', 'dance', 'Meera dance ${RUN}', 'tower', (select id from public.tower where code = 'A3'), '{5-7}') returning id`),
    );
    await host.context.addCookies([{ name: "aangan_page", value: ids.classBiz, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
    await p.goto("/host/today");
    // Before R2a the page in use hid the other one's work; now the kitchen's orders stay in sight.
    await expect(p.getByTestId("food-today")).toBeVisible();
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await expect(p.getByTestId("host-tab-people")).toContainText("People");
    await host.context.addCookies([{ name: "aangan_page", value: ids.biz, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
    await p.goto("/host/today");
    await expect(p.getByTestId("food-today")).toBeVisible();
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
  });

  test("S11a-fit · every food screen at 320 px, Hindi, Bigger text: nothing cut off", async ({ baseURL }, info) => {
    const set = (who: Person, text: string, lang: string) =>
      who.context.addCookies([
        { name: "aangan_text", value: text, url: baseURL! },
        { name: "NEXT_LOCALE", value: lang, url: baseURL! },
      ]);
    const shots: [Person, string, string, ((p: Page) => Promise<void>)?][] = [
      [host, "today", "/host/today"],
      [host, "menu", "/host/food/menu"],
      [host, "item", "/host/food/menu/item"],
      [host, "fssai", "/host/food/fssai", async (p) => void (await p.getByTestId("fssai-guide").locator("summary").click())],
      [host, "declaration", "/host/food/declaration"],
      [host, "orders", "/host/food/orders"],
      [host, "order-new", "/host/food/orders/new"],
      [host, "payments", "/host/food/payments"],
      [host, "message", "/host/food/message"],
      [resident, "public", `/p/${ids.code}`],
      [resident, "sheet", `/p/${ids.code}`, async (p) => {
        await p.getByTestId("food-order").click();
        await expect(p.getByTestId("food-send")).toBeVisible();
      }],
    ];
    for (const who of [host, resident]) {
      await who.page.setViewportSize({ width: 320, height: 720 });
      await set(who, "large", "hi");
    }
    try {
      for (const [who, name, path, then] of shots) {
        const p = who.page;
        await p.goto(path);
        await settled(p);
        if (then) await then(p);
        expect(await noHorizontalOverflow(p), `${name} at 320 px, Hindi, Bigger text`).toBe(true);
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name}.png`, fullPage: true });
      }
      await host.page.goto("/host/today");
      await expect(host.page.getByTestId("tile-orders")).toContainText(/[\u0900-\u097F]/);
    } finally {
      for (const who of [host, resident]) {
        await set(who, "normal", "en");
        await who.page.setViewportSize({ width: 390, height: 844 });
      }
    }
  });
});
