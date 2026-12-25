import { expect, test, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, istToday, crossedMidnightCheck, notNearIstMidnight, q, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S13a · Host helpers — against the LOCAL Supabase. Numbers per card: pgTAP s13a_host_helpers + src/lib/insights.
 * Privacy (@critical): the same-UPI chip shows only her own UPI ID; another host and logged-out get no insights.
 * Price helper: 120 + 60 min at ₹200/hour + 0 → ₹320 fills the field. Tips stay hidden until an admin publishes
 * (audit-logged). Poster prompts carry the tower, never a flat. 320 px, Hindi, Bigger text: nothing sideways.
 * Tips are app-wide, so the iPhone and Pixel runs take turns on this file (holdLock) and every tip goes back to draft.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const CHESS = `Asha Chess ${RUN}`;
const KITCHEN = `Asha Kitchen ${RUN}`;
const OTHER = `Farida Tiffins ${RUN}`;
const FLAT = /\b[AB]\d{1,2}-\d{2,4}\b/;
let asha: Person; // host: a class page with a UPI ID + a food page without
let farida: Person; // another host with her own UPI ID
let vik: Person; // admin
const ids = { chess: "", kitchen: "", other: "", batch: "" };
let release: (() => void) | undefined;

/** Class pages go live; food pages stay drafts (live food needs an admin-checked FSSAI number). */
function page(owner: string, type: "class" | "food", category: string, name: string, tower: string, upi: string | null): string {
  const live = type === "class";
  return uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at, status, published_at, upi_id)
         values ('${owner}', '${type}', '${category}', ${q(name)}, 'tower', (select id from public.tower where code = '${tower}'), '{everyone}',
                 'Twelve years of teaching at home in Tulip Violet.', 'Mon to Fri, 5 to 6 PM',
                 '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now(), '${live ? "live" : "draft"}', ${live ? "now()" : "null"}, ${upi ? q(upi) : "null"}) returning id`),
  );
}

