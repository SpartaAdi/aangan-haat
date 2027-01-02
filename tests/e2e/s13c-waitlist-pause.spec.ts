import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, crossedMidnightCheck, digits, expectFits, istToday, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { extraOn, extraTool, newVisit, staysAway } from "./extra-tools";

test.afterEach(crossedMidnightCheck);

/**
 * S13c · Scheduling, run 2: the waitlist, pausing a monthly fee, and the two offers (docs/PHONE-TESTS.md 109 … 111),
 * against the LOCAL Supabase. The database rules (who sees what, every sum, clean-up, take-back) are in pgTAP
 * s13c_waitlist_pause; this file is what the host and the parents see and tap.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const MONTH = TODAY.slice(0, 7);
const DAYS = new Date(Date.UTC(Number(MONTH.slice(0, 4)), Number(MONTH.slice(5, 7)), 0)).getUTCDate();
const batchName = `Kathak ${RUN}`;
/** A class every day, ₹2,000 a month, nine days paused. */
const PAUSED = `₹${Math.round((2000 * (DAYS - 9)) / DAYS).toLocaleString("en-IN")}`;

/**
 * The names of the app's own code files in this build ("webpack-c651111599e1507b.js"). Each holds 16 random digits and
 * letters, and in CI run 413 (26 Dec 2026) those held Neha's flat number by chance.
 * F3: a file that loads on a tap has 8 of them since 2 Jan 2027 ("mark.d94e3c19.js"); still only exact names of files
 * that stand in this build are taken out.
 */
const codeFiles = () =>
  ["chunks", "css"].flatMap((dir) =>
    readdirSync(path.join(process.cwd(), ".next/static", dir), { recursive: true, encoding: "utf8" })
      .map((f) => path.basename(f))
      .filter((f) => /[-.]?(?:[0-9a-f]{8}){1,2}\.(js|css)$/.test(f)),
  );
/** A page's source without those exact names. Everything else stays: text, links, and the data inside its scripts. */
const withoutCodeFiles = (source: string, names = codeFiles()) => names.reduce((s, name) => s.replaceAll(name, "[code file]"), source);
/**
 * Record ids are random: "1507" can stand in one by chance. Only a complete id goes (8-4-4-4-12), as in r3a-trial.spec.ts,
 * and nothing else (Aditya, 28 Dec 2026; this one test only). "S13c-13 proof" shows what is still found.
 */
const withoutRecordIds = (source: string) => source.replace(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/g, "[id]");
/** Neha's flat is A3-1507: the number may stand nowhere in what the host's phone gets. */
const expectNoFlat = (source: string) => expect(withoutRecordIds(withoutCodeFiles(source))).not.toContain("1507");

let host: Person;
let neha: Person;
let kavita: Person;
let businessId = "";
let batchId = "";
let code = "";
let eKabir = "";
let entry = "";

