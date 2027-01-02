import type { Browser, Page } from "@playwright/test";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { extraTool } from "./extra-tools";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, returning, settled, untilLive } from "./helpers";
import { hostOf } from "./journey-helpers";
import { addDays, crossedMidnightCheck, digits, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { dueOf, MONTH, newBatch, newJob, newOrder, newPage, newStudent, TODAY } from "./r2b-seed";

/**
 * R5a, part A · the lines of PLAN.md 19a, 19b and 19d about money, privacy and safety that no test read: each one stands
 * where it belongs, in English word for word and in Hindi. A line that goes missing, or moves off its screen, falls here.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.beforeEach(() => notNearIstMidnight(10));
test.afterEach(crossedMidnightCheck);

/** [the text's key, the English on the screen, what is filled in]. */
type Line = [key: string, english: string, values?: Record<string, string | number>];
const say = (locale: "en" | "hi", key: string, values: Record<string, string | number> = {}) =>
  createTranslator({ locale, messages: (locale === "en" ? en : hi) as never })(key as never, values as never) as string;
type Both = { en: Page; hi: Page; close: () => Promise<unknown> };
/** One person (or a guest) in both languages, on a small phone. */
async function both(browser: Browser, baseURL: string, who: Person | null): Promise<Both> {
  const one = async (locale: "en" | "hi") => {
    if (who) return sameUser(browser, baseURL, who, { width: 360, locale, large: false });
    const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
    await returning(context, baseURL, locale);
    return { context, page: await context.newPage() };
  };
  const [a, b] = [await one("en"), await one("hi")];
  return { en: a.page, hi: b.page, close: () => Promise.all([a.context.close(), b.context.close()]) };
}
async function stands(b: Both, path: string, lines: Line[], first?: (p: Page) => Promise<unknown>, where: (p: Page) => ReturnType<Page["locator"]> = (p) => p.locator("body")) {
  for (const locale of ["en", "hi"] as const) {
    const p = b[locale];
    await p.goto(path);
    await settled(p);
    if (first) await first(p);
    for (const [key, english, values] of lines) {
      if (locale === "en") expect(say("en", key, values), `the English of ${key} changed`).toBe(english);
      await expect(where(p).getByText(say(locale, key, values), { exact: false }).filter({ visible: true }).first(), `${path} · ${locale} · ${key}`).toBeVisible();
    }
  }
}
const open = (id: string) => async (p: Page) => {
  await untilLive(p.getByTestId(id).first());
  await p.getByTestId(id).first().click();
};
const pathOf = (biz: string) => `/p/${sql(`select page_code from public.business where id = '${biz}'`)}`;

test("R5-40 · a host's page says the price with its unit, whom to pay, and what is in the food: guest and neighbour", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const [guest, neighbour] = [await both(browser, baseURL!, null), await both(browser, baseURL!, neha)];
  const kathak = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  newBatch(kathak, "Month", { fee: 1500 });
  newBatch(kathak, "Class", { fee: 200, cycle: "per_session" });
  newBatch(kathak, "Once", { fee: 2500, cycle: "one_time" });
  newBatch(kathak, "Gift", { fee: 0 });
  const alone = newPage(h.id, "class", "dance", `Lone ${RUN}`);
  newBatch(alone, "Only", { fee: 900, cycle: "per_session" });
  const units: Line[] = [["roster.perCycle.monthly", "per month"], ["roster.perCycle.per_session", "per class"], ["roster.perCycle.one_time", "one-time"], ["roster.free", "Free"]];
  await stands(guest, pathOf(kathak), [...units, ["pub.signInPay", "You pay the host directly. Only neighbours who sign in can see the host's number."]]);
  await stands(neighbour, pathOf(kathak), [...units, ["pub.whatsappReassure", "Opens your own WhatsApp. Pay the host directly by UPI or cash."]]);
  for (const price of ["₹1,500", "₹200", "₹2,500"]) await expect(guest.en.locator("main")).toContainText(price);
  await guest.en.goto(`/search?q=${encodeURIComponent(`Lone ${RUN}`)}`);
  const card = guest.en.getByTestId("feed-card").filter({ hasText: `Lone ${RUN}` });
  await expect(card).toContainText("₹900");
  await expect(card).toContainText("per class");

  const kitchen = newPage(h.id, "food", "home_food", `Kitchen ${RUN}`);
  const dish = (name: string, paise: number, allergens: string) => sql(`insert into public.menu_item (business_id, name, price_paise, is_on, veg_mark, allergens) values ('${kitchen}', ${q(name)}, ${paise}, true, 'veg', '${allergens}')`);
  dish("Rajma rice", 14000, "{none}");
  dish("Kheer", 6000, "{milk}");
  const food: Line[] = [
    ["food.markVeg", "Veg"],
    ["food.statesNone", "Host states: none of the 8 allergens listed below"],
    ["food.eight", "The 8 allergens: milk, egg, wheat (gluten), peanuts, nuts, soy, sesame, mustard."],
    ["food.pubOrderNote", "You order on WhatsApp. Pay Meera directly.", { name: "Meera" }],
  ];
  await stands(guest, pathOf(kitchen), food);
  await stands(neighbour, pathOf(kitchen), [...food, ["food.followNote", "One alert when Meera posts a special menu. Nobody sees who follows.", { name: "Meera" }]]);
  await expect(guest.en.locator("main")).toContainText("₹140");
  await stands(neighbour, pathOf(kitchen), [["food.notStored", "Nothing is saved by Aangan. “Order again” is kept on this phone only."]], open("food-order"));
  sql(`update public.menu_item set is_on = false where business_id = '${kitchen}' and name = 'Kheer'; update public.menu_item set max_per_day = 1 where business_id = '${kitchen}'`);
  newOrder(kitchen, "Sana", "Rajma rice", 1, 14000, TODAY);
  sql(`update public.food_order_line set menu_item_id = (select id from public.menu_item where business_id = '${kitchen}' and name = 'Rajma rice') where order_id in (select id from public.food_order where business_id = '${kitchen}')`);
  // Nothing left to order today: whom to pay still stands under the price.
  await stands(guest, pathOf(kitchen), [["pub.signInPay", "You pay the host directly. Only neighbours who sign in can see the host's number."]]);
  await stands(neighbour, pathOf(kitchen), [["pub.whatsappReassure", "Opens your own WhatsApp. Pay the host directly by UPI or cash."]]);

  const lamps = newPage(h.id, "made", "crafts", `Lamps ${RUN}`);
  sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit, stock) values ('${lamps}', 'made', 'Diya lamp', 25000, 'per piece', 2)`);
  for (const who of [guest, neighbour]) {
    await stands(who, pathOf(lamps), [["catalog.pubNote", "Goes to Meera on WhatsApp. You pay Meera directly.", { name: "Meera" }]]);
    await expect(who.en.locator("main")).toContainText("₹250");
    await expect(who.en.locator("main")).toContainText("per piece");
  }
  sql(`update public.business set away_until = '${addDays(TODAY, 5)}' where id = '${lamps}'`);
  for (const who of [guest, neighbour]) await stands(who, pathOf(lamps), [["catalog.pubAwayNote", "Requests open again after that date. You pay Meera directly.", { name: "Meera" }]]);
  await Promise.all([guest.close(), neighbour.close(), h.context.close(), neha.context.close()]);
});

test("R5-41 · a class host reads what is hers alone, what is deleted and what Aangan never touches; “Stop the link” and “Remove from list” do it", { tag: "@critical" }, async ({ browser, baseURL, browserName }) => {
  test.setTimeout(180_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const b = await both(browser, baseURL!, h);
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(biz, `Evening ${RUN}`, { from: "00:01", to: "23:58" });
  const aarav = newStudent(biz, batch, "Aarav");
  const blank = newStudent(biz, batch, "Blank", { parent: null });
  sql(`update public.student set child_first_name = null where id = (select student_id from public.enrollment where id = '${blank.id}')`);
  const gone = newStudent(biz, batch, "Gone");
  sql(`insert into public.due (business_id, enrollment_id, period, base, amount) values ('${biz}', '${gone.id}', '${TODAY.slice(0, 7)}-01', 1500, 1500);
       update public.student set purged_at = now(), parent_phone = null, parent_name = null, child_first_name = null where id = (select student_id from public.enrollment where id = '${gone.id}');
       update public.enrollment set status = 'left', left_on = '${TODAY}' where id = '${gone.id}'`);

  await stands(b, "/host/fees", [
    ["food.paidNote", "“Paid” is your own record. Aangan never handles money."],
    ["fees.exportNote", "Has parents' phone numbers. Keep it private."],
    ["myData.removedStudent", "Removed student"],
  ]);
  await stands(b, "/host/fees", [["pay.upiHint", "People pay you straight from their UPI app. The money goes to you; Aangan never touches it."]], async (p) => {
    if (!(await p.getByTestId("upi-sheet").count())) await p.getByTestId("upi-line").getByRole("button").first().click();
  });
  const tail = blank.phone.slice(-4);
  await stands(b, `/host/attendance/${batch}/${TODAY}`, [["attendance.noName", `Number ending ${tail}`, { tail }]]);
  sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by) select '${batch}', id, student_id, '${TODAY}', 'absent', '${h.id}' from public.enrollment where id = '${aarav.id}'`);
  await stands(b, `/host/attendance/${batch}/${TODAY}/tell`, [["attendance.tellNote", "Opens WhatsApp with one parent at a time. Nothing is sent until you tap send there."]]);
  await stands(b, "/host/message?kind=holiday", [["message.holidayNote", "Seats and fees don't change. Days someone is already marked for stay as they are."]]);
  // "From contacts" shows on phones that have the picker.
  for (const p of [b.en, b.hi])
    await p.addInitScript(() => {
      const w = window as unknown as { ContactsManager: unknown; asked: string[] };
      w.ContactsManager = class {};
      Object.defineProperty(navigator, "contacts", { value: { select: async (what: string[]) => ((w.asked = what), [{ name: ["Divya Rao"], tel: ["+91 98100 12345"] }]) }, configurable: true });
    });
  await stands(b, `/host/batches/${batch}/add`, [["roster.contactsHint", "Choose parents from your phone's contacts. Only their name and number are used."]], open("tab-contacts"));
  await b.en.getByTestId("pick-contacts").click();
  await expect.poll(() => b.en.evaluate(() => (window as unknown as { asked: string[] }).asked)).toEqual(["name", "tel"]);
  await stands(
    b,
    "/host",
    [["page.monthNote", "Counted from your own records. Only you see these."], ["page.opensNote", "Counted once a day per phone. Your own visits don’t count. Only you see these numbers."]],
    (p) => p.getByTestId("page-opens").locator("summary").click(),
  );

  // The card: a link that was sent can be stopped; "Remove from list" says what goes, and then it is gone.
  const p = b.en;
  const student = sql(`select student_id from public.enrollment where id = '${aarav.id}'`);
  const card = async (x: Page) => {
    await x.getByTestId("student-row").filter({ hasText: "Aarav" }).first().click();
    await expect(x.getByTestId("student-card")).toHaveAttribute("data-ready", "yes");
  };
  if (browserName === "chromium") await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.goto("/host/students");
  await settled(p);
  await card(p);
  await p.getByTestId("copy-invite").click();
  await expect(p.getByTestId("stop-link")).toHaveText("Stop the link");
  const link = () => sql(`select count(*) from public.roster_invite where student_id = '${student}' and revoked_at is null and used_at is null and expires_at > now()`);
  expect(link()).toBe("1");
  await p.getByTestId("stop-link").click();
  await expect(p.getByTestId("stop-link")).toHaveCount(0);
  expect(link()).toBe("0");
  await stands(b, "/host/students", [["roster.removeBody", "Their number is deleted from Aangan. Use this for a wrong number; for someone who stopped coming, mark them as Left."]], async (x) => {
    await card(x);
    await x.getByTestId("remove-student").click();
  });
  await p.goto("/host/students");
  await settled(p);
  await card(p);
  await p.getByTestId("remove-student").click();
  await p.getByRole("button", { name: say("en", "roster.removeYes") }).click();
  await expect.poll(() => sql(`select count(*) from public.student where id = '${student}' or parent_phone = '${aarav.phone}'`)).toBe("0");
  await expect(p.getByTestId("student-card")).toHaveCount(0); // the card has closed (its own step back), before anybody goes on

  sql(`update public.business set status = 'draft', status_reason = 'wrong_details', status_at = now() where id = '${biz}'`);
  const reason = { en: say("en", "page.reason.wrong_details"), hi: say("hi", "page.reason.wrong_details") };
  await stands(b, "/host", [["page.unpublishedTitle", "Aangan took your page down"]]);
  await expect(b.en.getByTestId("page-unpublished")).toContainText(`Reason: ${reason.en}. Fix it, then publish again.`);
  await expect(b.hi.getByTestId("page-unpublished")).toContainText(reason.hi);
  await Promise.all([b.close(), h.context.close()]);
});

