import ExcelJS from "exceljs";
import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, noHorizontalOverflow, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, istToday, crossedMidnightCheck, notNearIstMidnight, q, sql, tag, uuid, type Person } from "./phone-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * Phone steps for pages and the student sheet (docs/PHONE-TESTS-MAP.md): C9 (Your page order, end to end) C12
 * (an earlier joining date saves) U2 (Your pages cards) X8 X9 (one Save on the student sheet) X2–X5 (Close this page:
 * the box, Excel, parents' note, Keep it, Closed group, the parent's side). The rest is in pages, roster and
 * close-page specs.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
let TODAY = "";
const LIVE = `Priya's Kathak ${RUN}`;
// U2: a long page name (the DB allows 60) must show in full on its card.
const LONG = `Priya's Saturday art and craft corner for little ones ${RUN}`.slice(0, 60);
let host: Person;
let parent: Person;
let liveId = "";
let liveCode = "";
let batchId = "";
const e: Record<string, string> = {};

const student = (p: Page, name: string) => p.getByTestId("student-row").filter({ hasText: name });
/** R2b: a name opens the student card; what can be changed stands one tap further, behind Edit. */
const openEdit = async (p: Page, name: string) => {
  await student(p, name).click();
  await p.getByTestId("card-edit").click();
};
const enrolment = (id: string, cols: string) => sql(`select ${cols} from public.enrollment where id = '${id}'`);

