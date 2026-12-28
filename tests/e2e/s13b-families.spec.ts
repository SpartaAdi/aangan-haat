import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { emailCode, hasLocalSupabase, holdLock, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { addDays, crossedMidnightCheck, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { neverNamed, newVisit } from "./extra-tools";
import { totp } from "./totp";

/**
 * S13b run 2 · Families list and offer text (docs/PHONE-TESTS.md 122 … 124), against the LOCAL Supabase. The database rules
 * (who may read what, every deletion path) are proven in supabase/tests/database/s13b_families.test.sql; this file taps
 * through the screens. The admin switch is app-wide, so the iPhone and Pixel runs take turns (holdLock); Off at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });
test.afterEach(crossedMidnightCheck);

const RUN = tag();
const TODAY = istToday();
let release: (() => void) | undefined;
let host: Person;
let neha: Person; // Aarav's parent, linked, in class
let tina: Person; // asked for a trial
let wasim: Person; // on the waitlist
let admin: Page;
let businessId = "";
let dance = "";
let chess = "";
let sMyra = "";
let trialId = "";
let waitId = "";

const setSwitch = (v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key = 'families_campaigns'`);
const setTool = (on: boolean) => sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'families_campaigns', ${on}) on conflict (profile_id, tool) do update set enabled = ${on}`);
const bothOn = () => (setSwitch("on"), setTool(true));
/** A signed-in person's own database call (RLS and function checks apply): the answer, or the error text. */
function as(uid: string, query: string): string {
  try {
    return sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${query}`).split("\n").at(-1)!;
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}
const batch = (name: string) =>
  uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
            values ('${businessId}', ${q(name)}, '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 90, 2000, 'monthly') returning id`));
const student = (child: string | null, parent: string | null, mobile: string, inBatch: string, o: { link?: Person; left?: string } = {}) => {
  const s = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
    values ('${businessId}', '${mobile}', ${parent ? q(parent) : "null"}, ${child ? q(child) : "null"}, '5-7', ${o.link ? `'${o.link.id}', 'parent_confirmed'` : "null, 'host_only'"}) returning id`));
  sql(`insert into public.enrollment (batch_id, student_id, joined_on, status, left_on) values ('${inBatch}', '${s}', '${addDays(TODAY, -200)}', ${o.left ? `'left', '${o.left}'` : "'active', null"})`);
  return s;
};
const family = (p: Page, name: string) => p.getByTestId("family").filter({ hasText: name });
const group = (p: Page, g: string) => p.getByTestId(`families-${g}`);
const phoneText = (m: string) => `${m.slice(0, 5)} ${m.slice(5)}`;
const openFamilies = async (p: Page) => {
  await p.goto("/host/families");
  await untilLive(p.getByTestId("tags-open").first());
};
/** Opens a family's tags, taps one, and waits until the database has it (or not). */
const tapTag = async (p: Page, name: string, t: string, on: boolean) => {
  const f = family(p, name);
  if ((await f.getByTestId("tags-open").getAttribute("aria-expanded")) === "false") await f.getByTestId("tags-open").click();
  await f.getByTestId(`tag-${t}`).click();
  await expect(f.getByTestId(`tag-${t}`)).toHaveAttribute("aria-pressed", String(on));
  await expect(f.getByTestId(`tag-${t}`)).toBeEnabled();
};
const moreRows = (p: Page) => p.locator("main [data-more-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-more-row")!));

test.describe("S13b run 2 · Families list and offer text", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s13b-families", { waitMs: 850_000, staleMs: 850_000 });
    setSwitch("off");
  });
  test.afterAll(() => {
    if (!release) return;
    setSwitch("off");
    release();
  });

  test("setup: a host with families in class, waiting, asking and left; an admin", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    tina = await fastSignIn(browser, baseURL!, "Tina", "Rozario");
    wasim = await fastSignIn(browser, baseURL!, "Wasim", "Qureshi");
    const boss = await fastSignIn(browser, baseURL!, "Aditya", "Test");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2'), flat_no = 'B2-102', flat_status = 'verified' where id = '${host.id}'`);
    sql(`update public.profile set flat_no = 'A4-707' where id in ('${neha.id}', '${tina.id}', '${wasim.id}')`);
    businessId = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
                           values ('${host.id}', 'class', 'dance', ${q(`Meena's Kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every day.', 'Every day · evening') returning id`));
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    dance = batch("Dance");
    chess = batch("Chess");
    // Aarav left Dance and is still in Chess.
    const aarav = student("Aarav", "Neha", neha.mobile, chess, { link: neha });
    sql(`insert into public.enrollment (batch_id, student_id, joined_on, status, left_on) values ('${dance}', '${aarav}', '${addDays(TODAY, -200)}', 'left', '${addDays(TODAY, -5)}')`);
    student("Kabir", "Asha", "9811122233", dance);
    sMyra = student("Myra", "Dev", "9811122244", dance, { left: addDays(TODAY, -10) });
    student("Ira", "Om", "9811122255", dance, { left: addDays(TODAY, -89) });
    student("Longgone", "Old", "9811122266", dance, { left: addDays(TODAY, -90) });
    trialId = uuid(sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, child_first_name, age_band, child_key)
                        values ('${businessId}', '${dance}', '${addDays(TODAY, 3)}', '17:00', '18:00', '${tina.id}', 'Diya', '5-7', 'k${RUN}') returning id`));
    waitId = uuid(sql(`insert into public.waitlist_entry (business_id, batch_id, profile_id, child_first_name, age_band, child_key)
                       values ('${businessId}', '${dance}', '${wasim.id}', 'Isha', '5-7', 'w${RUN}') returning id`));

    admin = boss.page;
    sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
    const address = `families-${boss.mobile}@example.com`;
    await admin.goto("/admin");
    await admin.getByLabel("Email").fill(address);
    await admin.getByRole("button", { name: "Send a code to this email" }).click();
    await admin.getByLabel("Code from the email").fill(await emailCode(address));
    await admin.getByRole("button", { name: "Add this email" }).click();
    await admin.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await admin.locator("code").innerText()).trim();
    await admin.getByLabel("6-digit code").fill(totp(secret));
    await admin.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(admin.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  });

  test("S13b-F1 · either switch Off: More unchanged, no row, no screen, and the database answers nothing", { tag: "@critical" }, async () => {
    const h = host.page;
    const nothing = async () => {
      await h.goto("/host/more");
      await expect(h.getByTestId("more-tools")).toBeVisible();
      await expect(h.locator("main [data-more-row]").last()).toBeVisible();
      // S13d2: the group itself stays, with "Ask for the clubhouse" in it.
      await expect(h.getByTestId("more-families").or(h.getByTestId("more-campaigns"))).toHaveCount(0);
      const rows = await moreRows(h);
      for (const url of ["/host/families", "/host/campaigns"]) {
        await h.goto(url);
        await h.waitForURL((u) => u.pathname === "/host/more");
      }
      expect(as(host.id, "select coalesce(public.host_families()::text, 'nothing')")).toBe("nothing");
      expect(as(host.id, "select coalesce(public.host_offer_people()::text, 'nothing')")).toBe("nothing");
      return rows;
    };
    sql(`delete from public.host_tool where profile_id = '${host.id}'`);
    const before = await nothing();
    // Admin Off, the host's own already On.
    setTool(true);
    expect(await nothing()).toEqual(before);
    await neverNamed(h, host.id, "families_campaigns", "Families and offers");
    // Admin On, the host's own Off.
    setTool(false);
    setSwitch("on");
    expect(await nothing()).toEqual(before);
    setSwitch("off");
  });

  test("S13b-F2 · admin turns it On in words; it is in the audit log", { tag: "@critical" }, async () => {
    setSwitch("off");
    await admin.goto("/admin/pages");
    await expect(admin.getByTestId("switch-families")).toContainText("Families list is Off");
    await untilLive(admin.getByTestId("turn-families"));
    await admin.getByTestId("turn-families").click();
    await expect(admin.getByTestId("switch-families")).toContainText("Families list is On");
    expect(sql(`select value from private.app_setting where key = 'families_campaigns'`)).toBe("on");
    expect(Number(sql(`select count(*) from public.audit_log where action = 'settings.families_campaigns' and at > now() - interval '2 minutes'`))).toBeGreaterThanOrEqual(1);
  });

  test("S13b-F3 · Message offers it at 10 families: Not now, later Turn on → the list, and only this tool", async () => {
    const h = host.page;
    setSwitch("on");
    // S13b-F1 turned it Off by hand, and then a tool rests 30 days (R4b): a host who never chose.
    sql(`delete from public.host_tool where profile_id = '${host.id}'; delete from public.host_extra where profile_id = '${host.id}'`);
    await h.goto("/host/message");
    await expect(h.getByTestId("msg-kinds")).toBeVisible();
    await expect(h.getByTestId("offer-families_campaigns")).toHaveCount(0); // 6 families
    for (let i = 0; i < 4; i++) student(`Kid${i}`, `Parent${i}`, `98222333${10 + i}`, dance);
    await h.reload();
    await expect(h.getByTestId("offer-families_campaigns")).toContainText("See all your families in one place?");
    // Gone once she picks what the message is about, and never on a message that opens ready to finish.
    await untilLive(h.getByTestId("msg-send"));
    await h.getByTestId("msg-kind-no").click();
    await expect(h.getByTestId("msg-ready")).toBeVisible();
    await expect(h.getByTestId("offer-families_campaigns")).toBeHidden();
    await h.goto(`/host/message?kind=cancel&batch=${dance}&date=${TODAY}`);
    await expect(h.getByTestId("msg-ready")).toBeVisible();
    await expect(h.getByTestId("offer-families_campaigns")).toHaveCount(0);
    await h.goto("/host/message");
    await h.getByTestId("offer-not-now").click();
    await expect(h.getByTestId("offer-families_campaigns")).toHaveCount(0);
    // The answer is saved behind the card: wait for it, then let its rest end. R4b: the tool itself rests too, 15 days.
    await expect.poll(() => sql(`select count(*) from public.tool_offer t join public.host_extra x on x.profile_id = t.profile_id and x.tool = 'families_campaigns' and x.quiet_until > now() + interval '14 days' where t.profile_id = '${host.id}'`)).toBe("1");
    sql(`update public.tool_offer set quiet_until = now() - interval '1 minute' where profile_id = '${host.id}'; update public.host_extra set quiet_until = now() - interval '1 minute' where profile_id = '${host.id}'`);
    await h.goto("/host/message");
    await h.getByTestId("offer-turn-on").click();
    await h.waitForURL((u) => u.pathname === "/host/families");
    await expect(h.getByTestId("family").first()).toBeVisible();
    expect(sql(`select string_agg(tool || ':' || enabled, ',') from public.host_tool where profile_id = '${host.id}'`)).toBe("families_campaigns:true");
    await h.goto("/host/more/tools");
    await expect(h.getByTestId("tool-families_campaigns")).toHaveAttribute("data-on", "true");
  });

  test("S13b-F4 · the list: nothing she can't already see; a number only after Offer seat or in class", { tag: "@critical" }, async () => {
    const h = host.page;
    bothOn();
    await h.goto("/host/more");
    // R2a: no "Families & events" heading; the row stands right under Extra tools.
    await expect(h.getByTestId("more-group-tools").getByTestId("more-families")).toBeVisible();
    await expect(h.getByTestId("more-campaigns")).toBeVisible();
    await h.getByTestId("more-families").click();
    await h.waitForURL((u) => u.pathname === "/host/families");
    await expect(group(h, "asked").getByTestId("family")).toHaveCount(1);
    await expect(group(h, "asked")).toContainText("Diya · Dance");
    await expect(group(h, "asked")).toContainText("Parent: Tina");
    await expect(group(h, "asked").getByTestId("family-phone")).toHaveCount(0);
    await expect(group(h, "asked").getByTestId("family-message")).toHaveCount(0);
    await expect(group(h, "waiting")).toContainText("Isha · Dance");
    await expect(group(h, "waiting").getByTestId("family-phone")).toHaveCount(0);
    await expect(group(h, "waiting").getByTestId("family-message")).toHaveCount(0);
    await expect(family(h, "Aarav")).toHaveCount(1);
    await expect(group(h, "class").getByTestId("family").filter({ hasText: "Aarav · Chess" })).toHaveCount(1);
    await expect(family(h, "Aarav")).not.toContainText("Dance"); // left that one, still in Chess: In class
    await expect(family(h, "Aarav").getByTestId("family-phone")).toContainText(phoneText(neha.mobile));
    await expect(group(h, "left").getByTestId("family")).toHaveCount(2);
    await expect(group(h, "left")).toContainText("Myra");
    await expect(h.getByTestId("families-seen")).toHaveText("Families on Aangan see their own tags when they download their data.");
    // Not in the page's data either.
    let html = await (await h.request.get("/host/families")).text();
    expect(html).toContain("Diya");
    for (const secret of [tina.mobile, wasim.mobile, "Rozario", "Qureshi", "A4-707", "Longgone"]) expect(html, secret).not.toContain(secret);
    // Offer seat: now the number, as on the Waitlist screen.
    sql(`update public.waitlist_entry set status = 'offered', offered_at = now() where id = '${waitId}'`);
    await h.goto("/host/families");
    await expect(group(h, "waiting").getByTestId("family-phone")).toContainText(phoneText(wasim.mobile));
    // The trial closes: she is off the list at once.
    sql(`update public.trial_request set status = 'declined', decided_at = now(), child_first_name = null where id = '${trialId}'`);
    await h.goto("/host/families");
    await expect(group(h, "class")).toBeVisible();
    await expect(group(h, "asked")).toHaveCount(0);
    html = await (await h.request.get("/host/families")).text();
    for (const secret of [tina.mobile, "Tina", "Diya"]) expect(html, secret).not.toContain(secret);
  });

  test("S13b-F5 · tags: tap, still there later, tap again to remove; no Message to a family that left and asked for none", async () => {
    const h = host.page;
    bothOn();
    await openFamilies(h);
    await expect(family(h, "Myra").getByTestId("family-message")).toHaveAttribute("href", /wa\.me\/919811122244\?text=Hello%20Dev/);
    await tapTag(h, "Kabir", "call_back", true);
    await tapTag(h, "Kabir", "not_now", true);
    await tapTag(h, "Kabir", "call_back", false);
    await tapTag(h, "Myra", "no_messages", true);
    await expect(family(h, "Myra").getByTestId("family-message")).toHaveCount(0);
    await openFamilies(h);
    await expect(family(h, "Kabir").getByTestId("family-tags")).toHaveText("Not now");
    await expect(family(h, "Myra").getByTestId("family-tags")).toHaveText("Asked not to be messaged");
    await expect(family(h, "Aarav").getByTestId("family-tags")).toHaveCount(0);
  });

  test("S13b-F6 · Offer text: not the family that asked not to be messaged; nothing about an offer leaves the phone or is saved", { tag: "@critical" }, async () => {
    const h = host.page;
    bothOn();
    sql(`delete from public.family_tag where student_id = '${sMyra}'; insert into public.family_tag (student_id, tag) values ('${sMyra}', 'no_messages')`);
    await h.goto("/host/more");
    await h.getByTestId("more-campaigns").click();
    await h.waitForURL((u) => u.pathname === "/host/campaigns");
    await untilLive(h.getByTestId("to-left"));
    await h.getByTestId("to-left").click();
    await expect(h.getByTestId("offer-person")).toHaveCount(1);
    await expect(h.getByTestId("offer-person")).toContainText("Ira");
    await expect(h.getByTestId("offer-text")).toHaveValue(/We'd love to see you again at Meena's Kathak/);
    await expect(h.getByTestId("offer-rule")).toHaveText("Send offers only to people who know you, and stop when someone asks.");
    const sent: string[] = [];
    h.on("request", (r) => {
      if (/offerwords/i.test(`${r.url()} ${r.postData() ?? ""}`)) sent.push(r.url());
    });
    await h.getByTestId("offer-text").fill("Come back to Offerwords class!");
    await h.getByTestId("offer-discount").fill("10% off");
    const words = "Come back to Offerwords class!\n10% off\nDon't want messages like this? Just tell me.\n— Meena";
    await expect(h.getByTestId("offer-preview")).toHaveText(words, { useInnerText: true });
    const href = await h.getByTestId("offer-share").getAttribute("href");
    expect(href).toBe(`https://wa.me/919811122255?text=${encodeURIComponent(words)}`);
    // The tap is remembered on this screen only (the link itself is WhatsApp's).
    await h.getByTestId("offer-share").evaluate((a) => a.addEventListener("click", (e) => e.preventDefault()));
    await h.getByTestId("offer-share").click();
    await expect(h.getByTestId("offer-opened")).toBeVisible();
    await h.getByTestId("to-class").click();
    await expect(h.getByTestId("offer-person").filter({ hasText: "Aarav" })).toHaveCount(1);
    await expect(h.getByTestId("offer-person").filter({ hasText: "Isha" })).toHaveCount(0); // waiting: not a student
    await h.reload();
    await untilLive(h.getByTestId("to-left"));
    await h.getByTestId("to-left").click();
    await expect(h.getByTestId("offer-text")).not.toHaveValue(/Offerwords/);
    await expect(h.getByTestId("offer-opened")).toHaveCount(0);
    expect(sent).toEqual([]);
  });

  test("S13b-F7 · nobody else reads a tag; the family finds its own in the download, also when Off", { tag: "@critical" }, async ({ browser, baseURL }) => {
    bothOn();
    sql(`insert into public.family_tag (student_id, tag) select id, 'another_time' from public.student where business_id = '${businessId}' and child_first_name = 'Aarav' on conflict do nothing`);
    for (const who of [neha, tina, wasim]) {
      expect(as(who.id, "select coalesce(public.host_families()::text, 'nothing')")).toBe("nothing");
      expect(as(who.id, "select count(*) from public.family_tag")).toContain("permission denied");
      await who.page.goto("/host/families");
      await expect(who.page.getByTestId("family")).toHaveCount(0);
    }
    // Logged out (a returning visitor: a brand-new one gets Welcome first).
    const out = await browser.newContext();
    await returning(out, baseURL!);
    const guest = await out.newPage();
    await guest.goto(new URL("/host/families", baseURL).toString());
    await guest.waitForURL((u) => u.pathname === "/signin");
    await expect(guest.getByTestId("family")).toHaveCount(0);
    await out.close();
    await admin.goto("/admin/pages");
    await expect(admin.locator("body")).not.toContainText("Wants another time");
    setSwitch("off");
    const mine = `select (select string_agg(r ->> 'child' || ':' || (r ->> 'tag'), ',') from jsonb_array_elements(public.my_data_export() -> 'tags_about_me') r)`;
    expect(as(neha.id, mine)).toBe("Aarav:Wants another time");
    expect(as(tina.id, "select coalesce(public.my_data_export() ->> 'tags_about_me', 'none')")).toBe("none"); // no tag: the section is empty
  });

  test("S13b-F8 · 60 families, long names, no names, nobody at all: fits 320 px in English, Hindi and Bigger text; no axe problems", async ({ browser, baseURL }, info) => {
    test.setTimeout(280_000);
    bothOn();
    sql(`update public.trial_request set status = 'requested', decided_at = null, child_first_name = 'Diya' where id = '${trialId}'`);
    sql(`update public.batch set name = ${q(`Bharatanatyam and Kathak for beginners ${RUN}`)} where id = '${dance}'`);
    for (let i = 0; i < 46; i++) student(`Venkatanarasimharajuvaripeta${String.fromCharCode(97 + (i % 26))}`.slice(0, 30), "Lakshmi Narasimhan Venkataraghavan", `98${String(30000000 + i * 7)}`, i % 9 === 0 ? chess : dance);
    student(null, null, "9833344455", dance);
    student("Anu", null, "9833344466", dance, { left: addDays(TODAY, -3) });
    const kabir = sql(`select id from public.student where business_id = '${businessId}' and child_first_name = 'Kabir'`);
    sql(`insert into public.family_tag (student_id, tag) select '${kabir}', x from unnest('{call_back,another_time,not_now,no_messages}'::text[]) x on conflict do nothing`);
    // Another host with a class and nobody in it.
    const none = await fastSignIn(browser, baseURL!, "Rekha", "Nair", true);
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${none.id}'`);
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, bio, host_states_at, status, published_at)
         values ('${none.id}', 'class', 'chess', ${q(`Rekha chess ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), 'Chess at home in Tulip Violet.', now(), 'live', now());
         insert into public.host_tool (profile_id, tool, enabled) values ('${none.id}', 'families_campaigns', true)`);
    const shot = async (p: Page, name: string, full = true) => {
      await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((x) => x.finished.catch(() => null))));
      expect(await noHorizontalOverflow(p), name).toBe(true);
      await expectFits(p, info, name);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-${name.replace(/\W+/g, "-")}.png`, fullPage: full, ...(full ? { clip: { x: 0, y: 0, width: 320, height: Math.min(3000, await p.evaluate(() => document.documentElement.scrollHeight)) } } : {}) });
    };
    const axe = async (p: Page, label: string) => {
      if (label === "en") expect((await new AxeBuilder({ page: p }).analyze()).violations.map((v) => v.id)).toEqual([]);
    };
    for (const [label, o] of [["en", { locale: "en", large: false }], ["hi", { locale: "hi", large: false }], ["hi-big", { locale: "hi", large: true }], ["en-big", { locale: "en", large: true }]] as const) {
      const [h, e] = await Promise.all([host, none].map((who) => sameUser(browser, baseURL!, who, { width: 320, ...o })));
      const p = h!.page;
      await openFamilies(p);
      expect(await p.getByTestId("family").count()).toBeGreaterThanOrEqual(53);
      await family(p, "Kabir").getByTestId("tags-open").click();
      await expect(family(p, "Kabir").getByTestId("tag-no_messages")).toBeVisible();
      await axe(p, label);
      await shot(p, `${label} families`);
      await p.goto("/host/campaigns");
      await untilLive(p.getByTestId("to-left"));
      await p.getByTestId("offer-discount").fill("10% off");
      await axe(p, label);
      await shot(p, `${label} campaigns`);
      await p.goto("/host/more");
      await expect(p.getByTestId("more-families")).toBeVisible();
      await shot(p, `${label} more`);
      await p.goto("/host/more/tools");
      await expect(p.getByTestId("tool-families_campaigns")).toBeVisible();
      await shot(p, `${label} tools`);
      sql(`delete from public.host_tool where profile_id = '${host.id}'; delete from public.tool_offer where profile_id = '${host.id}'; delete from public.host_extra where profile_id = '${host.id}'`);
      await newVisit(p);
      await p.goto("/host/message");
      await expect(p.getByTestId("offer-families_campaigns")).toBeVisible();
      await axe(p, label);
      await shot(p, `${label} message offer`);
      bothOn();
      await e!.page.goto("/host/families");
      await expect(e!.page.getByTestId("families-empty")).toBeVisible();
      await axe(e!.page, label);
      await shot(e!.page, `${label} families empty`);
      await e!.page.goto("/host/campaigns");
      await expect(e!.page.getByTestId("offer-nobody")).toBeVisible();
      await shot(e!.page, `${label} campaigns nobody`);
      await Promise.all([h, e].map((x) => x!.context.close()));
    }
    if (process.env.SHOTS) {
      await admin.goto("/admin/pages");
      await settled(admin);
      await admin.screenshot({ path: `${process.env.SHOTS}/${info.project.name.replace(/\W+/g, "-")}-admin.png` });
    }
  });
});
