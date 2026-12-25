import { expect, test, type Page } from "./fixtures";
import { animationsDone, hasLocalSupabase } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, istToday, crossedMidnightCheck, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * S9c · UX simplify, host screens (docs/PHONE-TESTS-MAP.md S9c-7, 8, 13, 14, 15): make-up link in plain words and
 * no empty sheet, one time source and a soft check for long classes, Every day, "Add a class today" from Today.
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
const OTHER = (TODAY_DOW % 7) + 1; // tomorrow's weekday: never today
let host: Person;
let businessId = "";

function batch(name: string, days: number[], start = "17:00", end = "18:00"): string {
  return uuid(
    sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
         values ('${businessId}', ${q(name)}, '{${days.join(",")}}', '${start}', '${end}', '5-7', 10, 1000, 'monthly') returning id`),
  );
}
function student(batchId: string, child: string, days: number[] | null = null): string {
  const e = uuid(
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
           values ('${businessId}', '98${Math.floor(1e7 + Math.random() * 9e7)}', 'Parent ${child}', ${q(child)}, '5-7') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -40)}' from s returning id`),
  );
  if (days) sql(`insert into public.enrollment_days (enrollment_id, days, effective_from) values ('${e}', '{${days.join(",")}}', '${addDays(TODAY, -40)}')
                    on conflict (enrollment_id, effective_from) do update set days = excluded.days`);
  return e;
}
const pressed = (p: Page, id: string) => p.getByTestId(id).getAttribute("aria-pressed");

