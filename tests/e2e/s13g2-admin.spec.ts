import ExcelJS from "exceljs";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { emailCode, hasLocalSupabase, holdLock, returning, settled, untilLive } from "./helpers";
import { expectFits, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S13g2 run 1 · ideas an admin adds, private notes and the filter on complaints, the FSSAI guide (docs/PHONE-TESTS.md
 * 144 … 146). Every rule (who may call what, one draft per word, 1 year, account deletion, more than 300 resolved, the
 * guide's versions) is proven with a fixed clock in supabase/tests/database/s13g2_admin.test.sql; this file taps through
 * the screens. All six launch switches stay Off. Ideas and the guide are app-wide, so the two phones and s9-ideas.spec
 * take turns (holdLock), and everything made here is removed at the end.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const NOTE = `Rang the host ${RUN}`;
/** A child's name Aangan has never seen, as a neighbour might type it. */
const CHILD = `Zub${RUN}`;
const SHOTS = process.env.SHOTS;
let boss: Person;
let meera: Person; // a resident who complains
let hema: Person; // a food host
let release: (() => void) | undefined;

const tidy = () => {
  sql(`delete from public.idea where slug in ('ask-jewellery', 'pottery-${RUN}', 'wide-${RUN}')`);
  sql(`delete from public.demand_request where text like '%${RUN}%'`);
  sql(`delete from public.guide_version`);
};

test.beforeAll(async () => {
  test.setTimeout(900_000);
  release = await holdLock("s9-ideas", { waitMs: 880_000, staleMs: 900_000 });
});
test.afterAll(() => {
  if (hasLocalSupabase && release) tidy();
  release?.();
});

test("setup: an admin with the authenticator, a resident, a food host", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  tidy();
  boss = await fastSignIn(browser, baseURL!, "Aditya", "Singh");
  meera = await fastSignIn(browser, baseURL!, "Meera", "Pillai");
  hema = await fastSignIn(browser, baseURL!, "Hema", "Rao", true);
  sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${hema.id}', 'launch-1', 'en')`);
  sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
       values ('${hema.id}', 'food', 'snacks', ${q(`Hema snacks ${RUN}`)}, 'tower', (select id from public.tower where code = 'A3'), '{everyone}', 'Evening snacks.', 'After 5 PM')`);
  sql(`update public.profile set last_mode = 'host' where id = '${hema.id}'`);
  sql(`update public.profile set roles = '{resident,admin}' where id = '${boss.id}'`);
  const a = boss.page;
  const address = `s13g2-${boss.mobile}@example.com`;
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
});

test("144 · Demand → Draft an idea: our label only, never a neighbour's words; publish, see it, unpublish, delete", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const a = boss.page;
  const typed = `diyas for ${CHILD} in tower a3`;
  // "jewellery" is this file's own word: s13f-week clears every "candles" and "pickles" request.
  sql(`insert into public.demand_request (profile_id, text, term) values ('${meera.id}', ${q(`jewellery ${RUN}`)}, 'jewellery'), ('${meera.id}', ${q(typed)}, ${q(typed)})`);
  await a.goto("/admin/demand");
  // The typed words are on the page to read, with no button of their own.
  const row = a.getByTestId("demand-terms").getByRole("row").filter({ hasText: CHILD });
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(a.getByTestId("demand-texts").getByRole("button", { name: "Draft an idea" })).toHaveCount(0);
  await a.getByTestId("demand-draft-jewellery").click();
  await a.waitForURL("**/admin/ideas/ask-jewellery");
  await expect(a.getByTestId("idea-edit-title")).toHaveValue("Jewellery");
  await expect(a.getByLabel(/One-line summary/)).toHaveValue("");
  await expect(a.getByTestId("idea-own-words")).toHaveText("Write this in your own words. Never say who asked.");
  // On the screen, and in everything the server sends for this address. (Not page.content(): after a tap the browser
  // still holds the Demand page's own table data in its script tags.)
  await expect(a.locator("body")).not.toContainText(CHILD, { useInnerText: true });
  const sent = await (await a.goto("/admin/ideas/ask-jewellery"))!.text();
  expect(sent).toContain("Jewellery");
  expect(sent).not.toContain(CHILD);
  // Again: the same draft opens.
  await a.goto("/admin/demand");
  await a.getByTestId("demand-draft-jewellery").click();
  await a.waitForURL("**/admin/ideas/ask-jewellery");
  expect(sql(`select count(*) from public.idea where slug like 'ask-jewellery%'`)).toBe("1");
  expect(sql(`select count(*) from public.idea i where concat_ws(' ', i.slug, i.title, i.summary, i.body) ilike '%${CHILD}%'`)).toBe("0");
  expect(sql(`select count(*) from public.audit_log l where row_to_json(l)::text ilike '%${CHILD}%'`)).toBe("0");
  // A changed form can't push a typed text through, and the answer doesn't repeat it.
  await a.goto("/admin/demand");
  await a.getByTestId("demand-draft-jewellery").locator("xpath=preceding-sibling::input[@name='term']").evaluate((el, v) => ((el as HTMLInputElement).value = v), typed);
  await a.getByTestId("demand-draft-jewellery").click();
  await expect(a.getByTestId("demand-failed")).toHaveText("Couldn't make a draft. Check your admin code and try again.");
  expect(a.url()).not.toContain(CHILD);

  // A signed-out visitor can't open the draft.
  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  await g.goto("/ideas/ask-jewellery");
  await expect(g.getByTestId("idea-title")).toHaveCount(0);

  // Unfinished: not published, and one line says what is missing.
  await a.goto("/admin/ideas");
  await a.getByTestId("admin-idea-ask-jewellery").getByTestId("admin-idea-toggle").click();
  await a.waitForURL("**/admin/ideas/ask-jewellery?m=*");
  await expect(a.getByTestId("idea-missing")).toHaveText("Not published. Still missing: One-line summary, What it is, What you need, How to start.");
  await a.getByLabel(/One-line summary/).fill("Beaded earrings, made to order.");
  await a.getByLabel(/What it is/).fill("Small batches, made to order.");
  await a.getByLabel(/What you need/).fill("Wax\nWicks");
  await a.getByLabel(/How to start/).fill("Make ten and show them to a friend");
  await a.getByTestId("idea-edit-save").click();
  await expect(a.getByTestId("ideas-ok")).toHaveText("Saved.");
  await a.getByTestId("admin-idea-ask-jewellery").getByTestId("admin-idea-toggle").click();
  await expect(a.getByTestId("ideas-ok")).toHaveText("Published. Residents can see it now.");
  await g.goto("/ideas");
  await g.getByTestId("idea-item").filter({ hasText: "Jewellery" }).click();
  await expect(g.getByTestId("idea-title")).toHaveText("Jewellery");
  await guest.close();

  // Published: no delete. Unpublish, then delete, asked once.
  await a.goto("/admin/ideas/ask-jewellery");
  await expect(a.getByTestId("idea-delete")).toHaveCount(0);
  await expect(a.getByTestId("idea-unpublish-first")).toBeVisible();
  await a.goto("/admin/ideas");
  await a.getByTestId("admin-idea-ask-jewellery").getByTestId("admin-idea-toggle").click();
  await expect(a.getByTestId("ideas-ok")).toHaveText("Unpublished. Residents can't see it now.");
  await a.getByTestId("admin-idea-ask-jewellery").getByTestId("admin-idea-edit").click();
  await a.waitForURL("**/admin/ideas/ask-jewellery");
  await a.getByTestId("idea-delete").locator("summary").click();
  await a.getByTestId("idea-delete-yes").click();
  await expect(a.getByTestId("ideas-ok")).toHaveText("Deleted.");
  await expect(a.getByTestId("admin-idea-ask-jewellery")).toHaveCount(0);
});

test("New idea with the category Other: published, opened signed out, and Host this doesn't get stuck", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const a = boss.page;
  await a.goto("/admin/ideas");
  await a.getByTestId("idea-new").locator("summary").click();
  await a.getByTestId("idea-new-choice").selectOption("idea:class:other");
  await a.getByTestId("idea-new-title").fill(`Pottery ${RUN}`);
  await a.getByTestId("idea-new-create").click();
  await a.waitForURL(`**/admin/ideas/pottery-${RUN}?ok=created`);
  await expect(a.getByTestId("idea-created")).toHaveText("Draft ready. Only you can see it.");
  await expect(a.getByTestId("idea-edit-kind")).toHaveText("Idea · Classes · Other");
  await a.getByLabel(/One-line summary/).fill("Clay on a small table.");
  await a.getByLabel(/What it is/).fill("Hand-built pots.");
  await a.getByLabel(/What you need/).fill("Clay");
  await a.getByLabel(/How to start/).fill("Try one evening");
  await a.getByTestId("idea-edit-save").click();
  await a.getByTestId(`admin-idea-pottery-${RUN}`).getByTestId("admin-idea-toggle").click();
  await expect(a.getByTestId("ideas-ok")).toHaveText("Published. Residents can see it now.");

  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  await g.goto(`/ideas/pottery-${RUN}`);
  await g.getByTestId("idea-host-this").click();
  await g.waitForURL((u) => u.pathname === "/onboarding/host" && u.searchParams.get("s") === "2");
  await expect(g.getByRole("textbox")).toHaveValue(`Pottery ${RUN}`);
  await g.getByRole("button", { name: "Continue" }).click();
  await expect(g.getByLabel("Page name")).toHaveValue(`Pottery ${RUN}`);
  await g.getByRole("button", { name: "Clubhouse" }).click();
  await expect(g.getByRole("button", { name: "Continue" })).toBeEnabled();
  await g.getByRole("button", { name: "Continue" }).click();
  await expect(g.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(g).toHaveURL(/s=4/);
  await guest.close();
});

test("145 · a private note, then a reply: the person sees the reply, never the note; the file says 1", { tag: "@critical" }, async () => {
  test.setTimeout(120_000);
  const p = meera.page;
  await p.goto("/profile/help");
  await p.getByLabel("What went wrong?").fill(`The class was locked ${RUN}`);
  await p.getByTestId("complaint-send").click();
  await expect(p.getByTestId("complaint-sent")).toContainText("Complaint sent");
  const ref = (await p.getByTestId("complaint-ref").innerText()).match(/G-\d{4,}/)![0];

  const a = boss.page;
  await a.goto("/admin/grievances");
  await expect(a.getByTestId("view-todo")).toHaveAttribute("aria-current", "page");
  const group = a.locator("tbody").filter({ hasText: ref });
  const reply = group.getByTestId("grievance-row");
  const notes = group.getByTestId("grievance-notes");
  // Two boxes, two names, two buttons: the reply says the person sees it, the note says she doesn't.
  await expect(reply.getByRole("textbox")).toHaveAccessibleName("Reply note (the person sees it)");
  await expect(notes.getByRole("textbox")).toHaveAccessibleName(`New private note for ${ref}`);
  await expect(notes).toContainText("Only you see this. The person doesn't.");
  await expect(reply).not.toContainText("Add note");
  await untilLive(notes.getByTestId("note-text"));
  await notes.getByTestId("note-text").fill(`${NOTE} on 98765 43210`);
  await notes.getByTestId("note-add").click();
  await expect(notes.getByTestId("note-body")).toHaveText(`${NOTE} on [phone]`); // the cleaned words
  await expect(notes.getByTestId("note-text")).toHaveValue("");
  const id = uuid(sql(`select id from public.grievance where ref = ${Number(ref.slice(2))}`));
  expect(sql(`select coalesce(reply_note, '-') || '|' || status from public.grievance where id = '${id}'`)).toBe("-|open");
  await reply.getByRole("textbox").fill("Sorry, it opens at five now.");
  await reply.getByTestId("acknowledge").click();
  await expect(reply).toContainText("Acknowledged");
  expect(sql(`select string_agg(body, ',') from public.grievance_note where grievance_id = '${id}'`)).toBe(`${NOTE} on [phone]`);

  // Help and complaints: the reply, not the note, also not in the page's data.
  await p.goto("/profile/help");
  await expect(p.getByTestId("my-complaints")).toContainText("Sorry, it opens at five now.");
  expect(await p.content()).not.toContain(NOTE);
  // Download my data: how many, never the words.
  await p.goto("/profile/data");
  const [download] = await Promise.all([p.waitForEvent("download"), p.getByTestId("data-download").click()]);
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await download.path());
  const rows: string[][] = [];
  book.getWorksheet("Complaints")!.eachRow((r) => rows.push((r.values as unknown[]).slice(1).map((v) => String(v ?? ""))));
  const head = rows.findIndex((r) => r.includes("Private notes (how many)"));
  expect(head).toBeGreaterThanOrEqual(0);
  const mine = rows.find((r) => r.some((c) => c.includes(`The class was locked ${RUN}`)))!;
  expect(mine[rows[head]!.indexOf("Private notes (how many)")]).toBe("1");
  book.eachSheet((ws) => ws.eachRow((r) => expect(JSON.stringify(r.values)).not.toContain(NOTE)));

  // Resolved: it leaves To do, and a note can still be added there. More than 2 fold.
  await reply.getByRole("button", { name: "Mark resolved" }).click();
  await expect(group).toHaveCount(0);
  await a.getByTestId("view-resolved").click();
  await a.waitForURL("**/admin/grievances?view=resolved");
  for (const word of ["second", "third"]) {
    await untilLive(notes.getByTestId("note-text"));
    await notes.getByTestId("note-text").fill(`${NOTE} ${word}`);
    await notes.getByTestId("note-add").click();
    await expect(notes.getByTestId("note-body").first()).toHaveText(`${NOTE} ${word}`); // newest first
  }
  await expect(notes.getByTestId("notes-older").locator("summary")).toHaveText("1 older note");
  await expect(notes.getByTestId("note-body").filter({ visible: true })).toHaveCount(2);
  // Delete asks once.
  await notes.getByTestId("note-delete").first().click();
  await notes.getByTestId("note-delete-yes").click();
  await expect(notes.getByTestId("note-body").first()).toHaveText(`${NOTE} second`);
  expect(sql(`select string_agg(action, ',' order by id) from public.audit_log where target = 'grievance:${id}'`)).toBe(
    "grievance.noted,grievance.acknowledged,grievance.replied,grievance.resolved,grievance.replied,grievance.noted,grievance.noted,grievance.note_deleted",
  );
});

test("Complaints: the filter is in the address, and the Home tiles open the right one", async () => {
  const a = boss.page;
  sql(`insert into public.grievance (profile_id, category, body, created_at, ack_due_at, resolve_due_at) values ('${meera.id}', 'privacy', ${q(`Late one ${RUN}`)}, now() - interval '30 hours', now() - interval '6 hours', now() + interval '13 days')`);
  await a.goto("/admin");
  await a.getByTestId("dash-inboxes").getByRole("link", { name: /Complaints overdue/ }).click();
  await a.waitForURL("**/admin/grievances?view=overdue");
  await expect(a.getByTestId("view-overdue")).toHaveAttribute("aria-current", "page");
  const late = a.getByTestId("grievance-row").filter({ hasText: `Late one ${RUN}` });
  await expect(late.getByTestId("timer-late")).toContainText("6 h late");
  await expect(a.getByTestId("timer")).toHaveCount(0); // everything here is late
  await a.getByTestId("kind").selectOption("privacy");
  await a.getByTestId("kind-show").click();
  await a.waitForURL("**/admin/grievances?view=overdue&kind=privacy");
  await expect(late).toHaveCount(1);
  await a.getByTestId("view-todo").click();
  await a.waitForURL("**/admin/grievances?kind=privacy");
  await expect(late).toHaveCount(1);
  sql(`delete from public.grievance where profile_id = '${meera.id}' and category = 'privacy'`);
  await a.goto("/admin/grievances?view=overdue&kind=payment");
  if (sql(`select count(*) from public.grievance where category = 'payment' and private.grievance_late(grievance)`) === "0") {
    await expect(a.getByTestId("grievances-none")).toHaveText("No complaints here. See all");
    await expect(a.getByRole("link", { name: "See all" })).toHaveAttribute("href", "/admin/grievances?view=all");
  }
  await a.goto("/admin");
  await expect(a.getByTestId("dash-inboxes").getByRole("link", { name: /Complaints open/ })).toHaveAttribute("href", "/admin/grievances");
});

test("146 · the FSSAI guide: one line changed in both languages shows to a food host in both, with the date", async ({ browser, baseURL }, info) => {
  test.setTimeout(150_000);
  const h = hema.page;
  await h.goto("/host/food/fssai");
  const guide = h.getByTestId("fssai-guide");
  await expect(guide).toContainText("Pay the fee online (₹100 a year at last check).");
  await expect(guide.getByTestId("guide-checked")).toHaveCount(0); // built-in words: no date to state

  const a = boss.page;
  await a.goto("/admin");
  await a.getByRole("link", { name: "FSSAI guide" }).click();
  await a.waitForURL("**/admin/guide");
  await expect(a.getByTestId("guide-builtin")).toBeVisible();
  await untilLive(a.getByTestId("guide-save"));
  await a.getByLabel("Step 5 · English").fill("Pay the fee online (₹120 a year at last check).");
  await a.getByLabel("Step 5 · Hindi").fill("फ़ीस ऑनलाइन भरें (पिछली बार देखा तब ₹120 साल का)।");
  await a.getByTestId("guide-date").fill("2026-12-01");
  await a.getByTestId("guide-save").click();
  await expect(a.getByTestId("guide-answer")).toHaveText("Saved. Hosts see it now.");
  // Only spaces in one box: refused, and what was typed stays.
  await a.getByLabel("Fact 1 · English").fill("   ");
  await a.getByTestId("guide-save").click();
  await expect(a.getByTestId("guide-answer")).toHaveText("Not saved. Fill in all 16 boxes, and pick a date that isn't in the future.");
  await expect(a.getByLabel("Step 5 · English")).toHaveValue("Pay the fee online (₹120 a year at last check).");
  expect(sql("select count(*) from public.guide_version")).toBe("1");

  await h.reload();
  await expect(guide).toContainText("₹120 a year at last check");
  await expect(guide).toContainText("Basic Registration (Form A)"); // the other lines as they were
  await expect(guide.getByTestId("guide-checked")).toHaveText("Checked on 1 Dec 2026");
  await expect(h.getByTestId("foscos-link")).toHaveAttribute("href", "https://foscos.fssai.gov.in");
  for (const v of [{ locale: "hi", large: false }, { locale: "hi", large: true }, { locale: "en", large: true }] as const) {
    const small = await sameUser(browser, baseURL!, hema, { width: 320, ...v });
    await small.page.goto("/host/food/fssai");
    const g = small.page.getByTestId("fssai-guide");
    await expect(g).toContainText(v.locale === "hi" ? "₹120 साल का" : "₹120 a year");
    await expect(g.getByTestId("guide-checked")).toContainText(v.locale === "hi" ? "आख़िरी बार देखा" : "Checked on");
    await expectFits(small.page, info, `fssai guide 320 ${v.locale} ${v.large ? "bigger" : "normal"}`);
    if (SHOTS) await small.page.screenshot({ path: `${SHOTS}/host-fssai-320-${v.locale}${v.large ? "-bigger" : ""}-${info.project.name.replace(" ", "")}.png`, fullPage: true });
    await small.context.close();
  }
});

test("Nobody else gets in, and the admin screens fit 320 px", { tag: "@critical" }, async ({ browser, baseURL }, info) => {
  test.setTimeout(150_000);
  for (const who of [meera, hema]) {
    await who.page.goto("/admin/guide");
    await expect(who.page.getByTestId("guide-save")).toHaveCount(0);
    await who.page.goto("/admin/grievances?view=all");
    await expect(who.page.getByTestId("grievance-views")).toHaveCount(0);
  }
  // Worst cases: one long unbroken word typed as a need, in a complaint and in four notes (144's two asks are still there).
  const long = `${"averyveryverylongword".repeat(3)} ${RUN}`;
  sql(`insert into public.demand_request (profile_id, text, term) values ('${meera.id}', ${q(long)}, ${q(long)})`);
  sql(`insert into public.grievance (profile_id, category, body) values ('${meera.id}', 'app', ${q(`${"Averyveryverylongword".repeat(6)} ${RUN}`)})`);
  sql(`insert into public.grievance_note (grievance_id, body, created_at) select g.id, repeat('Longnoteword', 12) || ' ' || n, now() - n * interval '1 hour' from public.grievance g, generate_series(1, 4) n where g.body like '%${RUN}' and g.category = 'app' and g.status = 'open'`);
  // Its own idea: only @critical tests run before a merge, so nothing here may lean on the "Other" test above.
  sql(`insert into public.idea (slug, kind, type, category, title, summary, rules, sort)
       values ('wide-${RUN}', 'idea', 'class', 'other', ${q(long)}, '---', '{truth,parents,photos,excluded}', 100)`);
  const v = await sameUser(browser, baseURL!, boss, { width: 320, locale: "en", large: false });
  for (const [name, path, ready] of [
    ["complaints", "/admin/grievances", "grievance-views"],
    ["ideas", "/admin/ideas?e=create", "idea-new-create"],
    ["idea-editor", `/admin/ideas/wide-${RUN}`, "idea-edit-save"],
    ["demand", "/admin/demand", "demand-draft-jewellery"],
    ["guide", "/admin/guide", "guide-save"],
  ] as const) {
    await v.page.goto(path);
    await expect(v.page.getByTestId(ready)).toBeVisible();
    await settled(v.page);
    // Against 320 itself: in the Pixel emulation window.innerWidth grows with a page that is too wide.
    expect(await v.page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(320);
    if (SHOTS) await v.page.screenshot({ path: `${SHOTS}/admin-${name}-320-${info.project.name.replace(" ", "")}.png`, fullPage: name !== "complaints" });
  }
  await v.context.close();
  // On the laptop a long word (a pasted link) must not push the buttons off the table.
  await boss.page.setViewportSize({ width: 1280, height: 860 });
  for (const [path, table] of [["/admin/grievances", boss.page.getByTestId("grievance-row").first()], ["/admin/demand", boss.page.getByTestId("demand-terms")]] as const) {
    await boss.page.goto(path);
    await expect(table).toBeVisible();
    const sideways = await table.evaluate((el) => { const box = el.closest(".overflow-x-auto")!; return box.scrollWidth - box.clientWidth; });
    expect(sideways, path).toBeLessThanOrEqual(1);
  }
  if (SHOTS) {
    for (const [name, path] of [["complaints", "/admin/grievances"], ["ideas", "/admin/ideas"], ["idea-editor", `/admin/ideas/wide-${RUN}`], ["demand", "/admin/demand"], ["guide", "/admin/guide"]] as const) {
      await boss.page.goto(path);
      await settled(boss.page);
      await boss.page.screenshot({ fullPage: name === "complaints", path: `${SHOTS}/admin-${name}-${info.project.name.replace(" ", "")}.png` });
    }
  }
});
