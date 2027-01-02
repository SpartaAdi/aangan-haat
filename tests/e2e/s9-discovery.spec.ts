import { expect, test, type Browser, type BrowserContext, type Page } from "./fixtures";
import { emailCode, hasLocalSupabase, holdLock, returning, signInWithMobile, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectFits, q, recordResponses, sameUser, signedIn, sql, tag, uuid, type Person } from "./phone-helpers";
import { totp } from "./totp";

/**
 * S9 · resident discovery (docs/PHONE-TESTS-MAP.md S9-1 … S9-14): Home order, search (EN/HI, synonyms), the demand box
 * (scrubbed, k-anonymous terms), chips and buckets, feed order, filters (shown from 6 live pages), "children from your
 * tower" (≥ 3, own tower, signed in), Save (guest → sign in → saved; paused → "No longer taking students"), events
 * ("Ask on WhatsApp"), empty states, the mic (feature-detected), Hindi + Bigger text, device-only recent searches.
 * Rules and privacy in the database: pgTAP s9_discovery.
 *
 * The iPhone and Pixel runs share one local database and S9 state is app-wide (the demand terms, the "Growing up"
 * bucket), so the two runs take turns on this file (holdLock).
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const DANCE = `Dance with Meera ${RUN}`; // tower B2 (the viewer's own tower)
const YOGA = `Clubhouse yoga ${RUN}`; // clubhouse
const ZUMBA = `Zumba in A1 ${RUN}`; // another tower
const EVENT = `Movie night ${RUN}`;
const KIDS = [`Kabir${RUN}`, `Esha${RUN}`, `Ivaan${RUN}`];
const GROWING = (i: number) => `Speak up ${i} ${RUN}`;
let host: Person;
let neha: Person; // tower B2
let ritu: Person; // tower A3, also the admin
let danceId = "";
let danceCode = "";
let eventCode = "";
const growingIds: string[] = [];
let release: (() => void) | undefined;
let lastCode: Record<string, number> = {};

const tower = (code: string) => `(select id from public.tower where code = ${q(code)})`;

function livePage(o: { name: string; type?: string; category: string; place: "B2" | "A1" | "clubhouse"; audience?: string }): { id: string; code: string } {
  const loc = o.place === "clubhouse" ? `'clubhouse', null` : `'tower', ${tower(o.place)}`;
  const id = uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note)
         values ('${host.id}', '${o.type ?? "class"}', '${o.category}', ${q(o.name)}, ${loc}, '${o.audience ?? "{5-7}"}', 'Small groups, every week.', 'Every week') returning id`),
  );
  sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${id}'`);
  return { id, code: sql(`select page_code from public.business where id = '${id}'`) };
}

function batch(businessId: string, o: { days: string; start: string; band: string; fee?: number; capacity?: number }) {
  const [h, m] = o.start.split(":").map(Number) as [number, number];
  const end = `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
       values ('${businessId}', ${q(`Batch ${o.band} ${RUN}`)}, '${o.days}', '${o.start}', '${end}', '${o.band}', ${o.capacity ?? 10}, ${o.fee ?? 1500}, 'monthly')`);
}

/** The local Supabase sends one SMS code per number per 30 s. */
async function codeGap(mobile: string) {
  const wait = (lastCode[mobile] ?? 0) + 31_000 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCode[mobile] = Date.now();
}

async function guest(browser: Browser, baseURL: string, init?: (c: BrowserContext) => Promise<unknown>): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  if (init) await init(context);
  return { context, page: await context.newPage() };
}

const cardNames = (p: Page) => p.getByTestId("feed-card").locator("h3").allInnerTexts();

