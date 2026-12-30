import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, istToday, crossedMidnightCheck, notNearIstMidnight, q, sql, tag, uuid, type Person } from "./phone-helpers";
import { onStep, sendAndGoLive } from "./setup-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S11b · Services + made-at-home — against the LOCAL Supabase.
 * Gate (@critical): a service / made page can't go live with no item switched on; pages already live stay live.
 * Privacy (@critical): tower only on the public page; logged-out, another host and a resident read nothing of a job log.
 * Request on WhatsApp writes nothing. Stock goes down only when the host logs an order. Away until a date.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TAILOR = `Sunita Tailoring ${RUN}`;
const CANDLES = `Leela Candles ${RUN}`;
let host: Person;
let maker: Person;
let resident: Person;
const ids = { svc: "", svcCode: "", made: "", madeCode: "", old: "", oldCode: "" };

const banned = /verified|approved|certified|trusted|\bsafe\b/i;

/** A draft with the basics done (photos, bio, when, states, flat, mobile), so only the items row is left. */
function draft(owner: string, type: "service" | "made", category: string, name: string, status = "draft"): string {
  const id = uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at, status, published_at)
         values ('${owner}', '${type}', '${category}', ${q(name)}, 'tower', (select id from public.tower where code = 'A3'), '{everyone}',
                 'Twelve years of work from home in Tulip Violet. Ask me anything.', 'Mon to Sat, 11 AM to 6 PM',
                 '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now(), '${status}', ${status === "live" ? "now()" : "null"}) returning id`),
  );
  sql(`insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at, moved_at)
       select '${id}', 'live', 800, 600, 'pre', now(), now() from generate_series(1, 2)`);
  return id;
}

async function addItem(p: Page, o: { name: string; price: string; unit?: string; note?: string; stock?: string; lead?: string }) {
  await p.goto("/host/catalog/item");
  await p.locator("#name").fill(o.name);
  await p.locator("#price").fill(o.price);
  if (o.unit) await p.locator("#unit").fill(o.unit);
  if (o.note) await p.locator("#note").fill(o.note);
  if (o.stock !== undefined) {
    await p.getByTestId("mode-stock").check();
    await p.getByTestId("stock-n").fill(o.stock);
  }
  if (o.lead !== undefined) {
    await p.getByTestId("mode-order").check();
    await p.getByTestId("lead-n").fill(o.lead);
  }
  await p.getByTestId("save-catalog-item").click();
}

