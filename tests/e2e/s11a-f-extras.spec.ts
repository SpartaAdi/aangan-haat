import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, localEnv, pushWindowPassed, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, expectFits, istToday, crossedMidnightCheck, notNearIstMidnight, q, sql, tag, uuid, type Person } from "./phone-helpers";
import { extraTool } from "./extra-tools";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S11a Part F · Follow a kitchen + festive / weekly menus — against the LOCAL Supabase with the FAKE push sender
 * (alerts land in a JSON-lines file). Follow from the page (signed-in only), the seller sees a number only, publishing a
 * festive menu sends ONE alert to followers with alerts on (none with alerts off), a second trigger the same day sends
 * nothing, "Orders closed" after the order-by time, the nightly job switches the items off, unfollow from Profile.
 * Logged-out API reads of every new table return nothing (RLS; pgTAP s11a_f_food_extras covers host-vs-host).
 * Tiffin: plan → subscribers (flat seller-only) → invite link → the resident links it and sends a skip → the prep list
 * for that date drops by one; a pause covers every date in its range; "Also tell on WhatsApp"; dues marked paid.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const KITCHEN = `Sunita's Kitchen ${RUN}`;
let host: Person;
let fan: Person;
let quiet: Person;
const ids = { biz: "", code: "", plum: "", kulfi: "" };

const PUSH_LOG = process.env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
type Sent = { profile: string; body: string; tag: string; title: string };
const sentTo = (profile: string): Sent[] =>
  !existsSync(PUSH_LOG)
    ? []
    : readFileSync(PUSH_LOG, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Sent)
        .filter((s) => s.profile === profile && s.tag === `follow-${ids.code}`);

