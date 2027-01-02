import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, returning, settled } from "./helpers";
import { addDays, q, sql, tag, uuid, type Person } from "./phone-helpers";
import { slugify } from "../../src/lib/host/rules";
import { BEFORE, MONTH, newBatch, newDue, newPage, newStudent, TODAY } from "./r2b-seed";

/**
 * R5b · every address from before the redesign still opens the right screen. The list is docs/OLD-ADDRESSES.md and nothing
 * else: this file only makes the people, puts real codes in place of {…}, opens each line and reads what it says.
 * OUT=<file> writes what each line really does (to fill in the list after a screen moved). SWITCHES=on (or off) walks the
 * second table instead: it changes switches of the whole app, so only by hand, on a database nobody else uses.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");
test.describe.configure({ mode: "default" });

const SWITCHES = process.env.SWITCHES as "on" | "off" | undefined;
type Line = { from: string; who: string; to: string; see: string };
const LINES: Line[] = readFileSync("docs/OLD-ADDRESSES.md", "utf8")
  .split("\n")
  .filter((l) => l.startsWith("| `/"))
  .map((l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/^`|`$/g, "")))
  .filter((c) => (c.length === 8) === !!SWITCHES)
  .map((c) => {
    const [to, see] = c.length === 5 ? [c[3]!, c[4]!] : SWITCHES === "on" ? [c[6]!, c[7]!] : [c[4]!, c[5]!];
    return { from: c[0]!, who: c[2]!, to: to === "same" ? c[0]! : to, see };
  });

const code: Record<string, string> = {};
const people: Record<string, Person> = {};
const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k: string) => code[k] ?? `MISSING-${k}`);
const pageCode = (id: string) => sql(`select page_code from public.business where id = '${id}'`);
const setSwitches = (v: "on" | "off") => sql(`update private.app_setting set value = '${v}' where key in ('events', 'competitions', 'levels_badges', 'families_campaigns', 'ratings', 'recommendations')`);

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const t = tag();
  [people.host, people.kitchen, people.work, people.parent] = [
    await fastSignIn(browser, baseURL!, "Priya", "Nair", true),
    await fastSignIn(browser, baseURL!, "Asha", "Menon", true),
    await fastSignIn(browser, baseURL!, "Sunita", "Rao", true),
    await fastSignIn(browser, baseURL!, "Meera", "Iyer"),
  ];
  const cls = newPage(people.host.id, "class", "dance", `Kathak ${t}`);
  const food = newPage(people.kitchen.id, "food", "cakes_bakes", `Kitchen ${t}`);
  const work = newPage(people.work.id, "service", "tailoring", `Tailor ${t}`);
  const closed = newPage(people.work.id, "service", "beauty", `Closed ${t}`);
  sql(`update public.business set status = 'draft', closed_at = now() where id = '${closed}';
       insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values ('${food}', 'Plum cake', 60000, 'veg', '{gluten}');
       insert into public.catalog_item (business_id, kind, name, price_paise, unit) values ('${work}', 'service', 'Fall-pico', 6000, 'per saree');
       update public.profile set last_mode = 'host' where id in ('${people.host.id}', '${people.kitchen.id}', '${people.work.id}')`);
  const batch = newBatch(cls, `Beginners ${t}`, { from: "00:00", to: "23:55" });
  const kid = newStudent(cls, batch, "Tara", { profile: people.parent.id, parent: "Meera Iyer" });
  const other = newStudent(cls, batch, "Aarav");
  newDue(cls, kid.id, MONTH, 1500);
  newDue(cls, kid.id, BEFORE, 1500);
  const plan = uuid(sql(`insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('${food}', 'Lunch', 1, '{1,2,3,4,5}', 300000) returning id`));
  const link = (k: string) => `r5bOldAddress${k}${t}${t}${t}`.padEnd(32, "x").slice(0, 32);
  sql(`insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, start_on, invite_hash, invite_expires_at)
         values ('${plan}', '${food}', 'Kavita', (select id from public.tower where code = 'A2'), '${TODAY}', private.token_hash(${q(link("t"))}), now() + interval '30 days');
       insert into public.roster_invite (student_id, token_hash, created_by, expires_at)
         select student_id, private.token_hash(${q(link("j"))}), '${people.host.id}', now() + interval '30 days' from public.enrollment where id = '${other.id}'`);
  const draft = uuid(sql(`insert into public.business (type, category, name, location_kind, tower_id, audience, status, created_by_admin, source) values ('class', 'yoga_fitness', ${q(`Yoga ${t}`)}, 'tower', (select id from public.tower where code = 'A2'), '{everyone}', 'draft', true, 'concierge') returning id`));
  sql(`insert into public.claim_token (business_id, token_hash, created_by, expires_at) values ('${draft}', private.token_hash(${q(link("c"))}), '${people.host.id}', now() + interval '7 days')`);
  const event = uuid(
    sql(`insert into public.event (business_id, name, about, kind, start_date, end_date, start_time, end_time, place, age_band, seats, price, status)
           values ('${cls}', ${q(`Winter evening ${t}`)}, 'Bring a dupatta.', 'event', '${addDays(TODAY, 9)}', '${addDays(TODAY, 9)}', '17:00', '19:00', 'clubhouse', '8-10', 40, 200, 'on') returning id`),
  );
  Object.assign(code, { class: pageCode(cls), kitchen: pageCode(food), work: pageCode(work), closed: pageCode(closed), kitchenId: food, workId: work, batch, event, enrollment: kid.id });
  Object.assign(code, { tag: t, classSlug: slugify(`Kathak ${t}`), kitchenSlug: slugify(`Kitchen ${t}`), workSlug: slugify(`Tailor ${t}`) });
  Object.assign(code, { today: TODAY, weekday: String(new Date(`${TODAY}T00:00:00Z`).getUTCDay() || 7), month: MONTH.slice(0, 7), join: link("j"), claim: link("c"), tiffin: link("t") });
  if (!SWITCHES) return;
  sql(`insert into public.host_tool (profile_id, tool, enabled) select '${people.host.id}', t, true from unnest('{events,levels_badges,families_campaigns}'::text[]) t;
       insert into public.batch_level (batch_id, sort, name) values ('${batch}', 1, 'First steps');
       insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) values ('${kid.id}', '${people.parent.id}', 'child-3', 'en');
       insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status)
         select '${batch}', e.id, e.student_id, '${TODAY}'::date - d, 'present' from public.enrollment e, generate_series(1, 5) d where e.id = '${kid.id}'`); // five classes: she may rate it
  setSwitches(SWITCHES);
});
test.afterAll(async () => {
  if (SWITCHES) setSwitches("off");
  for (const p of Object.values(people)) await p.context.close();
});

const found: string[] = [];
async function walk(page: Page, who: string) {
  const wrong: string[] = [];
  const mine = LINES.filter((l) => l.who === who);
  expect(mine.length).toBeGreaterThan(0);
  for (const l of mine) {
    const r = await page.goto(fill(l.from));
    await settled(page);
    const u = new URL(page.url());
    const at = decodeURIComponent(u.pathname + u.search + u.hash);
    // F3 (A9): an empty screen keeps its second sentence behind "More"; it still belongs to what the page says.
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    const words = (await page.locator("body").innerText()).replace(/\s+/g, " ").trim();
    found.push([l.from, who, r?.status(), at, words.slice(0, 160)].join(" | "));
    const want = fill(l.to);
    if (at !== want) wrong.push(`${l.from} (${who}): landed on ${at}, not ${want}`);
    else if (!words.includes(fill(l.see))) wrong.push(`${l.from} (${who}): doesn't say “${l.see}” but: ${words.slice(0, 90)}`);
  }
  if (process.env.OUT) (await import("node:fs")).writeFileSync(`${process.env.OUT}-${who}`, found.splice(0).join("\n"));
  expect(wrong, wrong.join("\n")).toEqual([]);
}

test("R5b-2 · old addresses, signed out: links, printed QR codes, invites, old first-opening screens", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const c = await browser.newContext();
  await returning(c, baseURL!);
  await walk(await c.newPage(), "guest");
  await c.close();
});
const SIGNED_IN = { parent: "a parent: alerts, My classes, Profile", host: "a class host: alerts, moved and merged screens", kitchen: "a food host", work: "a service host" };
for (const [who, name] of Object.entries(SIGNED_IN).filter(([w]) => LINES.some((l) => l.who === w)))
  test(`R5b-2 · old addresses, ${name}`, async () => {
    test.setTimeout(120_000);
    await walk(people[who]!.page, who);
  });
