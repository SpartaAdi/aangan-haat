// S9b · page speed per route: TTFB, total, database calls (count, waves = calls one after another, ms) and proxy ms.
// Not a CI gate (network noise); run it by hand before and after speed work.
//
//   node scripts/perf/measure.mjs <base-url> [--runs 5] [--as guest|resident|host|all] [--extra "/p/CODE /host/attendance/B/D"]
//
// - Guest works against any URL (Production, a preview, local).
// - resident/host need sign-in cookies: against a LOCAL build (pnpm build && pnpm start -p 3100, local Supabase) the
//   script makes a resident (tower B2) and a class host itself, with the fake SMS code. Elsewhere pass a Playwright
//   storage file: --state resident=path.json --state host=path.json.
// - Database columns come from the page's hidden perf block (src/components/aangan/PerfTrace.tsx). It is off on
//   Production, so Production rows show TTFB/total only ("–" for db).
// - "cold" = the first request of a server instance (nth = 1), when the trace says so.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith("--") && /^https?:/.test(a)) ?? "http://localhost:3100").replace(/\/$/, "");
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const RUNS = Number(opt("runs", "5"));
const AS = opt("as", "all");
const EXTRA = (opt("extra", "") || "").split(/\s+/).filter(Boolean);
const STATES = Object.fromEntries(
  args.flatMap((a, i) => (a === "--state" ? [args[i + 1].split("=")] : [])),
);
const local = /localhost|127\.0\.0\.1/.test(base);

const ROUTES = {
  guest: ["/", "/saved", "/activities", "/profile", "/search?q=dance"],
  resident: ["/", "/saved", "/activities", "/profile", "/search?q=dance"],
  host: ["/host/today", "/host", "/profile"],
};

/** Cookie header from a Playwright storage state file. */
function cookieFromState(file) {
  const s = JSON.parse(readFileSync(file, "utf8"));
  return s.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}

async function localSessions() {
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
    const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    await ctx.close();
    return { id, cookie };
  }
  const resident = await signIn("Ravi");
  sql(`update public.profile set tower_id = (select id from public.tower where code = 'B2') where id = '${resident.id}'`);
  const host = await signIn("Priya");
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host' where id = '${host.id}'`);
  const biz = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
    values ('${host.id}', 'class', 'dance', 'Perf Kathak', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.', now(), 'live', now()) returning id`).split("\n")[0];
  sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
    values ('${biz}', 'Kathak juniors', '{1,2,3,4,5,6,7}', '06:00', '23:00', '5-7', 10, 1500, 'monthly')`);
  await browser.close();
  return { resident: resident.cookie, host: host.cookie };
}

async function once(path, cookie, rsc) {
  const headers = { cookie: ["NEXT_LOCALE=en", "aangan_onboarded=1", cookie].filter(Boolean).join("; ") };
  if (rsc) headers.RSC = "1";
  const t0 = performance.now();
  const res = await fetch(base + path, { headers, redirect: "manual" });
  const ttfb = performance.now() - t0;
  const body = await res.text();
  const total = performance.now() - t0;
  const trace = body.match(/<script type="application\/json" id="perf-trace"[^>]*>(.*?)<\/script>/)?.[1];
  const proxy = res.headers.get("server-timing")?.match(/proxy;dur=([\d.]+)/)?.[1];
  return {
    status: res.status,
    location: res.headers.get("location"),
    ttfb,
    total,
    trace: trace ? JSON.parse(trace) : null,
    proxy: proxy ? Number(proxy) : null,
    region: res.headers.get("x-vercel-id")?.split("::").slice(-2, -1)[0] ?? "local",
  };
}

const med = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN;
};
const f = (n) => (Number.isFinite(n) ? Math.round(n).toString() : "–");

async function measure(who, cookie) {
  const rows = [];
  for (const path of [...ROUTES[who], ...(who === "guest" ? [] : EXTRA)]) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await once(path, cookie, false));
    const rscRuns = [];
    for (let i = 0; i < Math.min(3, RUNS); i++) rscRuns.push(await once(path, cookie, true));
    const tr = runs.map((r) => r.trace).filter(Boolean);
    const cold = runs.find((r) => r.trace?.nth === 1);
    rows.push({
      who,
      path,
      status: runs[0].status + (runs[0].location ? `→${new URL(runs[0].location, base).pathname}` : ""),
      ttfb: `${f(med(runs.map((r) => r.ttfb)))} / ${f(Math.max(...runs.map((r) => r.ttfb)))}`,
      total: f(med(runs.map((r) => r.total))),
      rsc: f(med(rscRuns.map((r) => r.ttfb))),
      db: tr.length ? `${med(tr.map((t) => t.db))} (${med(tr.map((t) => t.waves))} waves)` : "–",
      dbMs: tr.length ? f(med(tr.map((t) => t.dbMs))) : "–",
      proxy: runs.some((r) => r.proxy != null) ? f(med(runs.map((r) => r.proxy ?? NaN).filter(Number.isFinite))) : "–",
      cold: cold ? f(cold.ttfb) : "",
      region: runs[0].region,
      calls: tr[0]?.calls.map((c) => `${c.name}@${c.start}+${c.ms}`).join(" ") ?? "",
    });
  }
  return rows;
}

const sessions = local && AS !== "guest" ? await localSessions() : {};
for (const [k, v] of Object.entries(STATES)) sessions[k] = cookieFromState(v);
const who = AS === "all" ? ["guest", "resident", "host"] : [AS];
const all = [];
for (const w of who) {
  if (w !== "guest" && !sessions[w]) {
    console.error(`(skipping ${w}: no session — pass --state ${w}=file.json)`);
    continue;
  }
  all.push(...(await measure(w, w === "guest" ? "" : sessions[w])));
}
console.log(`\n${base} · ${new Date().toISOString()} · ${RUNS} runs each · ms (median / worst)\n`);
console.log("| as | route | status | TTFB med / worst | total | RSC TTFB | DB calls | DB ms | proxy ms | cold TTFB | fn region |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of all) console.log(`| ${r.who} | ${r.path} | ${r.status} | ${r.ttfb} | ${r.total} | ${r.rsc} | ${r.db} | ${r.dbMs} | ${r.proxy} | ${r.cold} | ${r.region} |`);
if (process.env.CALLS) {
  console.log("\nCalls (name@start+ms, first run):");
  for (const r of all) console.log(`- ${r.who} ${r.path}: ${r.calls}`);
}
