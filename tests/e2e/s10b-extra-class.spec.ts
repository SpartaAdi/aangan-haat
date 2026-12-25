import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, localEnv, noHorizontalOverflow, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { pickDay, tellParents } from "./tell-helpers";
import { addDays, digits, istToday, crossedMidnightCheck, notNearIstMidnight, q, sql, tag, uuid, type Person } from "./phone-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S10b · Extra class today (one-off class) + the v1 roster functions retired (docs/PHONE-TESTS-MAP.md S10b-1 … 8),
 * against the LOCAL Supabase. Every test waits for the real screen (a testid only the loaded screen has), never the
 * loading skeleton. Rules, money and privacy in the database: pgTAP s10b_extra_class, s10b_retire_v1.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const dow = (date: string) => {
  const js = new Date(`${date}T00:00:00Z`).getUTCDay();
  return js === 0 ? 7 : js;
};
const TODAY_DOW = dow(TODAY);
const OTHER = (TODAY_DOW % 7) + 1; // tomorrow's weekday: the batch never runs today
const batchName = `Kathak ${RUN}`;
const dropName = `Drop-in ${RUN}`;
const pageName = `Meena's Kathak ${RUN}`;

let host: Person;
let parent: Person;
let other: Person; // another parent (in another host's class)
let otherHost: Person;
let businessId = "";
let batchId = "";
let dropId = "";
let eAarav = "";
let eKabir = "";
let pageCode = "";

/** The signed-in user's own access token, read from their session cookie (for a direct database call). */
async function accessToken(who: Person): Promise<string> {
  const parts = (await who.context.cookies())
    .filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  let v = decodeURIComponent(parts.map((c) => c.value).join(""));
  if (v.startsWith("base64-")) v = Buffer.from(v.slice(7), "base64url").toString("utf8");
  return (JSON.parse(v) as { access_token: string }).access_token;
}
/** Like recordResponses, but skips redirects (Chromium never hands over a redirect's body, so waiting on it hangs). */
function recordBodies(page: Page) {
  const pending: Promise<{ url: string; body: string } | null>[] = [];
  page.on("response", (r) => {
    if (!["document", "fetch", "xhr"].includes(r.request().resourceType()) || (r.status() >= 300 && r.status() < 400)) return;
    pending.push(r.text().then((body) => ({ url: r.url(), body })).catch(() => null));
  });
  return async () => (await Promise.all(pending)).filter((x): x is { url: string; body: string } => x !== null);
}
async function rpc(fn: string, args: Record<string, unknown>, token?: string) {
  const env = localEnv();
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY!, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(args),
  });
  return { status: r.status, body: (await r.json().catch(() => null)) as unknown };
}
function enrol(batch: string, child: string, phone: string, linkTo?: string): string {
  const s = uuid(
    sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band ${linkTo ? ", parent_profile_id, consent_state" : ""})
         values ('${businessId}', '${phone}', 'Parent ${child}', ${q(child)}, '5-7' ${linkTo ? `, '${linkTo}', 'parent_confirmed'` : ""}) returning id`),
  );
  return uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batch}', '${s}', '${addDays(TODAY, -40)}') returning id`));
}

