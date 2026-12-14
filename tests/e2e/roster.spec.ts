import { execFileSync } from "node:child_process";
import ExcelJS from "exceljs";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile } from "./helpers";

/**
 * S5 · batches + roster — against the LOCAL Supabase. Aditya's 12-step list, in order:
 * batch by taps → paste 6/1/1 → public page "4 seats left" with no student data anywhere →
 * one by one (child blank, age required) → no contacts tab where the API is missing → 10% sibling →
 * invite: matching number links, another number links nothing → "Remove us" → over capacity → Full →
 * export (warning row first + audit_log). Retention purge is covered by pgTAP (s5_roster.test.sql);
 * the preview-only button needs VERCEL_ENV=preview, so it never shows here.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error("bad uuid");
  return v;
};
const tag = () => Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
const RUN = tag();

type Person = { context: BrowserContext; page: Page; mobile: string; id: string };
async function newPerson(browser: Browser, baseURL: string, first: string, as: "host" | "resident" = "resident"): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto(as === "host" ? "/signin/phone?as=host" : "/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, "Sharma");
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  return { context, page, mobile, id };
}

let host: Person;
let parent: Person;
let stranger: Person;
let businessId = "";
let code = "";
let batchUrl = "";
const others = Array.from({ length: 5 }, () => randomMobile());
const pageName = `Kathak with Priya ${RUN}`;

/** Logged-out view of the public page: HTML + every response body, checked for student data. */
async function publicSeats(browser: Browser, baseURL: string): Promise<{ seats: string; bodies: string }> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const bodies: string[] = [];
  page.on("response", async (r) => {
    try {
      if (/text|json|javascript|x-component/.test(r.headers()["content-type"] ?? "")) bodies.push(await r.text());
    } catch {
      // Redirects and aborted requests have no body.
    }
  });
  await page.goto(`/p/${code}`);
  const seats = (await page.getByTestId("public-seats").first().innerText()).trim();
  await page.waitForLoadState("networkidle");
  bodies.push(await page.content());
  await context.close();
  return { seats, bodies: bodies.join("\n") };
}

async function openStudent(page: Page, phoneTail: string) {
  await page.getByTestId("roster").getByRole("button").filter({ hasText: phoneTail }).first().click();
}

