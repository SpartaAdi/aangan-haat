import { expect, test } from "./fixtures";
import { hasLocalSupabase, returning, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { expectNothingPrivate, istToday, addDays, q, recordResponses, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * Phone steps for residents and guests (docs/PHONE-TESTS-MAP.md): U7 U8 U9 U10 U11 L3 L4, and the privacy guard on
 * every public-page step (U10, L7, R9): a guest's phone never receives a phone number, flat number or child name.
 * R4a (Aditya, 27 Dec 2026): R9 and R9 S9 block a merge, so the set-up runs with them. What they prove hasn't changed.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
const TODAY = istToday();
const PAGE = `Priya's Kathak ${RUN}`;
const CHILD = `Aarav${RUN}`;
const OTHER_CHILD = `Diya${RUN}`;
const HOST_FLAT = "B2-1004";
const PARENT_FLAT = "A3-702";
let host: Person;
let parent: Person;
let businessId = "";
let code = "";
let enrolment = "";
let otherParentPhone = "";

test.describe("Phone steps · residents and guests", () => {
  test("setup: a live class page by a host with a flat; a parent with a named child (10% sibling) and one without a name", { tag: ["@smoke", "@critical"] }, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await fastSignIn(browser, baseURL!, "Priya", "Sharma", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    sql(`update public.profile set flat_no = '${HOST_FLAT}', tower_id = (select id from public.tower where code = 'B2') where id = '${host.id}'`);
    sql(`update public.profile set flat_no = '${PARENT_FLAT}', tower_id = (select id from public.tower where code = 'A3') where id = '${parent.id}'`);
    businessId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                   'Small groups, every week, in the clubhouse.') returning id`),
    );
    sql(`update public.business set host_states_at = now(), host_answers = '{"smoke_free":true,"pets":false}', status = 'live', published_at = now() where id = '${businessId}'`);
    code = sql(`select page_code from public.business where id = '${businessId}'`);
    const batch = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', 'Kathak ${RUN}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    const batch2 = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${businessId}', 'Kathak juniors ${RUN}', '{6,7}', '10:00', '11:00', '5-7', 10, 1000, 'monthly') returning id`),
    );
    otherParentPhone = String(9800000000 + Math.floor(Math.random() * 1e8));
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${parent.mobile}', 'Neha', '${CHILD}', '5-7', '${parent.id}', 'parent_confirmed'),
                  ('${businessId}', '${otherParentPhone}', 'Ritu', '${OTHER_CHILD}', '5-7', null, 'host_only') returning id, child_first_name)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batch}', s.id, '${addDays(TODAY, -40)}' from s`);
    // The same parent's second child, typed without a name, in the juniors batch.
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${businessId}', '${parent.mobile}', 'Neha', null, '5-7', '${parent.id}', 'parent_confirmed') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on) select '${batch2}', s.id, '${addDays(TODAY, -40)}' from s`);
    enrolment = uuid(sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' and s.child_first_name = '${CHILD}'`));
    sql(`update public.enrollment set discount_pct = 10, discount_reason = 'sibling' where id = '${enrolment}'`);
    sql(`update public.business set upi_id = 'priya@okicici' where id = '${businessId}'`);
  });

  test("U7 · My classes: each card starts with the child's name in purple bold, or “For your child · Ages 5–7”", async () => {
    const p = parent.page;
    await p.goto("/activities");
    const cards = p.getByTestId("my-class");
    await expect(cards).toHaveCount(2);
    const named = cards.filter({ hasText: `Kathak ${RUN}` }).filter({ hasNotText: "juniors" });
    const first = named.getByTestId("open-class").locator("span span").first();
    await expect(first).toHaveText(`For ${CHILD}`);
    const look = await first.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--color-brand)";
      document.body.appendChild(probe);
      const brand = getComputedStyle(probe).color;
      probe.remove();
      const s = getComputedStyle(el);
      return { color: s.color, brand, weight: Number(s.fontWeight) };
    });
    expect(look.color).toBe(look.brand);
    expect(look.weight).toBeGreaterThanOrEqual(600);
    await expect(cards.filter({ hasText: "juniors" }).getByTestId("open-class").locator("span span").first()).toHaveText("For your child · Ages 5–7");
  });

  test("U8 · class screen: “This month: Came to … of … marked classes”; the discount line sits under the amount, full width", async () => {
    const p = parent.page;
    await p.goto(`/activities/${enrolment}`);
    await expect(p.getByTestId("month-summary")).toHaveText(/^(Came to \d+ of \d+ marked classes|No classes marked yet)/);
    const due = p.getByTestId("parent-due").first();
    const line = due.getByTestId("parent-due-line");
    await expect(line).toHaveText("₹1,500 → ₹1,350 · 10% Sibling");
    await expect(due.getByText("₹1,350", { exact: true })).toBeVisible();
    const box = await due.evaluate((card) => {
      const line = card.querySelector('[data-testid="parent-due-line"]')!.getBoundingClientRect();
      const amount = [...card.querySelectorAll("p")].find((x) => x.textContent === "₹1,350")!.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(card).paddingLeft) + parseFloat(getComputedStyle(card).paddingRight);
      return { lineTop: line.top, lineWidth: line.width, amountBottom: amount.bottom, inner: c.width - pad };
    });
    expect(box.lineTop).toBeGreaterThanOrEqual(box.amountBottom - 1); // under the amount
    expect(box.lineWidth).toBeGreaterThanOrEqual(box.inner - 1); // the card's full inner width
  });

  test("U9 · Help → “+ The host didn't turn up…” fills the box with that sentence, and it can be edited (not sent)", async () => {
    const p = parent.page;
    await p.goto("/profile/help");
    await settled(p);
    const box = p.locator("textarea").last();
    await p.getByTestId("complaint-example-noShow").click();
    await expect(box).toHaveValue("The host didn't turn up for the class.");
    await expect(box).toBeFocused();
    await box.press("End");
    await box.pressSequentially(" Twice this month.");
    await expect(box).toHaveValue("The host didn't turn up for the class. Twice this month.");
    expect(sql(`select count(*) from public.grievance where profile_id = '${parent.id}'`)).toBe("0");
  });

  test("U11 · Profile → Name, Confirm your flat and Help each have a ← back arrow that returns to Profile", async () => {
    const p = parent.page;
    for (const path of ["/profile/name", "/profile/flat", "/profile/help", "/profile/settings"]) {
      await p.goto(path);
      const back = p.getByTestId("back");
      await expect(back, path).toBeVisible();
      await back.click();
      await expect(p, path).toHaveURL(/\/profile$/);
      // The address changes as soon as Profile's loading screen shows (S9b): wait for Profile itself before the next goto.
      await expect(p.getByTestId("help-row"), path).toBeVisible();
    }
  });

  test("U10 L7 R9 · guest: Host states heading + one fact per line; Share is an outline button, Sign in to message is the filled one; footer; no ←; nothing private sent", { tag: "@smoke" }, async ({ browser }) => {
    const context = await browser.newContext(); // a first visit from WhatsApp: no cookies at all
    const p = await context.newPage();
    const read = recordResponses(p);
    await p.goto(`/p/${code}`);
    await expect(p.getByRole("heading", { name: PAGE, level: 1 })).toBeVisible();
    await expect(p.getByRole("heading", { name: "Host states" })).toBeVisible();
    await expect(p.getByTestId("host-states").getByRole("listitem")).toHaveText(["Smoke-free home: Yes", "Pets at home: No"]);
    // R9: a shared link has no ← back.
    await expect(p.getByTestId("back")).toHaveCount(0);
    const style = (id: string) =>
      p.getByTestId(id).evaluate((el) => {
        const s = getComputedStyle(el);
        return { bg: s.backgroundColor, border: parseFloat(s.borderTopWidth) };
      });
    const share = await style("share-whatsapp");
    const signin = await style("signin-to-message");
    const surface = await p.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.backgroundColor = "var(--color-surface)";
      document.body.appendChild(probe);
      const c = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return c;
    });
    expect(share.bg).toBe(surface); // outline: the card colour inside a green border
    expect(share.border).toBeGreaterThan(0);
    expect(signin.bg).not.toBe(surface); // the one filled button
    expect(signin.bg).not.toBe("rgba(0, 0, 0, 0)");
    await expect(p.getByTestId("signin-to-message")).toHaveText("Sign in to message Priya");
    // L7: the footer links open the legal pages.
    await expect(p.getByTestId("legal-footer")).toBeVisible();
    // Hindi via "हिंदी में देखें" re-fetches the page: those responses are checked too.
    await p.getByTestId("hindi-offer").click();
    await expect(p.getByTestId("signin-to-message")).toContainText("साइन इन करके");
    // Let every response (prefetches included) finish before leaving the page: a body cut off by the
    // navigation never settles in Playwright and hung this test (S9b CI). Every body is still read below.
    await settled(p);
    await read(); // every response started on this screen has finished
    await p.getByTestId("legal-footer").getByRole("link", { name: /Privacy|प्राइवेसी/ }).click();
    await expect(p.getByTestId("legal-version")).toBeVisible();
    await expectNothingPrivate(read, [host.mobile, parent.mobile, otherParentPhone, CHILD, OTHER_CHILD, HOST_FLAT, PARENT_FLAT, "Sharma", "Gupta"]);
    await context.close();
  });

  test("R9 · signed-in neighbour on the page: still no flat or child name in anything sent; the host's number only in the WhatsApp link", { tag: "@critical" }, async ({ browser, baseURL }) => {
    const context = await browser.newContext();
    await context.addCookies(await parent.context.cookies());
    await returning(context, baseURL!);
    const p = await context.newPage();
    const read = recordResponses(p);
    await p.goto(`/p/${code}`);
    await expect(p.getByRole("heading", { name: PAGE, level: 1 })).toBeVisible();
    await expectNothingPrivate(read, [CHILD, OTHER_CHILD, HOST_FLAT, otherParentPhone]);
    await context.close();
  });

  test("R9 S9 · Home, search, Saved and the filter count: a guest and a neighbour get no phone, flat or child name", { tag: "@critical" }, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const paths = ["/", "/?c=learn", "/?c=learn&b=movement&age=5-7", "/search?q=Kathak", `/search?q=${encodeURIComponent(PAGE)}`, "/saved", "/api/feed-count?c=learn&age=5-7"];
    const g = await browser.newContext();
    await returning(g, baseURL!);
    const gp = await g.newPage();
    const readGuest = recordResponses(gp);
    // Each screen settles (its prefetches finish) before the next, so every response body can be read and checked.
    for (const path of paths) {
      await gp.goto(path);
      await settled(gp);
      await readGuest(); // every response this screen started has finished before the next one
    }
    await gp.goto("/search?q=Kathak");
    await settled(gp);
    await expect(gp.getByTestId("search-results")).toContainText(PAGE);
    await expectNothingPrivate(readGuest, [host.mobile, parent.mobile, otherParentPhone, CHILD, OTHER_CHILD, HOST_FLAT, PARENT_FLAT, "Sharma", "Gupta"]);
    await g.close();
    // A neighbour (signed in, the page saved): still nothing private, and never the host's number.
    // R3b: the child's own parent now sees that child on Home, and there only: first name, never the flat, a number or another child.
    const neighbour = await fastSignIn(browser, baseURL!, "Kavya", "Menon");
    for (const [who, own] of [[neighbour, false], [parent, true]] as const) {
      sql(`insert into public.saved_listing (profile_id, business_id) values ('${who.id}', '${businessId}') on conflict do nothing`);
      const n = await browser.newContext();
      await n.addCookies(await who.context.cookies());
      await returning(n, baseURL!);
      const np = await n.newPage();
      const readN = recordResponses(np);
      const home = own ? await n.newPage() : np;
      const readHome = own ? recordResponses(home) : readN;
      for (const path of paths) {
        const [pg, read] = /^\/(\?|$)/.test(path) ? [home, readHome] : [np, readN];
        await pg.goto(path);
        await settled(pg);
        await read(); // every response this screen started has finished before the next one
      }
      await np.goto("/saved");
      await settled(np);
      await expect(np.getByTestId("saved-list")).toContainText(PAGE);
      if (own) {
        await expect(home.getByTestId("child-day")).toContainText(CHILD);
        await expectNothingPrivate(readHome, [host.mobile, otherParentPhone, OTHER_CHILD, HOST_FLAT, PARENT_FLAT, "Sharma"]);
      } else await expect(np.getByTestId("child-day")).toHaveCount(0);
      await expectNothingPrivate(readN, [host.mobile, otherParentPhone, CHILD, OTHER_CHILD, HOST_FLAT, "Sharma"]);
      await n.close();
    }
    await neighbour.context.close();
  });

  test("L3 · /privacy: providers, Mumbai, encrypted 30-day backups, who sees the host's number; no reviews, class photos or Settings → Delete", async ({ page }) => {
    await page.goto("/privacy");
    const text = await page.locator("main").innerText();
    for (const s of ["Firebase", "Supabase", "Mumbai", "Vercel", "PostHog", "encrypted", "30 days", "Who sees what", "the host's mobile number when they tap"]) expect(text, s).toContain(s);
    for (const s of [/\breviews?\b/i, /class photos/i, /Settings\s*→\s*Delete/i]) expect(text, String(s)).not.toMatch(s);
  });

  test("L4 · /contact: Aditya Singh, email, Tower B2 with no flat, reply hours, 24 h / 15 days / 6 h, 112 and 1098, WhatsApp to Aditya", async ({ page }) => {
    await page.goto("/contact");
    const main = page.locator("main");
    for (const s of ["Aditya Singh", "aanganhaat.app@gmail.com", "Tower B2", "8 am – 10 pm", "24 hours", "15 days", "6 hours", "112", "1098"]) await expect(main, s).toContainText(s);
    expect(await main.innerText()).not.toMatch(/\b[AB]\d{1,2}-\d{2,4}\b/);
    // The number comes from NEXT_PUBLIC_HELP_WHATSAPP (set on Production, not in CI): check the chat and its message.
    const href = (await page.getByRole("link", { name: "Need help? WhatsApp Aditya" }).getAttribute("href"))!;
    expect(href).toMatch(/^https:\/\/wa\.me\/(\d{10,13})?\?text=/);
    expect(decodeURIComponent(href.split("text=")[1]!)).toContain("Hi Aditya");
  });

  test.afterAll(async () => {
    await host?.context.close();
    await parent?.context.close();
  });
});
