import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, settled } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { signedIn, sql, type Person } from "./phone-helpers";

/**
 * S-TEST · the fast test sign-in (tests/e2e/fast-signin.ts) leaves a person in exactly the state the real SMS sign-in
 * screens leave them: same landing page, same headings on Home / host start / host Today / Profile, no detour into
 * /signin/*, and the same account rows (provider, no email, consent at the current wording). Plus the two UI smoke
 * tests the brief keeps: a resident and a host sign in through the real screens and land on Home / host start.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const ui: Record<"resident" | "host", Person> = {} as never;
const fast: Record<"resident" | "host", Person> = {} as never;

/** Headings and the main landmarks' labels, with the person's first name swapped out, so two people can be compared. */
async function shape(page: Page, first: string): Promise<{ path: string; headings: string[] }> {
  await settled(page);
  const headings = await page.locator("h1, h2").evaluateAll((els) => els.map((e) => (e.textContent ?? "").trim()).filter(Boolean));
  return { path: new URL(page.url()).pathname, headings: headings.map((h) => h.replaceAll(first, "<first>")) };
}

/** What the database holds for a person, minus ids and times. */
function account(id: string) {
  return {
    auth: sql(`select coalesce(email, '∅') || ' · ' || (raw_app_meta_data->>'provider') || ' · ' || (phone_confirmed_at is not null) from auth.users where id = '${id}'`),
    identities: sql(`select string_agg(provider, ',' order by provider) from auth.identities where user_id = '${id}'`),
    profile: sql(`select concat_ws(' · ', locale, text_size, roles::text, coalesce(last_mode::text, '∅'), coalesce(flat_status::text, '∅'), (full_name is not null), (phone is not null)) from public.profile where id = '${id}'`),
    consent: sql(`select string_agg(purpose || '=' || granted || '@' || text_version, ', ' order by purpose) from public.consent where profile_id = '${id}'`),
  };
}

test.describe("S-TEST · fast sign-in = UI sign-in", { tag: "@critical" }, () => {
  test("setup: one live page, so that Home looks the same for everybody, whatever other files publish meanwhile", async ({ browser, baseURL }) => {
    const owner = await fastSignIn(browser, baseURL!, "Priya", "Sharma", true);
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
         values ('${owner.id}', 'class', 'dance', 'Kathak ${owner.mobile.slice(-4)}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Small groups, every week.', 'Every day · evening', now(), 'live', now())`);
    await owner.context.close();
  });

  test("UI smoke: a resident signs in through the real screens and lands on Home", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    ui.resident = await signedIn(browser, baseURL!, "Uma", "Rao");
    expect(new URL(ui.resident.page.url()).pathname).toBe("/");
  });

  test("UI smoke: a host signs in through the real screens and lands on host start", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    ui.host = await signedIn(browser, baseURL!, "Hema", "Das", true);
    expect(new URL(ui.host.page.url()).pathname).toBe("/onboarding/host");
  });

  test("fast resident: same landing page, headings and account rows as the UI resident", async ({ browser, baseURL }) => {
    fast.resident = await fastSignIn(browser, baseURL!, "Fara", "Rao");
    expect(await shape(fast.resident.page, "Fara")).toEqual(await shape(ui.resident.page, "Uma"));
    expect(account(fast.resident.id)).toEqual(account(ui.resident.id));
    expect(account(fast.resident.id).auth).toBe("∅ · phone · true"); // phone-only, like SMS sign-in
  });

  test("fast host: same landing page, headings and account rows as the UI host", async ({ browser, baseURL }) => {
    fast.host = await fastSignIn(browser, baseURL!, "Fiza", "Das", true);
    expect(await shape(fast.host.page, "Fiza")).toEqual(await shape(ui.host.page, "Hema"));
    expect(account(fast.host.id)).toEqual(account(ui.host.id));
  });

  test("Profile and host Today look the same for both; nobody is sent to /signin", async () => {
    for (const who of [ui.host, fast.host]) {
      sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${who.id}'`);
      sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id)
           values ('${who.id}', 'class', 'chess', 'Chess ${who.mobile.slice(-4)}', 'tower', (select id from public.tower where code = 'B2'))`);
    }
    const pairs: Array<[Person, string, Person, string]> = [
      [ui.resident, "Uma", fast.resident, "Fara"],
      [ui.host, "Hema", fast.host, "Fiza"],
    ];
    for (const path of ["/profile", "/profile/name", "/host/today"]) {
      for (const [a, aFirst, b, bFirst] of pairs) {
        if (path === "/host/today" && a === ui.resident) continue;
        await a.page.goto(path);
        await b.page.goto(path);
        const [sa, sb] = [await shape(a.page, aFirst), await shape(b.page, bFirst)];
        expect(sb.path.startsWith("/signin")).toBe(false);
        expect(sb).toEqual(sa);
      }
    }
    // Profile › Your details shows the mobile and no email line, as for an SMS sign-in.
    await fast.resident.page.goto("/profile/name");
    await expect(fast.resident.page.locator("main")).toContainText(fast.resident.mobile.slice(-4));
    await expect(fast.resident.page.locator("main")).not.toContainText("e2e.invalid");
  });
});