test.describe("S13c · Waitlist and pause", () => {
  test("setup: a live class with one seat, taken", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    await notNearIstMidnight(20);
    host = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    kavita = await fastSignIn(browser, baseURL!, "Kavita", "Rao");
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
    sql(`update public.profile set tower_id = (select id from public.tower where code = 'A3'), flat_no = 'A3-1507', flat_status = 'verified' where id = '${neha.id}'`);
    businessId = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
                           values ('${host.id}', 'class', 'dance', ${q(`Meena's Kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every day.',
                                   'Every day · evening') returning id`));
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    batchId = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                        values ('${businessId}', ${q(batchName)}, '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 1, 2000, 'monthly') returning id`));
    const s = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
                        values ('${businessId}', '${digits(kavita.mobile)}', 'Kavita', 'Kabir', '5-7', '${kavita.id}', 'parent_confirmed') returning id`));
    eKabir = uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${batchId}', '${s}', '${addDays(TODAY, -70)}') returning id`));
  });

  test("S13c-11 · Waitlist Off: no waitlist for parents; the host gets one offer. Not now hides it; Turn on opens the waitlist", { tag: "@critical" }, async () => {
    await neha.page.goto(`/p/${code}`);
    await expect(neha.page.getByTestId("public-seats")).toHaveText("Full");
    await expect(neha.page.getByTestId("join-waitlist")).toHaveCount(0);
    await neha.page.goto(`/waitlist/${batchId}`);
    await expect(neha.page.getByTestId("waitlist-closed")).toBeVisible();
    await expect(neha.page.getByTestId("waitlist-form")).toHaveCount(0);

    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await expect(p.getByTestId("waitlist-link")).toHaveCount(0);
    await expect(p.getByTestId("offer-waitlist")).toContainText(`${batchName} is full. Keep a waitlist?`);
    expect(sql(`select count(*) from public.host_offer where profile_id = '${host.id}'`)).toBe("0"); // looking writes nothing
    await p.getByTestId("offer-not-now").click();
    await expect(p.getByTestId("offer-waitlist")).toHaveCount(0);
    await expect.poll(() => sql(`select offer || ':' || target from public.host_offer where profile_id = '${host.id}'`)).toBe(`waitlist:${batchId}`);
    // R4b: the tool itself rests too, 15 days, wherever it would be offered.
    await expect.poll(() => sql(`select quiet_until > now() + interval '14 days' from public.host_extra where profile_id = '${host.id}' and tool = 'waitlist'`)).toBe("t");
    await p.goto(`/host/batches/${batchId}`);
    await expect(p.getByTestId("batch-actions")).toBeVisible();
    await staysAway(p.getByTestId("offer-waitlist"));
    sql(`delete from public.host_offer where profile_id = '${host.id}'; delete from public.host_extra where profile_id = '${host.id}'`);
    await p.goto(`/host/batches/${batchId}`);
    await p.getByTestId("offer-turn-on").click();
    await p.waitForURL((u) => u.pathname === `/host/batches/${batchId}/waitlist`);
    await expect(p.getByTestId("wait-empty")).toBeVisible();
    expect(sql(`select string_agg(tool || ':' || enabled, ',') from public.host_tool where profile_id = '${host.id}'`)).toBe("scheduling:true");
    // R4b: this tool only. The other two that shared the old switch stay Off.
    expect([extraOn(host.id, "waitlist"), extraOn(host.id, "second_class"), extraOn(host.id, "pause_fee")]).toEqual(["true", "", ""]);
  });

  test("S13c-12 · a parent joins: the consent box is needed and names the child; no place in line or count is shown", { tag: "@critical" }, async () => {
    const p = neha.page;
    await p.goto(`/p/${code}`);
    await p.getByTestId("join-waitlist").click();
    await p.waitForURL((u) => u.pathname === `/waitlist/${batchId}`);
    await untilLive(p.getByTestId("waitlist-join"));
    await p.getByTestId("waitlist-child").fill("Aarav");
    await expect(p.getByTestId("waitlist-consent")).toContainText("I'm Aarav's parent or guardian.");
    await expect(p.getByTestId("waitlist-consent")).toContainText("Meena sees my mobile number only when they offer us a seat.");
    await p.getByTestId("waitlist-join").click();
    await expect(p.getByTestId("waitlist-problem")).toHaveAttribute("data-problem", "consent");
    expect(sql(`select count(*) from public.waitlist_entry where batch_id = '${batchId}'`)).toBe("0");
    await expect(p.getByTestId("waitlist-child")).toHaveValue("Aarav");
    await p.getByTestId("waitlist-consent-box").check();
    await p.getByTestId("waitlist-join").click();
    await expect(p.getByTestId("waitlist-done")).toBeVisible();
    entry = uuid(sql(`select id from public.waitlist_entry where batch_id = '${batchId}' and profile_id = '${neha.id}'`));
    expect(sql(`select text_version from public.consent where profile_id = '${neha.id}' and purpose = 'child_data'`)).toBe("child-2");
    await p.goto("/activities");
    await expect(p.getByTestId("my-wait")).toContainText(`On the waitlist · ${batchName}`);
    await expect(p.getByTestId("my-wait")).toContainText("For Aarav");
    await expect(p.getByTestId("my-wait")).not.toContainText(/#\d|\d+(st|nd|rd|th)|\d+ (people|waiting|ahead)/i);
  });

  test("S13c-13 proof · a real flat number in the host's page still turns the check red: in the text, in the data inside the scripts, and beside a code file", { tag: "@critical" }, async () => {
    const p = host.page;
    const url = `/host/batches/${batchId}/waitlist`;
    try {
      // A real "1507", sent by the server where the host reads the parent's name. (The whole flat, "A3-1507", can't be
      // put there: the database refuses a flat number in a name.)
      sql(`update public.profile set full_name = 'Neha1507 Gupta' where id = '${neha.id}'`);
      await p.goto(url);
      await expect(p.getByTestId("wait-row")).toContainText("Neha1507");
      const leak = await (await p.request.get(p.url())).text();
      const scripts = (leak.match(/<script\b[^>]*>[\s\S]*?<\/script>/g) ?? []).join("\n");
      const text = leak.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
      expect(() => expectNoFlat(leak), "the whole page").toThrow("1507");
      expect(() => expectNoFlat(text), "only what stands on the screen").toThrow("1507");
      expect(() => expectNoFlat(scripts), "only the data inside the scripts").toThrow("1507");
      const live = await p.content();
      expect(() => expectNoFlat(live), "the page as it stands in the browser").toThrow("1507");
    } finally {
      sql(`update public.profile set full_name = 'Neha Gupta' where id = '${neha.id}'`);
    }
    // The names left out are this page's real files, and only those: the same number anywhere else is still found.
    const clean = await (await p.request.get(url)).text();
    expect(codeFiles().filter((name) => clean.includes(name)).length).toBeGreaterThan(5);
    const chance = "webpack-c651111599e1507b.js"; // the name from CI run 413
    const tag = `<script src="/_next/static/chunks/${chance}"></script>`;
    expect(withoutCodeFiles(tag, [chance])).not.toContain("1507");
    for (const found of [`${tag}A3-1507`, `${tag}<script>self.__next_f.push([1,"A3-1507"])</script>`, `<a href="/static/chunks/A3-1507.js">`, `<script src="/_next/static/chunks/other-c651111599e1507b.js">`])
      expect(withoutCodeFiles(found, [chance]), found).toContain("1507");
    // A record id that holds the number by chance is not a flat; the number beside it, alone, or in the page's data is.
    const id = "3f1507ab-1507-4c1e-9d15-0715071507ab";
    expectNoFlat(`<li data-batch="${id}">Juniors</li><script>self.__next_f.push([1,"{\\"id\\":\\"${id}\\"}"])</script>`);
    for (const found of [`<li data-batch="${id}">${id}A3-1507</li>`, `<li data-batch="${id}">1507</li>`, `<script>self.__next_f.push([1,"{\\"id\\":\\"${id}\\",\\"flat\\":\\"1507\\"}"])</script>`])
      expect(() => expectNoFlat(found), found).toThrow("1507");
  });

  test("S13c-13 · the host sees first names and the age group, never the flat; the number only after Offer seat; Enrol asks when full", { tag: "@critical" }, async () => {
    const p = host.page;
    const number = digits(neha.mobile).slice(-10);
    await p.goto(`/host/batches/${batchId}`);
    await expect(p.getByTestId("waitlist-link")).toContainText("Waitlist (1)");
    await p.getByTestId("waitlist-link").click();
    await p.waitForURL((u) => u.pathname.endsWith("/waitlist"));
    const row = p.getByTestId("wait-row");
    await expect(row).toContainText("Aarav");
    await expect(row).toContainText("Neha");
    await expect(row).not.toContainText("Gupta");
    await expect(p.getByTestId("wait-enrol")).toHaveCount(0);
    const before = await (await p.request.get(p.url())).text();
    expect(before).not.toContain(number);
    expectNoFlat(before);
    await p.getByTestId("wait-offer").click();
    await expect(p.getByTestId("wait-phone")).toBeVisible();
    expect(digits(await p.getByTestId("wait-phone").innerText())).toContain(number);
    await expect(p.getByTestId("wait-message")).toContainText(`A seat is open for Aarav in ${batchName}.`);
    await expect(p.getByTestId("wait-share-wa")).toHaveAttribute("href", new RegExp(`wa\\.me/91${number}\\?text=`));
    expectNoFlat(await p.content());
    await neha.page.goto("/activities");
    await expect(neha.page.getByTestId("my-wait")).toContainText("Meena offered you a seat on");

    await p.getByTestId("wait-enrol").click();
    await expect(p.getByTestId("wait-over")).toContainText("This makes 2 for 1 seats. Add anyway?");
    expect(sql(`select status from public.waitlist_entry where id = '${entry}'`)).toBe("offered");
    await p.getByTestId("wait-enrol-anyway").click();
    await expect(p.getByTestId("wait-done")).toBeVisible();
    expect(sql(`select status || ':' || coalesce(child_first_name, 'wiped') from public.waitlist_entry where id = '${entry}'`)).toBe("joined:wiped");
    expect(sql(`select count(*) from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batchId}' and s.child_first_name = 'Aarav' and s.parent_profile_id = '${neha.id}'`)).toBe("1");
    await neha.page.goto("/activities");
    await expect(neha.page.getByTestId("my-wait")).toHaveCount(0);
    await expect(neha.page.getByTestId("consent-cards")).toHaveCount(0); // child-2 already covers joining
  });

  test("S13c-14 · taking back the choice and Leave both close the entry and delete the name", { tag: "@critical" }, async () => {
    const p = kavita.page;
    const join = async (child: string) => {
      await p.goto(`/waitlist/${batchId}`);
      await untilLive(p.getByTestId("waitlist-join"));
      await p.getByTestId("waitlist-child").fill(child);
      await p.getByTestId("waitlist-consent-box").check();
      await p.getByTestId("waitlist-join").click();
      await expect(p.getByTestId("waitlist-done")).toBeVisible();
    };
    const left = () => sql(`select string_agg(status || ':' || coalesce(child_first_name, 'wiped'), ',' order by created_at) from public.waitlist_entry where batch_id = '${batchId}' and profile_id = '${kavita.id}'`);
    await join("Ira");
    await p.goto("/profile/consents");
    const mine = p.getByTestId("consent-child").filter({ hasText: "Ira" });
    await expect(mine).toContainText("Waitlist");
    await mine.locator("summary").click();
    await mine.getByRole("button", { name: "Yes, take back" }).click();
    await expect.poll(left).toBe("left:wiped");
    await join("Ira");
    await p.goto("/activities");
    await p.getByTestId("waitlist-leave").locator("summary").click();
    await p.getByTestId("waitlist-leave").getByRole("button", { name: "Leave", exact: true }).click();
    await expect(p.getByTestId("my-wait")).toHaveCount(0);
    expect(left()).toBe("left:wiped,left:wiped");
    // Kept for the layout test below: one family still waiting.
    await join("Ira");
  });

  test("S13c-15 · Pause for some days: the sum shows first; Fees and the parent show the same lower fee and the dates", { tag: "@critical" }, async () => {
    extraTool(host.id, "pause_fee", true); // R4b: a tool of its own (before, "Scheduling" stood for all three)
    const p = host.page;
    await p.goto("/host/fees");
    const row = p.getByTestId("fee-row").filter({ hasText: "Kabir" });
    await untilLive(row.getByTestId("fee-open"));
    await row.getByTestId("fee-open").click();
    await expect(p.getByTestId("fee-pause")).toHaveText("Pause for some days");
    await p.getByTestId("fee-pause").click();
    await p.waitForURL((u) => u.pathname === "/host/fees/pause");
    await expect(p.getByTestId("pause-sum")).toHaveCount(0);
    await p.getByTestId("pause-from").fill(`${MONTH}-08`);
    await p.getByTestId("pause-to").fill(`${MONTH}-16`);
    await p.getByTestId("pause-show").click();
    await expect(p.getByTestId("pause-sum")).toContainText(`${DAYS - 9} of ${DAYS} classes`);
    await expect(p.getByTestId("pause-amount")).toHaveText(PAUSED);
    expect(sql(`select count(*) from public.fee_pause where enrollment_id = '${eKabir}'`)).toBe("0"); // nothing saved yet
    await p.getByTestId("pause-save").click();
    await p.waitForURL((u) => u.pathname === "/host/fees");
    await expect(p.getByTestId("fee-row").filter({ hasText: "Kabir" })).toContainText(PAUSED);
    await expect(p.getByTestId("fee-row").filter({ hasText: "Kabir" })).toContainText(/Paused 8–16 /);

    const k = kavita.page;
    await k.goto(`/activities/${eKabir}`);
    const due = k.getByTestId("parent-due").first();
    await expect(due).toContainText(PAUSED);
    await expect(k.getByTestId("parent-due-line").first()).toContainText(/₹2,000 → .*Paused 8–16 /);
    // "I've paid" freezes the month.
    sql(`update public.due set parent_said_at = now() where enrollment_id = '${eKabir}' and period = '${MONTH}-01'`);
    await p.goto(`/host/fees/pause?e=${eKabir}&m=${MONTH}`);
    await expect(p.getByTestId("pause-problem")).toHaveAttribute("data-problem", "said");
    await expect(p.getByTestId("pause-save")).toHaveCount(0);
    await expect(p.getByTestId("pause-remove")).toHaveCount(0);
    sql(`update public.due set parent_said_at = null where enrollment_id = '${eKabir}' and period = '${MONTH}-01'`);
  });

  test("S13c-16 · a leave of 7+ days: one card above Fees, with the leave dates filled in; Not now is for good for that leave", async () => {
    extraTool(host.id, "pause_fee", true);
    sql(`delete from public.fee_pause where enrollment_id = '${eKabir}'`);
    const notice = uuid(sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to)
                             select '${businessId}', '${batchId}', e.id, e.student_id, 'leave', '${MONTH}-02', '${MONTH}-10' from public.enrollment e where e.id = '${eKabir}' returning id`));
    const p = host.page;
    await p.goto("/host/fees");
    await expect(p.getByTestId("offer-pause")).toContainText("Kabir is away 9 days. Pause the fee?");
    await p.getByTestId("offer-open").click();
    await p.waitForURL((u) => u.pathname === "/host/fees/pause");
    await expect(p.getByTestId("pause-from")).toHaveValue(`${MONTH}-02`);
    await expect(p.getByTestId("pause-to")).toHaveValue(`${MONTH}-10`);
    await expect(p.getByTestId("pause-from-leave")).toBeVisible();
    await expect(p.getByTestId("pause-amount")).toHaveText(PAUSED);
    await p.goto("/host/today");
    await staysAway(p.locator('[data-testid^="offer-"]'));
    await p.goto("/host/fees");
    await p.getByTestId("offer-not-now").click();
    await expect(p.getByTestId("offer-pause")).toHaveCount(0);
    await expect.poll(() => sql(`select offer || ':' || target from public.host_offer where profile_id = '${host.id}'`)).toBe(`pause:${notice}`);
  });

  test("S13c-17 · Trial requests: after Enrol is refused as full, the page offers a waitlist once that tool is off", async () => {
    extraTool(host.id, "waitlist", false);
    const p = host.page;
    await newVisit(p);
    sql(`insert into public.trial_request (batch_id, business_id, requester_id, child_first_name, age_band, child_key, slot_date, slot_start, slot_end, status, decided_at)
         values ('${batchId}', '${businessId}', '${kavita.id}', 'Ishaan', '5-7', 'k${RUN}', '${addDays(TODAY, -1)}', '17:00', '18:00', 'accepted', now())`);
    await p.goto("/host/trials");
    await staysAway(p.getByTestId("offer-waitlist"));
    const enrol = p.getByRole("button", { name: "Add to the class", exact: true });
    await untilLive(enrol);
    await enrol.click();
    await expect(p.getByText("Add anyway?")).toBeVisible();
    await expect(p.getByTestId("offer-waitlist")).toContainText(`${batchName} is full. Keep a waitlist?`);
    extraTool(host.id, "waitlist", true);
    await p.goto("/host/trials");
    await staysAway(p.getByTestId("offer-waitlist"));
  });

  test("S13c-18 · changed screens fit 320 px in Hindi with Bigger text", async ({ browser, baseURL }, info) => {
    test.setTimeout(120_000);
    const h = await sameUser(browser, baseURL!, host, { width: 320, locale: "hi", large: true });
    const n = await sameUser(browser, baseURL!, neha, { width: 320, locale: "hi", large: true });
    for (const [who, url] of [
      [h, `/host/batches/${batchId}`],
      [h, `/host/batches/${batchId}/waitlist`],
      [h, `/host/fees/pause?e=${eKabir}&m=${MONTH}&from=${MONTH}-08&to=${MONTH}-16`],
      [n, `/waitlist/${batchId}`],
      [n, `/p/${code}`],
      [n, "/activities"],
    ] as const) {
      await who.page.goto(url);
      await settled(who.page);
      expect(await noHorizontalOverflow(who.page), url).toBe(true);
      await expectFits(who.page, info, url);
    }
  });
});