test.describe("Phone steps · pages, student sheet, Close this page", () => {
  test.beforeAll(async () => {
    await notNearIstMidnight();
    TODAY = istToday();
  });

  test("setup: a live class page (batch, 3 students, one linked to a parent, one with attendance) and a long-named draft", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await fastSignIn(browser, baseURL!, "Priya", "Sharma", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    liveId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', ${q(LIVE)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week, in the clubhouse.') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${liveId}'`);
    liveCode = sql(`select page_code from public.business where id = '${liveId}'`);
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
         values ('${host.id}', 'class', 'art_craft', ${q(LONG)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Drawing and craft.')`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    // S10d Part E: discounts / poster now sit behind Profile › Advanced features (Off for a new host); this test uses it.
    sql(`insert into public.profile_feature (profile_id, feature, enabled) values ('${host.id}', 'discounts', true) on conflict do nothing`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${liveId}', 'Kathak ${RUN}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    for (const [child, phone, linked] of [
      ["Aarav", parent.mobile, true],
      ["Bina", String(9800000000 + Math.floor(Math.random() * 1e8)), false],
      ["Kabir", String(9800000000 + Math.floor(Math.random() * 1e8)), false],
    ] as const) {
      e[child] = uuid(
        sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
               values ('${liveId}', '${phone}', 'Neha', '${child}', '5-7', ${linked ? `'${parent.id}'` : "null"}, '${linked ? "parent_confirmed" : "host_only"}') returning id)
             insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -10)}' from s returning id`),
      );
    }
    // Kabir was marked present 5 days ago.
    sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
         select batch_id, id, student_id, '${addDays(TODAY, -5)}', 'present' from public.enrollment where id = '${e.Kabir}'`);
  });

  test("C9 · My page, top to bottom: which page · live + share · this month · opens · what neighbours see · batches · settings", async () => {
    const p = host.page;
    await p.goto("/host");
    await expect(p.getByTestId("page-switch-name")).toHaveText(LIVE);
    const order = ["page-switch", "page-live", "share-row", "month-part", "page-opens", "edit-photos", "batches-card", "page-settings"];
    const tops: number[] = [];
    for (const id of order) {
      await expect(p.getByTestId(id).first(), id).toBeVisible();
      tops.push((await p.getByTestId(id).first().boundingBox())!.y);
    }
    for (let i = 1; i < tops.length; i++) expect(tops[i]!, `${order[i - 1]} before ${order[i]}`).toBeGreaterThan(tops[i - 1]!);
  });

  test("U2 · Your pages: each card shows the full page name, with “You're on this page” or “Open ›” under it", async () => {
    const p = host.page;
    await p.goto("/host/pages");
    await settled(p);
    const cards = p.getByTestId("pages-item");
    await expect(cards).toHaveCount(2);
    for (const [name, label] of [[LIVE, "You're on this page"], [LONG, "Open"]] as const) {
      const card = cards.filter({ hasText: name.slice(0, 20) });
      const measure = () => card.evaluate((li, label) => {
        const spans = [...li.querySelectorAll("span")];
        const nameEl = spans.find((s) => s.className.includes("text-body-strong"))!;
        const labelEl = spans.find((s) => s.childNodes.length && [...s.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() === label))!;
        const [n, l] = [nameEl.getBoundingClientRect(), labelEl.getBoundingClientRect()];
        return { name: nameEl.textContent, fits: nameEl.scrollWidth <= nameEl.clientWidth + 1, nameBottom: n.bottom, labelTop: l.top, nameWidth: n.width };
      }, label);
      // Measured once it is laid out (right after navigation it can read 0 px).
      await expect.poll(async () => (await measure()).nameWidth).toBeGreaterThan(0);
      const shape = await measure();
      expect(shape.name).toBe(name);
      expect(shape.fits).toBe(true);
      expect(shape.labelTop, `${label} under the name`).toBeGreaterThanOrEqual(shape.nameBottom - 1);
      expect(shape.nameWidth).toBeGreaterThan(150); // not squeezed into a narrow column
    }
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("X8 · student sheet: Save starts greyed; Trial + 10% Sibling + an earlier joining date → one “Saved”, sheet closes, row shows Trial and the discount", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await openEdit(p, "Aarav");
    const save = p.getByTestId("save-student");
    await expect(save).toBeDisabled();
    await p.getByTestId("status-trial").click();
    await expect(save).toBeEnabled();
    await p.getByTestId("pct-10").click();
    await p.getByTestId("reason-sibling").click();
    await p.getByTestId("edit-joined").fill(addDays(TODAY, -13));
    await save.click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Saved" })).toHaveCount(1);
    await expect(p.locator("[data-vaul-drawer]")).toHaveCount(0);
    await expect(student(p, "Aarav")).toContainText("Trial");
    await expect(student(p, "Aarav")).toContainText("₹1,500 → ₹1,350 · 10% Sibling");
    expect(enrolment(e.Aarav!, "status || ' ' || joined_on || ' ' || discount_pct || ' ' || discount_reason")).toBe(`trial ${addDays(TODAY, -13)} 10 sibling`);
  });

  test("X9 · a change + drag down → “Discard changes?”: stays open until a choice; Keep editing or the background keeps it, Discard closes and saves nothing", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await openEdit(p, "Bina");
    // "Open" = the question's sheet is open, not just still on screen while it slides away. "Gone" = out of the page,
    // not just hidden: for ~220 ms after closing it is still there and still takes Escape, and on a busy machine the
    // old one swallowed the next step.
    const question = p.getByRole("dialog", { name: "Discard changes?" });
    const isOpen = () => expect(question).toHaveAttribute("data-state", "open");
    const isGone = () => expect(p.locator('[role="dialog"]').filter({ hasText: "Discard changes?" })).toHaveCount(0);
    await p.getByTestId("status-trial").click();
    await p.keyboard.press("Escape");
    await isOpen();
    await p.getByRole("button", { name: "Keep editing" }).click();
    await isGone();
    await expect(p.getByTestId("status-trial")).toHaveAttribute("aria-checked", "true");
    // After Keep editing, WebKit leaves the keyboard focus outside the sheet, so Escape (standing in for the drag down)
    // must start from inside it.
    await p.getByTestId("status-trial").focus();
    await p.keyboard.press("Escape");
    await isOpen();
    // The question stays open until Discard, Keep editing or the dimmed background: Escape doesn't close it.
    await p.keyboard.press("Escape");
    await isOpen();
    // Tapping the dimmed background = Keep editing: the question goes, the sheet and the change stay.
    await p.getByTestId("sheet-backdrop").click({ position: { x: 20, y: 20 } });
    await isGone();
    await expect(p.getByTestId("status-trial")).toHaveAttribute("aria-checked", "true");
    await p.getByTestId("status-trial").focus();
    await p.keyboard.press("Escape");
    await isOpen();
    await p.getByRole("button", { name: "Discard", exact: true }).click();
    await expect(p.locator("[data-vaul-drawer]")).toHaveCount(0);
    expect(enrolment(e.Bina!, "status")).toBe("active");
  });

  test("X9 C11 · joining date after a marked day + a discount → red line above Save; neither change is saved", async () => {
    const p = host.page;
    await openEdit(p, "Kabir");
    await p.getByTestId("edit-joined").fill(addDays(TODAY, -2));
    await p.getByTestId("pct-10").click();
    await p.getByTestId("reason-sibling").click();
    await p.getByTestId("save-student").click();
    const problem = p.getByTestId("student-problem");
    await expect(problem).toHaveText(/Attendance is already marked on .*The joining date can't be after that\./);
    const [pb, sb] = [await problem.boundingBox(), await p.getByTestId("save-student").boundingBox()];
    expect(pb!.y + pb!.height).toBeLessThanOrEqual(sb!.y + 1); // above Save
    expect(enrolment(e.Kabir!, "joined_on || ' ' || coalesce(discount_pct::text, '-')")).toBe(`${addDays(TODAY, -10)} -`);
  });

  test("C12 · the same child, an earlier joining date → Save → “Saved”", async () => {
    const p = host.page;
    await p.goto(`/host/batches/${batchId}`);
    await openEdit(p, "Kabir");
    await p.getByTestId("edit-joined").fill(addDays(TODAY, -20));
    await p.getByTestId("save-student").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Saved" })).toBeVisible();
    expect(enrolment(e.Kabir!, "joined_on::text")).toBe(addDays(TODAY, -20));
  });

  test("X2 · Close this page → the phone jumps to the box: counts, the 90-day line, “open it again until <today + 90>”, Excel, the note, Close page / Keep it", async () => {
    const p = host.page;
    await p.goto("/host/pages");
    await p.getByTestId("pages-item").filter({ hasText: LIVE }).getByTestId("pages-close").click();
    const box = p.getByTestId("close-confirm");
    await expect(box).toBeInViewport();
    await expect(box).toContainText(`Close “${LIVE}”?`);
    await expect(p.getByTestId("close-counts")).toHaveText("Its 1 batch ends today and 3 students are marked as left.");
    await expect(box).toContainText("Their records are deleted after 90 days.");
    const until = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${addDays(TODAY, 90)}T12:00:00+05:30`));
    await expect(box).toContainText(`You can open it again until ${until}.`);
    for (const id of ["close-export", "close-note-text", "close-yes", "close-no"]) await expect(p.getByTestId(id), id).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("X3 · Excel downloads; Share to WhatsApp carries the exact note (nothing about keeping records); Copy → “Copied”", async ({ browserName }) => {
    const p = host.page;
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("close-export").click()]);
    expect(download.suggestedFilename()).toMatch(/\.xlsx$/);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile((await download.path())!);
    const cells: string[] = [];
    wb.worksheets[0]!.eachRow((r) => cells.push(...(r.values as unknown[]).map(String)));
    expect(cells).toEqual(expect.arrayContaining(["Bina", "Kabir"]));
    const note = `Hi! I'm closing ${LIVE} on Aangan from today. For fees or anything else, message me here. — Priya`;
    await expect(p.getByTestId("close-note-text")).toHaveText(note);
    const wa = (await p.getByTestId("close-note-wa").getAttribute("href"))!;
    expect(wa).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(wa.split("text=")[1]!)).toBe(note);
    expect(note).not.toMatch(/record/i);
    if (browserName === "chromium") await host.context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.getByTestId("close-note-copy").click();
    await expect(p.locator("[data-sonner-toast]").filter({ hasText: "Copied" })).toBeVisible();
    if (browserName === "chromium") expect(await p.evaluate(() => navigator.clipboard.readText())).toBe(note);
  });

  test("X4 · Keep it changes nothing; Close page → “Page closed…”, the Closed group with both dates and Open again", async () => {
    const p = host.page;
    await p.getByTestId("close-no").click();
    await expect(p).toHaveURL(/\/host\/pages$/);
    await expect(p.getByTestId("close-confirm")).toHaveCount(0);
    expect(sql(`select status || ' ' || (closed_at is null) from public.business where id = '${liveId}'`)).toBe("live true");
    await p.getByTestId("pages-item").filter({ hasText: LIVE }).getByTestId("pages-close").click();
    await p.getByTestId("close-yes").click();
    await expect(p.getByTestId("pages-closed")).toHaveText("Page closed. It's off Aangan now.");
    const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
    const day = (d: string) => fmt.format(new Date(`${d}T12:00:00+05:30`));
    const closed = p.getByTestId("pages-closed-item");
    await expect(closed).toContainText(LIVE);
    await expect(closed).toContainText(`Closed on ${day(TODAY)} · deleted for good on ${day(addDays(TODAY, 90))}`);
    await expect(closed.getByTestId("pages-reopen")).toBeVisible();
    await expect(p.getByTestId("pages-make")).toBeVisible();
  });

  test("X5 · the old public link is not found; the parent sees the class as ended (“You left on <today>”, no class screen)", async () => {
    const res = await parent.page.goto(`/p/${liveCode}`);
    expect(res?.status()).toBe(404);
    await parent.page.goto("/activities");
    const card = parent.page.getByTestId("my-class").filter({ hasText: `Kathak ${RUN}` });
    await expect(card).toContainText("You left on");
    await expect(card.getByTestId("open-class")).toHaveCount(0);
    await expect(card.getByTestId("leave-class")).toHaveCount(0);
  });

  test.afterAll(async () => {
    await host?.context.close();
    await parent?.context.close();
  });
});