test.describe("S9c · host", () => {
  test("setup: a class host with a page (no batches yet)", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    await notNearIstMidnight();
    host = await fastSignIn(browser, baseURL!, "Lata", "Rao", true);
    sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id)
           values ('${host.id}', 'class', 'dance', ${q(`Lata kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2')) returning id`),
    );
  });

  test("S9c-13 · no class today → “Add {day} every week instead” → pick a batch → Edit batch with today ticked → Save (3 taps); still 3 tiles", async () => {
    const a = batch(`Morning ${RUN}`, [OTHER]);
    const b = batch(`Evening ${RUN}`, [OTHER], "18:00", "19:00");
    const p = host.page;
    await p.goto("/host/today");
    await expect(p.getByText("No classes today")).toBeVisible();
    // Three big actions only: no 4th tile.
    await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
    await expect(p.getByTestId("tile-attendance")).toHaveAttribute("href", "/host/attendance?pick=1");
    // S10b: the big button is "Extra class today" (one date); the weekly way is the quiet link under it.
    await expect(p.getByTestId("lead-extra")).toHaveAttribute("href", `/host/today/extra?date=${TODAY}`);
    await p.goto("/host/today/add"); // the old address
    await expect(p.getByTestId("extra-every-batch")).toHaveCount(2);
    await p.goto("/host/today");
    await p.getByTestId("every-week").click(); // tap 1
    await p.waitForURL("**/host/today/extra?every=1");
    await expect(p.getByTestId("extra-every-batch")).toHaveCount(2);
    await p.getByTestId("extra-every-batch").filter({ hasText: `Evening ${RUN}` }).click(); // tap 2
    await p.waitForURL((u) => u.pathname === `/host/batches/${b}/edit` && u.searchParams.get("day") === String(TODAY_DOW));
    await expect(p.getByTestId("day-added")).toBeVisible();
    await p.getByTestId("save-batch").click(); // tap 3
    await p.waitForURL((u) => u.pathname === `/host/batches/${b}`);
    expect(sql(`select days::text from public.batch where id = '${b}'`)).toBe(`{${[OTHER, TODAY_DOW].sort((x, y) => x - y).join(",")}}`);
    expect(sql(`select days::text from public.batch where id = '${a}'`)).toBe(`{${OTHER}}`);
    await p.goto("/host/today");
    await expect(p.getByTestId("today-batch").filter({ hasText: `Evening ${RUN}` })).toBeVisible();
    sql(`update public.batch set active = false, archived_at = now() where business_id = '${businessId}'`);
  });

  test("S9c-14 · Every day chip; Weekdays + Weekends together = all 7 days; a day chip updates the groups", async () => {
    const p = host.page;
    await p.goto("/host/batches/new");
    await p.getByTestId("days-weekdays").click();
    expect(await pressed(p, "days-weekdays")).toBe("true");
    expect(await pressed(p, "days-everyDay")).toBe("false");
    await p.getByTestId("days-weekends").click();
    expect(await pressed(p, "days-weekdays")).toBe("true");
    expect(await pressed(p, "days-weekends")).toBe("true");
    expect(await pressed(p, "days-everyDay")).toBe("true");
    const dayChips = p.getByRole("group", { name: "Which days?" }).getByRole("button");
    for (let i = 0; i < 7; i++) await expect(dayChips.nth(i)).toHaveAttribute("aria-pressed", "true");
    // Untick Sunday: Weekends and Every day drop, Weekdays stays.
    await dayChips.nth(6).click();
    expect(await pressed(p, "days-everyDay")).toBe("false");
    expect(await pressed(p, "days-weekends")).toBe("false");
    expect(await pressed(p, "days-weekdays")).toBe("true");
    await p.getByTestId("days-everyDay").click();
    for (let i = 0; i < 7; i++) await expect(dayChips.nth(i)).toHaveAttribute("aria-pressed", "true");
  });

  test("S9c-8 · Edit batch: the name is a filled field with ideas below; a time chip sets Starts and Ends (+1 hr); > 3 hrs asks once, Yes saves", async () => {
    const p = host.page;
    await p.goto("/host/batches/new");
    // E-1: "What is it?" labels the name field; an idea fills it.
    const name = p.getByLabel("What is it?");
    await expect(name).toHaveAttribute("data-testid", "batch-name");
    const idea = p.getByTestId("name-ideas").getByRole("button").first();
    await idea.click();
    await expect(idea).toHaveAttribute("aria-pressed", "true");
    await expect(name).not.toHaveValue("");
    await name.fill(`Long class ${RUN}`);
    await p.getByTestId("days-weekends").click();
    // E-2: one source of truth: the chip fills the pickers, Ends = Starts + 1 hr.
    await p.getByTestId("start-chip").filter({ hasText: "4:30" }).click();
    await expect(p.getByLabel("Starts")).toHaveValue("16:30");
    await expect(p.getByLabel("Ends")).toHaveValue("17:30");
    await p.getByLabel("Starts").selectOption("10:30");
    await expect(p.getByTestId("start-chip").filter({ hasText: "4:30" })).toHaveAttribute("aria-pressed", "false");
    await p.getByLabel("Ends").selectOption("20:30");
    await p.getByRole("radiogroup", { name: "Age group" }).getByRole("radio").first().click();
    await p.getByRole("radiogroup", { name: /seats/i }).getByRole("radio").first().click();
    await p.getByRole("radiogroup", { name: /fee/i }).getByRole("radio").first().click();
    // E-3: a 10-hour class asks once; nothing saved yet.
    await p.getByTestId("save-batch").click();
    await expect(p.getByTestId("long-check")).toContainText("This class runs 10 hrs. Right?");
    expect(sql(`select count(*) from public.batch where name = ${q(`Long class ${RUN}`)}`)).toBe("0");
    await p.getByTestId("long-yes").click();
    await p.waitForURL((u) => /^\/host\/batches\/[0-9a-f-]{36}$/.test(u.pathname));
    expect(sql(`select start_time || '-' || end_time from public.batch where name = ${q(`Long class ${RUN}`)}`)).toBe("10:30-20:30");
    // R2a: the batch screen's actions stand together under its facts (Attendance only on a class day).
    const rows = p.getByTestId("batch-actions").getByRole("link");
    const ids = await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
    expect(ids.filter((x) => x !== "attendance-link")).toEqual(["change-time-link", "cancel-day-link", "extra-class-link", "message-link", "edit-batch-link"]);
    // 44 px, measured to a hundredth: the browser reports 43.99998 for a 44 px row at some positions.
    for (let i = 0; i < ids.length; i++) expect((await rows.nth(i).boundingBox())!.height).toBeGreaterThan(43.99);
    sql(`update public.batch set active = false, archived_at = now() where business_id = '${businessId}'`);
  });

  test("S9c-7 · make-up: nobody to add → the link is greyed with the reason, no sheet opens; a toast never sits on the sheet", async () => {
    const bid = batch(`Kathak all ${RUN}`, [1, 2, 3, 4, 5, 6, 7]);
    student(bid, "Ravi");
    const p = host.page;
    await p.goto(`/host/attendance/${bid}/${TODAY}`);
    const link = p.getByTestId("add-makeup");
    await expect(link).toBeDisabled();
    await expect(p.getByTestId("makeup-none")).toHaveText("Everyone in this batch is already on this day's list.");
    await expect(p.getByTestId("makeup-none")).toBeVisible();
    await expect(p.getByTestId("makeup-hint")).toBeHidden();
    await link.click({ force: true });
    await expect(p.getByRole("dialog")).toHaveCount(0);

    // Someone from another day → the link works; a toast shown before opening goes away when the sheet opens.
    student(bid, "Mira", [OTHER]);
    await p.reload();
    await expect(link).toBeEnabled();
    await expect(p.getByTestId("makeup-hint")).toHaveText("For a child making up a missed class.");
    await expect(p.getByTestId("makeup-hint")).toBeVisible();
    await expect(p.getByTestId("makeup-none")).toBeHidden();
    await p.getByTestId("att-row").filter({ hasText: "Ravi" }).getByRole("button").first().click();
    await expect(p.locator("[data-sonner-toast]")).toBeVisible();
    // S-INFRA: on a 390 × 664 screen the settled Undo toast sits right on top of this link (5 s), so a real click
    // only got through while the toast was still sliding in (WebKit lost it ~1 in 30: pointer up landed on the toast).
    // This step checks the sheet clears an earlier toast, so it opens the link directly.
    await link.dispatchEvent("click");
    await expect(p.getByRole("dialog", { name: "Someone else came" })).toBeVisible();
    await expect(p.locator("[data-sonner-toast]")).toHaveCount(0);
    sql(`update public.batch set active = false, archived_at = now() where business_id = '${businessId}'`);
  });

  test("S9c-7 (S10e) · the Undo toast never covers “Someone else came”: short list, and long list scrolled to the end", async () => {
    const p = host.page;
    const clear = async (bid: string) => {
      await p.goto(`/host/attendance/${bid}/${TODAY}`);
      const link = p.getByTestId("add-makeup");
      await expect(link).toBeEnabled();
      await p.getByTestId("att-row").first().getByRole("button").first().click();
      const toast = p.locator("[data-sonner-toast]");
      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute("data-mounted", "true");
      await animationsDone(toast, { subtree: false }); // S-TEST: the toast's entry animation has ended (was a 450 ms sleep)
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      // S-TEST: scrolled to the end (was a 100 ms sleep).
      await expect.poll(() => p.evaluate(() => Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1)).toBe(true);
      const l = (await link.boundingBox())!;
      const t = (await toast.boundingBox())!;
      expect(l.y + l.height).toBeLessThanOrEqual(t.y); // the link is fully above the toast
    };
    const short = batch(`Kathak short ${RUN}`, [1, 2, 3, 4, 5, 6, 7]);
    student(short, "Ravi");
    student(short, "Mira", [OTHER]);
    await clear(short);
    const long = batch(`Kathak long ${RUN}`, [1, 2, 3, 4, 5, 6, 7]);
    for (const c of ["Aarav", "Bina", "Chirag", "Diya", "Esha", "Farhan", "Gita", "Hari", "Isha"]) student(long, c);
    student(long, "Mira", [OTHER]);
    await clear(long);
    // Bigger text + Hindi: taller rows, a taller toast and bar.
    await host.context.addCookies([{ name: "aangan_text", value: "large", url: new URL(p.url()).origin }, { name: "NEXT_LOCALE", value: "hi", url: new URL(p.url()).origin }]);
    await clear(long);
    await host.context.addCookies([{ name: "aangan_text", value: "normal", url: new URL(p.url()).origin }, { name: "NEXT_LOCALE", value: "en", url: new URL(p.url()).origin }]);
    sql(`update public.batch set active = false, archived_at = now() where business_id = '${businessId}'`);
  });

  test("S9c-15 · the make-up link reads “Someone else came” in English and Hindi", async ({ browser, baseURL }) => {
    const bid = batch(`Kathak hi ${RUN}`, [1, 2, 3, 4, 5, 6, 7]);
    student(bid, "Ravi");
    await host.page.goto(`/host/attendance/${bid}/${TODAY}`);
    await expect(host.page.getByTestId("add-makeup")).toHaveText("Someone else came");
    const hi = await sameUser(browser, baseURL!, host, { width: 320, height: 640, locale: "hi", large: true });
    await hi.page.goto(`/host/attendance/${bid}/${TODAY}`);
    await expect(hi.page.getByTestId("add-makeup")).toHaveText("कोई और भी आया");
    expect(await hi.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await hi.context.close();
  });
});

