import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase, holdLock, localEnv, noHorizontalOverflow, photoSwitch, settled, speedBound } from "./helpers";
import { totp } from "./totp";
import { fastSignIn } from "./fast-signin";
import { onStep, tapTooEarly } from "./setup-helpers";

/**
 * S4 · host page, photos, publish, share, admin controls — against the LOCAL Supabase.
 * Aditya's test list end to end: host fills photos / bio / When / host states → photos wait for the
 * admin → approve → publish → share link → logged-out phone opens the page (no flat, no language
 * screen, preview card) → a signed-in neighbour gets WhatsApp → admin pauses with a reason → host sees
 * it → resume. Post mode: a new photo is live at once; the admin removes it with a reason.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const env = localEnv();
const service = () => createClient(env.SUPABASE_URL!, env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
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

async function newPerson(browser: Browser, baseURL: string, first: string, as: "host" | "resident" = "resident") {
  // S-TEST: set-up only, so no sign-in screens (tests/e2e/fast-signin.ts).
  return fastSignIn(browser, baseURL, first, "Sharma", as === "host");
}

/** S-IA build: the page card moved from Profile to host More, which is host view only. Open it in host view, then put her view back. */
async function onMore(p: Page, id: string, check: () => Promise<void>) {
  const mode = sql(`select last_mode from public.profile where id = '${id}'`);
  sql(`update public.profile set last_mode = 'host' where id = '${id}'`);
  await p.goto("/host/more");
  await check();
  sql(`update public.profile set last_mode = '${mode}' where id = '${id}'`);
}

/** A different file each time (bytes after the PNG end are ignored by decoders): the same photo twice is refused (S5). */
async function uploadPhoto(page: Page): Promise<Buffer> {
  await settled(page); // hydrated: the picker's change handler is attached
  const before = await page.getByTestId("photo-item").count();
  const buffer = Buffer.concat([PNG, Buffer.from(`#${Math.random()}`)]);
  await page.getByTestId("photo-input").setInputFiles({ name: "room.png", mimeType: "image/png", buffer });
  await expect(page.getByTestId("photo-item")).toHaveCount(before + 1, { timeout: 20_000 });
  return buffer;
}

let admin: Page;
let host: { context: BrowserContext; page: Page; mobile: string; id: string };
let businessId = "";
let code = "";
const pageName = `Kathak with Priya ${RUN}`;
const slug = `kathak-with-priya-${RUN}`;

