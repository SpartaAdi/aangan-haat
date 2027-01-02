import hi from "../../messages/hi.json";
import { expect, test, type Locator, type Page, type TestInfo } from "./fixtures";
import { hasLocalSupabase, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { addDays, expectFits, glance, istToday, layoutProblems, crossedMidnightCheck, notNearIstMidnight, q, sameUser, sql, tag, uuid, type Person } from "./phone-helpers";
import { tellParents } from "./tell-helpers";

// S-RLS Part 5: a failure after midnight in India says so ("crossed midnight in India: re-run").
test.afterEach(crossedMidnightCheck);

/**
 * "Nothing cut off or overlapping" steps (docs/PHONE-TESTS-MAP.md): C13 T12 F15 U1 R7 L2 X7, plus U4 U5 U6 (Edit batch)
 * and R8 (the Undo ✕ in Hindi). Each screen is checked in हिं + Bigger text at 320 px (narrower than any real phone)
 * and at the phone's own width, for four things: no sideways scroll, no clipped text, no word split across lines,
 * no amount split across lines. A full-page screenshot of each is attached to the report for a human glance.
 * Long but real data (the database's limits) so a pass means something.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const RUN = tag();
let TODAY = "";
// Long but allowed: page names ≤ 60, batch names ≤ 40 characters.
const PAGE = `Priya's Bharatanatyam and Kathak classes for kids ${RUN}`.slice(0, 60);
const BATCH = `Bharatanatyam beginners ${RUN}`;
let host: Person;
let parent: Person;
let pageId = "";
let batchId = "";
let enrolment = "";

/** Visits each path, checks the four things, attaches a screenshot; reports every problem at once at the end. */
async function sweep(p: Page, info: TestInfo, label: string, paths: (string | [string, (p: Page) => Promise<void>])[]) {
  const found: Record<string, string[]> = {};
  const allNotes: string[] = [];
  for (const item of paths) {
    const [path, then] = typeof item === "string" ? [item, null] : item;
    await p.goto(path);
    await expect(p.locator("main").first()).toBeVisible();
    if (then) await then(p);
    const { errors, notes } = await layoutProblems(p, { narrow: p.viewportSize()!.width <= 320 });
    await info.attach(`${label} ${path.replace(/[^a-z0-9]+/gi, "_")}.png`, { body: await glance(p), contentType: "image/png" });
    if (errors.length) found[path] = errors;
    if (notes.length) allNotes.push(`${path}\n  ${notes.join("\n  ")}`);
  }
  if (allNotes.length) await info.attach(`${label} notes.txt`, { body: allNotes.join("\n"), contentType: "text/plain" });
  expect(found, `${label}: screens with problems`).toEqual({});
}

test.describe("Phone steps · nothing cut off (हिं + Bigger text)", () => {
  test.beforeAll(async () => {
    await notNearIstMidnight();
    TODAY = istToday();
  });

  test("setup: a long-named live class page with a lakh-sized fee, a weekday time split, a one-day change, 6 students with discounts; a second page; a parent", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    host = await fastSignIn(browser, baseURL!, "Priya", "Raghunathan", true);
    parent = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
    pageId = uuid(
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
           values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B12'), '{5-7,8-10}',
                   'Small groups, every week, in the clubhouse. Classical dance with music and storytelling.') returning id`),
    );
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now(), upi_id = 'priya.raghunathan.dance@okhdfcbank' where id = '${pageId}'`);
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
         values ('${host.id}', 'class', 'art_craft', ${q(`Saturday art and craft corner ${RUN}`)}, 'tower', (select id from public.tower where code = 'B12'), '{5-7}', 'Drawing and craft.')`);
    sql(`update public.profile set last_mode = 'host' where id = '${host.id}'`);
    batchId = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle, day_times)
           values ('${pageId}', ${q(BATCH)}, '{1,2,3,4,5,6,7}', '16:30', '17:45', '5-7', 30, 100000, 'monthly', '{"4": ["18:30", "19:45"]}') returning id`),
    );
    sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${batchId}', '${addDays(TODAY, 2)}', '19:00', '20:15')`);
    const kids: [string, string, string | null, number | null][] = [
      ["Neha", parent.mobile, "Aaradhya", 10],
      ["Venkataraghavan", "", "Anirudh", 15],
      ["Ritu", "", "Bina", null],
      ["Kavya", "", null, null],
      ["Shreya", "", "Ishaan", 10],
      ["Asha", "", "Meenakshisundaram", null],
    ];
    for (const [parentName, phone, child, pct] of kids) {
      const linked = phone === parent.mobile;
      const id = uuid(
        sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
               values ('${pageId}', '${phone || String(9800000000 + Math.floor(Math.random() * 1e8))}', ${q(parentName)}, ${child ? q(child) : "null"}, '5-7',
                       ${linked ? `'${parent.id}'` : "null"}, '${linked ? "parent_confirmed" : "host_only"}') returning id)
             insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -40)}' from s returning id`),
      );
      if (pct) sql(`update public.enrollment set discount_pct = ${pct}, discount_reason = 'sibling' where id = '${id}'`);
      if (linked) enrolment = id;
    }
  });

  for (const width of [320, 0]) {
    const at = (w: number) => (width ? 320 : w);

    test(`C13 T12 F15 U1 · host screens, हिं + Bigger text at ${width || "phone"} px: nothing cut off, no split words, amounts on one line`, async ({ browser, baseURL, viewport }, info) => {
      test.setTimeout(150_000);
      const { context, page } = await sameUser(browser, baseURL!, host, { width: at(viewport!.width), locale: "hi", large: true });
      await page.goto("/host");
      await expect(page.locator("html")).toHaveAttribute("data-text", "large");
      await expect(page.locator("html")).toHaveAttribute("lang", "hi");
      await sweep(page, info, `host ${width || "phone"}px`, [
        "/host/today",
        `/host/attendance/${batchId}/${TODAY}`,
        "/host/fees",
        "/host",
        "/host/pages",
        "/host/students",
        "/host/more",
        `/host/batches/${batchId}`,
        [`/host/batches/${batchId}/edit`, async (p) => {
          await settled(p);
          // The batch already has a Thursday time, so the day rows open by themselves.
          if (!(await p.getByTestId("day-time-row").count())) await p.getByTestId("split-times").click();
          await expect(p.getByTestId("day-time-row").first()).toBeVisible();
        }],
        `/host/batches/${batchId}/time`,
        [`/host/batches/${batchId}/time`, async (p) => {
          await untilLive(p.getByTestId("msg-send"));
          await p.getByTestId("time-scope-pick").nth(1).click();
        }],
        `/host/batches/${batchId}/add`,
        // R2b (part 2): each thing she can say, Extra class, and the screen after sending.
        "/host/message", // F4: the five choices
        "/host/message?kind=own",
        "/host/message?kind=cancel",
        "/host/message?kind=holiday",
        "/host/today/extra",
        ["/host/message?kind=own", async (p) => {
          await untilLive(p.getByTestId("msg-send"));
          await p.getByTestId("msg-text").fill("कल क्लास में घुँघरू और पानी की बोतल ज़रूर लाइए।");
          await tellParents(p);
        }],
      ]);
      await context.close();
    });

    test(`F15 T12 R7 · parent screens, हिं + Bigger text at ${width || "phone"} px`, async ({ browser, baseURL, viewport }, info) => {
      const { context, page } = await sameUser(browser, baseURL!, parent, { width: at(viewport!.width), locale: "hi", large: true });
      await sweep(page, info, `parent ${width || "phone"}px`, ["/activities", `/activities/${enrolment}`]);
      await context.close();
    });

    test(`L2 · guest /terms and /privacy, हिं + Bigger text at ${width || "phone"} px`, async ({ browser, baseURL, viewport }, info) => {
      const context = await browser.newContext({ viewport: { width: at(viewport!.width), height: 740 } });
      await context.addCookies([
        { name: "NEXT_LOCALE", value: "hi", url: baseURL! },
        { name: "aangan_text", value: "large", url: baseURL! },
      ]);
      const page = await context.newPage();
      await sweep(page, info, `legal ${width || "phone"}px`, ["/terms", "/privacy"]);
      await context.close();
    });
  }

  test("X7 · Close this page in हिं + Bigger text at 320 px: Hindi note, “इसका 1 बैच”, no रही/रहा, nothing off the side", async ({ browser, baseURL }, info) => {
    const { context, page } = await sameUser(browser, baseURL!, host, { width: 320, locale: "hi", large: true });
    await page.goto(`/host/pages?close=${pageId}#close-confirm`);
    const box = page.getByTestId("close-confirm");
    await expect(box).toBeVisible();
    await expect(page.getByTestId("close-counts")).toContainText("इसका 1 बैच");
    const note = page.getByTestId("close-note-text");
    await expect(note).toHaveText(`नमस्ते! आज से ${PAGE} Aangan पर बंद हो रहा है। फ़ीस या कुछ भी और हो तो यहीं मैसेज करें। — Priya`);
    expect(await box.innerText()).not.toMatch(/रही\/रहा/);
    await expectFits(page, info, "close box hi 320");
    await context.close();
  });

  for (const [locale, large, width] of [["en", false, 0], ["hi", true, 320]] as const) {
    test(`U4 U5 · Edit batch (${locale}${large ? " + Bigger text" : ""}): Save batch stays pinned while scrolling; an empty name → the red line right above Save`, async ({ browser, baseURL, viewport }) => {
      const { context, page } = await sameUser(browser, baseURL!, host, { width: width || viewport!.width, height: 640, locale, large });
      await page.goto(`/host/batches/${batchId}/edit`);
      const save = page.getByTestId("save-batch");
      await expect(save).toBeInViewport();
      // S10d (replaces X11): the host bar stays on screen, so Save is pinned just above the bar's top edge, not the screen's.
      const nav = page.getByTestId("host-nav");
      await expect(nav).toBeInViewport();
      const vh = (await nav.boundingBox())!.y;
      const bottomGap = async () => vh - ((await save.boundingBox())!.y + (await save.boundingBox())!.height);
      const atTop = await bottomGap();
      expect(atTop).toBeLessThan(40);
      // Half-way down it hasn't moved; at the very end it rests on the end of the form, still on screen.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
      await expect(save).toBeInViewport();
      await expect.poll(async () => Math.abs((await bottomGap()) - atTop)).toBeLessThanOrEqual(4);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(save).toBeInViewport();
      expect(await bottomGap()).toBeLessThan(80);
      // U5: from the top, clear the name and tap Save.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByTestId("batch-name").fill("");
      await save.click();
      const problem = page.getByRole("alert").filter({ has: page.locator(".text-danger") }).or(page.locator('p[role="alert"].text-danger')).first();
      await expect(problem).toBeVisible();
      await expect(problem).toBeInViewport();
      const [pb, sb] = [await problem.boundingBox(), await save.boundingBox()];
      expect(sb!.y - (pb!.y + pb!.height)).toBeGreaterThanOrEqual(0);
      expect(sb!.y - (pb!.y + pb!.height)).toBeLessThanOrEqual(24); // right above Save
      expect(sql(`select name from public.batch where id = '${batchId}'`)).toBe(BATCH);
      await context.close();
    });
  }

  test("U6 · Different time on some days? (हिं + Bigger text, 320 px): one day per row; every From / To shows its full time", async ({ browser, baseURL }) => {
    const { context, page } = await sameUser(browser, baseURL!, host, { width: 320, locale: "hi", large: true });
    await page.goto(`/host/batches/${batchId}/edit`);
    await settled(page);
    if (!(await page.getByTestId("day-time-row").count())) await page.getByTestId("split-times").click();
    const rows = page.getByTestId("day-time-row");
    await expect(rows).toHaveCount(7);
    const tops = await rows.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(new Set(tops.map(Math.round)).size).toBe(7);
    const cut = await rows.evaluateAll((els) =>
      els.flatMap((row) =>
        [...row.querySelectorAll("select")].flatMap((s) => {
          const st = getComputedStyle(s);
          const c = document.createElement("canvas").getContext("2d")!;
          c.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
          const text = s.options[s.selectedIndex]?.text ?? "";
          const room = s.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
          return c.measureText(text).width > room + 1 ? [`${text}: ${Math.round(c.measureText(text).width)}px in ${Math.round(room)}px`] : [];
        }),
      ),
    );
    expect(cut).toEqual([]);
    await context.close();
  });

  // F4: Undo is no longer a message that floats and goes (with a ✕); it is a line in the button bar, and it stays.
  test("R8 · Mark attendance in हिं (320 px): “वापस लें” stands in the button bar beside what was done, 44 px, inside the screen; it stays, and the mark stays", async ({ browser, baseURL }) => {
    const { context, page } = await sameUser(browser, baseURL!, host, { width: 320, locale: "hi", large: true });
    const day = addDays(TODAY, -1);
    await page.goto(`/host/attendance/${batchId}/${day}`);
    await settled(page);
    const bar = page.getByTestId("att-bar");
    const before = (await bar.boundingBox())!;
    await page.getByTestId("att-row").filter({ hasText: "Bina" }).getByRole("button", { name: /^Bina/ }).click();
    const undo = bar.getByRole("button", { name: /^वापस लें: Bina/ });
    await expect(undo).toBeVisible();
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
    const status = () => sql(`select coalesce(max(a.status), '-') from public.attendance a join public.student s on s.id = a.student_id where a.batch_id = '${batchId}' and a.session_date = '${day}' and s.child_first_name = 'Bina'`);
    await expect.poll(status).not.toBe("-");
    const marked = status();
    const [u, said, b] = [(await undo.boundingBox())!, (await page.getByTestId("att-said").boundingBox())!, (await bar.boundingBox())!];
    expect(u.height).toBeGreaterThanOrEqual(44);
    expect(u.x + u.width).toBeLessThanOrEqual(320);
    expect(u.x).toBeGreaterThanOrEqual(said.x + 40); // after the words, not on them
    // The line had its place before the tap: the bar grew only by the button for the absent child's parents, if at all.
    const tell = await page.getByTestId("tell-parents").boundingBox();
    expect(before.y - b.y).toBeLessThanOrEqual((tell?.height ?? 0) + 12); // the button and the gap above it
    // It stays: nothing takes it away after the 5 seconds the old message had.
    await expect.poll(status).toBe(marked);
    await expect(undo).toBeVisible();
    await context.close();
  });

  // After S-AUDIT 2a: "सकता/सकती" broke at its slash in the class consent sentence (run 51543061894).
  test("The child consent sentences in हिं + Bigger text: का/की and सकता/सकती stay on one line at every width; the words, the copied text and the screen-reader name are the message file's", async ({ browser, baseURL }, info) => {
    test.setTimeout(90_000);
    const teacher = await fastSignIn(browser, baseURL!, "Meena", "Iyer", true);
    const mum = await fastSignIn(browser, baseURL!, "Paro", "Dhillon", false, { locale: "hi" });
    const newcomer = await fastSignIn(browser, baseURL!, "Ritu", "Menon", false, { locale: "hi" }); // no child yet: the trial sheet asks for a name
    const page = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, offers_trial)
                           values ('${teacher.id}', 'class', 'dance', ${q(`Meena's Kathak ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children.', 'Every day · evening', true) returning id`));
    sql(`update public.business set host_states_at = now(), status = 'live', published_at = now() where id = '${page}'`);
    sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${teacher.id}', 'scheduling', true)`);
    const batch = (name: string, seats: number) =>
      uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
                values ('${page}', ${q(name)}, '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', ${seats}, 2000, 'monthly') returning id`));
    const [open, full] = [batch("Open", 20), batch("Full", 1)];
    const child = (first: string | null, o: { linked?: boolean; phone?: string; into?: string } = {}) => {
      const id = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
                           values ('${page}', '${o.phone ?? mum.mobile.replace(/\D/g, "")}', 'Paro', ${first ? q(first) : "null"}, '5-7', ${o.linked ? `'${mum.id}'` : "null"}, '${o.linked ? "parent_confirmed" : "host_only"}') returning id`));
      sql(`insert into public.enrollment (batch_id, student_id, joined_on) values ('${o.into ?? open}', '${id}', '${addDays(istToday(), -40)}')`);
      return id;
    };
    child("Aaradhya", { linked: true });
    child("Ishaan", { phone: "9800000001", into: full });
    const noName = child(null);
    const meenakshi = child("Meenakshi");
    // R3b: My classes asks one question at a time. These are the ones that wait; the other is set aside meanwhile.
    const waiting = (...ids: string[]) =>
      [noName, meenakshi].forEach((id) => sql(`update public.student set parent_phone = '${ids.includes(id) ? mum.mobile.replace(/\D/g, "") : "9800000002"}' where id = '${id}'`));
    const token = `${RUN}${"k".repeat(32)}`.slice(0, 32);
    sql(`insert into public.roster_invite (student_id, token_hash, created_by, expires_at) values ('${noName}', private.token_hash('${token}'), '${teacher.id}', now() + interval '1 day')`);
    const code = sql(`select page_code from public.business where id = '${page}'`);

    const c = hi.consentChild;
    const say = (s: string, name = "") => `${s.replaceAll("{child}", name).replaceAll("{host}", "Meena")} ${c.privacy}`;
    const small = { width: 320, locale: "hi", large: true } as const;
    const [asMum, asNewcomer] = [await sameUser(browser, baseURL!, mum, small), await sameUser(browser, baseURL!, newcomer, small)];
    const boxes: { name: string; page: Page; path: string; box: (p: Page) => Locator; words: string; ready?: () => void; first?: (p: Page) => Promise<void> }[] = [
      { name: "one-time card", page: asMum.page, path: "/activities", box: (p) => p.getByTestId("consent-card").locator("label"), words: say(c.boxClass, "Aaradhya"), ready: () => waiting() },
      { name: "Yes, that's us", page: asMum.page, path: "/activities", box: (p) => p.getByTestId("match-consent").filter({ hasText: "Meenakshi" }), words: say(c.boxClass, "Meenakshi"), ready: () => waiting(meenakshi) },
      { name: "Yes, that's us, no name", page: asMum.page, path: "/activities", box: (p) => p.getByTestId("match-consent").filter({ hasNotText: "Meenakshi" }), words: say(c.boxClassNoName), ready: () => waiting(noName) },
      { name: "invite link", page: asMum.page, path: `/join/${token}`, box: (p) => p.getByTestId("join-consent"), words: say(c.boxClassNoName) },
      {
        name: "trial", page: asNewcomer.page, path: `/p/${code}`, box: (p) => p.getByTestId("trial-consent"), words: say(c.box, "Aaradhya"),
        first: async (p) => {
          await untilLive(p.getByTestId("trial-book"));
          await p.getByTestId("trial-book").click();
          await p.getByTestId("trial-child-name").fill("Aaradhya");
        },
      },
      {
        name: "waitlist", page: asNewcomer.page, path: `/waitlist/${full}`, box: (p) => p.getByTestId("waitlist-consent"), words: say(c.boxWaitlist, "Aaradhya"),
        first: async (p) => {
          await untilLive(p.getByTestId("waitlist-join"));
          await p.getByTestId("waitlist-child").fill("Aaradhya");
        },
      },
    ];
    const broken: string[] = [];
    for (const b of boxes) {
      const p = b.page;
      await p.setViewportSize({ width: 320, height: 740 });
      b.ready?.();
      await p.goto(b.path);
      await b.first?.(p);
      const box = b.box(p);
      await expect(box, b.name).toBeVisible();
      await expect(p.locator("html")).toHaveAttribute("data-text", "large");
      expect(await box.evaluate((el) => el.textContent), `${b.name}: the words`).toBe(b.words);
      expect(await box.evaluate((el) => { const s = getSelection()!; s.selectAllChildren(el); const t = s.toString().trim(); s.removeAllRanges(); return t; }), `${b.name}: copied text`).toBe(b.words);
      await expect(box.getByRole("checkbox"), `${b.name}: screen-reader name`).toHaveAccessibleName(b.words);
      for (let width = 320; width <= 430; width += 5) {
        await p.setViewportSize({ width, height: 740 });
        const pairs = await box.evaluate((el) => {
          const found: { pair: string; lines: number }[] = [];
          const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode())
            for (const m of (n.textContent ?? "").matchAll(/[\u0900-\u097f]+\/[\u0900-\u097f]+/g)) {
              const r = document.createRange();
              r.setStart(n, m.index!);
              r.setEnd(n, m.index! + m[0].length);
              const mid = [...r.getClientRects()].filter((x) => x.width > 0).map((x) => x.top + x.height / 2);
              found.push({ pair: m[0], lines: mid.some((y) => Math.abs(y - mid[0]!) > 8) ? 2 : 1 });
            }
          return found;
        });
        expect(pairs.map((x) => x.pair), `${b.name}: both pairs are there`).toEqual(["का/की", "सकता/सकती"]);
        for (const x of pairs) if (x.lines > 1) broken.push(`${b.name} at ${width} px: ${x.pair}`);
        if (width === 320 || width === 390) {
          await box.evaluate((el) => el.scrollIntoView({ block: "center" })); // clear of the top bar
          await info.attach(`${b.name} ${width}.png`, { body: await box.screenshot({ scale: "css" }), contentType: "image/png" });
          if (process.env.SHOTS) await box.screenshot({ path: `${process.env.SHOTS}/${b.name.toLowerCase().replace(/[^a-z]+/g, "-")}-${width}-hi-bigger.png` });
        }
      }
    }
    expect(broken).toEqual([]);
    for (const who of [asMum, asNewcomer, teacher, mum, newcomer]) await who.context.close();
  });

  test.afterAll(async () => {
    await host?.context.close();
    await parent?.context.close();
  });
});