test.describe("S11a-F · follow a kitchen + festive menu", { tag: "@critical" }, () => {
  test("setup: a live food page with two items; a follower with alerts on, one with alerts off", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(15);
    host = await fastSignIn(browser, baseURL!, "Sunita", "Rao", true);
    fan = await fastSignIn(browser, baseURL!, "Farah", "Khan");
    quiet = await fastSignIn(browser, baseURL!, "Gauri", "Sen");
    ids.biz = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at,
                                        fssai_no, fssai_status, status, published_at)
           values ('${host.id}', 'food', 'cakes_bakes', ${q(KITCHEN)}, 'tower', (select id from public.tower where code = 'A5'), '{everyone}',
                   'Home baker. Festive specials every season.', 'Pickup after 5 PM',
                   '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now(),
                   '12345678901234', 'checked', 'live', now()) returning id`),
    );
    ids.code = sql(`select page_code from public.business where id = '${ids.biz}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    ids.plum = uuid(sql(`insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values ('${ids.biz}', 'Plum cake', 60000, 'egg', '{egg,gluten,milk}') returning id`));
    ids.kulfi = uuid(sql(`insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values ('${ids.biz}', 'Kesar kulfi', 8000, 'veg', '{milk}') returning id`));
    // A phone on this server, alerts on (fan) / off (quiet). The origin guard only sends to this deployment's phones.
    const origin = new URL(baseURL!).origin;
    for (const [p, on] of [
      [fan, true],
      [quiet, false],
    ] as const) {
      sql(`insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('${p.id}', 'alerts', ${on}, 'v1', 'en')`);
      sql(`insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
           values ('${p.id}', 'https://push.example/${RUN}-${p.id}', 'BPxxxxxxxxxxxxxxxxxxxxxxxxxx', 'authauthauth', ${q(origin)})`);
    }
  });

  test("follow: a signed-in resident follows in one tap; logged out there's no button", async ({ browser }) => {
    for (const p of [fan.page, quiet.page]) {
      await p.goto(`/p/${ids.code}`);
      await expect(p.getByTestId("follow")).toHaveAttribute("data-state", "off");
      await p.getByTestId("follow-btn").click();
      await expect(p.getByTestId("follow")).toHaveAttribute("data-state", "on");
    }
    expect(sql(`select count(*) from public.kitchen_follow where business_id = '${ids.biz}'`)).toBe("2");
    const anon = await browser.newContext();
    const ap = await anon.newPage();
    await ap.goto(`/p/${ids.code}`);
    await expect(ap.getByTestId("public-menu")).toBeVisible();
    await expect(ap.getByTestId("follow")).toHaveCount(0);
    await anon.close();
    // Her own page: no Follow button for the seller.
    await host.page.goto(`/p/${ids.code}`);
    await expect(host.page.getByTestId("public-menu")).toBeVisible();
    await expect(host.page.getByTestId("follow")).toHaveCount(0);
  });

  test("the seller sees a number only, never who", async () => {
    const p = host.page;
    await p.goto("/host/food/menu");
    await expect(p.getByTestId("follower-count")).toHaveAttribute("data-n", "2");
    await expect(p.getByTestId("follower-count")).toHaveText("2 neighbours follow");
    for (const path of ["/host/food/menu", "/host/food/drop", "/host"]) {
      await p.goto(path);
      const text = (await p.locator("body").innerText()) + (await p.content());
      expect(text, path).not.toContain("Farah");
      expect(text, path).not.toContain("Gauri");
    }
  });

  test("festive menu: saved as a draft its items stay hidden; Publish shows 'order by' and alerts once", async () => {
    const p = host.page;
    const orderDay = addDays(istToday(), 2);
    extraTool(host.id, "special_menu", true); // R4b: an extra tool
    await p.goto("/host");
    await p.getByTestId("edit-drop").click();
    await p.waitForURL(/\/host\/food\/drop/);
    await p.getByTestId("drop-name").fill("Christmas menu");
    await p.getByTestId("drop-order-date").fill(orderDay);
    await p.getByTestId("drop-order-time").fill("18:00");
    await p.getByTestId("drop-ends").fill(addDays(istToday(), 3));
    await p.getByTestId("drop-save").click();
    // Nothing picked: refused, and what she typed is kept.
    await expect(p.getByTestId("food-error")).toContainText("Pick at least one item");
    await expect(p.getByTestId("drop-name")).toHaveValue("Christmas menu");
    await p.getByTestId("drop-item").first().check();
    await p.getByTestId("drop-save").click();
    await expect(p.getByTestId("drop-status")).toContainText("Saved");
    await expect(p.getByTestId("drop-state")).toHaveAttribute("data-state", "draft");
    const picked = sql(`select name from public.menu_item where drop_id is not null and business_id = '${ids.biz}'`);
    expect(sql(`select is_on::text from public.menu_item where business_id = '${ids.biz}' and name = ${q(picked)}`)).toBe("false");

    await fan.page.goto(`/p/${ids.code}`);
    await expect(fan.page.getByTestId("drop-banner")).toHaveCount(0);
    await expect(fan.page.getByTestId("public-item").filter({ hasText: picked })).toHaveCount(0);

    await p.getByTestId("drop-publish").click();
    await expect(p.getByTestId("drop-status")).toContainText("On your page now");
    await expect(p.getByTestId("drop-state")).toHaveAttribute("data-state", "live");

    await fan.page.goto(`/p/${ids.code}`);
    await expect(fan.page.getByTestId("drop-banner")).toHaveAttribute("data-closed", "0");
    await expect(fan.page.getByTestId("drop-banner")).toContainText("Christmas menu");
    await expect(fan.page.getByTestId("drop-banner")).toContainText("order by");
    await expect(fan.page.getByTestId("public-item").filter({ hasText: picked })).toHaveAttribute("data-closed", "0");

    await expect.poll(() => sentTo(fan.id).length, { timeout: 20_000 }).toBe(1);
    const alert = sentTo(fan.id)[0]!;
    expect(alert.title).toBe(KITCHEN);
    expect(alert.body).toContain("Christmas menu");
    expect(sentTo(quiet.id)).toHaveLength(0);
  });

  test("a second trigger the same day sends nothing (≤ 1 a day per kitchen per follower)", async () => {
    const p = host.page;
    await p.goto("/host/food/menu");
    await p.getByTestId("tell-followers").click();
    await expect(p.getByTestId("told")).toBeVisible();
    // The sender waits PUSH_DELAY_MS (6 s by default) before asking the database; give it time, then count again.
    await pushWindowPassed(p);
    expect(sentTo(fan.id)).toHaveLength(1);
    expect(sentTo(quiet.id)).toHaveLength(0);
  });

  test("after 'order by': residents see Orders closed; after 'drop ends' the nightly job switches the items off", async () => {
    sql(`update public.menu_drop set order_by = now() - interval '1 minute' where business_id = '${ids.biz}' and ended_at is null`);
    await fan.page.goto(`/p/${ids.code}`);
    await expect(fan.page.getByTestId("drop-banner")).toHaveAttribute("data-closed", "1");
    await expect(fan.page.getByTestId("drop-banner")).toContainText("Orders closed");
    const picked = sql(`select name from public.menu_item where drop_id is not null and business_id = '${ids.biz}'`);
    await expect(fan.page.getByTestId("public-item").filter({ hasText: picked })).toHaveAttribute("data-closed", "1");

    sql(`update public.menu_drop set order_by = now() - interval '3 days', ends_on = (now() at time zone 'Asia/Kolkata')::date - 1
         where business_id = '${ids.biz}' and ended_at is null`);
    sql(`select public.system_food_extras_nightly()`);
    expect(sql(`select is_on::text from public.menu_item where business_id = '${ids.biz}' and name = ${q(picked)}`)).toBe("false");
    await fan.page.goto(`/p/${ids.code}`);
    await expect(fan.page.getByTestId("drop-banner")).toHaveCount(0);
    await expect(fan.page.getByTestId("public-item").filter({ hasText: picked })).toHaveCount(0);
  });

  test("unfollow from Profile in one tap; the list is only on the follower's own Profile", async () => {
    const p = fan.page;
    await p.goto("/profile");
    await expect(p.getByTestId("my-follow").filter({ hasText: KITCHEN })).toBeVisible();
    await p.getByTestId("my-follow").filter({ hasText: KITCHEN }).getByTestId("profile-unfollow").click();
    await expect(p.getByTestId("my-follow").filter({ hasText: KITCHEN })).toHaveCount(0);
    expect(sql(`select count(*) from public.kitchen_follow where business_id = '${ids.biz}' and profile_id = '${fan.id}'`)).toBe("0");
    // Unfollow from the page too (Gauri).
    await quiet.page.goto(`/p/${ids.code}`);
    await quiet.page.getByTestId("unfollow").click();
    await expect(quiet.page.getByTestId("follow")).toHaveAttribute("data-state", "off");
  });

  test("logged out: no follows, drops' drafts, tiffin rows through the API", async ({ playwright }) => {
    const env = localEnv();
    const api = await playwright.request.newContext({ baseURL: env.SUPABASE_URL, extraHTTPHeaders: { apikey: env.SUPABASE_PUBLISHABLE_KEY! } });
    for (const t of ["kitchen_follow", "tiffin_plan", "tiffin_subscriber", "tiffin_due", "tiffin_notice"]) {
      const r = await api.get(`/rest/v1/${t}?select=*`);
      const body = r.ok() ? ((await r.json()) as unknown[]) : [];
      expect(body, t).toEqual([]);
    }
    // menu_drop: only published, running drops of live pages (what the page itself shows).
    const r = await api.get(`/rest/v1/menu_drop?select=published_at,ended_at`);
    const rows = r.ok() ? ((await r.json()) as { published_at: string | null; ended_at: string | null }[]) : [];
    for (const row of rows) expect(row.published_at && !row.ended_at).toBeTruthy();
    await api.dispose();
  });
});

