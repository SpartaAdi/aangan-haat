import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, localEnv } from "./helpers";
import { addDays, istToday, notNearIstMidnight, q, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S11a Part F · Follow a kitchen + festive / weekly menus — against the LOCAL Supabase with the FAKE push sender
 * (alerts land in a JSON-lines file). Follow from the page (signed-in only), the seller sees a number only, publishing a
 * festive menu sends ONE alert to followers with alerts on (none with alerts off), a second trigger the same day sends
 * nothing, "Orders closed" after the order-by time, the nightly job switches the items off, unfollow from Profile.
 * Logged-out API reads of every new table return nothing (RLS; pgTAP s11a_f_food_extras covers host-vs-host).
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
    host = await signedIn(browser, baseURL!, "Sunita", "Rao", true);
    fan = await signedIn(browser, baseURL!, "Farah", "Khan");
    quiet = await signedIn(browser, baseURL!, "Gauri", "Sen");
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
    await p.waitForTimeout(10_000);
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
