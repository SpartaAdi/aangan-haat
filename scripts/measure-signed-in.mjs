// Honest JS weight per route, SIGNED IN (S8): every same-origin script fetched until idle, gzip -9, Pixel 5.
// Local Supabase only (fake SMS code 123456). Seeds one host (class page, a batch that runs every day, one linked
// student) and that student's parent, then measures parent and host screens, until idle and after the first tap.
// Usage: pnpm build && pnpm start -p 3100 (the SMS hook in supabase/.env points at :3100), then:
//   node scripts/measure-signed-in.mjs http://localhost:3100
// EXTRA="/host/message /updates" adds routes (host routes start with /host). LIST=1 lists each chunk.
import { execFileSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { chromium, devices } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3100";
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const mob = () => `98${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
const browser = await chromium.launch();

async function signIn(mobile, first) {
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
  await p.getByLabel("Last name").fill("Test");
  await p.getByRole("button", { name: "Continue" }).click();
  await p.waitForURL("**/signin/consent");
  await p.getByLabel("I am 18 or older").check({ force: true });
  await p.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
  await p.close();
  return { ctx, id: sql(`select id from public.profile where phone = '91${mobile}'`), mobile };
}

const host = await signIn(mob(), "Priya");
const parent = await signIn(mob(), "Neha");
sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
const biz = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
  values ('${host.id}', 'class', 'dance', 'Measure Kathak', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.', now(), 'live', now()) returning id`).split("\n")[0];
const batch = sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
  values ('${biz}', 'Kathak juniors', '{1,2,3,4,5,6,7}', '06:00', '23:00', '5-7', 10, 1500, 'monthly') returning id`).split("\n")[0];
const enr = sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
  values ('${biz}', '${parent.mobile}', 'Neha', 'Aarav', '5-7', '${parent.id}', 'parent_confirmed'), ('${biz}', '9876500001', 'Asha', 'Isha', '5-7', null, 'host_only') returning id)
  insert into public.enrollment (batch_id, student_id, joined_on) select '${batch}', s.id, (now() at time zone 'Asia/Kolkata')::date - 40 from s returning id`).split("\n")[0];
const today = sql(`select (now() at time zone 'Asia/Kolkata')::date`);

async function measure(ctx, path, tap) {
  const page = await ctx.newPage();
  const sizes = new Map();
  page.on("response", async (r) => {
    if (r.request().resourceType() !== "script" || !r.url().startsWith(base)) return;
    try { sizes.set(r.url(), gzipSync(await r.body(), { level: 9 }).length); } catch {}
  });
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const kb = () => ([...sizes.values()].reduce((a, b) => a + b, 0) / 1024).toFixed(1);
  const idle = kb();
  let after = "";
  if (tap) {
    try { await tap(page); await page.waitForLoadState("networkidle"); await page.waitForTimeout(1500); after = ` · after first tap ${kb()}`; }
    catch (e) { after = ` · tap failed (${String(e).slice(0, 60)})`; }
  }
  if (process.env.LIST) for (const [u, s] of sizes) console.log("   ", (s / 1024).toFixed(1), u.replace(base, ""));
  console.log(path.padEnd(48), `${idle} KB${after}`, page.url().replace(base, "") === path ? "" : `(landed on ${page.url().replace(base, "")})`);
  await page.close();
}

const P = parent.ctx, H = host.ctx;
await measure(P, "/");
await measure(P, "/profile");
await measure(P, "/activities");
await measure(P, `/activities/${enr}`);
await measure(H, "/host/today");
await measure(H, `/host/attendance/${batch}/${today}`, (p) => p.getByTestId("att-row").first().locator("button").first().click());
await measure(H, `/host/batches/${batch}`);
await measure(H, `/host/batches/${batch}/time`);
for (const extra of (process.env.EXTRA ?? "").split(" ").filter(Boolean)) {
  await measure(extra.startsWith("/host") ? H : P, extra.replace("{batch}", batch).replace("{enr}", enr).replace("{today}", today));
}
await browser.close();