test.describe("S5 · batches + roster", () => {
  test("setup: a live class page + a parent + a stranger", async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    host = await newPerson(browser, baseURL!, "Priya", "host");
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
           values ('${host.id}', 'class', 'dance', '${pageName}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week.', 'Mon, Wed · 4:30 PM') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${host.id}'`);
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${businessId}'`);
    // S10d Part E: discounts / poster now sit behind Profile › Advanced features (Off for a new host); this test uses it.
    sql(`insert into public.profile_feature (profile_id, feature, enabled) values ('${host.id}', 'discounts', true) on conflict do nothing`);
    parent = await newPerson(browser, baseURL!, "Asha");
    stranger = await newPerson(browser, baseURL!, "Ravi");
  });

  test("1 · batch by taps only: Kathak (name = the style; days + time shown beside it), 10 seats, ₹1,500 monthly; host home keeps 3 actions", async () => {
    const p = host.page;
    await p.goto("/host");
    await expect(p.getByTestId("batches-card")).toContainText("Add your first batch");
    await expect(p.getByTestId("batches-card")).toContainText("Optional");
    await p.getByTestId("batches-card").click();
    await p.waitForURL("**/host/batches");
    await p.getByRole("link", { name: "Add a batch" }).click();
    await p.waitForURL("**/host/batches/new");

    await p.getByRole("button", { name: "Kathak" }).click();
    const days = p.getByRole("group", { name: "Which days?" });
    await days.getByRole("button", { name: "Mon", exact: true }).click();
    await days.getByRole("button", { name: "Wed", exact: true }).click();
    await p.getByRole("button", { name: "4:30 PM", exact: true }).click();
    await p.getByRole("radiogroup", { name: "Age group" }).getByRole("radio", { name: "5–7" }).click();
    await p.getByRole("radiogroup", { name: "How many seats?" }).getByRole("radio", { name: "10", exact: true }).click();
    await p.getByRole("radiogroup", { name: "Fee" }).getByRole("radio", { name: "₹1,500" }).click();
    // S10d Part E: other fee types are behind Advanced features (Off for a new host), so "How is it paid?" isn't shown
    // and every new batch is monthly (the default).
    await expect(p.getByTestId("fee-cycle")).toHaveCount(0);
    await expect(p.getByTestId("batch-name")).toHaveValue("Kathak");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.getByTestId("save-batch").click();
    await p.waitForURL(/\/host\/batches\/[0-9a-f-]{36}$/);
    batchUrl = new URL(p.url()).pathname;
    await expect(p.getByTestId("roster-seats")).toContainText("0 of 10");
  });

  test("2 · paste 6 valid + 1 invalid + 1 duplicate → 6 / 1 / 1 → 6 saved; consent note shown", async () => {
    const p = host.page;
    await p.getByTestId("add-students").click();
    await p.waitForURL(/\/add$/); // its own screen, not a sheet (Aditya, 4 Dec)
    await expect(p.getByTestId("consent-note")).toHaveText("Add only parents who've agreed to join. They'll get a link to confirm.");
    await expect(p.getByTestId("seats-counter")).toHaveText("10 seats left · 0 of 10 taken");
    const lines = [
      `Asha ${parent.mobile}`,
      ...others.map((m, i) => `+91 ${m.slice(0, 5)} ${m.slice(5)} Parent${i + 1}`),
      "Ravi 12345",
      `Asha ${parent.mobile}`,
    ];
    await p.getByTestId("paste-box").fill(lines.join("\n"));
    await expect(p.getByTestId("preview-ready")).toContainText("Ready to add (6)");
    await expect(p.getByTestId("preview-invalid")).toContainText("Can't add (1)");
    await expect(p.getByTestId("preview-duplicates")).toContainText("Duplicates — won't be added (1)");
    await expect(p.getByTestId("add-pasted")).toHaveText("Add 6 students");
    await expect(p.getByTestId("seats-counter")).toHaveText("Adding 6 → 4 seats left");
    await p.getByTestId("add-pasted").click();
    await expect(p.getByTestId("roster-seats")).toContainText("6 of 10");
    expect(sql(`select count(*) from public.student where business_id = '${businessId}' and consent_state = 'host_only'`)).toBe("6");
  });

  test("3 · logged out: “4 seats left”, and no phone or name anywhere in the page or network", async ({ browser, baseURL }) => {
    const { seats, bodies } = await publicSeats(browser, baseURL!);
    expect(seats).toBe("4 seats left");
    for (const m of [parent.mobile, ...others]) {
      expect(bodies).not.toContain(m);
      expect(bodies).not.toContain(`${m.slice(0, 5)} ${m.slice(5)}`);
    }
    expect(bodies).not.toMatch(/Parent[1-5]\b/);
    expect(bodies).not.toMatch(/parent_phone|parent_name|child_first_name/);
  });

  test("4 · one by one: child name blank is fine, age group is required", async () => {
    const p = host.page;
    const seventh = randomMobile();
    await p.getByTestId("add-students").click();
    await p.getByTestId("tab-one").click();
    await p.getByTestId("one-name").fill("Meera");
    await p.getByTestId("one-phone").fill(seventh);
    await p.getByTestId("add-one").click();
    await expect(p.getByText("Pick an age group.")).toBeVisible();
    await p.getByRole("radiogroup", { name: "Age group" }).last().getByRole("radio", { name: "5–7" }).click();
    await p.getByTestId("add-one").click();
    await expect(p.getByTestId("roster-seats")).toContainText("7 of 10");
    expect(sql(`select count(*) from public.student where business_id = '${businessId}' and parent_phone = '${seventh}' and child_first_name is null`)).toBe("1");
  });

  test("5 · contacts tab only where the Contact Picker exists (never on iPhone)", async () => {
    const p = host.page;
    await p.getByTestId("add-students").click();
    const has = await p.evaluate(() => "contacts" in navigator && "ContactsManager" in window);
    await expect(p.getByTestId("tab-contacts")).toHaveCount(has ? 1 : 0);
    await expect(p.getByTestId("tab-paste")).toBeVisible(); // every phone can paste numbers
    await p.goto(batchUrl);
  });

  test("6 · 10% sibling: ₹1,500 → ₹1,350, host only — one Save with the status, Discard asks first", async () => {
    const p = host.page;
    await p.goto(batchUrl);
    await openStudent(p, others[0]!.slice(-4));
    // S7d: one "Save changes" pinned at the bottom, off until something changes; status chips wait for it too.
    const save = p.getByTestId("save-student");
    await expect(save).toBeDisabled();
    const enrolment = `select e.status from public.enrollment e join public.student s on s.id = e.student_id where s.business_id = '${businessId}' and s.parent_phone = '${others[0]}'`;
    await p.getByTestId("status-trial").click();
    await expect(p.getByTestId("status-trial")).toHaveAttribute("aria-checked", "true");
    expect(sql(enrolment)).toBe("active");
    await p.getByTestId("pct-10").click();
    await p.getByTestId("reason-sibling").click();
    await expect(p.getByTestId("fee-preview")).toContainText("₹1,350");
    await expect(save).toBeEnabled();
    // Closing with unsaved changes asks; Keep editing brings the sheet back as it was.
    await p.keyboard.press("Escape");
    await expect(p.getByText("Discard changes?")).toBeVisible();
    await p.getByRole("button", { name: "Keep editing" }).click();
    await expect(p.getByTestId("pct-10")).toHaveAttribute("aria-pressed", "true");
    await save.click();
    await expect(p.getByText("Saved", { exact: true })).toBeVisible();
    expect(sql(enrolment)).toBe("trial");
    await p.goto(batchUrl);
    await expect(p.getByTestId("fee-line").first()).toContainText("₹1,500 → ₹1,350 · 10% Sibling");
    expect(sql(`select public.fee_after_discount(1500, 10, null)`)).toBe("1350");
  });

  test("7 · invite: another number links nothing; the matching number links", async ({ browser, baseURL }) => {
    const p = host.page;
    await p.goto(batchUrl);
    await openStudent(p, parent.mobile.slice(-4));
    // Catch the WhatsApp hand-off instead of leaving the app.
    let wa = "";
    await host.context.route("https://wa.me/**", async (route) => {
      wa = route.request().url();
      await route.fulfill({ status: 200, body: "ok" });
    });
    await p.getByTestId("invite").click();
    await expect.poll(() => wa).not.toBe("");
    const text = decodeURIComponent(new URL(wa).searchParams.get("text") ?? "");
    const token = text.match(/\/join\/([A-Za-z0-9_-]{32})/)?.[1];
    expect(token).toBeTruthy();
    expect(wa).toContain(`91${parent.mobile}`);

    // Logged out: only the class name and the host's first name.
    const anon = await browser.newContext();
    await returning(anon, baseURL!);
    const a = await anon.newPage();
    await a.goto(`/join/${token}`);
    await expect(a.getByTestId("join-title")).toContainText("Priya added you to a class");
    const html = await a.content();
    expect(html).not.toContain("Sharma");
    expect(html).not.toContain(parent.mobile);
    await expect(a.getByTestId("join-signin")).toBeVisible();
    await anon.close();

    // A different number → nothing linked.
    await stranger.page.goto(`/join/${token}`);
    await stranger.page.waitForLoadState("networkidle"); // hydrated: the button's handler is attached
    await stranger.page.getByTestId("join-consent-box").check(); // S10: the consent box comes first
    await stranger.page.getByTestId("join-confirm").click();
    await expect(stranger.page.getByTestId("join-mismatch")).toBeVisible();
    expect(sql(`select count(*) from public.student where business_id = '${businessId}' and parent_profile_id = '${stranger.id}'`)).toBe("0");

    // The matching number → linked, parent_confirmed.
    await parent.page.goto(`/join/${token}`);
    await parent.page.waitForLoadState("networkidle"); // hydrated: the button's handler is attached
    await parent.page.getByTestId("join-consent-box").check(); // S10: the consent box comes first
    await parent.page.getByTestId("join-confirm").click();
    await expect(parent.page.getByTestId("join-linked")).toBeVisible();
    await parent.page.reload(); // reopening her link later still says "You're confirmed", not "already used"
    await expect(parent.page.getByTestId("join-linked")).toBeVisible();
    expect(sql(`select consent_state from public.student where business_id = '${businessId}' and parent_phone = '${parent.mobile}'`)).toBe("parent_confirmed");
    expect(sql(`select count(*) from public.audit_log where action = 'roster.parent_confirmed' and target like '%${businessId}%'`)).toBe("1");
  });

  test("8 · parent taps “Remove us” → left, a seat opens", async ({ browser, baseURL }) => {
    const p = parent.page;
    await p.goto("/activities");
    await expect(p.getByTestId("my-class")).toHaveCount(1);
    await expect(p.getByTestId("my-class")).toContainText("Kathak");
    // U7: pasted without a child name → the card still says who it is for (age band), never a phone tail.
    expect(sql(`select count(*) from public.student where business_id = '${businessId}' and parent_phone = '${parent.mobile}' and child_first_name is null`)).toBe("1");
    await expect(p.getByTestId("my-class")).toContainText("For your child · Ages 5–7");
    await expect(p.getByTestId("my-class")).not.toContainText("···");
    // Hindi + Bigger text at 320 px: the line fits.
    const narrow = await browser.newContext({ viewport: { width: 320, height: 700 } });
    await narrow.addCookies([...(await parent.context.cookies()), { name: "aangan_text", value: "large", url: baseURL! }]);
    await returning(narrow, baseURL!, "hi");
    const n = await narrow.newPage();
    await n.goto("/activities");
    await expect(n.locator("html")).toHaveAttribute("data-text", "large");
    await expect(n.getByTestId("my-class")).toContainText("आपके बच्चे के लिए · उम्र 5–7");
    expect(await noHorizontalOverflow(n)).toBe(true);
    await narrow.close();
    // S9c C-1: not on the card any more; the class page's last item, behind a confirm.
    await expect(p.getByTestId("my-class").getByTestId("leave-class")).toHaveCount(0);
    await p.getByTestId("open-class").click();
    await p.getByRole("button", { name: "Remove us from this class" }).click();
    await p.getByTestId("confirm-yes").click();
    await p.waitForURL((u) => u.pathname === "/activities");
    await expect(p.getByText(/You left on/)).toBeVisible();
    expect(sql(`select e.status from public.enrollment e join public.student s on s.id = e.student_id where s.business_id = '${businessId}' and s.parent_phone = '${parent.mobile}'`)).toBe("left");
    expect((await publicSeats(browser, baseURL!)).seats).toBe("4 seats left");
  });

  test("9 · over capacity asks first, then the public page says “Full” (never negative)", async ({ browser, baseURL }) => {
    const p = host.page;
    await p.goto(batchUrl);
    await expect(p.getByTestId("roster-seats")).toContainText("6 of 10");
    await p.getByTestId("add-students").click();
    await p.getByTestId("paste-box").fill(Array.from({ length: 5 }, () => randomMobile()).join("\n"));
    await expect(p.getByTestId("seats-counter")).toHaveText("Adding 5 → 1 over your 10 seats");
    await p.getByTestId("add-pasted").click();
    await expect(p.getByText("This batch is full")).toBeVisible();
    await p.getByTestId("confirm-yes").click();
    await expect(p.getByTestId("roster-seats")).toContainText("11 of 10");
    expect((await publicSeats(browser, baseURL!)).seats).toBe("Full");
  });

  test("10 · Excel export: warning row first, no-store, and an audit_log entry", async ({ baseURL }) => {
    const p = host.page;
    await p.goto("/host/batches");
    expect((await p.request.get("/host/batches/export")).status()).toBe(405);
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("export").click()]);
    const path = await download.path();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(path);
    const ws = wb.worksheets[0]!;
    const first = String(ws.getRow(1).getCell(1).value ?? "");
    expect(first).toContain("This file has parents' numbers — don't forward it.");
    expect(first).toContain("इस फ़ाइल में माता-पिता के नंबर हैं");
    expect(String(ws.getRow(2).getCell(1).value)).toBe("Batch");
    expect(ws.rowCount).toBe(2 + 12);
    expect(sql(`select n from public.audit_log where action = 'roster.exported' and target like '%${businessId}%' order by at desc limit 1`)).toBe("12");
    const again = await p.request.post("/host/batches/export", { headers: { origin: baseURL! } });
    expect(again.status()).toBe(200);
    expect(again.headers()["cache-control"]).toContain("no-store");
    const foreign = await p.request.post("/host/batches/export", { headers: { origin: "https://evil.example" } });
    expect(foreign.status()).toBe(403);
  });

  test("10b · S7d: the student sheet in Hindi + Bigger text at 320 px — the pinned Save and the Discard question fit", async ({ browser, baseURL }) => {
    const big = await browser.newContext({ viewport: { width: 320, height: 700 } });
    await big.addCookies([...(await host.context.cookies()), { name: "aangan_text", value: "large", url: baseURL! }]);
    await returning(big, baseURL!, "hi");
    const q = await big.newPage();
    await q.goto(batchUrl);
    await expect(q.locator("html")).toHaveAttribute("data-text", "large");
    await q.getByTestId("student-row").first().click();
    const saveBtn = q.getByTestId("save-student");
    await expect(saveBtn).toHaveText("बदलाव सेव करें");
    await expect(saveBtn).toBeInViewport();
    const fits = (sel: string) => q.locator(sel).evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1));
    expect(await fits("[data-vaul-drawer] button, [data-vaul-drawer] h2, [data-vaul-drawer] p")).toBe(true);
    expect((await saveBtn.boundingBox())!.height).toBeGreaterThanOrEqual(52);
    await q.getByTestId("status-left").click(); // the first row is never Left: this is a change
    await q.keyboard.press("Escape");
    await expect(q.getByText("बदलाव छोड़ दें?")).toBeVisible();
    expect(await fits("[data-vaul-drawer] button")).toBe(true);
    await q.getByRole("button", { name: "छोड़ दें", exact: true }).click();
    await expect(q.locator("[data-vaul-drawer]")).toHaveCount(0);
    await big.close();
  });

  test("11 · archiving marks everyone left and takes the batch off the page", async ({ browser, baseURL }) => {
    const p = host.page;
    await p.goto(batchUrl);
    await p.getByRole("button", { name: "Archive this batch" }).click();
    await expect(p.getByText("11 students will be marked as left.")).toBeVisible();
    await p.getByTestId("confirm-yes").click();
    await p.waitForURL("**/host/batches");
    expect(sql(`select count(*) from public.enrollment e join public.batch b on b.id = e.batch_id where b.business_id = '${businessId}' and e.status <> 'left'`)).toBe("0");
    const context = await browser.newContext();
    await returning(context, baseURL!);
    const pub = await context.newPage();
    await pub.goto(`/p/${code}`);
    await expect(pub.getByTestId("public-seats")).toHaveCount(0);
    await context.close();
  });

  test("12 · Hindi: batch form and roster render without overflow at 320 px", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
    await context.addCookies(await host.context.cookies());
    await returning(context, baseURL!, "hi");
    const p = await context.newPage();
    await p.goto("/host/batches/new");
    await expect(p.locator("html")).toHaveAttribute("lang", "hi");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.goto("/host/batches");
    expect(await noHorizontalOverflow(p)).toBe(true);
    // Your page (live) in Hindi: "Edit your page" + the one help sheet fit at 320 px.
    await p.goto("/host");
    await expect(p.getByTestId("edit-list")).toContainText("अपना पेज बदलें");
    await p.waitForLoadState("networkidle");
    await p.getByTestId("need-help").click();
    await expect(p.getByTestId("help-whatsapp")).toContainText("Aditya को WhatsApp करें");
    expect(await noHorizontalOverflow(p)).toBe(true);
    await context.close();
  });
});
