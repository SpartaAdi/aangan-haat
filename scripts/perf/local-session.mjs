// S9b · local sign-ins for scripts/perf: a resident (tower B2) and a class host (live page, a batch every day).
// LOCAL build + local Supabase only (fake SMS code 123456). Returns Playwright contexts' cookies as headers.
import { execFileSync } from "node:child_process";

export async function localSessions(base, { keepBrowser = false } = {}) {
  const { chromium, devices } = await import("@playwright/test");
  const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
  const mob = () => `98${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const browser = await chromium.launch();
  async function signIn(first) {
    const mobile = mob();
    const ctx = await browser.newContext({ ...devices["Pixel 5"] });
    await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }, { name: "aangan_onboarded", value: "1", url: base }]);
    const p = await ctx.newPage();
    await p.goto(base + "/signin/phone");
    await p.getByLabel("Mobile number").fill(mobile);
    await p.getByRole("button", { name: "Send code by SMS" }).click();
    await p.getByText("We sent a code to").waitFor();
    await p.getByLabel("Enter the 6-digit code").fill("123456");
    await p.waitForURL("**/signin/name");
    await p.getByLabel("First name").fill(first);
    await p.getByLabel("Last name").fill("Perf");
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL("**/signin/consent");
    await p.getByLabel("I am 18 or older").check({ force: true });
    await p.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
    await p.getByRole("button", { name: "Agree and continue" }).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
    const id = sql(`select id from public.profile where phone = '91${mobile}'`);
    const cookies = await ctx.cookies();
    const cookie = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    await ctx.close();
    return { id, cookie, cookies };
  }
  const resident = await signIn("Ravi");
  sql(`update public.profile set tower_id = (select id from public.tower where code = 'B2') where id = '${resident.id}'`);
  const host = await signIn("Priya");
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
    values ('${host.id}', 'class', 'dance', 'Perf Kathak', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.', now(), 'live', now()) returning id`).split("\n")[0];
  sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
    values ('${biz}', 'Kathak juniors', '{1,2,3,4,5,6,7}', '06:00', '23:00', '5-7', 10, 1500, 'monthly')`);
  if (!keepBrowser) await browser.close();
  return { resident: resident.cookie, host: host.cookie, residentCookies: resident.cookies, hostCookies: host.cookies, residentId: resident.id, hostId: host.id, browser: keepBrowser ? browser : null };
}

