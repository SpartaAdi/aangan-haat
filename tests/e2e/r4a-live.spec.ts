import ExcelJS from "exceljs";
import type { Browser, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { FAKE_SMS_CODE, emailCode, hasLocalSupabase, randomMobile, returning, settled, watchRequests, toChoices } from "./helpers";
import { q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { newBatch, newPage } from "./r2b-seed";
import { beforeSignIn, checkAndSend, onStep, pageOf, sendFlat, tapTooEarly, taps } from "./setup-helpers";
import { totp } from "./totp";

/**
 * Redesign R4a · from "I teach dance at home" to a page neighbours can find (docs/plans/redesign/PLAN.md part 8).
 *  1. The whole road in one sitting, with its taps counted: one page, one batch, one send, one tick with version and time.
 *  2. Aditya's yes, the ready WhatsApp message in the host's language, his note, Go live, and then one thing to do.
 *  3. Nothing goes live early: not without the yes to the page, the photos, the flat, and for food the FSSAI number.
 *  4. "What's left" names only what the host still has to do. Nobody sees another host's draft.
 *  5. A page with batches shows no "For". Download my data has the tick, the declaration and the FSSAI checks: own rows only.
 * The rules themselves, with every role, are pgTAP r4a_become_host.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const RUN = tag();
const digits = (v: string) => v.replace(/\D/g, "");
const state = (id: string) => sql(`select status || ' ' || (sent_at is not null) || ' ' || (page_ok_at is not null) from public.business where id = '${uuid(id)}'`);
const publicPage = async (p: Page, code: unknown) => (await p.request.get(`/p/${String(code)}`)).status();
/** What Aditya does on Photos and Flats (admin.spec and host-page.spec tap through those two screens). */
const photosOk = (id: string) => sql(`update public.business_photo set status = 'live', moved_at = now(), decided_at = now() where business_id = '${uuid(id)}' and status = 'pending'`);
const flatOk = (person: string) => {
  sql(`update public.verification_request set status = 'approved', file_path = null, decided_at = now() where profile_id = '${uuid(person)}' and status = 'pending'`);
  sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-1507', tower_id = (select id from public.tower where code = 'B2') where id = '${uuid(person)}'`);
};
const pageOk = (id: string) => sql(`update public.business set page_ok_at = now() where id = '${uuid(id)}'`);
/** Go live straight at the database, past every screen. */
const force = (person: string, id: string) => {
  const claims = JSON.stringify({ sub: uuid(person), role: "authenticated" });
  return () => sql(`begin; set local role authenticated; set local request.jwt.claims = '${claims}'; select public.business_publish('${uuid(id)}'); rollback;`);
};

async function openConsole(browser: Browser, baseURL: string): Promise<Person> {
  const a = await fastSignIn(browser, baseURL, "Aditya", "Singh");
  sql(`update public.profile set roles = '{resident,admin}' where id = '${uuid(a.id)}'`);
  const address = `r4a-${digits(a.mobile)}@example.com`;
  await a.page.goto("/admin");
  await a.page.getByLabel("Email").fill(address);
  await a.page.getByRole("button", { name: "Send a code to this email" }).click();
  await a.page.getByLabel("Code from the email").fill(await emailCode(address));
  await a.page.getByRole("button", { name: "Add this email" }).click();
  await a.page.getByRole("button", { name: "Show the QR code" }).click();
  await a.page.getByLabel("6-digit code").fill(totp((await a.page.locator("code").innerText()).trim()));
  await a.page.getByRole("button", { name: "Confirm and open the console" }).click();
  await expect(a.page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  return a;
}

/** A host who has sent a page, by hand from the flat on; everything before that is in r4a-setup.spec.ts. */
async function sentPage(browser: Browser, baseURL: string, first: string, kind: "class" | "food" = "class") {
  const h = await fastSignIn(browser, baseURL, first, "Rao", true);
  await beforeSignIn(h.page, kind);
  await sendFlat(h.page);
  if (kind === "food") {
    await onStep(h.page, "food");
    await settled(h.page);
    await h.page.locator("#fssai").fill("22420000000019");
    for (let i = 1; i <= 6; i++) await h.page.getByTestId(`decl-${i}`).check();
    await h.page.getByTestId("setup-next").click();
  }
  await checkAndSend(h.page);
  // A name of its own, so that a list with other tests' pages can't be read for this one.
  sql(`update public.business set name = ${q(`${first} ${kind} ${RUN}`)} where owner_id = '${uuid(h.id)}'`);
  return { ...h, biz: pageOf(h.id) };
}

test("R4a-20 · a neighbour, never signed in: “I teach dance at home” → sent for checking in one sitting, 28 taps, once", { tag: "@critical" }, async ({ context, baseURL }) => {
  test.setTimeout(120_000);
  await returning(context, baseURL!);
  // Every "setup_step" the screens count on the way (Privacy: "how far you got when setting up a page").
  const counted: string[] = [];
  await context.exposeBinding("__counted", (_, e) => void counted.push(JSON.stringify(e)));
  await context.addInitScript(() =>
    window.addEventListener("aangan-track", (e) => {
      const d = (e as CustomEvent<{ event: string; props?: unknown }>).detail;
      if (d.event === "setup_step") (window as unknown as { __counted: (v: unknown) => void }).__counted(d.props);
    }),
  );
  const p = await context.newPage();
  const mobile = randomMobile();
  await p.goto("/onboarding/host");
  taps.n = 0;
  await beforeSignIn(p, "class");
  await p.waitForURL("**/signin**");
  await settled(p);
  await p.getByLabel("Mobile number").fill(mobile);
  const tap = async (name: string) => {
    taps.n += 1;
    await p.getByRole("button", { name }).click();
  };
  await tap("Send code by SMS");
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  await settled(p);
  await p.getByLabel("First name").fill("Meera");
  taps.n += 1; // F3 (A7): "Next", to the second of the two short screens
  await toChoices(p);
  // Consent as before: two ticks, by hand, never made for them.
  for (const name of ["I am 18 or older", "I accept the Terms of Use and Privacy Notice"]) {
    await expect(p.getByLabel(name)).not.toBeChecked();
    taps.n += 1;
    await p.getByLabel(name).check({ force: true });
  }
  await tap("Agree and continue");
  await sendFlat(p);

  // The page as neighbours will read it, then the agreement, then the button.
  await onStep(p, "send");
  await settled(p);
  await expect(p.getByTestId("setup-step")).toHaveText("Step 8 of 8");
  const preview = p.getByTestId("page-preview");
  for (const words of ["Meera's Dance class", "Tower B2", "Mon, Wed, Fri · 5–6 PM", "₹1,500"]) await expect(preview).toContainText(words);
  await expect(preview.locator("img").first()).toBeVisible();
  await expect(p.locator("main")).not.toContainText("1507");
  await expect(p.getByTestId("host-agreement-lines").getByRole("listitem")).toHaveCount(6);
  await expect(p.getByTestId("host-agreement-tick")).not.toBeChecked();

  const id = sql(`select id from public.profile where phone = '91${mobile}'`);
  const biz = () => pageOf(id);
  // Too early: the button says what is missing, and nothing is stored.
  await tapTooEarly(p.getByTestId("setup-send"));
  await expect(p.getByTestId("need-bio")).toBeVisible();
  expect(sql(`select count(*) from public.host_agreement_acceptance where profile_id = '${uuid(id)}'`)).toBe("0");
  expect(biz().sent_at).toBeNull();

  await p.locator("textarea[name=text]").fill("I have taught Kathak at home for six years. Small groups.");
  taps.n += 1;
  await p.getByTestId("host-agreement-tick").check();
  // A shaky finger: two taps in one go. It is sent once.
  taps.n += 1;
  await p.getByTestId("setup-send").dblclick();
  await expect(p.getByTestId("setup-sent")).toBeVisible({ timeout: 20_000 });
  await expect(p.getByTestId("setup-sent")).toContainText("You get a WhatsApp message when it's ready. Then tap Go live.");
  // F3 (A7): 28, one more than R4a's 27. Name and choices are two short screens now, with "Next" between them.
  expect(taps.n, "taps from the first screen to “Sent”").toBeLessThanOrEqual(28);
  // The count: each screen by its name, from the first to "sent", and nothing about the page or the person.
  await expect.poll(() => [...new Set(counted)]).toEqual(["kind", "basics", "first", "photos", "states", "signin", "flat", "send", "sent"].map((step) => JSON.stringify({ step })));

  const b = biz();
  expect(state(b.id)).toBe("draft true false");
  expect(sql(`select count(*) from public.business where owner_id = '${uuid(id)}'`)).toBe("1");
  expect(sql(`select name || '|' || array_to_string(days, ',') || '|' || start_time || '|' || end_time || '|' || age_band || '|' || capacity || '|' || fee_amount || '|' || fee_cycle from public.batch where business_id = '${b.id}'`)).toBe("Dance|1,3,5|17:00|18:00|5-7|12|1500|monthly");
  expect(sql(`select count(*) from public.business_photo where business_id = '${b.id}' and status = 'pending'`)).toBe("2");
  expect(b.host_answers).toEqual({ smoke_free: true, pets: false, air_purifier: false, camera: false, first_aid: false, separate_area: false, parents_watch: false });
  expect(sql(`select version || '|' || locale || '|' || (accepted_at > now() - interval '5 minutes') from public.host_agreement_acceptance where profile_id = '${uuid(id)}'`)).toBe("launch-1|en|true");
  expect(sql(`select count(*) from public.audit_log where actor_id = '${uuid(id)}' and action = 'page.sent'`)).toBe("1");
  expect(sql(`select status || ' ' || flat_no from public.verification_request where profile_id = '${uuid(id)}'`)).toBe("pending B2-1507");

  // Nobody can open it, and the host has nothing to do and no button that promises more.
  expect(await publicPage(p, b.page_code)).toBe(404);
  await p.getByTestId("sent-next").click();
  await p.waitForURL("**/host/students**");
  await p.goto("/host/today");
  await expect(p.getByTestId("page-sent")).toBeVisible();
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  await p.goto("/host");
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");
  await expect(p.getByTestId("whats-left")).toHaveCount(0);
  for (const k of ["page", "photos", "flat"]) await expect(p.getByTestId(`checking-${k}`)).toBeVisible();
  expect(force(id, b.id), "not even past the screens").toThrow(/checklist not done/);
  // Set-up has nothing left to ask: its address opens the page itself instead of starting again.
  await p.goto("/onboarding/setup");
  await p.waitForURL("**/host");
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");
});

test("R4a-21 · Aditya's yes → the ready message in the host's language → his note → Go live → one thing to do", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const h = await sentPage(browser, baseURL!, `Kavita${RUN}`);
  sql(`update public.profile set locale = 'hi' where id = '${uuid(h.id)}'`);
  const name = String(h.biz.name);
  const admin = await openConsole(browser, baseURL!);
  const a = admin.page;
  await a.goto("/admin/pages");
  await settled(a);
  const card = a.getByTestId("page-check").filter({ hasText: name });
  // Every word a neighbour will read stands there, and what else waits.
  for (const words of ["I have taught Kathak at home for six years", "₹1,500", "Smoke-free home: Yes", "Pets at home: No"]) await expect(card).toContainText(words);
  await expect(card.getByTestId("check-waits")).toContainText("Photos");
  await expect(card.getByTestId("check-waits")).toContainText("Flat");
  await expect(card).not.toContainText("1507"); // the flat is on Flats, not here
  await card.getByTestId("page-ok").click();
  await expect(card.getByTestId("page-ok")).toHaveCount(0);
  await expect(card).toContainText("You said the page is fine");
  expect(state(h.biz.id)).toBe("draft true true");
  expect(sql(`select count(*) from public.audit_log where actor_id = '${uuid(admin.id)}' and target = 'business:${h.biz.id}' and action = 'page.accepted'`)).toBe("1");

  // One yes of three: nothing to go live with yet.
  await h.page.goto("/host/today");
  await expect(h.page.getByTestId("page-sent")).toBeVisible();
  await expect(h.page.getByTestId("go-live")).toHaveCount(0);
  expect(force(h.id, h.biz.id)).toThrow(/checklist not done/);
  photosOk(h.biz.id);
  await h.page.reload();
  await expect(h.page.getByTestId("go-live")).toHaveCount(0);
  expect(force(h.id, h.biz.id)).toThrow(/checklist not done/);
  flatOk(h.id);

  // The last yes: the message is ready, in Hindi because the host reads Hindi. Aangan sends nothing by itself.
  await a.goto("/admin/pages");
  await settled(a);
  const ready = a.getByTestId("ready-hosts").locator("div", { hasText: name }).first();
  await expect(ready).toBeVisible();
  const popup = a.waitForEvent("popup").catch(() => null);
  await ready.getByRole("button", { name: `Tell Kavita${RUN} on WhatsApp` }).click();
  await (await popup)?.close().catch(() => undefined);
  const message = a.getByTestId("wa-message").first();
  await expect(message).toContainText(`नमस्ते Kavita${RUN}`);
  await expect(message).toContainText("“लाइव करें” दबाएँ");
  await expect(message).toContainText("/host/today");
  await expect(a.getByTestId("wa-link").first()).toHaveAttribute("href", new RegExp(`wa\\.me/91${digits(h.mobile)}\\?text=`));
  expect(sql(`select count(*) from public.audit_log where actor_id = '${uuid(admin.id)}' and target = 'host:${h.biz.id}' and reason = 'page_ready'`)).toBe("1");
  await admin.context.close();

  // The host opens the link: Aditya's words, exactly, and the button right under them.
  const p = h.page;
  await p.goto("/host/today");
  const note = p.getByTestId("ready-note");
  await expect(note).toContainText(`Your page is ready, Kavita${RUN}. Tap Go live and your neighbours can find it. Stuck anywhere? Write to me.`);
  await expect(note).toContainText("Aditya");
  await expect(note).not.toContainText(/verified|approved/i);
  await expect(p.getByTestId("ready-write")).toHaveAttribute("href", /wa\.me\//);
  const hindi = await sameUser(browser, baseURL!, h, { width: 320, locale: "hi", large: true });
  await hindi.page.goto("/host/today");
  await expect(hindi.page.getByTestId("ready-note")).toContainText(`आपका पेज तैयार है, Kavita${RUN}। “लाइव करें” दबाएँ, फिर पड़ोसी इसे देख सकते हैं। कहीं अटकें तो मुझे लिखें।`);
  await expect(hindi.page.getByTestId("go-live")).toHaveText("लाइव करें");
  await hindi.context.close();
  expect(await publicPage(p, h.biz.page_code)).toBe(404);

  // Two taps in one go: live once.
  const idle = watchRequests(p);
  await p.getByTestId("go-live").dblclick();
  await expect(p.getByTestId("live-now")).toContainText("You're live!");
  await expect(p.getByTestId("ready-note")).toHaveCount(0);
  expect(sql(`select status from public.business where id = '${h.biz.id}'`)).toBe("live");
  expect(sql(`select count(*) from public.audit_log where action = 'page.published' and target = 'business:${h.biz.id}'`)).toBe("1");
  // One thing to do: share it, with Copy beside it. Nothing else asks in this visit.
  await settled(p);
  await expect(p.getByTestId("live-now").getByTestId("share-whatsapp")).toHaveAttribute("href", /wa\.me\/\?text=/);
  await expect(p.getByTestId("live-now").getByRole("button", { name: /Copy/ })).toBeVisible();
  // The visit is taken: no other card may ask, also not one whose code arrives late.
  await expect.poll(() => p.evaluate(() => (JSON.parse(localStorage.getItem("aangan.prompts.v1") ?? "{}") as { asked?: string }).asked)).toBe("live");
  await idle();
  await p.reload();
  await settled(p);
  await expect(p.getByTestId("live-now")).toBeVisible();
  await expect(p.locator('[data-testid^="prompt-"], [data-testid^="passkey-offer"], [data-testid^="alerts-ask"], [role="dialog"]')).toHaveCount(0);
  // A neighbour without an account opens it.
  const guest = await browser.newContext();
  const g = await guest.newPage();
  await g.goto(`/p/${String(h.biz.page_code)}`);
  await expect(g.getByRole("heading", { level: 1, name })).toBeVisible();
  const html = await g.content();
  for (const secret of ["B2-1507", digits(h.mobile), "Rao"]) expect(html).not.toContain(secret);
  await guest.close();
  await h.context.close();
});

test("R4a-22 · food: page, photos and flat are through, the FSSAI number isn't → no Go live, not even past the screens", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await sentPage(browser, baseURL!, "Sunita", "food");
  pageOk(h.biz.id);
  photosOk(h.biz.id);
  flatOk(h.id);
  const p = h.page;
  await p.goto("/host");
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");
  await expect(p.getByTestId("being-checked").getByRole("listitem")).toHaveText(["Your FSSAI number"]);
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  expect(force(h.id, h.biz.id)).toThrow(/checklist not done/);
  // Not accepted: it is the host's turn again, with the reason, and still no way round it.
  sql(`update public.business set fssai_status = 'rejected' where id = '${h.biz.id}'; insert into public.fssai_check (business_id, fssai_no, decision, reason) values ('${h.biz.id}', '22420000000019', 'rejected', 'not_found')`);
  await p.reload();
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "fix");
  await expect(p.getByTestId("whats-left").getByRole("listitem")).toHaveCount(1);
  await expect(p.getByTestId("left-fssai")).toBeVisible();
  expect(force(h.id, h.biz.id)).toThrow(/checklist not done/);
  sql(`update public.business set fssai_status = 'checked' where id = '${h.biz.id}'`);
  await p.reload();
  await p.getByTestId("go-live").click();
  await expect(p.getByTestId("live-now")).toBeVisible();
  expect(sql(`select status from public.business where id = '${h.biz.id}'`)).toBe("live");
  await h.context.close();
});

test("R4a-23 · What's left: a photo that wasn't accepted comes back with its reason; the list goes when nothing is left", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await sentPage(browser, baseURL!, "Leela");
  const p = h.page;
  await p.goto("/host");
  await expect(p.getByTestId("whats-left")).toHaveCount(0);
  await expect(p.getByTestId("checking-photos")).toBeVisible();
  sql(`update public.business_photo set status = 'rejected', reason = 'children', decided_at = now() where id = (select id from public.business_photo where business_id = '${h.biz.id}' order by sort limit 1)`);
  await p.reload();
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "fix");
  await expect(p.getByTestId("left-photos")).toContainText("Add 1 more photo of the space");
  await expect(p.getByTestId("left-photos")).toContainText("1 photo not accepted, see why");
  await expect(p.getByTestId("whats-left").getByRole("listitem")).toHaveCount(1);
  // Today says the same, with one tap to it.
  await p.goto("/host/today");
  await expect(p.getByTestId("page-fix")).toBeVisible();
  await p.goto("/host");
  await p.getByTestId("left-photos").click();
  await p.waitForURL("**/host/photos");
  await expect(p.getByText("Reason: a child is in the photo")).toBeVisible();
  // Another photo sent: the list is gone.
  sql(`insert into public.business_photo (business_id, status, width, height, review_mode, submitted_at) values ('${h.biz.id}', 'pending', 800, 600, 'pre', now())`);
  await p.goto("/host");
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");
  await expect(p.getByTestId("whats-left")).toHaveCount(0);
  await h.context.close();
});