test.describe("S10b · extra class today", () => {
  test("setup: a live class page, a weekly batch that never runs today (2 children) and a per-class batch", async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    other = await fastSignIn(browser, baseURL!, "Sunita", "Rao");
    otherHost = await fastSignIn(browser, baseURL!, "Anil", "Kapoor", true);
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id in ('${host.id}', '${otherHost.id}')`);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', ${q(pageName)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.',
                   'Every week · evening') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    pageCode = sql(`select page_code from public.business where id = '${businessId}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', ${q(batchName)}, '{${OTHER}}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    eAarav = enrol(batchId, "Aarav", digits(parent.mobile), parent.id);
    enrol(batchId, "Riya", `98${Math.floor(1e7 + Math.random() * 9e7)}`);
    // Another host's class, with the other parent in it.
    const b2 = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id)
                         values ('${otherHost.id}', 'class', 'art_craft', ${q(`Anil art ${RUN}`)}, 'tower', (select id from public.tower where code = 'A1')) returning id`));
    const x2 = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                         values ('${b2}', ${q(`Art ${RUN}`)}, '{${OTHER}}', '10:00', '11:00', '5-7', 10, 1000, 'monthly') returning id`));
    const s2 = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
                         values ('${b2}', '${digits(other.mobile)}', 'Sunita', 'Kiaan', '5-7', '${other.id}', 'parent_confirmed') returning id`));
    sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${x2}', '${s2}', '${addDays(TODAY, -40)}')`);
  });

  test("S10b-3 · “Add {day} every week instead” still opens Edit batch with today ticked (S9c behaviour)", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.getByTestId("every-week")).toBeVisible();
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await p.getByTestId("every-week").click();
    await p.waitForURL((u) => u.pathname === `/host/batches/${batchId}/edit` && u.searchParams.get("day") === String(TODAY_DOW));
    await expect(p.getByTestId("day-added")).toBeVisible();
    // Not saved: the weekly days stay as they are.
    expect(sql(`select days::text from public.batch where id = '${batchId}'`)).toBe(`{${OTHER}}`);
  });

  test("S10b-1 · no class today → Extra class today → 1 batch (0 taps) → Save and tell; weekdays unchanged; Today, Mark attendance and the parent show it", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.getByText("No classes today")).toBeVisible();
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3); // never a 4th tile
    await expect(p.getByTestId("lead-extra")).toHaveText("Extra class today");
    await p.getByTestId("lead-extra").click(); // tap 1
    await p.waitForURL((u) => u.pathname === "/host/today/extra");
    await expect(p.getByTestId("extra-batch-name")).toHaveText(batchName); // one batch: no pick step
    await expect(p.getByTestId("day-chip").locator("input:checked")).toHaveValue(TODAY);
    await expect(p.getByTestId("time-chip").first()).toHaveText("5–6 PM");
    await expect(p.getByTestId("time-chip").first().locator("input")).toBeChecked();
    await expect(p.getByTestId("msg-send")).toHaveText("Save and tell 2 parents");
    await tellParents(p); // tap 2
    expect(sql(`select session_date || ' ' || start_time || '-' || end_time from public.batch_extra_session where batch_id = '${batchId}'`)).toBe(`${TODAY} 17:00-18:00`);
    expect(sql(`select days::text from public.batch where id = '${batchId}'`)).toBe(`{${OTHER}}`);
    // Edit batch shows the same weekdays (today not ticked).
    await p.goto(`/host/batches/${batchId}/edit`);
    const dayChips = p.getByRole("group", { name: "Which days?" }).getByRole("button");
    await expect(dayChips.nth(OTHER - 1)).toHaveAttribute("aria-pressed", "true");
    await expect(dayChips.nth(TODAY_DOW - 1)).toHaveAttribute("aria-pressed", "false");
    // Today lists it, marked "Extra class"; still 3 tiles.
    await p.goto("/host/today");
    const row = p.getByTestId("today-batch").filter({ hasText: batchName });
    await expect(row.getByTestId("today-extra")).toHaveText("Extra class");
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    // Mark attendance: "Extra class", everyone in the batch listed.
    await row.getByTestId("tile-attendance").click();
    await p.waitForURL(`**/host/attendance/${batchId}/${TODAY}`);
    await expect(p.getByTestId("att-extra")).toHaveText("Extra class");
    await expect(p.getByTestId("att-row")).toHaveCount(2);
    // The parent's class page and My activities.
    const pp = parent.page;
    await pp.goto(`/activities/${eAarav}`);
    await expect(pp.getByTestId("class-name")).toBeVisible();
    await expect(pp.getByText(/Extra class · .*5–6 PM/)).toBeVisible();
    await pp.goto("/activities");
    await expect(pp.getByTestId("my-class-extra")).toContainText("Extra class ·");
  });

  test("S10b-2 · the message stands on the screen before the tap; leaving sends and saves nothing, the tap does both", async () => {
    sql(`delete from public.batch_extra_session where batch_id = '${batchId}'`);
    const p = host.page;
    await p.goto("/host/today/extra");
    await expect(p.getByTestId("extra-form")).toBeVisible();
    // R2b: the screen opens on the next free day, not today, unless the address names today.
    await expect(p.getByTestId("day-chip").locator("input:checked")).toHaveValue(addDays(TODAY, 2));
    await pickDay(p, TODAY);
    await expect(p.getByTestId("msg-ready")).toHaveText(new RegExp(`Extra class: ${batchName} · .*5–6 PM`));
    const messages = () => sql(`select count(*) from public.host_message where business_id = '${businessId}'`);
    const before = messages();
    await p.goto("/host/today"); // leaves without the tap
    await expect(p.getByTestId("lead-extra")).toBeVisible();
    expect(messages()).toBe(before);
    expect(sql(`select count(*) from public.batch_extra_session where batch_id = '${batchId}'`)).toBe("0");
    await p.getByTestId("lead-extra").click();
    await p.waitForURL((u) => u.pathname === "/host/today/extra");
    await tellParents(p);
    await expect(p.getByTestId("msg-did")).toContainText("Extra class on");
    await expect(p.getByTestId("msg-body")).toHaveText(new RegExp(`Extra class: ${batchName} · .*5–6 PM`));
    expect(Number(messages())).toBe(Number(before) + 1);
    await expect(p.getByTestId("msg-share-wa")).toBeVisible(); // then WhatsApp or Copy (locked rule 3)
    await expect(p.getByTestId("msg-share-copy")).toBeVisible();
  });

  test("S10b-4 · per class: present on the extra date adds one class fee; monthly: unchanged", async () => {
    dropId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', ${q(dropName)}, '{${OTHER}}', '18:30', '19:30', '5-7', 10, 200, 'per_session') returning id`),
    );
    eKabir = enrol(dropId, "Kabir", digits(parent.mobile), parent.id);
    sql(`insert into public.batch_extra_session (batch_id, session_date, start_time, end_time) values ('${dropId}', '${TODAY}', '18:30', '19:30')`);
    const monthly = () => sql(`select coalesce((select amount::text from public.due where enrollment_id = '${eAarav}' and period = date_trunc('month', '${TODAY}'::date)), 'none')`);
    const pp = parent.page;
    await pp.goto(`/activities/${eAarav}`);
    await expect(pp.getByTestId("class-name")).toBeVisible();
    const monthlyBefore = monthly();
    const p = host.page;
    for (const [b, child] of [[dropId, "Kabir"], [batchId, "Aarav"]] as const) {
      await p.goto(`/host/attendance/${b}/${TODAY}`);
      await expect(p.getByTestId("att-extra")).toBeVisible();
      await p.getByTestId("all-present").click(); // the host's way: All present, then tap anyone absent
      await expect(p.getByTestId("att-row").filter({ hasText: child })).toHaveAttribute("data-status", "present");
    }
    await expect.poll(() => sql(`select count(*) from public.attendance where session_date = '${TODAY}' and status = 'present' and enrollment_id in ('${eKabir}', '${eAarav}')`)).toBe("2");
    await pp.goto(`/activities/${eKabir}`);
    await expect(pp.getByTestId("class-name")).toBeVisible();
    await expect(pp.getByText("₹200").first()).toBeVisible();
    expect(sql(`select amount || ':' || sessions from public.due where enrollment_id = '${eKabir}' and period = date_trunc('month', '${TODAY}'::date)`)).toBe("200:1");
    await pp.goto(`/activities/${eAarav}`);
    await expect(pp.getByTestId("class-name")).toBeVisible();
    expect(monthly()).toBe(monthlyBefore === "none" ? "1500" : monthlyBefore);
  });

  test("S10b-5 · No class on an extra date removes it; once marked, refused with the red line", async () => {
    const later = addDays(TODAY, 2); // never a weekly class day (the batch runs tomorrow's weekday only)
    sql(`insert into public.batch_extra_session (batch_id, session_date, start_time, end_time) values ('${batchId}', '${later}', '17:00', '18:00')`);
    const p = host.page;
    await p.goto(`/host/batches/${batchId}/time`);
    await expect(p.getByTestId("time-item").and(p.locator('[data-undo="xoff"]'))).toHaveCount(2); // today + later, in Coming up
    await p.goto(`/host/message?kind=cancel&batch=${batchId}`);
    await pickDay(p, later);
    await tellParents(p);
    expect(sql(`select count(*) from public.batch_extra_session where batch_id = '${batchId}' and session_date = '${later}'`)).toBe("0");
    expect(sql(`select count(*) from public.batch_cancel where batch_id = '${batchId}' and session_date = '${later}'`)).toBe("0");
    // Today's extra class has a mark (S10b-4): refused.
    await p.goto(`/host/message?kind=cancel&batch=${batchId}`);
    await pickDay(p, TODAY);
    await expect(p.getByTestId("msg-no-day")).toHaveText("Someone is already marked today, so today's class can't be cancelled.");
    await p.getByTestId("msg-send").click();
    await expect(p.getByTestId("msg-problem")).toHaveText("Someone is already marked for that day, so it can't be cancelled.");
    expect(sql(`select count(*) from public.batch_extra_session where batch_id = '${batchId}' and session_date = '${TODAY}'`)).toBe("1");
  });

  test("S10b-6 · a day the batch already has is refused; another host, another parent and logged-out never see it", async ({ browser }) => {
    test.setTimeout(90_000);
    const p = host.page;
    const plus3 = addDays(TODAY, 3);
    await p.goto(`/host/today/extra?batch=${batchId}`);
    await expect(p.getByTestId("day-chips")).toBeVisible();
    // The weekly day (tomorrow) and today's extra class are not offered.
    await expect(p.locator(`input[name="date"][value="${addDays(TODAY, 1)}"]`)).toHaveCount(0);
    await expect(p.locator(`input[name="date"][value="${TODAY}"]`)).toHaveCount(0);
    // Another phone added that day meanwhile: Save is refused in plain words.
    await pickDay(p, plus3);
    sql(`insert into public.batch_extra_session (batch_id, session_date, start_time, end_time) values ('${batchId}', '${plus3}', '17:00', '18:00')`);
    await p.getByTestId("msg-send").click();
    await expect(p.getByTestId("msg-problem")).toContainText("already has this class.");
    expect(sql(`select count(*) from public.batch_extra_session where batch_id = '${batchId}' and session_date = '${plus3}'`)).toBe("1");

    // Another host: Today, Mark attendance for this batch, the table itself.
    const oh = otherHost.page;
    const ohRead = recordBodies(oh);
    await oh.goto("/host/today");
    await expect(oh.getByTestId("today-date")).toBeVisible();
    await settled(oh);
    // Mark attendance for this batch (fetched with their sign-in, redirects not followed): no batch in the answer.
    const ohSheet = await oh.request.get(`/host/attendance/${batchId}/${TODAY}`, { maxRedirects: 0 });
    expect((await ohSheet.text()).includes(batchName), "another host got the batch on Mark attendance").toBe(false);
    for (const { url, body } of await ohRead()) expect(body.includes(batchName), `another host got the batch in ${url}`).toBe(false);
    const ohRows = await rpc("my_extra_classes", {}, await accessToken(otherHost));
    expect(ohRows.body).toEqual([]);

    // Another parent: Aarav's class page is not found; My activities shows only their own class.
    const o = other.page;
    const oRead = recordBodies(o);
    const oPage = await o.request.get(`/activities/${eAarav}`, { maxRedirects: 0 });
    expect((await oPage.text()).includes(batchName), "another parent got the batch on the class page").toBe(false);
    await o.goto("/activities");
    await expect(o.getByTestId("my-class")).toHaveCount(1);
    await expect(o.getByTestId("my-class-extra")).toHaveCount(0);
    for (const { url, body } of await oRead()) expect(body.includes(batchName), `another parent got the batch in ${url}`).toBe(false);
    const env = localEnv();
    const direct = await fetch(`${env.SUPABASE_URL}/rest/v1/batch_extra_session?select=*`, {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY!, Authorization: `Bearer ${await accessToken(other)}` },
    });
    expect(await direct.json()).toEqual([]);

    // Logged-out: the public page says nothing about extra classes; the table is closed.
    const guest = await browser.newContext();
    const g = await guest.newPage();
    const gRead = recordBodies(g);
    await g.goto(`/p/${pageCode}`);
    await settled(g);
    for (const { url, body } of await gRead()) {
      // The text catalogue holds "Extra class · {date}" templates; a filled-in line would mean data reached a guest.
      expect(/Extra class · [^{]/.test(body), `the public page shows an extra class (${url})`).toBe(false);
      expect(body.includes("batch_extra_session"), url).toBe(false);
    }
    const anon = await fetch(`${env.SUPABASE_URL}/rest/v1/batch_extra_session?select=*`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY! } });
    expect(anon.ok).toBe(false);
    await guest.close();
  });

  test("S10b-7 · v1 roster functions refused for a signed-in user (direct call); “Yes, that's us” still works with the consent box", async () => {
    const token = await accessToken(other);
    const v1a = await rpc("roster_invite_accept", { p_token: "x".repeat(32) }, token);
    expect(v1a.status).toBeGreaterThanOrEqual(400);
    expect((v1a.body as { code?: string }).code).toBe("42501");
    const ira = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
                          values ('${businessId}', '${digits(other.mobile)}', 'Sunita', 'Ira', '5-7') returning id`));
    sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batchId}', '${ira}', '${TODAY}')`);
    const v1m = await rpc("roster_match_answer", { p_student: ira, p_yes: true }, token);
    expect((v1m.body as { code?: string }).code).toBe("42501");
    expect(sql(`select coalesce(parent_profile_id::text, 'none') from public.student where id = '${ira}'`)).toBe("none");
    // v2 without the box: no link.
    expect((await rpc("roster_invite_accept_v2", { p_token: "x".repeat(32), p_version: null, p_locale: "en" }, token)).body).toBe("consent");
    // The card on My activities, with the consent box.
    const p = other.page;
    await p.goto("/activities");
    const card = p.getByTestId("match-card");
    await expect(card).toHaveCount(1);
    await settled(p);
    await card.getByTestId("match-consent-box").check();
    await card.getByTestId("match-yes").click();
    await expect(p.getByTestId("match-card")).toHaveCount(0);
    expect(sql(`select parent_profile_id::text from public.student where id = '${ira}'`)).toBe(other.id);
  });

  test("S10b-8 · Hindi + Bigger text at 320 px: Today, the extra-class page, Message step 2, Mark attendance, the parent's lines", async ({ baseURL }) => {
    test.setTimeout(120_000);
    for (const who of [host, parent]) {
      await who.context.addCookies([
        { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
        { name: "aangan_text", value: "large", url: baseURL! },
      ]);
      sql(`update public.profile set locale = 'hi', text_size = 'large' where id = '${who.id}'`);
    }
    const h = host.page;
    await h.setViewportSize({ width: 320, height: 640 });
    // Today with no class today (the extra classes moved off today for this check).
    sql(`update public.batch set active = false, archived_at = now() where id = '${dropId}'`);
    sql(`delete from public.attendance where batch_id = '${batchId}' and session_date = '${TODAY}'`);
    sql(`delete from public.batch_extra_session where batch_id = '${batchId}' and session_date = '${TODAY}'`);
    await h.goto("/host/today");
    await expect(h.getByTestId("lead-extra")).toHaveText("आज एक्स्ट्रा क्लास");
    await expect(h.getByTestId("every-week")).toBeVisible();
    expect(await noHorizontalOverflow(h)).toBe(true);
    await h.goto("/host/today/extra");
    await expect(h.getByTestId("extra-form")).toBeVisible();
    expect(await noHorizontalOverflow(h)).toBe(true);
    await expect(h.getByTestId("day-chip").nth(1)).toBeVisible();
    await pickDay(h, TODAY);
    await expect(h.getByTestId("msg-ready")).toContainText("एक्स्ट्रा क्लास");
    await tellParents(h);
    await expect(h.getByTestId("msg-body")).toContainText("एक्स्ट्रा क्लास");
    expect(await noHorizontalOverflow(h)).toBe(true);
    await h.goto(`/host/attendance/${batchId}/${TODAY}`);
    await expect(h.getByTestId("att-extra")).toHaveText("एक्स्ट्रा क्लास");
    expect(await noHorizontalOverflow(h)).toBe(true);
    const pp = parent.page;
    await pp.setViewportSize({ width: 320, height: 640 });
    await pp.goto(`/activities/${eAarav}`);
    await expect(pp.getByText(/एक्स्ट्रा क्लास ·/).first()).toBeVisible();
    expect(await noHorizontalOverflow(pp)).toBe(true);
    await pp.goto("/activities");
    await expect(pp.getByTestId("my-class-extra").first()).toContainText("एक्स्ट्रा क्लास");
    expect(await noHorizontalOverflow(pp)).toBe(true);
  });
});
