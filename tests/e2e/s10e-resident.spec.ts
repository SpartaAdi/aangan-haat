import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile } from "./helpers";
import { notNearIstMidnight } from "./phone-helpers";

/**
 * S10e · Resident pass — against the LOCAL Supabase.
 * Part A: "Absent today" on the My activities card (2 taps from Home), Undo on the card, never on a cancelled day;
 * "WhatsApp {host}" on the class page. The server's own refusal of a cancelled day is pgTAP s8b_messages_cancel.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const istNow = () => new Date(Date.now() + 330 * 60_000);
const TODAY = istNow().toISOString().slice(0, 10);
const hm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
const nowMin = () => istNow().getUTCHours() * 60 + istNow().getUTCMinutes();

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
let parent: Person;
let code = "";
const ids = { kathak: "", tabla: "", eKathak: "", eTabla: "" };

async function person(browser: Browser, baseURL: string, first: string, last: string, asHost: boolean): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto(asHost ? "/signin/phone?as=host" : "/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, last);
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  return { context, page, mobile, id };
}

const card = (p: Page, batch: string) => p.getByTestId("my-class").filter({ hasText: batch });

test.describe("S10e · Absent today on the card", { tag: "@critical" }, () => {
  test("setup: two classes running now, Tabla cancelled today; a parent with Aarav in both", async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await notNearIstMidnight(20);
    host = await person(browser, baseURL!, "Priya", "Sharma", true);
    parent = await person(browser, baseURL!, "Neha", "Gupta", false);
    const biz = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', 'Priya''s Studio ${RUN}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week of the year.', 'Every day') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${biz}'`);
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${biz}'`);
    const m = Math.max(nowMin() - 10, 0);
    const end = hm(Math.min(m + 90, 23 * 60 + 59));
    const batch = (name: string) =>
      uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values ('${biz}', '${name}', '{1,2,3,4,5,6,7}', '${hm(m)}', '${end}', '5-7', 5, 1500, 'monthly') returning id`));
    ids.kathak = batch(`Kathak ${RUN}`);
    ids.tabla = batch(`Tabla ${RUN}`);
    const student = uuid(
      sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${biz}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed') returning id`),
    );
    const enrol = (b: string) => uuid(sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${b}', '${student}', '${TODAY}'::date - 30) returning id`));
    ids.eKathak = enrol(ids.kathak);
    ids.eTabla = enrol(ids.tabla);
    sql(`insert into public.batch_cancel (batch_id, session_date, created_by) values ('${ids.tabla}', '${TODAY}', '${host.id}')`);
  });

  test("S10e-1 · My activities: Absent today on today's card (not on the cancelled one) → sent + Undo on the card → Undo", async () => {
    const p = parent.page;
    await p.goto("/");
    await p.getByRole("link", { name: /My activities/ }).click();
    await p.waitForURL("**/activities");
    await settled(p);
    await expect(card(p, `Tabla ${RUN}`).getByTestId("card-absent")).toHaveCount(0);
    const k = card(p, `Kathak ${RUN}`);
    await k.getByTestId("card-absent").click(); // tap 2 from Home
    await expect(k.getByTestId("card-absent-sent")).toContainText("Absent today · sent to Priya");
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${ids.eKathak}' and kind = 'absent' and date_from = '${TODAY}' and cancelled_at is null`)).toBe("1");
    // A reload keeps the sent state (read from the database, not the tap).
    await p.reload();
    await settled(p);
    await k.getByTestId("card-absent-undo").click();
    await expect(k.getByTestId("card-absent")).toBeVisible();
    expect(sql(`select count(*) from public.attendance_notice where enrollment_id = '${ids.eKathak}' and kind = 'absent' and date_from = '${TODAY}' and cancelled_at is null`)).toBe("0");
  });

  test("S10e-2 · class page: WhatsApp Priya under the notice buttons", async () => {
    const p = parent.page;
    await p.goto(`/activities/${ids.eKathak}`);
    await settled(p);
    await expect(p.getByTestId("whatsapp-host")).toContainText("WhatsApp Priya");
    // The number is fetched on tap, never in the page.
    expect(await p.content()).not.toContain(digits(host.mobile).slice(-10));
  });
});