test("R4a-24 · another host never sees a draft, its photos or its paper", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await sentPage(browser, baseURL!, "Asha");
  const x = await fastSignIn(browser, baseURL!, "Dev", "Khanna", true);
  await x.context.addCookies([{ name: "aangan_page", value: h.biz.id, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
  for (const path of ["/onboarding/setup", "/onboarding/setup?s=send", "/onboarding/setup?s=photos", "/host", "/host/today", "/host/photos", "/host/publish"]) {
    await x.page.goto(path);
    await expect(x.page.locator("main").last(), path).toBeVisible();
    const html = await x.page.content();
    for (const secret of [String(h.biz.name), h.biz.id, "six years", "B2-1507"]) expect(html.replaceAll(/\/_next\/static\/[^"']+/g, ""), `${path}: ${secret}`).not.toContain(secret);
  }
  expect(await publicPage(x.page, h.biz.page_code)).toBe(404);
  const claims = JSON.stringify({ sub: uuid(x.id), role: "authenticated" });
  const as = (query: string) => sql(`begin; set local role authenticated; set local request.jwt.claims = '${claims}'; ${query}; rollback;`);
  expect(as(`select count(*) from public.business where id = '${h.biz.id}'`)).toBe("0");
  expect(as(`select count(*) from public.business_photo where business_id = '${h.biz.id}'`)).toBe("0");
  expect(as("select count(*) from public.verification_request")).toBe("0");
  expect(as("select public.my_setup()")).toBe("[]");
  expect(force(x.id, h.biz.id)).toThrow(/not your page/);
  await x.context.close();
  await h.context.close();
});

test("R4a-25 · a page with batches shows no “For” (the batches say the ages); a page without batches keeps it", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const h = await fastSignIn(browser, baseURL!, "Priya", "Nair", true);
  const withBatch = newPage(h.id, "class", "dance", `Dance ${RUN}`);
  const without = newPage(h.id, "class", "art_craft", `Art ${RUN}`);
  sql(`update public.business set audience = '{5-7,8-10}' where id in ('${withBatch}', '${without}')`);
  newBatch(withBatch, `Juniors ${RUN}`);
  const code = (id: string) => sql(`select page_code from public.business where id = '${id}'`);
  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  await g.goto(`/p/${code(withBatch)}`);
  await expect(g.getByRole("heading", { level: 1, name: `Dance ${RUN}` })).toBeVisible();
  await expect(g.locator("dt").filter({ hasText: /^For$/ })).toHaveCount(0);
  await expect(g.locator("main")).toContainText(/Ages 5–7|5–7 yrs/);
  await g.goto(`/p/${code(without)}`);
  await expect(g.locator("dt").filter({ hasText: /^For$/ })).toHaveCount(1);
  await expect(g.locator("main")).toContainText("Ages 5–7 · Ages 8–10");
  // Search and filters stay as they are: a page with batches is found by its batches' ages, one without by its own.
  await g.goto(`/?q=${RUN}&age=5-7`);
  await expect(g.getByText(`Dance ${RUN}`).first()).toBeVisible();
  await expect(g.getByText(`Art ${RUN}`).first()).toBeVisible();
  await g.goto(`/?q=${RUN}&age=8-10`);
  await expect(g.getByText(`Art ${RUN}`).first()).toBeVisible();
  await expect(g.getByText(`Dance ${RUN}`)).toHaveCount(0);
  await guest.close();
  await h.context.close();
});

test("R4a-26 · Download my data: the Host Agreement tick, the food declaration and the FSSAI checks are in it; another host's are not", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const cook = await fastSignIn(browser, baseURL!, `Rekha${RUN}`, "Rao", true);
  const other = await fastSignIn(browser, baseURL!, `Nisha${RUN}`, "Shah", true);
  const own: Record<string, string> = {};
  for (const [who, no, page] of [[cook, "11111111111111", `Rekha tiffin ${RUN}`], [other, "99999999999999", `Nisha sweets ${RUN}`]] as const) {
    const id = newPage(who.id, "food", "tiffin", page);
    own[who.id] = id;
    sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${uuid(who.id)}', 'launch-1', 'en');
         insert into public.food_declaration (business_id, accepted_by, text_version) values ('${id}', '${uuid(who.id)}', 'food-1');
         insert into public.fssai_check (business_id, fssai_no, decision) values ('${id}', '${no}', 'checked')`);
  }
  await cook.page.goto("/profile/data");
  const [download] = await Promise.all([cook.page.waitForEvent("download"), cook.page.getByTestId("data-download").click()]);
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await download.path());
  const all: string[] = [];
  book.eachSheet((ws) => {
    all.push(`# ${ws.name}`);
    ws.eachRow((r) => all.push((r.values as unknown[]).map((v) => String(v ?? "")).join(" | ")));
  });
  const text = all.join("\n");
  for (const words of [`Rekha tiffin ${RUN}`, "launch-1", "food-1", "11111111111111"]) expect(text).toContain(words);
  for (const secret of [`Nisha${RUN}`, `Nisha sweets ${RUN}`, "99999999999999", digits(other.mobile)]) expect(text).not.toContain(secret);
  await cook.context.close();
  await other.context.close();
});

test("R4a-27 · sending with no connection, or while the agreement changes: nothing is lost, nothing goes twice, and a new text asks for a new tick", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await fastSignIn(browser, baseURL!, "Usha", "Rao", true);
  const p = h.page;
  await beforeSignIn(p, "class");
  await sendFlat(p);
  await onStep(p, "send");
  await settled(p);
  const words = "I have taught Kathak at home for six years. Small groups.";
  await p.locator("textarea[name=text]").fill(words);
  await p.getByTestId("host-agreement-tick").check();
  const agreed = () => sql(`select count(*) from public.host_agreement_acceptance where profile_id = '${uuid(h.id)}'`);

  // The lift: no connection.
  await h.context.setOffline(true);
  await p.getByTestId("setup-send").click();
  await expect(p.getByText("Not sent yet. Check your internet and tap again. Your words are still here.")).toBeVisible();
  await expect(p.locator("textarea[name=text]")).toHaveValue(words);
  await expect(p.getByTestId("host-agreement-tick")).toBeChecked();
  expect(pageOf(h.id).sent_at).toBeNull();
  await h.context.setOffline(false);

  // The text on this phone is an older one than the one in force: not accepted, nothing stored, and the box is empty again.
  await p.route("**/onboarding/setup**", async (r) => {
    const body = r.request().postData();
    if (r.request().method() === "POST" && body?.includes("launch-1")) await r.continue({ postData: body.replace("launch-1", "launch-0") });
    else await r.continue();
  });
  await p.getByTestId("setup-send").click();
  await expect(p.getByText("The Host Agreement has changed. Read it and tick again.")).toBeVisible();
  await expect(p.getByTestId("host-agreement-tick")).not.toBeChecked();
  expect(agreed()).toBe("0");
  expect(pageOf(h.id).sent_at).toBeNull();
  await p.unroute("**/onboarding/setup**");
  await tapTooEarly(p.getByTestId("setup-send"));
  await expect(p.getByTestId("need-agreement")).toBeVisible();
  await p.getByTestId("host-agreement-tick").check();
  await p.getByTestId("setup-send").click();
  await expect(p.getByTestId("setup-sent")).toBeVisible();
  expect(agreed()).toBe("1");
  expect(sql(`select bio from public.business where owner_id = '${uuid(h.id)}'`)).toBe(words);
  expect(sql(`select count(*) from public.audit_log where actor_id = '${uuid(h.id)}' and action = 'page.sent'`)).toBe("1");
  await h.context.close();
});

test("R4a-28 · without the 18+ tick and the terms there is no set-up, no page and no sending", { tag: "@critical" }, async ({ context, baseURL }) => {
  test.setTimeout(90_000);
  await returning(context, baseURL!);
  const p = await context.newPage();
  const mobile = randomMobile();
  await p.goto("/onboarding/host");
  await beforeSignIn(p, "class");
  await p.waitForURL("**/signin**");
  await settled(p);
  await p.getByLabel("Mobile number").fill(mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  const id = sql(`select id from auth.users where phone = '91${mobile}'`);
  // The number is confirmed, the ticks aren't there: every way into set-up leads back to them.
  for (const path of ["/onboarding/setup", "/onboarding/setup?s=send", "/host", "/host/today", "/host/photos"]) {
    await p.goto(path);
    await p.waitForURL("**/signin/name");
  }
  await settled(p);
  await p.getByLabel("First name").fill("Meera");
  await toChoices(p);
  await p.getByRole("button", { name: "Agree and continue" }).click({ force: true });
  await expect(p).toHaveURL(/\/signin\/name/);
  expect(sql(`select count(*) from public.business where owner_id = '${uuid(id)}'`)).toBe("0");
  // Past the screens: a page put there by hand can't be sent either.
  const page = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience) values ('${uuid(id)}', 'class', 'dance', ${q(`No ticks ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}') returning id`));
  const claims = JSON.stringify({ sub: uuid(id), role: "authenticated" });
  expect(() => sql(`begin; set local role authenticated; set local request.jwt.claims = '${claims}'; select public.business_send('${page}', 'launch-1', 'en'); rollback;`)).toThrow(/ERROR/);
  expect(force(id, page)).toThrow(/ERROR/);
  // What they answered before signing in still waits on the phone, for when they do tick.
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem("aangan.hostDraft.v1") ?? "null")?.type)).toBe("class");
});