test.describe("S11a-F · tiffin roster", { tag: "@critical" }, () => {
  const tomorrow = () => addDays(istToday(), 1);
  const tiffinOn = async (d: string) => {
    await host.page.goto(`/host/food/orders?d=${d}`);
    const row = host.page.getByTestId("prep-tiffin");
    return (await row.count()) ? Number(await row.getAttribute("data-n")) : 0;
  };

  test("seller: a plan and two subscribers (first name + tower, flat only for her); tomorrow's prep list says 2", async () => {
    await notNearIstMidnight(10);
    const p = host.page;
    // R4b: the tiffin list is an extra tool; it stands on Orders, where its customers are.
    extraTool(host.id, "tiffin_list", true);
    await p.goto("/host/food/orders");
    await p.getByTestId("tiffin-link").click();
    await p.waitForURL(/\/host\/food\/tiffin/);
    await settled(p);
    await p.getByTestId("plan-name").fill("Lunch tiffin");
    await p.getByTestId("plan-day-7").check();
    await p.getByTestId("plan-price").fill("3000");
    await p.getByTestId("plan-save").click();
    await expect(p.getByTestId("tiffin-plan")).toContainText("Lunch tiffin");
    for (const [first, tower, flat] of [
      ["Farah", "B2", "102"],
      ["Ravi", "A1", ""],
    ] as const) {
      if (!(await p.getByTestId("sub-form").isVisible())) await p.getByText("Add a subscriber").click();
      await p.getByTestId("sub-first").fill(first);
      await p.getByTestId("sub-tower").fill(tower);
      if (flat) await p.getByTestId("sub-flat").fill(flat);
      await p.getByTestId("sub-save").click();
      await expect(p.getByTestId("tiffin-sub").filter({ hasText: first })).toBeVisible();
    }
    await expect(p.getByTestId("tiffin-sub").filter({ hasText: "Farah" })).toContainText("B2-102");
    expect(await tiffinOn(tomorrow())).toBe(2);
  });

  test("invite: the resident opens the link once, sees only their own plan (never the flat), sends a skip → prep −1", async () => {
    const p = host.page;
    await p.goto("/host/food/tiffin");
    await p.getByTestId("tiffin-sub").filter({ hasText: "Farah" }).getByTestId("sub-invite").click();
    await expect(p.getByTestId("invite-ready")).toContainText("Farah");
    const token = new URL(p.url()).searchParams.get("invite")!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    await expect(p.getByTestId("invite-share-wa")).toHaveAttribute("href", new RegExp(`tiffin%2F${token}`));

    const r = fan.page;
    await r.goto(`/tiffin/${token}`);
    await r.getByTestId("join-go").click();
    await r.waitForURL(/\/activities/);
    const card = r.getByTestId("tiffin-card");
    await expect(card).toContainText(`Lunch tiffin from ${KITCHEN}`);
    await expect(card).toContainText("₹3,000 a month");
    expect(await r.getByTestId("my-tiffin").innerText()).not.toContain("102");
    expect(await r.getByTestId("my-tiffin").innerText()).not.toContain("Ravi");
    // The link works once.
    await quiet.page.goto(`/tiffin/${token}`);
    await quiet.page.getByTestId("join-go").click();
    await expect(quiet.page.getByTestId("join-problem")).toHaveAttribute("data-r", "invalid");

    await card.getByTestId("tiffin-notice-open").click();
    await card.getByTestId("notice-from").fill(tomorrow());
    await card.getByTestId("notice-save").click();
    await expect(r.getByTestId("tiffin-sent")).toContainText("It's a notice, not an order");
    const wa = r.getByTestId("tiffin-wa-wa");
    await expect(wa).toHaveAttribute("href", /wa\.me\/\d+\?text=/);
    await expect(wa).toHaveAttribute("href", /skip/);
    await expect(r.getByTestId("my-notice")).toHaveAttribute("data-kind", "skip");

    expect(await tiffinOn(tomorrow())).toBe(1);
    await expect(host.page.getByTestId("prep-tiffin")).toHaveAttribute("data-off", "1");
  });

  test("pause: the seller adds a pause for Ravi (not on Aangan); every date in the range drops, the day after doesn't", async () => {
    const p = host.page;
    await p.goto("/host/food/tiffin");
    await p.getByText("Add a skip or pause").click();
    await p.getByTestId("notice-sub").selectOption({ label: "Ravi · A1" });
    await p.getByTestId("notice-pause").check();
    await p.getByTestId("notice-from").fill(tomorrow());
    await p.getByTestId("notice-to").fill(addDays(istToday(), 3));
    await p.getByTestId("notice-save").click();
    await expect(p.getByTestId("tiffin-notice").filter({ hasText: "Ravi" })).toHaveAttribute("data-kind", "pause");
    expect(await tiffinOn(tomorrow())).toBe(0);
    expect(await tiffinOn(addDays(istToday(), 2))).toBe(1);
    expect(await tiffinOn(addDays(istToday(), 3))).toBe(1);
    expect(await tiffinOn(addDays(istToday(), 4))).toBe(2);
  });

  test("dues: one row per subscriber this month in Payments; mark paid by UPI like orders", async () => {
    const p = host.page;
    await p.goto("/host/food/payments");
    await expect(p.getByTestId("dues").getByTestId("fee-row")).toHaveCount(2);
    await expect(p.getByTestId("dues").getByTestId("fee-row").filter({ hasText: "Farah" })).toContainText("₹3,000");
    await p.getByTestId("dues").getByTestId("fee-row").filter({ hasText: "Farah" }).getByTestId("pay-ask").click();
    await p.getByTestId("dues").getByTestId("fee-row").filter({ hasText: "Farah" }).getByTestId("pay-upi").click();
    await expect(p.getByTestId("dues").getByTestId("fee-row")).toHaveCount(1);
    expect(sql(`select d.paid_method from public.tiffin_due d join public.tiffin_subscriber s on s.id = d.subscriber_id
                where s.business_id = '${ids.biz}' and s.first_name = 'Farah'`)).toBe("upi");
  });
  test("S11a-F-fit · every new screen at 320 px, Hindi, Bigger text: nothing cut off", async ({ baseURL }, info) => {
    // A running festive menu and a follow, so the banner, the Follow button and Kitchens you follow are on screen.
    sql(`insert into public.menu_drop (business_id, name, order_by, ends_on, published_at)
         values ('${ids.biz}', 'क्रिसमस स्पेशल मेन्यू', now() + interval '2 days', (now() at time zone 'Asia/Kolkata')::date + 3, now())`);
    sql(`update public.menu_item set drop_id = (select id from public.menu_drop where business_id = '${ids.biz}' and ended_at is null), is_on = true
         where id = '${ids.kulfi}'`);
    sql(`insert into public.kitchen_follow (profile_id, business_id) values ('${fan.id}', '${ids.biz}') on conflict do nothing`);
    const set = (who: Person, text: string, lang: string) =>
      who.context.addCookies([
        { name: "aangan_text", value: text, url: baseURL! },
        { name: "NEXT_LOCALE", value: lang, url: baseURL! },
      ]);
    const openAll = async (p: Page) => void (await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))));
    const shots: [Person, string, string, ((p: Page) => Promise<void>)?][] = [
      [host, "drop", "/host/food/drop"],
      [host, "menu-followers", "/host/food/menu"],
      [host, "tiffin", "/host/food/tiffin", openAll],
      [host, "orders-tiffin", `/host/food/orders?d=${tomorrow()}`],
      [host, "payments-dues", "/host/food/payments"],
      [host, "today", "/host/today"],
      [host, "your-page", "/host"],
      [fan, "public-drop-follow", `/p/${ids.code}`],
      [fan, "activities-tiffin", "/activities", openAll],
      [fan, "profile-follows", "/profile"],
      [fan, "join-problem", "/tiffin/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx?r=expired"],
    ];
    for (const who of [host, fan]) {
      await who.page.setViewportSize({ width: 320, height: 720 });
      await set(who, "large", "hi");
    }
    try {
      for (const [who, name, path, then] of shots) {
        const p = who.page;
        await p.goto(path);
        await settled(p);
        if (then) await then(p);
        await expectFits(p, info, `S11a-F ${name}`);
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name}.png`, fullPage: true });
      }
      await fan.page.goto(`/p/${ids.code}`);
      await expect(fan.page.getByTestId("drop-banner")).toContainText(/[\u0900-\u097F]/);
    } finally {
      for (const who of [host, fan]) {
        await set(who, "normal", "en");
        await who.page.setViewportSize({ width: 390, height: 844 });
      }
    }
  });
});