async function choose(who: Person, baseURL: string, page: string) {
  await who.context.addCookies([{ name: "aangan_page", value: page, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}

test.describe("S11b · gate, privacy, RLS", { tag: "@critical" }, () => {
  test("setup: a tailor and a candle maker with ready drafts, a resident with a flat", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(10);
    host = await fastSignIn(browser, baseURL!, "Sunita", "Rao", true);
    maker = await fastSignIn(browser, baseURL!, "Leela", "Iyer", true);
    resident = await fastSignIn(browser, baseURL!, "Kavya", "Nair");
    for (const who of [host, maker]) {
      sql(`update public.profile set flat_status = 'verified', flat_no = 'A3-401', tower_id = (select id from public.tower where code = 'A3') where id = '${who.id}'`);
    }
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${resident.id}'`);
    ids.svc = draft(host.id, "service", "tailoring", TAILOR);
    ids.svcCode = sql(`select page_code from public.business where id = '${ids.svc}'`);
    ids.made = draft(maker.id, "made", "candles", CANDLES);
    ids.madeCode = sql(`select page_code from public.business where id = '${ids.made}'`);
    // A service page that went live before S11b, with no items: it must stay live (Qd).
    ids.old = draft(maker.id, "service", "mehendi", `Old Mehendi ${RUN}`, "live");
    ids.oldCode = sql(`select page_code from public.business where id = '${ids.old}'`);
    // The host role comes with the first page (database trigger), so Host mode only after the drafts.
    for (const who of [host, maker]) sql(`update public.profile set last_mode = 'host' where id = '${who.id}'`);
    // S12b: these hosts have ticked the Host Agreement (its own screen is tested in host-page.spec).
    for (const who of [host, maker]) sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${who.id}', 'launch-1', 'en')`);
    await choose(host, baseURL!, ids.svc);
    await choose(maker, baseURL!, ids.made);
  });

  test("gate: no item on → Publish blocked (screen and server); 2 services + I come to your home → live, tower only", async () => {
    const p = host.page;
    await p.goto("/host");
    await expect(p.getByTestId("left-first")).toContainText("Add your first service");
    await expect(p.getByTestId("go-live")).toHaveCount(0);
    await p.goto("/host/publish"); // the old address: on to the screen that still needs something
    await onStep(p, "first");
    await expect(p.getByTestId("setup-send")).toHaveCount(0);
    expect(sql(`select (private.checklist(b) ->> 'can_publish') from public.business b where id = '${ids.svc}'`)).toBe("false");

    await addItem(p, { name: "Blouse stitching", price: "450", unit: "per blouse", note: "Lining extra" });
    await p.waitForURL(/\/host\/catalog\?saved=1/);
    await addItem(p, { name: "Fall and pico", price: "80", unit: "per saree" });
    await expect(p.getByTestId("catalog-item")).toHaveCount(2);
    // One switched off, one still on: still publishable. Both off: not.
    await p.getByTestId("catalog-item").filter({ hasText: "Fall and pico" }).getByTestId("catalog-toggle").click();
    await expect(p.getByTestId("catalog-item").filter({ hasText: "Fall and pico" })).toHaveAttribute("data-on", "0");
    await p.getByTestId("catalog-item").filter({ hasText: "Blouse stitching" }).getByTestId("catalog-toggle").click();
    await expect(p.getByTestId("catalog-item").filter({ hasText: "Blouse stitching" })).toHaveAttribute("data-on", "0");
    expect(sql(`select (private.checklist(b) ->> 'can_publish') from public.business b where id = '${ids.svc}'`)).toBe("false");
    for (const n of ["Blouse stitching", "Fall and pico"]) await p.getByTestId("catalog-item").filter({ hasText: n }).getByTestId("catalog-toggle").click();
    await expect(p.getByTestId("catalog-item").filter({ hasText: "Fall and pico" })).toHaveAttribute("data-on", "1");

    await p.getByTestId("where-home").uncheck();
    await p.getByTestId("where-visit").check();
    await p.getByTestId("where-save").click();
    await p.waitForURL(/where=1/);
    expect(sql(`select array_to_string(serves_at, ',') from public.business where id = '${ids.svc}'`)).toBe("visit");

    await sendAndGoLive(p, ids.svc);
    expect(sql(`select status from public.business where id = '${ids.svc}'`)).toBe("live");

    const r = resident.page;
    await r.goto(`/p/${ids.svcCode}`);
    const items = r.getByTestId("public-catalog-item");
    await expect(items).toHaveCount(2);
    await expect(items.filter({ hasText: "Blouse stitching" })).toContainText("₹450");
    await expect(items.filter({ hasText: "Blouse stitching" })).toContainText("per blouse");
    await expect(r.getByTestId("where-visit-chip")).toHaveText("I come to your home");
    await expect(r.getByTestId("where-home-chip")).toHaveCount(0);
    const text = await r.locator("main").innerText();
    expect(text).toContain("A3");
    expect(text).not.toContain("401");
    expect(text).not.toMatch(banned);
  });

  test("already-live page with no items stays live and says Ask on WhatsApp", async () => {
    expect(sql(`select status from public.business where id = '${ids.old}'`)).toBe("live");
    const r = resident.page;
    await r.goto(`/p/${ids.oldCode}`);
    await expect(r.getByTestId("catalog-ask")).toContainText("on WhatsApp");
    await expect(r.getByTestId("catalog-request")).toHaveCount(0);
    expect(sql(`select status from public.business where id = '${ids.old}'`)).toBe("live");
  });

  test("no-go words are refused by the server with a clear sentence (item, bio, page name)", async () => {
    const p = host.page;
    await addItem(p, { name: "Daycare for toddlers", price: "500" });
    await expect(p.getByTestId("food-error")).toContainText("isn't allowed on Aangan");
    await expect(p.locator("#name")).toHaveValue("Daycare for toddlers");
    expect(sql(`select count(*) from public.catalog_item where business_id = '${ids.svc}' and name ilike '%daycare%'`)).toBe("0");
    // The bio and the name: the trigger refuses them too, whatever the screen sends.
    expect(() => sql(`update public.business set bio = 'Physiotherapy at home, twelve years of practice in Gurugram.' where id = '${ids.svc}'`)).toThrow(/not allowed on Aangan/);
    expect(() => sql(`update public.business set name = 'Candle and cake corner' where id = '${ids.made}'`)).toThrow(/food goes on a food page/);
    // Bio screen: the sentence is shown, not a generic failure.
    await p.goto("/host/bio");
    // V2b: wait until the box has started (hydrated); typed earlier, Save sent the old bio under load (flaked 3 in 4).
    await untilLive(p.locator("textarea"));
    await p.locator("textarea").fill("I stitch blouses and also offer physiotherapy for back pain at home.");
    await p.getByRole("button", { name: "Save" }).click();
    await expect(p.getByText("isn't allowed on Aangan")).toBeVisible();
  });

  test("RLS: logged out sees only live items; nobody but the owner reads a job log", async ({ playwright }) => {
    // A job, logged straight in the database for the check.
    const item = uuid(sql(`select id from public.catalog_item where business_id = '${ids.svc}' and name = 'Blouse stitching'`));
    const job = uuid(
      sql(`insert into public.catalog_job (business_id, customer_name, tower_id, customer_flat, job_on) values ('${ids.svc}', 'Asha', (select id from public.tower where code = 'B2'), '102', current_date) returning id`),
    );
    sql(`insert into public.catalog_job_line (job_id, item_id, item_name, price_paise, qty) values ('${job}', '${item}', 'Blouse stitching', 45000, 1)`);
    const env = (await import("./helpers")).localEnv();
    const api = await playwright.request.newContext({ baseURL: env.SUPABASE_URL, extraHTTPHeaders: { apikey: env.SUPABASE_PUBLISHABLE_KEY! } });
    for (const t of ["catalog_job", "catalog_job_line"]) {
      const r = await api.get(`/rest/v1/${t}?select=*`);
      const body = r.ok() ? ((await r.json()) as unknown[]) : [];
      expect(body, t).toEqual([]);
    }
    const live = (await (await api.get(`/rest/v1/catalog_item?select=business_id&business_id=eq.${ids.svc}`)).json()) as unknown[];
    expect(live.length).toBe(2);
    // The candle maker's draft: logged out sees none of its items.
    const draftItems = (await (await api.get(`/rest/v1/catalog_item?select=id&business_id=eq.${ids.made}`)).json()) as unknown[];
    expect(draftItems).toEqual([]);
    await api.dispose();
    const as = (uid: string, query: string) =>
      sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${query}`).split("\n").at(-1);
    expect(as(maker.id, `select count(*) from public.catalog_job where business_id = '${ids.svc}'`)).toBe("0");
    expect(as(resident.id, `select count(*) from public.catalog_job_line`)).toBe("0");
    expect(as(host.id, `select count(*) from public.catalog_job where id = '${job}'`)).toBe("1");
    sql(`delete from public.catalog_job where id = '${job}'`);
  });
});

test.describe("S11b · request, stock, away, job log", () => {
  test("resident: Request on WhatsApp has the items, date, place, their flat and total; nothing stored", async () => {
    const r = resident.page;
    let wa = "";
    await r.route(/https:\/\/wa\.me\/.*/, (route) => {
      wa = route.request().url();
      return route.fulfill({ status: 200, body: "ok" });
    });
    await r.goto(`/p/${ids.svcCode}`);
    // S13d1: only this run's page. The other phone runs at the same time and logs jobs on its own page.
    const stored = () =>
      sql(`select (select count(*) from public.catalog_job where business_id = '${ids.svc}') || '/' ||
             (select count(*) from public.catalog_job_line l join public.catalog_job j on j.id = l.job_id where j.business_id = '${ids.svc}') || '/' ||
             (select count(*) from public.catalog_item where business_id = '${ids.svc}')`);
    const before = stored();
    await r.getByTestId("catalog-request").click();
    const sheet = r.getByTestId("req-sheet");
    await r.getByTestId("req-send").click();
    await expect(r.getByTestId("req-problem")).toContainText("Pick at least one service");
    const blouse = sheet.getByTestId("req-item").filter({ hasText: "Blouse stitching" });
    await blouse.getByTestId("req-more").click();
    await blouse.getByTestId("req-more").click();
    await expect(sheet.getByTestId("req-flat")).toHaveValue("B2-102");
    const day = addDays(istToday(), 3);
    await sheet.getByTestId("req-date").fill(day);
    await r.getByTestId("req-copy").click();
    await expect(r.getByTestId("req-copy")).toContainText("Copied");
    await r.getByTestId("req-send").click();
    await expect.poll(() => wa).toMatch(/^https:\/\/wa\.me\/91\d{10}\?text=/);
    const text = decodeURIComponent(wa.split("text=")[1]!);
    expect(text).toContain(TAILOR);
    expect(text).toContain("2 × Blouse stitching (per blouse) — ₹900");
    expect(text).toContain("Total: ₹900");
    expect(text).toMatch(/Preferred date: \w{3}, \d{1,2} \w{3}/);
    expect(text).toContain("Where: At my home");
    expect(text).toContain("From: B2-102");
    expect(stored()).toBe(before);
  });

  test("Away until tomorrow: date shown, button off; it clears itself after the date", async () => {
    const p = host.page;
    const tomorrow = addDays(istToday(), 1);
    await p.goto("/host/catalog/away");
    await p.getByTestId("away-date").fill(tomorrow);
    await p.getByTestId("away-save").click();
    await p.waitForURL(/away=1/);
    await expect(p.getByTestId("away-state")).toContainText("Away until");
    const r = resident.page;
    await r.goto(`/p/${ids.svcCode}`);
    await expect(r.getByTestId("public-away")).toContainText("Away until");
    await expect(r.getByTestId("catalog-request-away")).toBeDisabled();
    await expect(r.getByTestId("catalog-request")).toHaveCount(0);
    // The day after: a read-time check, no cron. Set the date to yesterday to stand in for tomorrow passing.
    sql(`update public.business set away_until = current_date - 1 where id = '${ids.svc}'`);
    await r.goto(`/p/${ids.svcCode}`);
    await expect(r.getByTestId("public-away")).toHaveCount(0);
    await expect(r.getByTestId("catalog-request")).toBeEnabled();
  });

  test("made: 3 in stock + made to order; log an order for 3 → Sold out; a 4th is refused", async () => {
    const p = maker.page;
    await addItem(p, { name: "Soy candle", price: "350", unit: "per jar", stock: "3" });
    await p.waitForURL(/saved=1/);
    await addItem(p, { name: "Diya set", price: "600", unit: "set of 6", lead: "5" });
    await p.waitForURL(/saved=1/);
    await expect(p.getByTestId("catalog-item").filter({ hasText: "Soy candle" }).getByTestId("item-stock")).toHaveText("3 in stock");
    await expect(p.getByTestId("catalog-item").filter({ hasText: "Diya set" }).getByTestId("item-lead")).toHaveText("Made to order · ready in 5 days");
    await sendAndGoLive(p, ids.made);

    await p.goto("/host/catalog/jobs/new");
    await p.getByLabel("Customer's first name").fill("Ravi");
    await p.getByLabel("Tower").selectOption("A1");
    await p.getByLabel("How many Soy candle").fill("3");
    await p.getByTestId("save-job").click();
    await p.waitForURL(/\/host\/catalog\/jobs\?added=1/);
    expect(sql(`select stock from public.catalog_item where business_id = '${ids.made}' and name = 'Soy candle'`)).toBe("0");

    const r = resident.page;
    await r.goto(`/p/${ids.madeCode}`);
    await expect(r.getByTestId("public-catalog-item").filter({ hasText: "Soy candle" }).getByTestId("item-stock")).toHaveText("Sold out");
    await expect(r.getByTestId("public-catalog-item").filter({ hasText: "Diya set" }).getByTestId("item-lead")).toContainText("ready in 5 days");
    await r.getByTestId("catalog-request").click();
    await expect(r.getByTestId("req-item")).toHaveCount(1); // sold out can't be asked for
    await r.keyboard.press("Escape");

    await p.goto("/host/catalog/jobs/new");
    await p.getByLabel("Customer's first name").fill("Neel");
    await p.getByLabel("Tower").selectOption("B7");
    await p.getByLabel("How many Soy candle").fill("1");
    await p.getByTestId("save-job").click();
    await expect(p.getByTestId("food-error")).toContainText("Only 0 in stock · Soy candle");
    // Deleting the order puts the stock back.
    await p.goto("/host/catalog/jobs");
    await p.getByTestId("job-row").filter({ hasText: "Ravi" }).getByTestId("job-row-open").click();
    await p.getByTestId("job-row").filter({ hasText: "Ravi" }).getByTestId("job-delete-ask").click(); // R5a: it asks first
    await p.getByTestId("job-row").filter({ hasText: "Ravi" }).getByTestId("job-delete").click();
    await expect(p.getByTestId("job-row")).toHaveCount(0);
    expect(sql(`select stock from public.catalog_item where business_id = '${ids.made}' and name = 'Soy candle'`)).toBe("3");
  });

  test("S13d1-0 · with only a service (or made-at-home) page: opening the app lands on Today, the bar is there, and every tap leads on", async () => {
    for (const [who, kind, code] of [[host, "service", ids.svcCode], [maker, "made", ids.madeCode]] as const) {
      const p = who.page;
      await p.goto("/");
      await p.waitForURL((u) => u.pathname === "/host/today");
      // R2a: Today shows every page's work, so a second page of hers may stand below this one.
      await expect(p.locator(`[data-testid="catalog-today"][data-kind="${kind}"]`)).toBeVisible();
      await expect(p.getByTestId("host-nav")).toBeVisible();
      await p.getByTestId("host-tab-more").click();
      await expect(p.getByTestId("host-more")).toBeVisible();
      await p.getByTestId("host-tab-page").click();
      await p.waitForURL((u) => u.pathname === "/host");
      await p.getByTestId("host-tab-today").click();
      await p.getByTestId("tile-jobs").click(); // R2a: the big button writes a new one down; the list is the second tab
      await p.waitForURL((u) => u.pathname === "/host/catalog/jobs/new");
      await expect(p.getByTestId("host-nav")).toBeVisible();
      await p.getByTestId("host-tab-people").click();
      await p.waitForURL((u) => u.pathname === "/host/catalog/jobs");
      await expect(p.getByTestId("host-nav")).toBeVisible();
      // Her own public page: ← goes to Today when there is nothing to go back to.
      await p.goto(`/p/${code}`);
      await expect(p.getByTestId("host-nav")).toHaveCount(0);
      await expect(p.getByTestId("back")).toHaveAttribute("href", "/host/today");
    }
  });

  test("service Today: Add job · Payments · Share; log → Done → Paid (UPI) leaves Payments; Excel downloads", async () => {
    test.setTimeout(60_000);
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.getByTestId("catalog-today")).toBeVisible();
    await expect(p.getByTestId("tile-jobs")).toContainText("Add job");
    await expect(p.getByTestId("tile-payments")).toBeVisible();
    await expect(p.getByTestId("tile-share")).toContainText("Share my page");
    await expect(p.getByTestId("tile-attendance")).toHaveCount(0);
    await expect(p.getByTestId("tile-orders")).toHaveCount(0);

    // 2 taps and the words: Add job → (fill) → Save (one screen less than before R2a).
    await p.getByTestId("tile-jobs").click();
    await p.getByLabel("Customer's first name").fill("Asha");
    await p.getByLabel("Tower").selectOption("B2");
    await p.locator("#flat").fill("102");
    await p.getByLabel("How many Blouse stitching").fill("2");
    await p.getByTestId("save-job").click();
    await p.waitForURL(/added=1/);
    const asha = () => p.getByTestId("job-row").filter({ hasText: "Asha" });
    await expect(asha()).toContainText("B2-102");
    await expect(asha()).toContainText("₹900");
    await asha().getByTestId("job-done").click();
    await expect(asha()).toHaveAttribute("data-status", "done");

    await p.goto("/host/catalog/payments");
    await expect(p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Asha" })).toHaveCount(1);
    await p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Asha" }).getByTestId("pay-ask").click();
    await p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Asha" }).getByTestId("pay-upi").click();
    await expect(p.getByTestId("unpaid-list").getByTestId("fee-row").filter({ hasText: "Asha" })).toHaveCount(0);
    expect(sql(`select paid_method from public.catalog_job where business_id = '${ids.svc}' and customer_name = 'Asha'`)).toBe("upi");

    await p.goto("/host/catalog/jobs");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.getByTestId("catalog-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/^aangan-jobs-\d{4}-\d{2}-\d{2}\.xlsx$/);

    await p.goto("/host/catalog/share");
    await expect(p.getByTestId("catalog-share-text")).toContainText(`/p/${ids.svcCode}`);
  });

  test("S11b-fit · every new screen at 320 px, Hindi, Bigger text: nothing cut off", async ({ baseURL }, info) => {
    test.setTimeout(90_000);
    const set = (who: Person, text: string, lang: string) =>
      who.context.addCookies([
        { name: "aangan_text", value: text, url: baseURL! },
        { name: "NEXT_LOCALE", value: lang, url: baseURL! },
      ]);
    const shots: [Person, string, string, ((p: Page) => Promise<void>)?][] = [
      [host, "today", "/host/today"],
      [host, "catalog", "/host/catalog"],
      [host, "item", "/host/catalog/item"],
      [maker, "made-item", "/host/catalog/item"],
      [host, "away", "/host/catalog/away"],
      [host, "jobs", "/host/catalog/jobs"],
      [host, "job-new", "/host/catalog/jobs/new"],
      [host, "payments", "/host/catalog/payments"],
      [host, "share", "/host/catalog/share"],
      [maker, "made-today", "/host/today"],
      [resident, "public-service", `/p/${ids.svcCode}`],
      [resident, "public-made", `/p/${ids.madeCode}`],
      [resident, "sheet", `/p/${ids.svcCode}`, async (p) => {
        await p.getByTestId("catalog-request").click();
        await expect(p.getByTestId("req-send")).toBeVisible();
      }],
    ];
    for (const who of [host, maker, resident]) {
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
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name}.png`, fullPage: name !== "sheet" });
      }
      await host.page.goto("/host/today");
      await expect(host.page.getByTestId("tile-jobs")).toContainText(/[\u0900-\u097F]/);
    } finally {
      for (const who of [host, maker, resident]) {
        await set(who, "normal", "en");
        await who.page.setViewportSize({ width: 390, height: 844 });
      }
    }
  });
});