test.describe("S9 · resident discovery", () => {
  test.beforeAll(async () => {
    test.setTimeout(900_000);
    release = await holdLock("s9-discovery", { waitMs: 900_000, staleMs: 900_000 });
  });
  test.afterAll(() => release?.());

  test("setup: a host with dance, yoga, zumba and an event page; Neha (B2) and Ritu (A3); 3 children from B2 in dance", { tag: "@smoke" }, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    lastCode = {};
    host = await fastSignIn(browser, baseURL!, "Meera", "Kapoor", true);
    neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    ritu = await signedIn(browser, baseURL!, "Ritu", "Sharma");
    for (const p of [host, neha, ritu]) lastCode[p.mobile] = Date.now();
    sql(`update public.profile set tower_id = ${tower("B2")} where id in ('${host.id}', '${neha.id}')`);
    sql(`update public.profile set tower_id = ${tower("A3")} where id = '${ritu.id}'`);
    // Leftovers from an earlier local run of this file: this file owns the "Growing up" bucket and these demand terms.
    sql(`update public.business set status = 'paused', status_reason = 'host_asked' where status = 'live' and category = 'public_speaking'`);
    sql(`delete from public.demand_request where term in ('swimming', 'tailoring')`);

    const dance = livePage({ name: DANCE, category: "dance", place: "B2" });
    [danceId, danceCode] = [dance.id, dance.code];
    batch(danceId, { days: "{1,3}", start: "17:00", band: "5-7" });
    batch(livePage({ name: YOGA, category: "yoga_fitness", place: "clubhouse", audience: "{adults}" }).id, { days: "{2,4}", start: "07:00", band: "adults", fee: 1000 });
    batch(livePage({ name: ZUMBA, category: "dance", place: "A1" }).id, { days: "{6}", start: "10:00", band: "8-10" });
    eventCode = livePage({ name: EVENT, type: "event", category: "movie_story", place: "clubhouse", audience: "{everyone}" }).code;
    // 3 children whose confirmed parent (Neha) lives in B2, enrolled in dance.
    const b = uuid(sql(`select id from public.batch where business_id = '${danceId}' limit 1`));
    for (const kid of KIDS) {
      sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
             values ('${danceId}', '${neha.mobile}', 'Neha', ${q(kid)}, '5-7', '${neha.id}', 'parent_confirmed') returning id)
           insert into public.enrollment (batch_id, student_id, joined_on) select '${b}', s.id, current_date - 7 from s`);
    }
  });

  // S9c: the "What are you looking for?" box left Home (one search box). F3: the line saying what the feed shows stands
  // under the chips, directly above the list (for a guest with nothing chosen it is only read aloud).
  test("S9-1 · Home: search → 3 chips → Showing… → feed, in that order (guest and signed in)", { tag: "@smoke" }, async ({ browser, baseURL }) => {
    const g = await guest(browser, baseURL!);
    for (const p of [g.page, neha.page]) {
      await p.goto("/");
      await expect(p.getByTestId("search-form"), p.url()).toBeVisible();
      const ys = [];
      await expect(p.getByTestId("demand-box")).toHaveCount(0);
      for (const id of ["search-form", "chips", "view-summary", "feed"]) ys.push((await p.getByTestId(id).boundingBox())!.y);
      expect(ys, "order on Home").toEqual([...ys].sort((a, b) => a - b));
      await expect(p.getByTestId("chips").getByRole("link")).toHaveText(["Learn & Play", "Food", "Services & Made at home"]);
      await expect(p.getByPlaceholder("Search dance, tiffin, tuition, tailoring…")).toBeVisible();
    }
    // R3b: three tabs in the bottom bar; Saved is a chip on Home, for people who are signed in.
    await expect(neha.page.locator("nav.fixed.bottom-0 a")).toHaveText(["Home", "My classes", "Profile"]);
    await expect(neha.page.getByTestId("chip-saved")).toHaveAttribute("href", "/saved");
    await expect(g.page.getByTestId("chip-saved")).toHaveCount(0);
    await g.context.close();
  });

  test("S9-2 · search “dance” finds the page; the Hindi word नृत्य and the label डांस find it too", async ({ browser, baseURL }) => {
    const g = await guest(browser, baseURL!);
    const p = g.page;
    await p.goto("/");
    const box = p.getByTestId("search-input");
    await box.fill("dance");
    await box.press("Enter");
    await p.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("q") === "dance");
    await expect(p.getByTestId("search-results").getByText(DANCE)).toBeVisible();
    await expect(p.getByTestId("search-results").getByText(YOGA)).toHaveCount(0);
    for (const word of ["नृत्य", "डांस", "Kathak"]) {
      await p.goto(`/search?q=${encodeURIComponent(word)}`);
      await expect(p.getByTestId("search-results").getByText(DANCE), word).toBeVisible();
    }
    // The card shows facts only: tower, ages, next class, price — never a flat.
    const card = p.getByTestId("feed-card").filter({ hasText: DANCE });
    await expect(card).toContainText("Tower B2");
    await expect(card).toContainText("₹1,500");
    await expect(card).toContainText(" 5 PM");
    await expect(card).toContainText("7 seats left"); // 10 places, 3 children
    await g.context.close();
  });

  // S9c: the words searched for are what "Tell neighbours" sends (one box, one button).
  test("S9-3 · search “swimming …” → nothing → “Didn't find it?” → Tell neighbours → the admin sees it, phone number and name removed", async ({ baseURL }) => {
    test.setTimeout(120_000);
    const p = neha.page;
    // Search matches any word, so no everyday words ("for", "call") that other pages' text contains.
    const words = `swimming Kabir${RUN} 91234 56780`;
    await p.goto(`/search?q=${encodeURIComponent(words)}`);
    await expect(p.getByTestId("search-none")).toBeVisible();
    await expect(p.getByTestId("zero-click")).toBeVisible(); // recent + what neighbours ask, without tapping the box
    await expect(p.getByTestId("demand-box")).toContainText("Didn't find it?");
    await expect(p.getByTestId("demand-text")).toHaveValue(words);
    await expect(p.getByTestId("demand-privacy")).toBeVisible();
    await p.getByTestId("search-none").getByTestId("demand-send").click();
    await expect(p.getByTestId("demand-thanks")).toHaveText("Thanks. When 2 neighbours want the same thing, it shows here. Never your name.");
    // Stored scrubbed: the child's name (a student on Aangan) and the number never reach the admin.
    expect(sql(`select text from public.demand_request where profile_id = '${neha.id}' order by created_at desc limit 1`)).toBe("swimming [name] [phone]");

    // Ritu is the admin: authenticator set-up, then /admin/demand.
    sql(`update public.profile set roles = '{resident,admin}' where id = '${ritu.id}'`);
    const a = ritu.page;
    await a.goto("/admin");
    const address = `s9-${ritu.mobile}@example.com`;
    await a.getByLabel("Email").fill(address);
    await a.getByRole("button", { name: "Send a code to this email" }).click();
    await a.getByLabel("Code from the email").fill(await emailCode(address));
    await a.getByRole("button", { name: "Add this email" }).click();
    await a.getByRole("button", { name: "Show the QR code" }).click();
    const secret = (await a.locator("code").innerText()).trim();
    await a.getByLabel("6-digit code").fill(totp(secret));
    await a.getByRole("button", { name: "Confirm and open the console" }).click();
    await expect(a.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    await a.getByRole("link", { name: "Asked for" }).click();
    await a.waitForURL("**/admin/demand");
    await expect(a.getByTestId("demand-terms").getByRole("row").filter({ hasText: "Swimming" })).toContainText("No"); // 1 person: not on Home
    const texts = a.getByTestId("demand-texts");
    await expect(texts).toContainText("swimming [name] [phone]");
    const html = await a.content();
    for (const secretText of [`Kabir${RUN}`, "91234 56780", neha.mobile, "Neha Gupta"]) {
      const at = html.indexOf(secretText);
      expect(at, `${secretText} in /admin/demand: …${html.slice(Math.max(0, at - 80), at + 80)}…`).toBe(-1);
    }
    void baseURL;
  });

  test("S9-4 · one person asking isn't shown; a second neighbour asks “swim” → “Swimming · 2 neighbours asked”", async ({ browser, baseURL }) => {
    const g = await guest(browser, baseURL!);
    const focusBox = async (p: Page) => {
      await p.bringToFront(); // :focus-within only applies on the page that has the window's focus
      await p.goto("/");
      // Wait for the streamed page to replace the loading screen: focusing the hidden copy does nothing.
      await expect(p.getByTestId("search-input")).toBeVisible();
      await p.getByTestId("search-input").focus();
      await expect(p.getByTestId("zero-click")).toBeVisible();
    };
    await focusBox(g.page);
    await expect(g.page.getByTestId("zero-click")).not.toContainText("Swimming");
    // Ritu (another person) asks with a synonym.
    await ritu.page.goto("/search?q=swim");
    await ritu.page.getByTestId("demand-send").click();
    await expect(ritu.page.getByTestId("demand-thanks")).toBeVisible();
    await focusBox(g.page);
    await expect(g.page.getByTestId("asking-terms")).toContainText("Swimming · 2 neighbours asked");
    // The words people typed are never shown to residents.
    expect(await g.page.content()).not.toContain("[phone]");
    // The same text twice in a day is one ask.
    await ritu.page.goto("/search?q=swim");
    await ritu.page.getByTestId("demand-send").click();
    await expect(ritu.page.getByTestId("demand-thanks")).toBeVisible();
    expect(sql(`select count(*) from public.demand_request where profile_id = '${ritu.id}' and term = 'swimming'`)).toBe("1");
    await g.context.close();
  });

  test("S9-5 · Learn & Play shows only class and event pages; bucket chips only for buckets with a live page", async ({ browser, baseURL }) => {
    const g = await guest(browser, baseURL!);
    const p = g.page;
    await p.goto("/");
    await p.getByTestId("chip-learn").click();
    await p.waitForURL((u) => u.searchParams.get("c") === "learn");
    const types = await p.getByTestId("feed").locator("li[data-type]").evaluateAll((els) => els.map((e) => e.getAttribute("data-type")));
    expect(types.length).toBeGreaterThan(0);
    expect(new Set(types)).toEqual(new Set(types.filter((t) => t === "class" || t === "event")));
    await expect(p.getByTestId("bucket-growing")).toHaveCount(0); // no public speaking page is live
    for (const b of await p.getByTestId("buckets").getByRole("link").all()) {
      const href = (await b.getAttribute("href"))!;
      // Each page load must agree with itself: its bucket chip is there ⇔ its list has a card. (Other test files make
      // pages live in parallel, e.g. S10d's Chess page, so the set of buckets can change between two loads.)
      const q2 = await g.context.newPage();
      await q2.goto(href);
      const bucket = new URL(href, baseURL).searchParams.get("b");
      const chipStill = (await q2.getByTestId(`bucket-${bucket}`).count()) > 0;
      if (chipStill) await expect(q2.getByTestId("feed-card").first(), href).toBeVisible();
      else await expect(q2.getByTestId("feed-card"), href).toHaveCount(0);
      await q2.close();
    }
    await p.getByTestId("bucket-movement").click();
    await p.waitForURL((u) => u.searchParams.get("b") === "movement");
    await expect(p.getByTestId("feed")).toContainText(DANCE);
    await expect(p.getByTestId("feed")).not.toContainText(EVENT);
    await g.context.close();
  });

  test("S9-6 · feed order: own tower first, then the clubhouse, then other towers", async () => {
    const p = neha.page;
    await p.goto("/?c=learn");
    const mine = (await cardNames(p)).filter((n) => n.endsWith(RUN) && n !== EVENT);
    expect(mine).toEqual([DANCE, YOGA, ZUMBA]);
  });

  test("S9-7 · with 6 live pages: 5–7 + weekdays → “Show 3 classes” → 3 cards; with 5 pages no filters at all", async ({ browser, baseURL }) => {
    // Six public-speaking classes ("Growing up"): three are 5–7 on a weekday.
    const plan = [
      { days: "{1,3}", start: "17:00", band: "5-7" },
      { days: "{2}", start: "16:00", band: "5-7" },
      { days: "{5}", start: "10:00", band: "5-7" },
      { days: "{6}", start: "10:00", band: "5-7" },
      { days: "{1}", start: "17:00", band: "8-10" },
      { days: "{4}", start: "17:00", band: "11-13" },
    ];
    plan.forEach((b, i) => {
      const { id } = livePage({ name: GROWING(i + 1), category: "public_speaking", place: "A1", audience: `{${b.band}}` });
      growingIds.push(id);
      batch(id, b);
    });
    const g = await guest(browser, baseURL!);
    const p = g.page;
    await p.goto("/?c=learn&b=growing");
    await expect(p.getByTestId("feed-card")).toHaveCount(6);
    // F3: one "Filters" button in the chip row; the row of quick chips is gone, every filter is in the sheet.
    await expect(p.getByTestId("quick-filters")).toHaveCount(0);
    const more = p.getByTestId("more-filters");
    await expect(more).toHaveText("Filters");
    await untilLive(more);
    await more.click();
    await p.getByTestId("sf-age-5-7").click();
    await p.getByTestId("sf-day-weekdays").click();
    const show = p.getByTestId("filter-show");
    await expect(show).toHaveText("Show 3 classes");
    await show.click();
    await p.waitForURL((u) => u.searchParams.get("age") === "5-7" && u.searchParams.get("day") === "weekdays");
    await expect(p.getByTestId("feed-card")).toHaveCount(3);
    expect((await cardNames(p)).sort()).toEqual([GROWING(1), GROWING(2), GROWING(3)].sort());
    // The button says how many are on, and the line above the list says which.
    await expect(more).toHaveText("Filters · 2");
    await expect(p.getByTestId("view-summary")).toContainText("5–7 yrs · Weekdays");
    // "Clear all" in the sheet brings all back.
    await untilLive(more);
    await more.click();
    await expect(p.getByTestId("sf-age-5-7")).toHaveAttribute("aria-pressed", "true");
    await p.getByTestId("filter-clear-all").click();
    await expect(show).toHaveText("Show 6 classes");
    await show.click();
    await p.waitForURL((u) => !u.searchParams.has("age") && !u.searchParams.has("day"));
    await expect(p.getByTestId("feed-card")).toHaveCount(6);
    await expect(more).toHaveText("Filters");
    // One page paused → 5 live → the Filters button is gone.
    sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${growingIds[5]}'`);
    await p.goto("/?c=learn&b=growing");
    await expect(p.getByTestId("feed-card")).toHaveCount(5);
    await expect(p.getByTestId("more-filters")).toHaveCount(0);
    await g.context.close();
  });

  test("S9-8 · “3 children from your tower” for Neha (B2); nothing for a guest, for Ritu (A3), or when only 2", async ({ browser, baseURL }) => {
    const card = (p: Page) => p.getByTestId("feed-card").filter({ hasText: DANCE });
    await neha.page.goto("/?c=learn&b=movement");
    await expect(card(neha.page)).toContainText("3 children from your tower");
    await ritu.page.goto("/?c=learn&b=movement");
    await expect(card(ritu.page)).toBeVisible();
    await expect(card(ritu.page)).not.toContainText("from your tower");
    const g = await guest(browser, baseURL!);
    const read = recordResponses(g.page);
    await g.page.goto("/?c=learn&b=movement");
    await expect(card(g.page)).not.toContainText("from your tower");
    // The message template ships with the app; a count for this page never does.
    expect((await read()).some((r) => r.body.includes("3 children from your tower"))).toBe(false);
    await g.context.close();
    // One child leaves → 2 → nothing.
    sql(`update public.enrollment set status = 'left', left_on = current_date where student_id = (select id from public.student where child_first_name = ${q(KIDS[2]!)})`);
    await neha.page.reload();
    await expect(card(neha.page)).toBeVisible();
    await expect(card(neha.page)).not.toContainText("from your tower");
  });

  test("S9-9 · Save as a guest → sign in → saved; /saved lists it; paused → “No longer taking students” + Remove", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const g = await guest(browser, baseURL!);
    const p = g.page;
    await p.goto("/?c=learn&b=movement");
    await p.locator(`#c-${danceCode}`).getByTestId("save-heart").click();
    await p.waitForURL("**/signin**");
    await codeGap(ritu.mobile);
    expect(new URL(p.url()).searchParams.get("next")).toBe(`/saved?add=${danceCode}`);
    await signInWithMobile(p, ritu.mobile);
    await p.waitForURL((u) => u.pathname === "/saved");
    await expect(p.getByTestId("saved-list")).toContainText(DANCE);
    await expect(p.locator(`#c-${danceCode}`).getByTestId("save-heart")).toHaveAttribute("aria-pressed", "true");
    // The heart on the public page shows it too.
    await p.goto(`/p/${danceCode}`);
    await expect(p.getByTestId("page-save")).toHaveAttribute("aria-pressed", "true");
    // The host pauses: still listed, honestly.
    sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${danceId}'`);
    await p.goto("/saved");
    const gone = p.getByTestId("saved-gone");
    await expect(gone).toContainText(DANCE);
    await expect(gone).toContainText("No longer taking students");
    await gone.getByTestId("saved-remove").click();
    await expect(p.getByText(DANCE)).toHaveCount(0);
    sql(`update public.business set status = 'live', status_reason = null where id = '${danceId}'`);
    expect(sql(`select count(*) from public.saved_listing where profile_id = '${ritu.id}'`)).toBe("0");
    await g.context.close();
  });

  test("S9-9b · a guest's “Tell neighbours” survives sign-in: back on the search with the same words", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const g = await guest(browser, baseURL!);
    const p = g.page;
    // Words no live page or category matches. "Kurta stitching" stopped working once S11b's test (same database)
    // left a live tailoring page: the search then found it and the "Didn't find it?" box was never shown.
    await p.goto("/search?q=Kite%20making");
    await p.getByTestId("demand-send").click();
    await p.waitForURL("**/signin**");
    await codeGap(neha.mobile);
    await signInWithMobile(p, neha.mobile);
    await p.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("ask") === "Kite making");
    await expect(p.getByTestId("demand-text")).toHaveValue("Kite making");
    await p.getByTestId("demand-send").click();
    await expect(p.getByTestId("demand-thanks")).toBeVisible();
    await g.context.close();
  });

  test("S9-10 · event page: “Ask on WhatsApp” opens the host's chat (number fetched on tap); no RSVP anywhere", async () => {
    const p = neha.page;
    let opened = "";
    await neha.context.route("https://wa.me/**", async (route) => {
      opened = route.request().url();
      await route.fulfill({ status: 200, body: "ok" });
    });
    await p.goto(`/p/${eventCode}`);
    const ask = p.getByTestId("whatsapp-host");
    await expect(ask).toHaveText("Ask on WhatsApp");
    expect(await p.content()).not.toContain(host.mobile.slice(-6));
    // Read the event page before the tap: the tap navigates to wa.me, and WebKit can't read a page mid-navigation.
    const html = (await p.content()).toLowerCase();
    for (const w of ["rsvp", "going", "interested"]) expect(html.includes(`>${w}`), w).toBe(false);
    await untilLive(ask);
    await ask.click();
    await expect.poll(() => opened).toContain(`https://wa.me/91${host.mobile.replace(/\D/g, "")}`);
    await neha.context.unroute("https://wa.me/**");
  });

  // S9c H-4: one primary button (it opens search, ready to type) + invite and ideas as text links.
  test("S9-11 · a category with nothing live: “Nobody offers this here yet” + Tell neighbours + Invite on WhatsApp", async ({ browser, baseURL }) => {
    for (const id of growingIds) sql(`update public.business set status = 'paused', status_reason = 'host_asked' where id = '${id}'`);
    const g = await guest(browser, baseURL!);
    const p = g.page;
    await p.goto("/?c=learn&b=growing");
    const none = p.getByTestId("nobody");
    await expect(none).toContainText("Nobody offers this here yet");
    await expect(none.getByTestId("invite")).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
    await expect(none.getByTestId("start-own")).toHaveAttribute("href", "/ideas");
    await none.getByTestId("tell-us").click();
    await p.waitForURL("**/search?need=1");
    await expect(p.getByTestId("need-hint")).toBeVisible();
    await expect(p.getByTestId("search-input")).toBeFocused();
    await g.context.close();
  });

  test("S9-12 · the mic is hidden where the browser can't listen; where it can, speaking fills the box and searches", async ({ browser, baseURL }) => {
    const none = await guest(browser, baseURL!, (c) =>
      c.addInitScript(() => {
        delete (window as unknown as Record<string, unknown>).SpeechRecognition;
        delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
      }),
    );
    await none.page.goto("/");
    await untilLive(none.page.getByTestId("search-input"));
    await expect(none.page.getByTestId("mic")).toHaveCount(0);
    await none.context.close();

    const yes = await guest(browser, baseURL!, (c) =>
      c.addInitScript(() => {
        class FakeRecognition {
          lang = "";
          interimResults = false;
          maxAlternatives = 1;
          continuous = false;
          onresult: ((e: unknown) => void) | null = null;
          onerror: ((e: unknown) => void) | null = null;
          onend: (() => void) | null = null;
          start() {
            setTimeout(() => {
              this.onresult?.({ results: [[{ transcript: "dance" }]] });
              this.onend?.();
            }, 50);
          }
          stop() {}
          abort() {}
          addEventListener() {}
        }
        Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
      }),
    );
    await yes.page.goto("/");
    const mic = yes.page.getByTestId("mic");
    await untilLive(mic);
    await mic.click();
    await yes.page.waitForURL((u) => u.pathname === "/search" && u.searchParams.get("q") === "dance");
    await expect(yes.page.getByTestId("search-results")).toContainText(DANCE);
    await yes.context.close();
  });

  test("S9-13 · Hindi + Bigger text at 320 px: Home, search, no results and the filter sheet fit", async ({ browser, baseURL }, info) => {
    // The filter sheet needs 6 live pages in a view again.
    for (const id of growingIds) sql(`update public.business set status = 'live', status_reason = null where id = '${id}'`);
    const { context, page } = await sameUser(browser, baseURL!, neha, { width: 320, locale: "hi", large: true });
    await page.goto("/");
    await expect(page.getByTestId("search-input")).toBeVisible();
    await expectFits(page, info, "s9 home hi 320");
    await page.bringToFront();
    await page.getByTestId("search-input").focus();
    await expect(page.getByTestId("zero-click")).toBeVisible();
    await expectFits(page, info, "s9 home zero-click hi 320");
    await page.goto("/search?q=dance");
    await expectFits(page, info, "s9 search hi 320");
    await page.goto("/search?q=swimming");
    await expectFits(page, info, "s9 search none hi 320");
    await page.goto("/?c=learn&b=growing");
    await expectFits(page, info, "s9 growing hi 320");
    const more = page.getByTestId("more-filters");
    await untilLive(more);
    await more.click();
    await expect(page.getByTestId("filter-show")).toBeVisible();
    await expectFits(page, info, "s9 filter sheet hi 320");
    await context.close();
  });

  test("S9-14 · recent searches stay on this phone: never in a request body; Clear empties them", async ({ browser, baseURL }) => {
    const g = await guest(browser, baseURL!);
    const p = g.page;
    const bodies: string[] = [];
    p.on("request", (r) => {
      const b = r.postData();
      if (b) bodies.push(b);
    });
    const word = `zebra${RUN}`;
    await p.goto("/");
    await p.getByTestId("search-input").fill(word);
    await p.getByTestId("search-input").press("Enter");
    await p.waitForURL((u) => u.pathname === "/search");
    await expect(p.getByTestId("search-none")).toBeVisible();
    // The search is saved on the phone once the results page is live (WebKit can take a moment): wait for it before leaving.
    await expect.poll(() => p.evaluate(() => localStorage.getItem("aangan.recentSearches.v1") ?? "")).toContain(word);
    await p.goto("/");
    await expect(p.getByTestId("search-input")).toBeVisible();
    await untilLive(p.getByTestId("search-input"));
    await p.bringToFront();
    await p.getByTestId("search-input").focus();
    const recent = p.getByTestId("recent-searches");
    await expect(recent).toContainText(word);
    expect(bodies.some((b) => b.includes(word))).toBe(false);
    await recent.getByRole("button", { name: "Clear" }).click();
    await expect(p.getByTestId("recent-searches")).toHaveCount(0);
    expect(await p.evaluate(() => localStorage.getItem("aangan.recentSearches.v1"))).toBeNull();
    await g.context.close();
  });
});
