import ExcelJS from "exceljs";
import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, localEnv } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectFits, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S-IA build · host More (/host/more) and More tools (/host/more/tools) — against the LOCAL Supabase.
 *  1. More tab → 3 groups in a fixed order (R2a); a basic class host sees 12 rows, the private ones behind one of them.
 *  2. More tools: today's 3 switches, same behaviour (Discounts on → the discount part shows; off → gone).
 *  3. Today's "Want more tools?" card opens Extra tools; the numbers, ratings and poster are on My page.
 *  4. Profile has no host rows; account + privacy rows are the same on Profile and More.
 *  5. @critical: host_tool — logged-out and another host get nothing; Download my data lists the switches.
 *  6. 320 px in English, Hindi and Bigger text: nothing sideways (screenshots in docs/plans/s-ia-shots via ui-audit).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const env = localEnv();
const RUN = tag();
let host: Person; // a basic class host, in host view
let other: Person; // another host
let pageId = "";
let batchId = "";

/** Runs a query as a signed-in person (RLS + function checks apply); returns the last line or the error text. */
function as(uid: string, query: string): string {
  try {
    return sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${query}`).split("\n").at(-1)!;
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}

function livePage(owner: string, name: string): string {
  return uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at, status, published_at)
         values ('${owner}', 'class', 'chess', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{everyone}',
                 'Twelve years of teaching at home in Tulip Violet.', 'Mon to Fri, 5 to 6 PM',
                 '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now(), 'live', now()) returning id`),
  );
}

/** The data-more-row ids on screen, top to bottom (one per tappable row). */
async function rows(p: Page): Promise<string[]> {
  await expect(p.getByTestId("host-more")).toBeVisible();
  await expect(p.locator("main [data-more-row]").last()).toBeVisible(); // the whole screen has streamed in
  return p.locator("main [data-more-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-more-row")!));
}

