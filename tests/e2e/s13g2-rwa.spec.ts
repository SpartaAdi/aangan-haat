import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { emailCode, hasLocalSupabase, noHorizontalOverflow, untilLive } from "./helpers";
import { expectFits, istToday, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S13g2 run 2 · the monthly page for the RWA (docs/PHONE-TESTS.md 147). Every rule (fewer than 5 hosts, one host with 3
 * pages, what joins "Other types", 1 January in India, who may call it) is proven with a fixed clock in
 * supabase/tests/database/s13g2_rwa.test.sql, and the "Not enough hosts yet" page in src/app/admin/rwa/RwaSheet.test.tsx.
 * This file opens and prints the real page. Five throwaway hosts make sure there are enough; they go at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const SHOTS = process.env.SHOTS;
const OWNER = `Zarina${RUN} Qureshi`;
const PAGE = `Paper stars ${RUN}`;
/** An A4 page at 96 dpi, less a browser's usual margins (about 1 cm a side). */
const A4 = { width: 718, height: 1047 };
let boss: Person;
let meera: Person; // a resident
let hosts: string[] = [];

/** The database's own answer to this person (null = signed out). */
const as = (uid: string | null) => {
  try {
    return sql(`begin; set local role ${uid ? "authenticated" : "anon"};
      select set_config('request.jwt.claims', '${uid ? JSON.stringify({ sub: uid, role: "authenticated", aal: "aal1" }) : "{}"}', true) is null; select public.admin_rwa_month(); rollback;`);
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
};
const opened = () => Number(sql(`select count(*) from public.audit_log where action = 'rwa.report_opened' and actor_id = '${boss.id}'`));

test.afterAll(() => {
  if (hosts.length) sql(`delete from auth.users where id in (${hosts.map((h) => `'${h}'`).join(",")})`);
});

test("setup: an admin with the authenticator, a resident, five hosts with a class each", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  boss = await fastSignIn(browser, baseURL!, "Aditya", "Singh");
  meera = await fastSignIn(browser, baseURL!, "Meera", "Pillai");
  sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
  const a = boss.page;
  const address = `rwa-${boss.mobile}@example.com`;
  await a.goto("/admin");
  await a.getByLabel("Email").fill(address);
  await a.getByRole("button", { name: "Send a code to this email" }).click();
  await a.getByLabel("Code from the email").fill(await emailCode(address));
  await a.getByRole("button", { name: "Add this email" }).click();
  await a.getByRole("button", { name: "Show the QR code" }).click();
  const secret = (await a.locator("code").innerText()).trim();
  await a.getByLabel("6-digit code").fill(totp(secret));
  await a.getByRole("button", { name: "Confirm and open the console" }).click();
  await expect(a.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

  hosts = sql(`with u as (insert into auth.users (id, phone, phone_confirmed_at, aud, role)
      select gen_random_uuid(), '916' || lpad(floor(random() * 1e9)::bigint::text, 9, '0'), now(), 'authenticated', 'authenticated' from generate_series(1, 5) returning id)
    select id from u`).split("\n").map(uuid);
  for (const id of hosts) {
    sql(`update public.profile set full_name = '${OWNER}', flat_no = 'B2-1187' where id = '${id}';
      with p as (insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id, bio, timings_note, host_states_at, status, published_at)
             values ('${id}', 'class', 'other', 'Paper craft', '${PAGE}', 'tower', (select id from public.tower where code = 'B2'), 'Something nice, every single week.', 'Evenings', now(), 'live', now() - interval '200 days') returning id),
           b as (insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
             select id, 'Paper batch', '{1,3}', '17:00', '17:45', '5-7', 10, 87123, 'monthly' from p returning id, business_id)
      insert into public.class_day (business_id, batch_id, session_date)
        select business_id, id, date_trunc('month', date '${istToday()}')::date - n from b, unnest(array[3, 5]) n`);
  }
});

test("147 · RWA page: last month, totals only, no names; Print puts it on one page without the menu", { tag: "@critical" }, async ({}, info) => {
  test.setTimeout(120_000);
  const a = boss.page;
  await a.goto("/admin/demand");
  const link = a.getByTestId("admin-nav").getByRole("link", { name: "RWA page" });
  await untilLive(link);
  expect(opened()).toBe(0); // the link alone (or its preload) opens nothing
  await link.click();
  const sheet = a.getByTestId("rwa-sheet");
  const today = istToday();
  const last = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 15));
  const month = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(last);
  await expect(sheet.getByRole("heading", { level: 1 })).toHaveText(`Aangan Haat · ${month}`);
  await expect(a.getByTestId("admin-nav").getByRole("link", { name: "RWA page" })).toHaveAttribute("aria-current", "page");
  expect(sql(`select string_agg(distinct target || '|' || coalesce(reason, '-') || '|' || coalesce(n::text, '-'), ',') from public.audit_log where action = 'rwa.report_opened' and actor_id = '${boss.id}'`)).toBe(`month:${last.toISOString().slice(0, 7)}|-|-`);

  // The five hosts here are enough for: live pages, 4 to 8 pm, and classes held. How the pages are split over types hangs on
  // what else is live in this database (with classes alone, small types pull them into "All types together"), so add them up.
  const values = async (part: string, name: string | RegExp = /./) => {
    const cells = a.getByTestId(part).locator("dl > div").filter({ hasText: name }).locator("dd");
    await expect(cells.first()).toHaveText(/^[\d,]+$/);
    return (await cells.allInnerTexts()).reduce((sum, n) => sum + Number(n.replace(/,/g, "")), 0);
  };
  expect(await values("rwa-pages")).toBeGreaterThanOrEqual(5);
  expect(await values("rwa-times", "4 to 8 pm")).toBeGreaterThanOrEqual(10);
  expect(await values("rwa-held", `In ${month}`)).toBeGreaterThanOrEqual(10);
  await expect(a.getByTestId("rwa-footer")).toHaveText(/^Totals only\. Counted by Aangan on .+\. This is not a check, an approval or a permission\.$/);

  // Nothing that points to a person, a page, a tower, a flat or a fee: on the screen and in everything the page was sent.
  await a.reload();
  await expect(sheet).toBeVisible();
  expect(await sheet.innerText()).not.toMatch(/₹|\b[AB]\d{1,2}\b|student|child|famil/i);
  expect((await a.content()).match(new RegExp(`${RUN}|Qureshi|B2-1187|87123`))).toBeNull(); // the page names hold RUN

  // Print opens the browser's own window.
  await a.evaluate(() => {
    window.print = () => void (document.body.dataset.printed = "yes");
  });
  await expect(a).toHaveTitle("Aangan Haat monthly totals"); // the PDF's file name
  const print = a.getByTestId("rwa-print");
  await untilLive(print);
  await print.click();
  await expect(a.locator("body")).toHaveAttribute("data-printed", "yes");
  // On paper: the sheet alone, on one A4 page.
  const screen = a.viewportSize()!;
  await a.emulateMedia({ media: "print" });
  await a.setViewportSize(A4);
  await expect(sheet).toBeVisible();
  await expect(a.getByTestId("admin-nav")).toBeHidden();
  await expect(print).toBeHidden();
  expect(await a.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(A4.height);
  if (info.project.name === "Pixel 5") {
    // Chromium can make the PDF itself (WebKit can't).
    const pdf = await a.pdf({ format: "A4", margin: { top: "1cm", bottom: "1cm", left: "1cm", right: "1cm" }, path: SHOTS ? `${SHOTS}/rwa.pdf` : undefined });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
  }
  await a.emulateMedia({ media: null });
  await a.setViewportSize(screen);
});

test("147 · a resident, a host and a signed-out visitor get nothing: no page, and no answer from the database", { tag: "@critical" }, async ({ browser, baseURL }) => {
  for (const uid of [null, meera.id, hosts[0]!]) expect(as(uid)).toMatch(/permission denied|admin only/i);
  const guest = await browser.newContext();
  for (const page of [meera.page, await guest.newPage()]) {
    const r = await page.goto(`${baseURL}/admin/rwa`);
    // Not even its title: a fixed title once came along with the "not found" page.
    expect((await r!.text()).match(/rwa-sheet|Counted by Aangan|monthly totals/)).toBeNull();
    await expect(page.getByTestId("rwa-sheet")).toHaveCount(0);
  }
  await guest.close();
});

test("147 · the page fits 320 px and a laptop", async ({ browser, baseURL }, info) => {
  test.setTimeout(90_000);
  for (const [name, width, height] of [["320", 320, 740], ["laptop", 1280, 900]] as const) {
    const v = await sameUser(browser, baseURL!, boss, { width, height, locale: "en", large: false });
    await v.page.goto("/admin/rwa");
    await expect(v.page.getByTestId("rwa-sheet")).toBeVisible();
    expect(await noHorizontalOverflow(v.page)).toBe(true);
    await expectFits(v.page, info, `admin rwa ${name}`);
    if (SHOTS) await v.page.screenshot({ path: `${SHOTS}/admin-rwa-${name}-${info.project.name.replace(" ", "")}.png`, fullPage: true });
    await v.context.close();
  }
});