test("R4a-29 · a safety report on one page stops “Go live” on the host's other page, until Aangan has looked", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const h = await sentPage(browser, baseURL!, "Nisha");
  pageOk(h.biz.id);
  photosOk(h.biz.id);
  flatOk(h.id);
  const other = newPage(h.id, "class", "yoga_fitness", `Nisha yoga ${RUN}`);
  sql(`update public.business set status = 'paused', status_reason = 'child_safety' where id = '${other}'`);
  const p = h.page;
  // Today says it in one line, and doesn't promise a message; My page has the reason and whom to ask.
  await p.goto("/host/today");
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  await expect(p.getByTestId("page-sent")).toHaveCount(0);
  await expect(p.getByTestId("page-blocked")).toContainText("This page can't go live now");
  await p.getByTestId("page-blocked").click();
  await p.waitForURL("**/host");
  await expect(p.getByTestId("draft-state")).toContainText(String(h.biz.name));
  await expect(p.getByTestId("publish-blocked")).toContainText("One of your pages is paused for child safety, so no page of yours can be published right now.");
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  expect(force(h.id, h.biz.id)).toThrow(/ERROR/);
  sql(`update public.business set status = 'live', status_reason = null where id = '${other}'`);
  await p.reload();
  await p.getByTestId("go-live").click();
  await expect(p.getByTestId("live-now")).toBeVisible();
  await h.context.close();
});