test("R5-42 · kitchen, service and handmade hosts: how long orders are kept, whose record “Paid” is, who sees a flat, and what is not paid", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const RUN = tag();
  const cook = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const c = await both(browser, baseURL!, cook);
  const kitchen = newPage(cook.id, "food", "home_food", `Kitchen ${RUN}`);
  sql(`insert into public.menu_item (business_id, name, price_paise, is_on, veg_mark, allergens) values ('${kitchen}', 'Rajma rice', 14000, true, 'veg', '{none}')`);
  newOrder(kitchen, "Sana", "Rajma rice", 1, 14000, TODAY);
  const paid: Line = ["food.paidNote", "“Paid” is your own record. Aangan never handles money."];
  await stands(c, "/host/food/orders", [["food.keptNote", "Orders are deleted 180 days after pickup. Download them any time."], paid]);
  await stands(c, "/host/food/orders/new", [["food.customerFlat", "Flat (optional, only you see it)"]]);

  for (const [kind, category, item, unit, kept] of [
    ["service", "tailoring", "Blouse stitching", "per blouse", "Jobs are kept 180 days after their date, then deleted. Download Excel anytime."],
    ["made", "crafts", "Diya lamp", "per piece", "Orders are kept 180 days after their date, then deleted. Download Excel anytime."],
  ] as const) {
    const h = await hostOf(browser, baseURL!, "Kavita", "Rao");
    const b = await both(browser, baseURL!, h);
    const biz = newPage(h.id, kind, category, `${kind} ${RUN}`);
    sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit${kind === "made" ? ", stock" : ""}) values ('${biz}', '${kind}', '${item}', 45000, '${unit}'${kind === "made" ? ", 2" : ""})`);
    newJob(biz, "Sana", item, 1, 45000, TODAY);
    newJob(biz, "Rohan", item, 1, 45000, addDays(TODAY, -10));
    newJob(biz, "Old", item, 1, 45000, addDays(TODAY, -40)); // "The last 30 days" (Aditya, 18 Dec 2026): this one is left out, and Fees says so
    await stands(b, "/host/catalog/jobs", [["catalog.keptNote", kept, { kind }], paid]);
    await stands(b, "/host/fees", [paid, ["pay.last30", "The last 30 days"]]);
    await expect(b.en.locator("main")).not.toContainText("Old");
    await b.en.goto("/host/today");
    await expect(b.en.locator("main")).toContainText("2 not paid yet");
    await b.en.goto("/host/catalog");
    await expect(b.en.locator("main")).toContainText("₹450");
    await expect(b.en.locator("main")).toContainText(unit);
    await Promise.all([b.close(), h.context.close()]);
  }
  await Promise.all([c.close(), cook.context.close()]);
});

test("R5-43 · a parent reads who gets the money, also without a UPI ID, that only their own child is shown, and what a locked phone shows", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const b = await both(browser, baseURL!, neha);
  const page = (upi: string | null) => newPage(h.id, "class", "dance", `Kathak ${RUN}${upi ? " U" : ""}`, upi);
  const child = (biz: string, batch: string) => newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile), joined: TODAY });
  const [cash, upi] = [page(null), page(`asha${RUN}@okaxis`)];
  // Joined today, a class only tomorrow: no class day yet.
  const tomorrow = ((new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 7) % 7) + 1;
  const one = child(cash, newBatch(cash, `Evening ${RUN}`, { days: `{${tomorrow}}` }));
  const two = child(upi, newBatch(upi, `Morning ${RUN}`, { days: `{${tomorrow}}` }));
  await stands(b, `/activities/${one.id}`, [
    ["fees.noUpi", "Pay Asha by cash or UPI, then tap I've paid.", { name: "Asha" }],
    ["parentClass.emptyTip2", "Only your own child's days are shown."],
  ]);
  await stands(b, `/activities/${two.id}`, [["fees.direct", "Money goes directly to Asha. Paid in cash? Tap I've paid too.", { name: "Asha" }]]);
  expect(dueOf(one.id)).toBe("due 1500");
  await stands(b, "/profile/settings", [["alerts.lockNote", "The lock screen shows only a first name, the class and a time."]], (p) => p.getByTestId("alerts-more").locator("summary").click());
  await Promise.all([b.close(), h.context.close(), neha.context.close()]);
});

test("R5-44 · Fees names the classes counted, a pause and who has left, and the reminder asks for the lower amount; a trial, a waitlist and a class for a few say who sees what", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  sql(`update public.profile set tower_id = (select id from public.tower where code = 'A3') where id = '${neha.id}'`);
  const b = await both(browser, baseURL!, h);
  const p = b.en;
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`, "asha@okaxis");
  const each = newBatch(biz, `Each ${RUN}`, { fee: 250, cycle: "per_session", from: "00:01", to: "00:02" });
  const month = newBatch(biz, `Month ${RUN}`, { fee: 3000, from: "17:00", to: "18:00" });
  const [aarav, kabir, left] = [newStudent(biz, each, "Aarav"), newStudent(biz, month, "Kabir", { parent: "Kavita" }), newStudent(biz, month, "Leela")];
  sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by) select '${each}', id, student_id, '${TODAY}', 'present', '${h.id}' from public.enrollment where id = '${aarav.id}';
       insert into public.due (business_id, enrollment_id, period, base, amount) values ('${biz}', '${left.id}', '${MONTH}', 3000, 3000);
       update public.enrollment set status = 'left', left_on = '${TODAY}' where id = '${left.id}'`);
  extraTool(h.id, "pause_fee", true);
  extraTool(h.id, "second_class", true);
  extraTool(h.id, "waitlist", true);

  // Fees: "1 class × ₹250"; she who left still owes, and the row says so; a pause lowers the sum on the row and in the message.
  const row = (name: string) => p.getByTestId("fee-row").filter({ hasText: name });
  await p.goto("/host/fees");
  await expect(row("Aarav")).toContainText("₹250");
  await expect(row("Aarav")).toContainText("1 class × ₹250");
  await expect(row("Leela")).toContainText("Left");
  const last = new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)), 0)).getUTCDate();
  const half = MONTH.slice(0, 8);
  sql(`insert into public.fee_pause (enrollment_id, month, date_from, date_to, created_by) values ('${kabir.id}', '${MONTH}', '${half}01', '${half}${last - 15}', '${h.id}')`);
  await p.goto("/host/fees");
  await settled(p);
  const owes = Number(dueOf(kabir.id, MONTH).replace(/\D/g, ""));
  expect(owes, "less than the whole month").toBeLessThan(3000);
  expect(owes).toBeGreaterThan(0);
  const money = `₹${owes.toLocaleString("en-IN")}`;
  await expect(row("Kabir")).toContainText(money);
  await untilLive(row("Kabir").getByTestId("fee-open"));
  await row("Kabir").getByTestId("fee-open").click();
  const ask = new URL((await p.getByTestId("fee-remind-wa").getAttribute("href"))!).searchParams.get("text")!;
  expect(ask).toContain(`Kabir's Month ${RUN} fee for`);
  expect(ask).toContain(`is ${money} (Paused 1–${last - 15} `);
  expect(ask).not.toContain("3,000");

  // A trial after the class: the parent by first name, never the tower; "Not this time" wipes the child, and says so.
  const trial = (child: string) =>
    uuid(sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status, decided_at)
              values ('${biz}', '${each}', '${TODAY}', '00:01', '00:02', '${neha.id}', false, '${child}', '5-7', md5('${child}${RUN}'), 'accepted', now()) returning id`));
  const tara = trial("Tara");
  await p.goto("/host/trials");
  await settled(p);
  const request = p.getByTestId("trial-request").filter({ hasText: "Tara" });
  await expect(request).toContainText("Parent: Neha");
  await expect(request).not.toContainText("Gupta");
  expect(await p.locator("main").innerText()).not.toContain("A3");
  await request.getByTestId("trial-not-this-time").click();
  await expect(p.getByTestId("trial-request-done")).toHaveText("Done. Their details are deleted.");
  expect(sql(`select status || '|' || coalesce(child_first_name, '-') from public.trial_request where id = '${tara}'`)).toBe("ended|-");

  await stands(b, `/host/today/extra?batch=${month}`, [["extraClass.tickNote", "Only their parents see this class."]], async (x) => {
    await untilLive(x.getByTestId("extra-who"));
    await x.getByTestId("extra-who").getByText(say(x === b.en ? "en" : "hi", "extraClass.whoSome")).click();
  });
  sql(`insert into public.waitlist_entry (business_id, batch_id, profile_id, for_self, child_first_name, age_band, child_key) values ('${biz}', '${month}', '${neha.id}', false, 'Ira', '5-7', md5('Ira${RUN}'))`);
  await stands(b, `/host/batches/${month}/waitlist`, [["hostWaitlist.offerNote", "This shows you their mobile number."]]);
  expect(await b.en.content()).not.toContain(digits(neha.mobile));
  await Promise.all([b.close(), h.context.close(), neha.context.close()]);
});

test("R5-45 · a host hides the page and takes the UPI ID away, each with its own words and effect; a trial by name, an adult's own trial, her own class, and a day without students", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(150_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const b = await both(browser, baseURL!, h);
  const p = b.en;
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`, `asha${RUN}@okaxis`);
  sql(`update public.business set offers_trial = true where id = '${biz}'`);
  const weekday = (d: string) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  // Classes only tomorrow: today is a day without a class.
  const batch = newBatch(biz, `Evening ${RUN}`, { days: `{${weekday(addDays(TODAY, 1))}}` });
  await stands(b, "/host/attendance", [["attendance.noBatchTitle", "No class running today"], ["attendance.noBatchBody", "Pick a batch to mark another day."]]);
  await stands(b, `/host/attendance/${batch}/${TODAY}`, [["attendance.noneTitle", "Nobody comes on this day"]]);

  // An accepted trial stands above the names on its day; an adult's own trial says so, and Add makes a student of that adult.
  const adults = newBatch(biz, `Adults ${RUN}`, { from: "00:01", to: "00:02" });
  sql(`update public.batch set age_band = 'adults' where id = '${adults}'`);
  const trial = (into: string, child: string | null) =>
    uuid(sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status, decided_at)
              values ('${biz}', '${into}', '${TODAY}', '00:01', '00:02', '${neha.id}', ${child ? "false" : "true"}, ${child ? q(child) : "null"}, '${child ? "5-7" : "adults"}', md5('${child ?? "self"}${RUN}'), 'accepted', now()) returning id`));
  const [, self] = [trial(batch, "Tara"), trial(adults, null)];
  await stands(b, `/host/attendance/${batch}/${TODAY}`, [["hostTrials.trialToday", "Free trial today: Tara", { names: "Tara" }]]);
  await stands(b, "/host/trials", [["hostTrials.self", "An adult, for themselves"], ["hostTrials.enrolAskSelf", "Add them to the class?"]]);
  await p.goto("/host/trials");
  await settled(p);
  const request = p.getByTestId("trial-request").filter({ hasText: say("en", "hostTrials.self") });
  await untilLive(request.getByTestId("trial-enrol"));
  await request.getByTestId("trial-enrol").click();
  await expect.poll(() => sql(`select status from public.trial_request where id = '${self}'`)).toBe("enrolled");
  expect(sql(`select count(*) from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${adults}' and s.parent_profile_id = '${neha.id}' and e.status = 'active'`)).toBe("1");

  // Her own page: a trial there is refused in words, and nothing is written.
  const mine = sql(`select count(*) from public.trial_request where business_id = '${biz}'`);
  await p.goto(pathOf(biz));
  await settled(p);
  await untilLive(p.getByTestId("trial-book").first());
  await p.getByTestId("trial-book").first().click();
  await p.getByTestId("trial-batch").filter({ hasText: `Evening ${RUN}` }).click();
  await p.getByTestId("trial-child-name").fill("Riya");
  await p.getByTestId("trial-consent-box").check();
  await p.getByTestId("trial-request").click();
  await expect(p.getByTestId("trial-problem")).toHaveText("This is your own class.");
  expect(sql(`select count(*) from public.trial_request where business_id = '${biz}'`)).toBe(mine);

  // An empty box saved takes the UPI ID away; the parent then pays by cash or asks.
  await p.goto("/host/fees");
  await settled(p);
  await p.getByTestId("upi-line").getByRole("button").first().click();
  await p.getByTestId("upi-input").fill("");
  await p.getByTestId("upi-save").click();
  await expect(p.locator("[data-sonner-toast]").first()).toContainText("UPI ID removed");
  await expect.poll(() => sql(`select coalesce(upi_id, 'none') from public.business where id = '${biz}'`)).toBe("none");

  // Hide my page: "Keep it live" changes nothing; "Yes, hide it" takes it away from a neighbour who opens the link.
  const status = () => sql(`select status from public.business where id = '${biz}'`);
  await stands(b, "/host", [["page.hideSure", "Hide your page? Neighbours won't see it until you publish again."]], (x) => x.getByRole("button", { name: say(x === b.en ? "en" : "hi", "page.hide") }).click());
  await p.getByRole("button", { name: "Keep it live" }).click();
  await expect(p.getByRole("button", { name: "Hide my page" })).toBeVisible();
  expect(status()).toBe("live");
  await neha.page.goto(pathOf(biz));
  await expect(neha.page.locator("main")).toContainText(`Kathak ${RUN}`);
  await p.getByRole("button", { name: "Hide my page" }).click();
  await p.getByRole("button", { name: "Yes, hide it" }).click();
  await expect.poll(status).not.toBe("live");
  await neha.page.goto(pathOf(biz));
  await expect(neha.page.locator("main")).not.toContainText(`Kathak ${RUN}`);
  await Promise.all([b.close(), h.context.close(), neha.context.close()]);
});