test.describe("S-IA build · host More", () => {
  test("setup: a basic class host (all tools Off) and another host", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await fastSignIn(browser, baseURL!, "Rekha", "Nair", true);
    other = await fastSignIn(browser, baseURL!, "Sunita", "Bhat", true);
    for (const who of [host, other]) {
      sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', flat_status = 'verified', flat_no = 'B2-102',
             tower_id = (select id from public.tower where code = 'B2') where id = '${who.id}'`);
    }
    pageId = livePage(host.id, `Rekha chess ${RUN}`);
    livePage(other.id, `Sunita chess ${RUN}`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${pageId}', 'Juniors', '{1,3}', '17:00', '18:00', '8-10', 10, 1200, 'monthly') returning id`),
    );
    const student = uuid(sql(`insert into public.student (business_id, parent_phone, child_first_name, age_band) values ('${pageId}', '9990013401', 'Ira', '8-10') returning id`));
    sql(`insert into public.enrollment (batch_id, student_id, status, joined_on) values ('${batchId}', '${student}', 'active', current_date)`);
  });

  test("1 · More tab → 3 groups, 12 rows for a basic host, Sign out last; Privacy & data opens in place", async () => {
    const p = host.page;
    await p.goto("/host/today");
    await p.getByTestId("host-tab-more").click();
    await p.waitForURL((u) => u.pathname === "/host/more");
    await expect(p.getByTestId("host-tab-more")).toHaveAttribute("aria-current", "page");
    await expect(p.getByTestId("host-more")).toBeVisible();
    await expect(p.locator("main h2")).toHaveText(["You", "Help and your data"]);
    // R2a (PLAN.md §11): 12 rows, was 18. The page, its numbers and its ratings are on My page, the other view is the
    // pill on top. The four private rows and the legal pages stand behind "Privacy & data".
    const inside = ["data", "consents", "delete", "legal"];
    const all = await rows(p);
    expect(all).toEqual([
      "tools", "tips", "clubhouse", "add-page", "edit-profile", "tower", "settings", "bigger-text",
      "need-help", "help", "privacy", ...inside, "sign-out",
    ]);
    expect(all.length - inside.length).toBe(12);
    await expect(p.getByTestId("more-tools")).toContainText("Waitlist, poster and more");
    await expect(p.getByTestId("mode-pill")).toHaveAttribute("data-to", "resident");
    for (const id of inside) await expect(p.locator(`[data-more-row="${id}"]`), id).toBeHidden();
    await p.getByTestId("privacy-door").locator("summary").click();
    for (const id of inside) await expect(p.locator(`[data-more-row="${id}"]`), id).toBeVisible();
  });

  test("2 · More tools: 4 switches; Discounts on → the student sheet's discount part shows; off → gone", { tag: "@critical" }, async () => {
    const p = host.page;
    await p.goto("/host/more");
    await p.getByTestId("more-tools").click();
    await p.waitForURL("**/host/more/tools");
    const card = p.getByTestId("advanced-card");
    for (const k of ["scheduling", "discounts", "fee_types", "poster"]) await expect(card.getByTestId(`advanced-${k}`)).toHaveAttribute("data-on", "false");
    // S13c: + Scheduling; the other new groups stay hidden until they ship. S13b: Levels & badges is left out of this count
    // because s13b-levels.spec.ts may have the app-wide admin switch On at the same moment; it checks "4 while Off" itself.
    // S13b run 2: Families list & campaigns too (s13b-families.spec.ts). S13d1: Events too (s13d1-events.spec.ts).
    await expect(card.locator('li:not([data-testid="advanced-levels_badges"]):not([data-testid="advanced-families_campaigns"]):not([data-testid="advanced-events"])').getByRole("switch")).toHaveCount(4);
    const sw = card.getByTestId("advanced-discounts").getByRole("switch");
    await expect(sw).toBeEnabled();
    await sw.click();
    await expect.poll(() => sql(`select enabled::text from public.profile_feature where profile_id = '${host.id}' and feature = 'discounts'`)).toBe("true");
    await p.goto(`/host/batches/${batchId}`);
    await p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Ira" }).click();
    await p.getByTestId("card-edit").click();
    await expect(p.getByTestId("discount-part")).toBeVisible();
    await p.goto("/host/more");
    await expect(p.getByTestId("more-tools")).toContainText("1 on");
    await p.goto("/host/more/tools");
    await p.getByTestId("advanced-discounts").getByRole("switch").click();
    await expect.poll(() => sql(`select enabled::text from public.profile_feature where profile_id = '${host.id}' and feature = 'discounts'`)).toBe("false");
    await p.goto(`/host/batches/${batchId}`);
    await p.getByTestId("roster").getByTestId("student-row").filter({ hasText: "Ira" }).click();
    await p.getByTestId("card-edit").click();
    await expect(p.getByTestId("save-student")).toBeVisible();
    await expect(p.getByTestId("discount-part")).toHaveCount(0);
    // Back from More tools → More.
    await p.goto("/host/more/tools");
    await p.getByTestId("back").click();
    await p.waitForURL((u) => u.pathname === "/host/more");
  });

  test("3 · Today's “Want more tools?” card opens Extra tools; My page has the month, the ratings and the settings", async () => {
    const p = host.page;
    // The nudge needs a class page 28+ days old and attendance on 8+ days (S10d): make it due.
    sql(`update public.business set created_at = now() - interval '40 days' where id = '${pageId}'`);
    const enr = sql(`select e.id || ',' || e.student_id from public.enrollment e where e.batch_id = '${batchId}'`).split(",");
    for (let i = 1; i <= 8; i++) {
      sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
           values ('${batchId}', '${enr[0]}', '${enr[1]}', current_date - ${i}, 'present') on conflict do nothing`);
    }
    await p.goto("/host/today");
    await p.getByTestId("advanced-nudge-open").click();
    await p.waitForURL("**/host/more/tools");
    await p.goto("/host");
    // Eight days marked for one child: the numbers of This month, from the database.
    await expect(p.getByTestId("month-students")).toHaveText("1");
    await expect(p.getByTestId("ratings-card")).toBeVisible();
    await expect(p.getByTestId("edit-upi")).toBeVisible();
    await expect(p.getByTestId("poster-link")).toHaveCount(0); // Poster Off → no row
    await p.getByTestId("insights-card").click();
    await p.waitForURL("**/host/insights");
  });

  test("4 · Profile: no host rows; the account and privacy rows are the same as on More", async () => {
    const p = host.page;
    await p.goto("/profile");
    await p.getByTestId("privacy-door").locator("summary").click(); // R3b: opens in place, as on More
    await expect(p.getByTestId("privacy-group")).toBeVisible();
    for (const id of ["page-card", "my-page-row", "more-insights", "more-tips", "advanced-card", "more-helpers"]) await expect(p.getByTestId(id), id).toHaveCount(0);
    const onProfile = await p.getByTestId("privacy-group").locator("a").allTextContents();
    await p.goto("/host/more");
    expect(await p.getByTestId("privacy-group").locator("a").allTextContents()).toEqual(onProfile);
  });

  test("5 · host_tool: logged-out and another host get nothing; Download my data lists the switches", { tag: "@critical" }, async () => {
    // A switch of the new kind, saved the only way there is (the database function, own row).
    as(host.id, `select public.host_tool_set('scheduling', true)`);
    expect(sql(`select enabled::text from public.host_tool where profile_id = '${host.id}' and tool = 'scheduling'`)).toBe("true");
    // Logged out: the table answers nothing.
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/host_tool?select=*`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY! } });
    const body = await res.text();
    expect(res.ok ? JSON.parse(body) : [], body).toEqual([]);
    // Another host: none of her rows, and no way to write them.
    expect(as(other.id, `select count(*) from public.host_tool where profile_id = '${host.id}'`)).toBe("0");
    expect(as(other.id, `update public.host_tool set enabled = false where profile_id = '${host.id}'`)).toMatch(/permission denied/);
    // Download my data: a "Tool switches" sheet with her own switches (old + new kind).
    const p = host.page;
    await p.goto("/profile/data");
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("data-download").click()]);
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(await download.path());
    const ws = book.getWorksheet("Tool switches");
    expect(ws, "Tool switches sheet").toBeTruthy();
    const text: string[] = [];
    ws!.eachRow((r) => text.push((r.values as unknown[]).map((v) => String(v ?? "")).join(" | ")));
    expect(text.join("\n")).toContain("Scheduling");
    expect(text.join("\n")).toContain("Discounts");
  });

  test("6 · 320 px, Hindi and Bigger text: More and More tools fit, nothing sideways", async ({ browser, baseURL }, info) => {
    for (const o of [
      { locale: "en" as const, large: false },
      { locale: "hi" as const, large: false },
      { locale: "en" as const, large: true },
      { locale: "hi" as const, large: true },
    ]) {
      const s = await sameUser(browser, baseURL!, host, { width: 320, height: 640, ...o });
      for (const [url, ready] of [
        ["/host/more", "host-more"],
        ["/host/more/tools", "advanced-card"],
      ] as const) {
        await s.page.goto(url);
        await expect(s.page.getByTestId(ready)).toBeVisible();
        await expectFits(s.page, info, `S-IA ${o.locale}${o.large ? " large" : ""} 320 ${url}`);
      }
      await s.context.close();
    }
  });
});