test.describe("S9c · parent", () => {
  test("S9c-9 · class cards in My activities have no Remove link; the class page has it at the bottom, behind a confirm", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const parent = await fastSignIn(browser, baseURL!, "Nisha", "Bose");
    const owner = await fastSignIn(browser, baseURL!, "Gita", "Pal", true);
    const page = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id)
           values ('${owner.id}', 'class', 'dance', ${q(`Gita kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2')) returning id`),
    );
    const bid = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${page}', ${q(`Gita batch ${RUN}`)}, '{1,3,5}', '17:00', '18:00', '5-7', 10, 1000, 'monthly') returning id`),
    );
    const e = uuid(
      sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
             values ('${page}', '${parent.mobile.replace(/\D/g, "").slice(-10)}', 'Nisha', 'Kiran', '5-7', '${parent.id}', 'parent_confirmed') returning id)
           insert into public.enrollment (batch_id, student_id, joined_on) select '${bid}', s.id, '${addDays(TODAY, -10)}' from s returning id`),
    );
    const p = parent.page;
    await p.goto("/activities");
    const card = p.getByTestId("my-class").filter({ hasText: `Gita batch ${RUN}` });
    await expect(card).toBeVisible();
    await expect(card.getByTestId("leave-class")).toHaveCount(0);
    await card.getByTestId("open-class").click();
    await p.waitForURL(`**/activities/${e}`);
    const leave = p.getByTestId("leave-class");
    await expect(leave).toHaveText("Remove us from this class");
    // The very last thing in the page.
    const last = await p.locator("main").evaluate((m) => m.lastElementChild?.querySelector("[data-testid=leave-class]") !== null);
    expect(last).toBe(true);
    await leave.click();
    await expect(p.getByRole("dialog")).toContainText(`Remove yourself from “Gita batch ${RUN}”?`);
    await p.getByRole("dialog").getByRole("button", { name: "Keep us in" }).click();
    expect(sql(`select status from public.enrollment where id = '${e}'`)).toBe("active");
    await leave.click();
    await p.getByTestId("confirm-yes").click();
    await p.waitForURL((u) => u.pathname === "/activities");
    await expect.poll(() => sql(`select status from public.enrollment where id = '${e}'`)).toBe("left");
    await parent.context.close();
    await owner.context.close();
  });
});
