import { execFileSync } from "node:child_process";
import ExcelJS from "exceljs";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase, localEnv, nameAndConsent, noHorizontalOverflow, randomMobile, returning, settled, signInWithMobile } from "./helpers";
import { totp } from "./totp";
import { fastSignIn } from "./fast-signin";

/**
 * S12a · your data, your choice — against the LOCAL Supabase. @critical (privacy, consent, RLS):
 *  1. Profile → Privacy & data: the four rows, ≤ 3 taps each, nothing wider than the screen at 320 px.
 *  2. Download my data: one Excel file with my rows only (never user B's name or phone).
 *  3. Take back a child's details: the child goes from the parent's list; the host sees a count, never a name.
 *  4. Report this page: logged out → sign in first; child safety pauses at once; the host sees "paused while we check"
 *     (never who); the admin's Resume brings it back.
 *  5. Delete my account (host + parent): pages close at once; Keep my account cancels; after 7 days the nightly job
 *     deletes; no table keeps their id except the audit log; the same number signs up fresh.
 * Database rules, limits and retention: pgTAP s12a_privacy.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const env = localEnv();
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

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
async function newPerson(browser: Browser, baseURL: string, first: string, as: "host" | "resident" = "resident", mobile = randomMobile()): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  const who = await fastSignIn(browser, baseURL, first, "T", as === "host", { mobile });
  sql(`update public.profile set tower_id = (select id from public.tower where code = 'B2') where id = '${who.id}'`);
  return who;
}

/** The real sign-in screens (a host signing up with a number that was just deleted). */
async function uiPerson(browser: Browser, baseURL: string, first: string, mobile: string): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  await page.goto("/signin/phone?as=host");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, "T");
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  sql(`update public.profile set tower_id = (select id from public.tower where code = 'B2') where id = '${id}'`);
  return { context, page, mobile, id };
}

/** Every uuid column in public (and the auth tables a person owns) that still holds this id, except audit_log. */
function idLeftIn(id: string): string {
  return sql(`create function pg_temp.left_in(p uuid) returns text language plpgsql as $f$
    declare c record; n int; found text := '';
    begin
      for c in select table_schema s, table_name t, column_name col from information_schema.columns
                where table_schema = 'public' and data_type = 'uuid' and table_name <> 'audit_log'
                  and table_name in (select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE') loop
        execute format('select count(*) from %I.%I where %I = $1', c.s, c.t, c.col) into n using p;
        if n > 0 then found := found || c.t || '.' || c.col || ' '; end if;
      end loop;
      select count(*) into n from auth.users where id = p; if n > 0 then found := found || 'auth.users '; end if;
      return found;
    end $f$;
    select pg_temp.left_in('${uuid(id)}');`);
}

let host: Person;
let parent: Person;
let other: Person;
const PAGE = { name: `Hema's Kathak ${RUN}`, id: "", code: "", batch: "", student: "" };