async function choose(who: Person, baseURL: string, id: string) {
  await who.context.addCookies([{ name: "aangan_page", value: id, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}

/** Runs a query as a signed-in person (RLS + function checks apply); returns the last line or the error text. */
function as(uid: string, query: string): string {
  try {
    return sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${query}`).split("\n").at(-1)!;
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}

test.describe("S13a · host helpers", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s13a-tips", { waitMs: 900_000, staleMs: 900_000 });
  });
  test.afterAll(() => {
    if (hasLocalSupabase) sql(`update public.growth_tip set status = 'draft', published_at = null`);
    release?.();
  });

  test("setup: Asha (class page with a UPI ID + food page without), Farida (own UPI ID), Vik; this month's class records", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(10);
    asha = await fastSignIn(browser, baseURL!, "Asha", "Rao", true);
    farida = await fastSignIn(browser, baseURL!, "Farida", "Khan", true);
    vik = await signedIn(browser, baseURL!, "Vik", "Bose");
    sql(`update public.growth_tip set status = 'draft', published_at = null`);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${asha.id}'`);
    ids.chess = page(asha.id, "class", "chess", CHESS, "B2", "asha13a@okicici");
    ids.kitchen = page(asha.id, "food", "home_food", KITCHEN, "B2", null);
    ids.other = page(farida.id, "food", "home_food", OTHER, "A3", "farida13a@ybl");
    for (const who of [asha, farida]) sql(`update public.profile set last_mode = 'host' where id = '${who.id}'`);
    // A batch with 4 students who joined 40 days ago; today: 3 present, 1 absent.
    ids.batch = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${ids.chess}', 'Juniors', '{1,2,3,4,5,6,7}', '17:00', '18:00', '8-10', 10, 1200, 'monthly') returning id`),
    );
    const joined = addDays(istToday(), -40);
    ["Anu", "Bela", "Chhavi", "Dia"].forEach((name, i) => {
      const student = uuid(sql(`insert into public.student (business_id, parent_phone, child_first_name, age_band) values ('${ids.chess}', '999001330${i}', '${name}', '8-10') returning id`));
      const enr = uuid(sql(`insert into public.enrollment (batch_id, student_id, status, joined_on) values ('${ids.batch}', '${student}', 'active', '${joined}') returning id`));
      sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status) values ('${ids.batch}', '${enr}', '${student}', '${istToday()}', '${i < 3 ? "present" : "absent"}')`);
    });
  });

  test("same UPI ID: the empty food page offers Asha's own class UPI; tap fills, Save stores; Farida's never shows", { tag: "@critical" }, async ({ baseURL }) => {
    const p = asha.page;
    await choose(asha, baseURL!, ids.kitchen);
    await p.goto("/host/food/payments");
    await p.getByTestId("upi-open").click();
    const chip = p.getByTestId("upi-same");
    await expect(chip).toHaveText(`Use the same as ${CHESS}`);
    await expect(p.getByTestId("upi-input")).toHaveValue("");
    expect(await p.content()).not.toContain("farida13a@ybl");
    // Tap only fills: nothing saved yet.
    await chip.click();
    await expect(p.getByTestId("upi-input")).toHaveValue("asha13a@okicici");
    await expect(chip).toHaveCount(0);
    expect(sql(`select coalesce(upi_id, '') from public.business where id = '${ids.kitchen}'`)).toBe("");
    await p.getByTestId("upi-save").click();
    await expect(p.getByTestId("upi-id")).toHaveText("asha13a@okicici");
    expect(sql(`select upi_id from public.business where id = '${ids.kitchen}'`)).toBe("asha13a@okicici");
    // Farida's page has its own UPI ID: no chip for her, and none of Asha's.
    const f = farida.page;
    await choose(farida, baseURL!, ids.other);
    await f.goto("/host/food/payments");
    await expect(f.getByTestId("upi-id")).toHaveText("farida13a@ybl");
    expect(await f.content()).not.toContain("asha13a@okicici");
    // The read behind the chip: another host's pages never come back.
    expect(as(farida.id, `select count(*) from public.business where upi_id = 'asha13a@okicici'`)).toBe("0");
  });

  test("insights: class cards from this month; new page → 'after your first week'; another host and logged-out get nothing", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const p = asha.page;
    await choose(asha, baseURL!, ids.chess);
    await p.goto("/host");
    await p.getByTestId("insights-card").click();
    await p.waitForURL("**/host/insights");
    // Aditya's yes, 25 Dec 2026: count the cards only (each also holds an "insight-number"), once the list is there.
    const cards = p.getByTestId("insight-cards").locator('[data-testid^="insight-"]:not([data-testid="insight-number"])');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeLessThanOrEqual(4);
    await expect(p.getByTestId("insight-students")).toContainText("4");
    // Base under 5: a count, never a percentage.
    await expect(p.getByTestId("insight-attendance")).toContainText("3 of 4");
    await expect(p.getByTestId("insight-attendance")).not.toContainText("%");
    // Farida's food page has no records yet.
    await choose(farida, baseURL!, ids.other);
    await farida.page.goto("/host/insights");
    await expect(farida.page.getByText("Your numbers show up after your first week.")).toBeVisible();
    await expect(farida.page.getByTestId("insight-cards")).toHaveCount(0);
    // A foreign page cookie falls back to her own page; the function refuses another host and a logged-out caller.
    await choose(farida, baseURL!, ids.chess);
    await farida.page.goto("/host/insights");
    await expect(farida.page.getByText(CHESS)).toHaveCount(0);
    expect(as(farida.id, `select public.host_insights('${ids.chess}')`)).toMatch(/not your page|42501|permission|denied/i);
    expect(sql(`select has_function_privilege('anon', 'public.host_insights(uuid, date)', 'execute')`)).toBe("f");
    const guest = await browser.newContext();
    await returning(guest, baseURL!);
    const g = await guest.newPage();
    await g.goto("/host/insights");
    await expect(g).toHaveURL(/\/signin|\/welcome/);
    await guest.close();
  });

  test("V2b · one meaning of 'Unpaid': Today tile, Payments and How it's going show the same count (and the same ₹)", { tag: "@critical" }, async ({ baseURL }) => {
    // Not marked paid: today ₹300, 20 days ago ₹200, a pre-order in 2 days ₹100 (all on Payments: last 30 days);
    // 40 days ago ₹500 (too old for Payments); one paid today ₹999. So 3 unpaid, ₹600, on every screen.
    const order = (day: string, rupees: number, qty: number, paid: boolean) => {
      const id = uuid(
        sql(`insert into public.food_order (business_id, customer_name, tower_id, customer_flat, pickup_on${paid ? ", paid_method, paid_at" : ""})
             values ('${ids.kitchen}', 'Bina', (select id from public.tower where code = 'A3'), '402', '${day}'${paid ? ", 'cash', now()" : ""}) returning id`),
      );
      sql(`insert into public.food_order_line (order_id, item_name, price_paise, qty) values ('${id}', 'Rajma chawal', ${rupees * 100}, ${qty})`);
    };
    const today = istToday();
    order(today, 150, 2, false);
    order(addDays(today, -20), 200, 1, false);
    order(addDays(today, 2), 100, 1, false);
    order(addDays(today, -40), 500, 1, false);
    order(today, 999, 1, true);
    const p = asha.page;
    await choose(asha, baseURL!, ids.kitchen);
    await p.goto("/host/food/payments");
    await expect(p.getByTestId("unpaid-list").getByTestId("fee-row")).toHaveCount(3);
    await p.goto("/host/today");
    // R2a: she also has a class page, so the button is "Fees" and says each number by its name (Aditya, 25 Dec 2026).
    await expect(p.getByTestId("tile-fees")).toContainText("3 food payments not paid yet");
    await p.goto("/host/insights");
    const card = p.getByTestId("insight-unpaid");
    await expect(card).toContainText("₹600");
    await expect(card).toContainText("Not marked paid, last 30 days · 3 on Payments");
  });

  test("price helper: 120 materials, 60 min at ₹200/hour, 0 other → cost ₹120, with time ₹320; 'Use' fills the price", async ({ baseURL }) => {
    const p = asha.page;
    await choose(asha, baseURL!, ids.kitchen);
    await p.goto("/host/food/menu/item");
    await p.getByTestId("price-help").click();
    await expect(p.getByTestId("price-hourly")).toHaveValue(""); // no preset hourly value
    await p.getByTestId("price-materials").fill("120");
    await p.getByTestId("price-minutes").fill("60");
    await p.getByTestId("price-hourly").fill("200");
    await p.getByTestId("price-other").fill("0");
    await expect(p.getByTestId("price-cost")).toContainText("₹120");
    await expect(p.getByTestId("price-total")).toContainText("₹320");
    await p.getByTestId("price-use").click();
    await expect(p.locator("#price")).toHaveValue("320");
    await expect(p.getByText(/neighbours charge|market rate/i)).toHaveCount(0);
  });

  test("tips: drafts hidden from hosts; Vik publishes one (audit-logged) → Asha sees it", async () => {
    test.setTimeout(180_000);
    const p = asha.page;
    await p.goto("/host/tips");
    await expect(p.getByText("No tips yet. Check back soon.")).toBeVisible();
    await expect(p.getByTestId("tip-card")).toHaveCount(0);
    expect(as(asha.id, `select count(*) from public.growth_tip`)).toBe("0");

    sql(`update public.profile set roles = '{resident,admin}' where id = '${vik.id}'`);
    const a = vik.page;
    await a.goto("/admin");
    const address = `s13a-${vik.mobile}@example.com`;
    await a.getByLabel("Email").fill(address);
    await a.getByRole("button", { name: "Send a code to this email" }).click();
    await a.getByLabel("Code from the email").fill(await emailCode(address));
    await a.getByRole("button", { name: "Add this email" }).click();
    await a.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await a.locator("code").innerText()).trim();
    await a.getByLabel("6-digit code").fill(totp(secret));
    await a.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(a.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    await a.getByRole("link", { name: "Tips" }).click();
    await a.waitForURL("**/admin/tips");
    const row = a.getByTestId("admin-tip-share-after-first");
    await expect(row.getByTestId("admin-tip-status")).toHaveText("Draft");
    await row.getByTestId("admin-tip-toggle").click();
    await expect(a.getByTestId("tips-ok")).toBeVisible();
    await expect(row.getByTestId("admin-tip-status")).toHaveText("Published");
    expect(sql(`select count(*) from public.audit_log where action = 'tip.published' and actor_id = '${vik.id}'`)).toBe("1");

    await p.goto("/host/tips");
    await expect(p.getByTestId("tip-card")).toHaveCount(1);
  });

  test("poster prompts: tower, page name and price; never a flat; copy only", { tag: "@critical" }, async ({ baseURL }) => {
    const p = asha.page;
    await choose(asha, baseURL!, ids.chess);
    await p.goto("/host/poster");
    const box = p.getByTestId("ai-prompts");
    await expect(box).toContainText("paste it into any AI app you use");
    for (const kind of ["poster", "status", "insta"]) {
      const text = await p.getByTestId(`prompt-${kind}`).getByTestId("prompt-text").innerText();
      expect(text).toContain(CHESS);
      expect(text).toContain("B2");
      expect(text.match(FLAT)?.[0] ?? null, `${kind} prompt has a flat number`).toBeNull();
      for (const child of ["Anu", "Bela", "Chhavi", "Dia"]) expect(text).not.toContain(child);
    }
    await expect(p.getByTestId("prompt-copy-poster")).toBeVisible();
  });

  test("320 px, Hindi, Bigger text: insights, tips, price sheet, poster prompts — nothing sideways", async ({ baseURL }, info) => {
    test.setTimeout(120_000);
    const p = asha.page;
    const set = (text: string, lang: string) =>
      asha.context.addCookies([
        { name: "aangan_text", value: text, url: baseURL! },
        { name: "NEXT_LOCALE", value: lang, url: baseURL! },
      ]);
    const shots: [string, string, string, ((p: Page) => Promise<void>)?][] = [
      ["insights", ids.chess, "/host/insights"],
      ["insights-empty", ids.kitchen, "/host/insights"],
      ["tips", ids.chess, "/host/tips"],
      ["poster-prompts", ids.chess, "/host/poster", async (pg) => pg.getByTestId("ai-prompts").scrollIntoViewIfNeeded()],
      ["price-sheet", ids.kitchen, "/host/food/menu/item", async (pg) => {
        await pg.getByTestId("price-help").click();
        await pg.getByTestId("price-materials").fill("120");
        await pg.getByTestId("price-minutes").fill("60");
        await pg.getByTestId("price-hourly").fill("200");
        await expect(pg.getByTestId("price-total")).toBeVisible();
      }],
    ];
    await p.setViewportSize({ width: 320, height: 720 });
    await set("large", "hi");
    try {
      for (const [name, id, path, then] of shots) {
        await choose(asha, baseURL!, id);
        await p.goto(path);
        await settled(p);
        if (then) await then(p);
        // Let the screen's fade-in finish, so the screenshot shows it as a person sees it.
        await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => null))));
        expect(await noHorizontalOverflow(p), `${name} at 320 px, Hindi, Bigger text`).toBe(true);
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name}.png`, fullPage: name !== "price-sheet" });
      }
      await choose(asha, baseURL!, ids.chess);
      await p.goto("/host/insights");
      await expect(p.getByTestId("insight-attendance")).toContainText(/[\u0900-\u097F]/);
    } finally {
      await set("normal", "en");
      await p.setViewportSize({ width: 390, height: 844 });
    }
  });
});