test.describe("S4 · host page", () => {
  // The photo-review mode (before / after going live) is one app-wide setting that this file flips; the iPhone and
  // Pixel runs share the local database, so they take turns on this file (it was flaky in parallel: STATE.md issue 5).
  let release: (() => void) | undefined;
  test.beforeAll(async () => {
    test.setTimeout(300_000);
    release = await holdLock("photo-review");
  });
  test.afterAll(() => release?.());

  test("admin sets up the authenticator (console needed for photo review)", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const a = await newPerson(browser, baseURL!, "Aditya");
    admin = a.page;
    await admin.setViewportSize({ width: 1280, height: 900 });
    sql(`update public.profile set roles = '{resident,admin}' where id = '${a.id}'`);
    await admin.goto("/admin");
    const address = `admin-${a.mobile}@example.com`;
    await admin.getByLabel("Email").fill(address);
    await admin.getByRole("button", { name: "Send a code to this email" }).click();
    await admin.getByLabel("Code from the email").fill(await emailCode(address));
    await admin.getByRole("button", { name: "Add this email" }).click();
    await admin.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await admin.locator("code").innerText()).trim();
    await admin.getByLabel("6-digit code").fill(totp(secret));
    await admin.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(admin.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    // Pre-approval is the default (Aditya, 2 Dec).
    sql(`update private.app_setting set value = 'pre' where key = 'photo_review'`);
  });

  test("host: what's left → photos being checked, About you, When, Host states; what she sent is never asked again", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await newPerson(browser, baseURL!, "Priya", "host");
    // Her draft (the S2 onboarding is tested elsewhere) + a confirmed flat (S3a is tested elsewhere).
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience)
           values ('${host.id}', 'class', 'dance', '${pageName}', 'tower', (select id from public.tower where code = 'B2'), '{5-7,8-10}') returning id`),
    );
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    expect(code).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{6}$/);
    sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-102', tower_id = (select id from public.tower where code = 'B2') where id = '${host.id}'`);

    const p = host.page;
    // Before publishing, the public link finds nothing (a draft is never public).
    expect((await p.request.get(`/p/${code}`)).status()).toBe(404);

    await p.goto("/host");
    await expect(p.getByRole("heading", { name: "Your page isn't ready yet" })).toBeVisible();
    for (const k of ["first", "photos", "states", "send"]) await expect(p.getByTestId(`left-${k}`), k).toBeVisible();
    // Her mobile and her flat are there already: not asked for.
    for (const k of ["mobile", "flat"]) await expect(p.getByTestId(`left-${k}`), k).toHaveCount(0);

    // Photos: the line opens the photo screen of set-up; two uploads on My page's own photo screen → Being checked.
    await p.getByTestId("left-photos").click();
    await p.waitForURL(/\/onboarding\/setup\?s=photos/);
    await expect(p.getByText("No children in photos. Not even from the back.")).toBeVisible();
    await p.goto("/host/photos");
    await expect(p.getByText("No children in photos. Not even from the back.")).toBeVisible();
    await uploadPhoto(p);
    await expect(p.getByTestId("photo-item")).toHaveCount(1);
    const second = await uploadPhoto(p);
    await expect(p.getByTestId("photo-item")).toHaveCount(2);
    // The same photo again (Aditya, 4 Dec): told so, nothing uploaded.
    await p.getByTestId("photo-input").setInputFiles({ name: "room-copy.png", mimeType: "image/png", buffer: second });
    await expect(p.getByText("You've already added this photo. Pick a different one.")).toBeVisible();
    await expect(p.getByTestId("photo-item")).toHaveCount(2);
    await expect(p.getByText("Being checked")).toHaveCount(2);
    // Hidden from everyone: the public bucket has nothing yet; the review bucket has 2 × 2 files.
    const { data: pub } = await service().storage.from("space-photos").list(businessId);
    expect(pub ?? []).toHaveLength(0);
    const { data: review } = await service().storage.from("photo-review").list(businessId);
    expect((review ?? []).map((f) => f.name).sort().every((n) => /\.jpg$/.test(n))).toBe(true);
    expect(review ?? []).toHaveLength(4);

    // About you: tap a sentence, then add words.
    await p.goto("/host/bio");
    await p.getByRole("button", { name: /I teach dance at home in Tulip Violet/ }).click();
    await p.getByRole("button", { name: /Small groups, so every child gets attention/ }).click();
    await p.getByRole("button", { name: "Save" }).click();
    await p.waitForURL("**/host");

    // When: tap an example.
    await p.goto("/host/when");
    await settled(p);
    // Nothing picked → a clear line, not an error later.
    await p.getByRole("button", { name: "Save" }).click();
    await expect(p.locator("main").getByRole("alert")).toContainText("Pick at least one day and a start time");
    // Pick by hand: Tue + Thu, 5–6 PM → live preview.
    await p.getByRole("button", { name: "Tue", exact: true }).click();
    await p.getByRole("button", { name: "Thu", exact: true }).click();
    await p.getByLabel("From", { exact: true }).selectOption("17:00");
    await p.getByLabel("To", { exact: true }).selectOption("18:00");
    await expect(p.getByTestId("when-preview")).toContainText("Tue, Thu · 5–6 PM");
    // Or tap an example: the whole form fills in.
    await p.getByRole("button", { name: /Mon, Wed, Fri · 4:30–5:30 PM/ }).click();
    await expect(p.getByRole("button", { name: "Tue", exact: true })).toHaveAttribute("aria-pressed", "false");
    await p.getByRole("button", { name: /Closed on festival days/ }).click();
    await expect(p.getByTestId("when-preview")).toContainText("Mon, Wed, Fri · 4:30–5:30 PM · Closed on festival days");
    await p.getByRole("button", { name: "Save" }).click();
    await p.waitForURL("**/host");

    // Host states: Yes / No for every item (seven for a class); nothing missing allowed.
    await p.goto("/host/states");
    await settled(p);
    const answer = (item: string, v: "Yes" | "No") => p.getByRole("radiogroup", { name: item }).getByRole("radio", { name: v }).click();
    await answer("Smoke-free home", "Yes");
    await p.getByRole("button", { name: "Save" }).click();
    await expect(p.locator("main").getByRole("alert")).toContainText("Answer every item with Yes or No");
    await answer("Pets at home", "No");
    await answer("Air purifier at home", "Yes");
    await answer("Camera (CCTV) in the class area", "No");
    await answer("First-aid kit at hand", "Yes");
    await answer("Separate area for the class", "Yes");
    await answer("Parents may stay and watch", "Yes");
    await p.getByRole("button", { name: "Save" }).click();
    await p.waitForURL("**/host");
    // A done item stays tappable: change an answer later, the old answers are filled in.
    // S9c V-12: a done step shows its name and what is saved ("Host states · Answered on …"), not the prompt.
    await expect(p.getByTestId("edit-states")).toContainText("Answered on");
    await p.getByTestId("edit-states").click();
    await expect(p.getByRole("radiogroup", { name: "Pets at home" }).getByRole("radio", { name: "No" })).toHaveAttribute("aria-checked", "true");
    await answer("Pets at home", "Yes");
    await p.getByRole("button", { name: "Save" }).click();
    await p.waitForURL("**/host");

    // Leaving and coming back keeps every tick (R2a: the page has its own tab, More no longer names it).
    await onMore(p, host.id, async () => {
      await p.getByTestId("host-tab-page").click();
      await p.waitForURL("**/host");
    });
    await expect(p.getByRole("heading", { name: "Your page isn't ready yet" })).toBeVisible();
    // R4a: photos she has sent wait for Aangan; they are not "left" (the old list got this wrong).
    await expect(p.getByTestId("checking-photos")).toBeVisible();
    await expect(p.getByTestId("whats-left").getByRole("listitem")).toHaveCount(1);
    await expect(p.getByTestId("left-send")).toContainText("Read and agree to the Host Agreement");
    await expect(p.getByTestId("go-live")).toHaveCount(0);
  });

  test("admin approves both photos → files move to the public bucket", async () => {
    await admin.goto("/admin/photos");
    await settled(admin);
    await expect(admin.getByTestId("photo-mode")).toContainText("Now: before going live");
    const cards = admin.getByTestId("photo-waiting").filter({ hasText: pageName });
    await expect(cards).toHaveCount(2);
    // An approved photo leaves the queue (the page refreshes after each decision).
    await cards.first().getByRole("button", { name: "Approve" }).click();
    await expect(cards).toHaveCount(1);
    await cards.first().getByRole("button", { name: "Approve" }).click();
    await expect(cards).toHaveCount(0);
    const { data: pub } = await service().storage.from("space-photos").list(businessId);
    expect(pub ?? []).toHaveLength(4);
    const { data: review } = await service().storage.from("photo-review").list(businessId);
    expect(review ?? []).toHaveLength(0);
  });

  test("host sends the page → one yes from the admin → Go live → share link with the permanent code", async () => {
    const p = host.page;
    // S12b (Q3): the first time asks for the one-time Host Agreement tick; the database refuses without it.
    await p.goto("/host/publish"); // the old address lands where the page stands now
    await p.waitForURL("**/onboarding/setup**");
    await onStep(p, "send");
    await settled(p);
    const agreed = () => sql(`select count(*) from public.host_agreement_acceptance where profile_id = '${host.id}'`);
    const status = () => sql(`select status || ' ' || (sent_at is not null) || ' ' || (page_ok_at is not null) from public.business where id = '${businessId}'`);
    expect(agreed()).toBe("0");
    await expect(p.getByTestId("host-agreement-lines").getByRole("listitem")).toHaveCount(6);
    await expect(p.getByTestId("host-agreement-tick")).not.toBeChecked();
    await tapTooEarly(p.getByTestId("setup-send"));
    await expect(p.getByTestId("need-agreement")).toBeVisible(); // the box is required
    expect(agreed()).toBe("0");
    expect(status()).toBe("draft false false");
    await expect(p.getByText("This is what neighbours will see. Nothing is public yet.")).toBeVisible();
    await expect(p.getByText(`••••${digits(host.mobile).slice(-4)}`)).toBeVisible();
    await expect(p.getByText("Your page shows your tower, never your flat number.")).toBeVisible();
    await p.getByTestId("host-agreement-tick").check();
    await p.getByTestId("setup-send").click();
    await expect(p.getByTestId("setup-sent")).toBeVisible();
    expect(sql(`select version || '|' || locale from public.host_agreement_acceptance where profile_id = '${host.id}'`)).toBe("launch-1|en");
    expect(status()).toBe("draft true false");
    // Sent is not live, for nobody; and she has no button that says otherwise.
    expect((await p.request.get(`/p/${code}`)).status()).toBe(404);
    await p.goto("/host");
    await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");
    await expect(p.getByTestId("go-live")).toHaveCount(0);

    // The admin reads the words and says yes, once.
    await admin.goto("/admin/pages");
    await settled(admin);
    const check = admin.getByTestId("page-check").filter({ hasText: pageName });
    await expect(check).toContainText("I teach dance at home in Tulip Violet");
    await check.getByTestId("page-ok").click();
    await expect(check).toHaveCount(0); // photos and flat had their yes already
    expect(status()).toBe("draft true true");

    await p.goto("/host");
    await p.getByTestId("go-live").click();
    await expect(p.getByTestId("live-now")).toContainText("You're live!");
    await expect(p.getByTestId("share-url")).toHaveText(new RegExp(`/p/${code}/${slug}$`));
    const wa = decodeURIComponent((await p.getByTestId("share-whatsapp").getAttribute("href"))!);
    expect(wa).toMatch(new RegExp(`^https://wa\\.me/\\?text=${pageName} is on Aangan Haat: http.+/p/${code}/${slug}\\?s=wa$`));
    // S-DOMAIN: NEXT_PUBLIC_SITE_ORIGIN=https://aanganhaat.com is set on this server, VERCEL_ENV isn't: links keep this
    // server's own address (previews behave the same; only Production uses the canonical domain).
    const own = new URL(p.url()).origin;
    await expect(p.getByTestId("share-url")).toHaveText(`${own}/p/${code}/${slug}`);
    expect(wa).toContain(`: ${own}/p/${code}/${slug}?s=wa`);
    expect(wa).not.toContain("aanganhaat.com");
    await p.goto("/host");
    await expect(p.getByTestId("page-live")).toBeVisible();
    // Live (Aditya, 4 Dec): the checklist is gone; "What neighbours see" shows what's saved, each part one tap away.
    await expect(p.getByRole("progressbar")).toHaveCount(0);
    await expect(p.getByTestId("edit-list")).toContainText("What neighbours see");
    await expect(p.getByTestId("edit-photos")).toContainText("2 live");
    await expect(p.getByTestId("edit-bio")).toContainText("I teach dance at home in Tulip Violet");
    await expect(p.getByTestId("edit-when")).toContainText("PM");
    await expect(p.getByTestId("edit-states")).toContainText("Answered on");
    await p.getByTestId("edit-bio").click();
    await p.waitForURL("**/host/bio");
    await p.goBack();
    await onMore(p, host.id, async () => {
      await p.getByTestId("host-tab-page").click();
      await expect(p.getByTestId("page-live")).toContainText("Your page is live");
    });
    expect(sql(`select count(*) from public.audit_log where action = 'page.published' and target = 'business:${businessId}'`)).toBe("1");
  });

  test("Your page → See your page → the public page has a ← back to Your page; the host's visit is not counted", async () => {
    const p = host.page;
    const opens = () => sql(`select coalesce(sum(n), 0) from public.page_open_count where business_id = '${businessId}'`);
    const before = opens();
    await p.goto("/host");
    await expect(p.getByTestId("view-page")).toHaveAttribute("href", `/p/${code}/${slug}?from=host`);
    await p.getByTestId("view-page").click();
    await p.waitForURL(`**/p/${code}/${slug}?from=host`);
    await expect(p.getByRole("heading", { name: pageName, level: 1 })).toBeVisible();
    await p.getByTestId("back").click();
    await p.waitForURL((u) => u.pathname === "/host");
    await expect(p.getByTestId("page-live")).toBeVisible();
    // Opened without ?from=host (a shared link) while signed in: S10c gives every signed-in person a ←. With no in-app
    // history it goes to their home for the view they're in (host view → Today / Your page, resident view → Home).
    // Logged-out visitors still get none (S10c-4).
    await p.goto(`/p/${code}/${slug}`);
    await expect(p.getByRole("heading", { name: pageName, level: 1 })).toBeVisible();
    const mode = sql(`select last_mode from public.profile where id = '${host.id}'`);
    await expect(p.getByTestId("back")).toHaveAttribute("href", mode === "host" ? /^\/host(\/today)?$/ : "/");
    expect(opens()).toBe(before);
  });

  test("logged-out phone: page opens straight away (no language screen), tower not flat, preview card, sign in to message", async ({ browser }) => {
    const context = await browser.newContext(); // no cookies at all: a first visit from WhatsApp
    const p = await context.newPage();
    const started = Date.now();
    const res = await p.goto(`/p/${code}/${slug}`);
    expect(res?.status()).toBe(200);
    expect(new URL(p.url()).pathname).toBe(`/p/${code}/${slug}`);
    await expect(p.getByRole("heading", { name: pageName, level: 1 })).toBeVisible();
    speedBound(Date.now() - started, 5_000, "public page opens"); // local sanity bound; the 2 s goal is checked on the phone
    await expect(p.getByTestId("hindi-offer")).toBeVisible(); // R3a: one quiet line in place of the two-language bar
    await expect(p.getByText("Tower B2")).toBeVisible();
    await expect(p.getByText("by Priya")).toBeVisible();
    // S7b: one fact per line under a visible "Host states" heading.
    await expect(p.getByRole("heading", { name: "Host states" })).toBeVisible();
    await expect(p.getByTestId("host-states").getByRole("listitem")).toHaveText([
      "Smoke-free home: Yes",
      "Pets at home: Yes",
      "Air purifier at home: Yes",
      "Camera (CCTV) in the class area: No",
      "First-aid kit at hand: Yes",
      "Separate area for the class: Yes",
      "Parents may stay and watch: Yes",
    ]);
    await expect(p.getByText("Mon, Wed, Fri · 4:30–5:30 PM · Closed on festival days")).toBeVisible();
    const html = await p.content();
    expect(html).not.toContain("B2-102");
    expect(html).not.toContain(digits(host.mobile));
    expect(html).not.toContain("Sharma");
    await expect(p.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(p.locator('meta[property="og:title"]')).toHaveAttribute("content", pageName);
    await expect(p.locator('meta[property="og:description"]')).toHaveAttribute("content", "Dance · Tower B2 · Tulip Violet");
    const og = await p.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toContain(`/og/p/${code}`);
    const img = await p.request.get(new URL(og!).pathname + new URL(og!).search);
    expect(img.status()).toBe(200);
    expect(img.headers()["content-type"]).toBe("image/png");
    // Two photos in the gallery, from the public bucket.
    await expect(p.locator("main img")).toHaveCount(2);
    // Guests are asked to sign in to message; no number anywhere.
    await expect(p.getByTestId("signin-to-message")).toHaveText("Sign in to message Priya");
    // An old or missing name part redirects to the current one.
    await p.goto(`/p/${code}/some-old-name`);
    expect(new URL(p.url()).pathname).toBe(`/p/${code}/${slug}`);
    await p.goto(`/p/${code}`);
    expect(new URL(p.url()).pathname).toBe(`/p/${code}/${slug}`);
    // "हिंदी में देखें" → Hindi, then the page reads in Hindi without sideways scroll.
    await p.getByTestId("hindi-offer").click();
    await expect(p.getByTestId("signin-to-message")).toContainText("साइन इन करके");
    // "When" is read in the viewer's language (days from the picks); the host's own note stays as she wrote it.
    await expect(p.getByText("सोम, बुध, शुक्र · 4:30–5:30 PM · Closed on festival days")).toBeVisible();
    expect(await noHorizontalOverflow(p)).toBe(true);
    await context.close();
  });

  test("signed-in neighbour: WhatsApp Priya opens her chat with a hello", async ({ browser, baseURL }) => {
    const n = await newPerson(browser, baseURL!, "Om");
    let opened = "";
    await n.context.route("https://wa.me/**", async (route) => {
      opened = route.request().url();
      await route.fulfill({ status: 200, body: "ok" });
    });
    await n.page.goto(`/p/${code}/${slug}`);
    await expect(n.page.getByTestId("hindi-offer")).toHaveCount(0); // language already chosen
    await n.page.getByTestId("whatsapp-host").click();
    await expect.poll(() => opened).toContain(`https://wa.me/91${digits(host.mobile)}?text=`);
    expect(decodeURIComponent(opened)).toContain(`Hi Priya, I saw your page "${pageName}" on Aangan Haat.`);
    await n.context.close();
  });

  test("admin pauses with a reason → public page paused, host sees the reason; resume; audit log", async ({ browser }) => {
    await admin.goto("/admin/pages");
    const row = admin.getByTestId("admin-page-row").filter({ hasText: pageName });
    await expect(row).toContainText("Live");
    await row.getByRole("button", { name: "Pause" }).click();
    await row.getByLabel("Reason (the host sees it)").selectOption("wrong_details");
    await row.getByLabel("Note for the host (optional)").fill("Please check the timings");
    await row.getByRole("button", { name: "Pause the page" }).click();
    await expect(row).toContainText("Paused");

    const guest = await (await browser.newContext()).newPage();
    await guest.goto(`/p/${code}/${slug}`);
    await expect(guest.getByRole("heading", { name: "This page is paused" })).toBeVisible();
    expect(await guest.content()).not.toContain("Please check the timings");

    await host.page.goto("/host");
    const paused = host.page.getByTestId("page-paused");
    await expect(paused).toContainText("Aangan paused your page");
    await expect(paused).toContainText("Reason: some details look wrong");
    await expect(paused).toContainText("Note from Aangan: Please check the timings");
    // Help about the pause sits inside the message; the page has one other way into help.
    await expect(paused.getByTestId("ask-about")).toHaveAttribute("href", "/profile/help#ask");
    await expect(host.page.getByTestId("need-help")).toHaveCount(1);
    await expect(host.page.getByTestId("edit-list")).toBeVisible(); // paused still edits, no checklist

    await row.getByRole("button", { name: "Resume" }).click();
    await expect(row).toContainText("Live");
    await guest.goto(`/p/${code}/${slug}`);
    await expect(guest.getByRole("heading", { name: pageName, level: 1 })).toBeVisible();

    await admin.goto("/admin/audit");
    const table = admin.getByTestId("audit-table");
    for (const action of ["photo.approved", "page.paused", "page.resumed"]) {
      await expect(table.getByText(action, { exact: true }).first()).toBeVisible();
    }
  });

  test("post mode: a new photo is live at once; admin removes it with a reason → files deleted, host sees why", async () => {
    // R5b: this turns a switch of the whole app, so nobody else may be sending photos (photosWait in helpers.ts).
    test.setTimeout(360_000);
    const done = await photoSwitch();
    try {
      await admin.goto("/admin/photos");
      await admin.getByRole("button", { name: "Switch to: after going live" }).click();
      await expect(admin.getByTestId("photo-mode")).toContainText("Now: after going live");

      const p = host.page;
      await p.goto("/host/photos");
      await uploadPhoto(p);
      await expect(p.getByTestId("photo-item")).toHaveCount(3);
      await expect(p.locator('[data-testid="photo-item"][data-status="live"]')).toHaveCount(3);
      // A live page keeps at least 2 photos — removing is fine with 3.

      await admin.goto("/admin/photos");
      const card = admin.getByTestId("photo-new").filter({ hasText: pageName });
      await expect(card).toHaveCount(1);
      await card.getByRole("button", { name: "Remove" }).click();
      await card.getByLabel("Reason").selectOption("children");
      await card.getByRole("button", { name: "Reject and delete the photo" }).click();
      await expect(card).toHaveCount(0);
      const { data: pub } = await service().storage.from("space-photos").list(businessId);
      expect(pub ?? []).toHaveLength(4); // the 2 approved photos, 2 sizes each

      await p.goto("/host/photos");
      await expect(p.getByText("Not accepted")).toBeVisible();
      await expect(p.getByText("Reason: a child is in the photo")).toBeVisible();
      // Removing a live photo when only 2 remain is refused while the page is live.
      await p.locator('[data-testid="photo-item"][data-status="live"]').first().getByRole("button", { name: "Remove" }).click();
      await p.getByRole("group", { name: "Remove this photo?" }).getByRole("button", { name: "Remove" }).click();
      await expect(p.locator("main").getByRole("alert")).toContainText("A live page needs at least 2 photos");
    } finally {
      sql(`update private.app_setting set value = 'pre' where key = 'photo_review'`);
      done();
    }
  });

  test("dashboard counts pages and photos from the database", async () => {
    // Other tests (on other workers) publish pages while this runs, so the count is read again with each reload
    // until the screen and the database agree. Still an exact match with the database.
    const tiles = admin.getByTestId("dash-pages");
    await expect(async () => {
      await admin.goto("/admin");
      const live = sql(`select count(*) from public.business where status = 'live'`);
      await expect(tiles).toContainText(`${Number(live).toLocaleString("en-IN")}Pages live`, { timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
  });
});
