import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, randomMobile, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";

/**
 * S6c · Several pages per login (Aditya, 10 Dec) — against the LOCAL Supabase.
 * One login with two class pages → Your page says which page and switches · Your pages lists both, opens the other ·
 * each public link shows only its own page · Today and Mark attendance cover both pages · make a third page through
 * the host steps → it opens · at 3 pages "Make another" goes · a draft with a pending photo can be deleted from Your
 * page (S7c), a draft with students or a live page can't · joining date a week back → that day's attendance lists the child · a later date than a saved mark is
 * refused · Your page order. Limit, RLS and the rules: pgTAP s6c_pages.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const istNow = () => new Date(Date.now() + 330 * 60_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const TODAY = iso(istNow());

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
let host: Person;
const A = { name: `Priya's Kathak ${RUN}`, id: "", code: "", batch: "" };
const B = { name: `Priya's Art ${RUN}`, id: "", code: "", batch: "" };

async function person(browser: Browser, baseURL: string, first: string, last: string): Promise<Person> {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, last, true);
}

async function next(page: Page) {
  const before = page.url();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL((u) => u.toString() !== before);
}

test.describe("S6c · Several pages per login", () => {
  test("setup: one login with a live Kathak page and a draft Art page, a batch on each, every day", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await person(browser, baseURL!, "Priya", "Sharma");
    for (const [p, category, live] of [[A, "dance", true], [B, "art_craft", false]] as const) {
      p.id = uuid(
        sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
             values ('${host.id}', 'class', '${category}', '${p.name.replace(/'/g, "''")}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                     'Small groups, every week.') returning id`),
      );
      p.code = sql(`select page_code from public.business where id = '${p.id}'`);
      if (live) sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${p.id}'`);
      p.batch = uuid(
        sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
             values ('${p.id}', '${p === A ? "Kathak" : "Art"} ${RUN}', '{1,2,3,4,5,6,7}', '${p === A ? "17:00" : "18:30"}', '${p === A ? "18:00" : "19:30"}', '5-7', 10, 1500, 'monthly') returning id`),
      );
    }
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
           values ('${B.id}', '${randomMobile()}', 'Ritu', 'Meera', '5-7') returning id)
         insert into public.enrollment (batch_id, student_id) select '${B.batch}', s.id from s`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    await settled(host.page); // sign-in's last hand-off is done before the tests navigate
  });

  test("1 · My page says which page, a chip opens the other one; order: which page → live + share → this month → what neighbours see → settings", async () => {
    const p = host.page;
    await p.goto("/host");
    await settled(p);
    await expect(p.getByTestId("page-switch-name")).toHaveText(A.name); // the live page first
    await expect(p.getByTestId("draft-delete")).toHaveCount(0); // S7c: never on a live page
    // R2a: one chip per page; a page that isn't live says so.
    await expect(p.getByTestId("page-switch").getByRole("listitem")).toHaveCount(2);
    await expect(p.getByTestId("page-chip")).toHaveText(`${B.name} · Draft`);
    const top = async (id: string) => {
      await expect(p.getByTestId(id)).toBeVisible();
      return (await p.getByTestId(id).boundingBox())!.y;
    };
    const order = ["page-switch", "page-live", "share-row", "month-part", "page-opens", "edit-photos", "batches-card", "page-settings"];
    for (let i = 1; i < order.length; i++) expect(await top(order[i - 1]!), `${order[i - 1]} above ${order[i]}`).toBeLessThan(await top(order[i]!));
    expect(await noHorizontalOverflow(p)).toBe(true);

    await p.getByTestId("my-pages-link").click();
    await expect(p).toHaveURL(/\/host\/pages$/);
    await expect(p.getByTestId("pages-item")).toHaveCount(2);
    await expect(p.locator('[data-testid="pages-item"][data-current="1"]')).toContainText(A.name);
    await expect(p.getByTestId("pages-make")).toBeVisible();
    // A draft with a student can't be deleted; the live page neither.
    await expect(p.getByTestId("pages-delete")).toHaveCount(0);
    await p.getByTestId("pages-item").filter({ hasText: B.name }).getByTestId("pages-open").click();
    await p.waitForURL(/\/host$/);
    await expect(p.getByTestId("page-switch-name")).toHaveText(B.name);
    await expect(p.getByTestId("page-live")).toHaveCount(0);
    await expect(p.getByTestId("draft-delete")).toHaveCount(0); // a draft with a student can't be deleted
    // One tap on the other page's chip, and back.
    await p.getByTestId("page-chip").filter({ hasText: A.name }).click();
    await expect(p.getByTestId("page-switch-name")).toHaveText(A.name);
    await p.getByTestId("page-chip").filter({ hasText: B.name }).click();
    await expect(p.getByTestId("page-switch-name")).toHaveText(B.name);
  });

  test("2 · each public link shows only its own page", async () => {
    const p = host.page;
    await p.goto(`/p/${A.code}`);
    await expect(p.getByRole("heading", { name: A.name })).toBeVisible();
    await expect(p.getByText(B.name)).toHaveCount(0);
    await expect(p.getByText(`Art ${RUN}`)).toHaveCount(0);
  });

  test("3 · Today and Mark attendance cover both class pages, each batch with its page's name", async () => {
    const p = host.page;
    await p.goto("/host/today");
    const rows = p.getByTestId("today-batch");
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: `Kathak ${RUN}` }).getByTestId("today-batch-when")).toContainText(A.name);
    await expect(rows.filter({ hasText: `Art ${RUN}` }).getByTestId("today-batch-when")).toContainText(B.name);
    // B is the chosen page, A's batch still opens.
    // R2a: nobody is in the Kathak batch, so its line has no Mark button; the name opens the batch, and Attendance is there.
    await rows.filter({ hasText: `Kathak ${RUN}` }).getByTestId("today-batch-open").click();
    await p.waitForURL(`**/host/batches/${A.batch}`);
    await p.getByTestId("attendance-link").click();
    await p.waitForURL(new RegExp(`/host/attendance/${A.batch}/${TODAY}$`));
    await expect(p.getByText(`Kathak ${RUN}`).first()).toBeVisible();
    await p.goto("/host/attendance?pick=1");
    await expect(p.getByTestId("pick-batch")).toHaveCount(2);
  });

  test("4 · Make another page: the host steps → the new page opens; at 3 pages Make another is gone", async () => {
    test.setTimeout(90_000);
    const p = host.page;
    await p.goto("/host/pages");
    await p.getByTestId("pages-make").click();
    await p.waitForURL(/\/onboarding\/host/);
    await p.getByText("Service", { exact: true }).click();
    await next(p);
    await p.getByRole("button", { name: "Tailoring & alterations" }).click();
    await next(p);
    await p.getByRole("radio", { name: "Block B", exact: true }).click();
    await p.getByRole("radio", { name: "B2", exact: true }).click();
    await next(p);
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(/\/host$/, { timeout: 30_000 });
    await expect(p.getByTestId("page-switch-name")).toContainText("Tailoring");
    await expect(p.getByTestId("page-switch").getByRole("listitem")).toHaveCount(3);
    expect(sql(`select count(*) from public.business where owner_id = '${host.id}'`)).toBe("3");
    await p.goto("/host/pages");
    await expect(p.getByTestId("pages-max")).toBeVisible();
    await expect(p.getByTestId("pages-make")).toHaveCount(0);
  });

  test("5 · a draft with a pending photo can be deleted from Your page (asks first); then Make another is back", async () => {
    const p = host.page;
    // S7c: a photo under review no longer blocks deleting a never-published draft; its files are queued for the photo job.
    const draft = uuid(sql(`select id from public.business where owner_id = '${host.id}' and category = 'tailoring'`));
    const photo = uuid(
      sql(`insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at)
           values ('${draft}', 'pending', 800, 600, 'pre', now()) returning id`),
    );
    await p.goto("/host");
    await expect(p.getByTestId("page-switch-name")).toContainText("Tailoring");
    await p.getByTestId("draft-delete").click();
    await expect(p).toHaveURL(new RegExp(`/host/pages\\?del=${draft}$`));
    await expect(p.getByText(/It has never been published and has no students/)).toBeVisible();
    await p.getByTestId("pages-delete-yes").click();
    await expect(p.getByTestId("pages-deleted")).toBeVisible();
    await expect(p.getByTestId("pages-item")).toHaveCount(2);
    await expect(p.getByTestId("pages-make")).toBeVisible();
    expect(sql(`select count(*) from public.audit_log where action = 'page.draft_deleted' and actor_id = '${host.id}'`)).toBe("1");
    expect(sql(`select count(*) from public.business_photo where id = '${photo}'`)).toBe("0");
    expect(sql(`select count(*) from private.photo_file_purge where photo_id = '${photo}'`)).toBe("1");
    // The deleted page was the chosen one → back to the first page.
    await p.goto("/host");
    await expect(p.getByTestId("page-switch-name")).toHaveText(A.name);
  });

  test("6 · joining date a week back → that day's list has the child; later than a saved mark is refused", async () => {
    test.setTimeout(60_000);
    const p = host.page;
    await p.goto(`/host/batches/${A.batch}/add`);
    await p.getByTestId("tab-one").click();
    await p.getByTestId("one-name").fill("Kavya");
    await p.getByTestId("one-phone").fill(randomMobile());
    await p.getByTestId("one-child").fill("Kabir");
    await p.getByRole("radiogroup", { name: "Age group" }).last().getByRole("radio", { name: "5–7" }).click();
    await p.getByTestId("joined-date").fill(addDays(TODAY, -7));
    await p.getByTestId("add-one").click();
    await expect(p.getByTestId("roster-seats")).toBeVisible();
    const e = uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${A.batch}' and s.child_first_name = 'Kabir'`));
    expect(sql(`select joined_on from public.enrollment where id = '${e}'`)).toBe(addDays(TODAY, -7));

    await p.goto(`/host/attendance/${A.batch}/${addDays(TODAY, -7)}`);
    await expect(p.getByText("Kabir").first()).toBeVisible();
    await p.goto(`/host/attendance/${A.batch}/${addDays(TODAY, -8)}`);
    await expect(p.getByText("Kabir")).toHaveCount(0);

    sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
         select batch_id, id, student_id, '${addDays(TODAY, -5)}', 'present' from public.enrollment where id = '${e}'`);
    await p.goto(`/host/batches/${A.batch}`);
    await p.getByTestId("student-row").filter({ hasText: "Kabir" }).click();
    await p.getByTestId("card-edit").click(); // R2b: the name opens the card, Edit the changes
    await p.getByTestId("edit-joined").fill(addDays(TODAY, -2));
    await p.getByTestId("save-student").click(); // S7d: one Save; the refusal shows in the pinned bar
    await expect(p.getByTestId("student-problem")).toHaveText(/Attendance is already marked on .*The joining date can't be after that\./);
    expect(sql(`select joined_on from public.enrollment where id = '${e}'`)).toBe(addDays(TODAY, -7));
  });

  test("7 · My page → Your pages", async () => {
    const p = host.page;
    await p.goto("/host"); // R2a: Your pages stands on My page (before: host More, and before that Profile)
    await p.getByTestId("my-pages-link").click();
    await expect(p).toHaveURL(/\/host\/pages$/);
    await expect(p.getByTestId("pages-item")).toHaveCount(2);
  });
});