test.describe("S12a · your data, your choice @critical", () => {
  test("setup: a host with a live class page and a parent's linked child; another resident", async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    host = await newPerson(browser, baseURL!, `Hema${RUN}`, "host");
    parent = await newPerson(browser, baseURL!, `Pooja${RUN}`);
    other = await newPerson(browser, baseURL!, `Zed${RUN}`);
    PAGE.id = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
           values ('${host.id}', 'class', 'dance', '${PAGE.name.replace(/'/g, "''")}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.', now(), 'live', now()) returning id`),
    );
    PAGE.code = sql(`select page_code from public.business where id = '${PAGE.id}'`);
    PAGE.batch = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${PAGE.id}', 'Juniors ${RUN}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    PAGE.student = uuid(
      sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${PAGE.id}', '${digits(parent.mobile)}', 'Pooja', 'Aarav${RUN}', '5-7', '${parent.id}', 'parent_confirmed') returning id`),
    );
    sql(`insert into public.enrollment (batch_id, student_id) values ('${PAGE.batch}', '${PAGE.student}')`);
    // Something of the other resident's that must never reach anyone else's file.
    sql(`update public.profile set full_name = 'Zed${RUN} Secret' where id = '${other.id}'`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
  });

  test("1 · Profile › Privacy & data (R3b: opens in place): every privacy row opens; fits 320 px", async () => {
    const p = parent.page;
    await p.setViewportSize({ width: 320, height: 760 });
    await p.goto("/profile");
    await settled(p);
    const group = p.getByTestId("privacy-group");
    for (const [row, path] of [["data-row", "/profile/data"], ["consents-row", "/profile/consents"], ["delete-row", "/profile/delete"], ["legal-profile-row", "/profile/legal"]] as const) {
      if (!(await group.isVisible())) await p.getByTestId("privacy-door").locator("summary").click();
      await expect(group.getByTestId(row)).toBeVisible();
      const box = await group.getByTestId(row).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      await group.getByTestId(row).click();
      await p.waitForURL(`**${path}`);
      expect(await noHorizontalOverflow(p)).toBe(true);
      await p.goBack();
      await p.waitForURL("**/profile");
      await settled(p);
    }
  });

  test("2 · Download my data: one Excel file, my rows only", async () => {
    const p = parent.page;
    await p.goto("/profile/data");
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("data-download").click()]);
    expect(download.suggestedFilename()).toMatch(/^aangan-my-data-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(await download.path());
    const all: string[] = [];
    book.eachSheet((ws) => ws.eachRow((r) => all.push((r.values as unknown[]).map((v) => String(v ?? "")).join(" | "))));
    const text = all.join("\n");
    expect(book.worksheets.length).toBeGreaterThan(2);
    expect(text).toContain(`Pooja${RUN}`);
    expect(text).toContain(`Aarav${RUN}`);
    expect(text).not.toContain(`Zed${RUN}`);
    expect(text).not.toContain(digits(other.mobile));
    expect(text).not.toContain(digits(host.mobile));
    expect(Number(sql(`select count(*) from public.audit_log where actor_id = '${parent.id}' and action = 'data.exported'`))).toBe(1);
  });

  test("3 · Take back a child's details: gone from the parent's list; the host sees a count, never a name", async () => {
    const p = parent.page;
    await p.goto("/profile/consents");
    await expect(p.getByTestId("consent-child")).toContainText(`Aarav${RUN}`);
    await p.getByTestId("take-back-child").locator("summary").click();
    await p.getByTestId("take-back-child-yes").click();
    await expect(p.getByTestId("consent-done")).toBeVisible();
    await expect(p.getByTestId("consent-child")).toHaveCount(0);
    expect(sql(`select coalesce(child_first_name, '-') || ',' || coalesce(parent_profile_id::text, '-') from public.student where id = '${PAGE.student}'`)).toBe("-,-");
    expect(Number(sql(`select count(*) from public.consent where profile_id = '${parent.id}' and purpose = 'child_data' and not granted`))).toBe(1);
    await host.page.goto("/host/batches");
    await expect(host.page.getByTestId("children-removed")).toBeVisible();
    await expect(host.page.getByTestId("children-removed")).not.toContainText(`Aarav${RUN}`);
  });

  test("4 · Report this page: sign in first; child safety pauses at once; host never sees who; admin Resume brings it back", async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    // Logged out: the quiet link at the foot → sign in first.
    const guest = await browser.newContext();
    await returning(guest, baseURL!);
    const g = await guest.newPage();
    await g.goto(`/p/${PAGE.code}`);
    await g.getByTestId("report-link").click();
    await g.waitForURL(`**/report/${PAGE.code}`);
    await expect(g.getByTestId("report-signin")).toBeVisible();

    const o = other.page;
    await o.goto(`/report/${PAGE.code}`);
    await o.getByTestId("report-reason-child_safety").click();
    await o.getByTestId("report-note").fill("Call me on 9876543210 about this");
    await o.getByTestId("report-send").click();
    await expect(o.getByTestId("report-done")).toHaveAttribute("data-r", "sentPaused");
    expect(sql(`select status || ',' || status_reason from public.business where id = '${PAGE.id}'`)).toBe("paused,child_safety");
    expect(sql(`select note from public.page_report where business_id = '${PAGE.id}'`)).not.toContain("9876543210");

    // A logged-out visitor sees the paused page, not the class.
    await g.goto(`/p/${PAGE.code}`);
    await expect(g.getByRole("heading", { level: 1 })).not.toHaveText(PAGE.name);
    await expect(g.getByTestId("report-link")).toHaveCount(0);
    await guest.close();

    // The host: paused while we check; never the reporter.
    await host.page.goto("/host");
    await expect(host.page.getByTestId("page-paused-report")).toBeVisible();
    await expect(host.page.locator("main")).not.toContainText(`Zed${RUN}`);

    // Admin: red item with the 6-hour clock → Resume.
    const a = await newPerson(browser, baseURL!, `Admin${RUN}`);
    sql(`update public.profile set roles = '{resident,admin}' where id = '${a.id}'`);
    const ap = a.page;
    await ap.setViewportSize({ width: 1280, height: 900 });
    await ap.goto("/admin");
    const address = `admin-${digits(a.mobile)}@example.com`;
    await ap.getByLabel("Email").fill(address);
    await ap.getByRole("button", { name: "Send a code to this email" }).click();
    await ap.getByLabel("Code from the email").fill(await emailCode(address));
    await ap.getByRole("button", { name: "Add this email" }).click();
    await ap.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await ap.locator("code").innerText()).trim();
    await ap.getByLabel("6-digit code").fill(totp(secret));
    await ap.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(ap.getByTestId("child-reports")).toContainText(PAGE.name);
    await ap.goto("/admin/reports");
    const row = ap.getByTestId("report-row").filter({ hasText: PAGE.name });
    await expect(row).toHaveAttribute("data-reason", "child_safety");
    await expect(row).not.toContainText(`Zed${RUN}`);
    await row.getByTestId("report-resume").click();
    await expect(ap.getByTestId("reports-done")).toBeVisible();
    expect(sql(`select status from public.business where id = '${PAGE.id}'`)).toBe("live");
    expect(Number(sql(`select count(*) from public.audit_log where action = 'page_report.closed' and actor_id = '${a.id}'`))).toBe(1);
    await a.context.close();
  });

  test("5 · Delete my account: pages close at once; Keep cancels; after 7 days nothing keeps their id; same number = fresh", async ({ browser, baseURL, request }) => {
    test.setTimeout(150_000);
    // Parent: ask, then Keep my account from Profile.
    const p = parent.page;
    await p.goto("/profile/delete");
    await p.getByTestId("delete-account").locator("summary").click();
    await p.getByTestId("delete-account-yes").click();
    await expect(p.getByTestId("delete-pending")).toBeVisible();
    await p.goto("/profile");
    await expect(p.getByTestId("profile-deleting")).toBeVisible();
    await p.getByTestId("profile-keep-account").click();
    await expect(p.getByTestId("profile-deleting")).toHaveCount(0);
    // …then asks again for good.
    await p.goto("/profile/delete");
    await p.getByTestId("delete-account").locator("summary").click();
    await p.getByTestId("delete-account-yes").click();
    await expect(p.getByTestId("delete-pending")).toBeVisible();

    // Host: the page goes off Aangan at once.
    const h = host.page;
    await h.goto("/profile/delete");
    await h.getByTestId("delete-account").locator("summary").click();
    await h.getByTestId("delete-account-yes").click();
    await expect(h.getByTestId("delete-pending")).toBeVisible();
    // S7d "closed" = off Aangan (draft) with a closed date.
    expect(sql(`select status || ',' || (closed_at is not null) from public.business where id = '${PAGE.id}'`)).toBe("draft,true");
    const gone = await (await browser.newContext()).request.get(`${baseURL}/p/${PAGE.code}`);
    expect(gone.status()).toBe(404);

    // Seven days later: the nightly job.
    sql(`update public.account_deletion set requested_at = now() - interval '8 days', due_at = now() - interval '1 day'
          where profile_id in ('${host.id}', '${parent.id}') and cancelled_at is null`);
    const run = await request.get("/api/cron/verification-expiry", { headers: { connection: "close", authorization: `Bearer ${env.CRON_SECRET}` } });
    expect(run.status()).toBe(200);
    const body = (await run.json()) as { accounts: { deleted: number } };
    expect(body.accounts.deleted).toBeGreaterThanOrEqual(2);
    expect(idLeftIn(host.id)).toBe("");
    expect(idLeftIn(parent.id)).toBe("");
    expect(Number(sql(`select count(*) from public.audit_log where action = 'account.deleted' and target in ('profile:${host.id}', 'profile:${parent.id}')`))).toBe(2);
    await host.context.close();
    await parent.context.close();

    // The same number again = a brand-new account.
    // Real SMS sign-in on purpose: this step proves the number can sign up again (S-TEST keeps it on the screens).
    const again = await uiPerson(browser, baseURL!, `Hema${RUN}`, host.mobile);
    expect(again.id).not.toBe(host.id);
    await again.context.close();
    await other.context.close();
  });
});
