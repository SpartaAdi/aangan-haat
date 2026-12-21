// S12b · first-paint speed on a cheap Android: FCP / LCP / TBT per screen, median of N runs.
// LOCAL production build + local Supabase only (uses the fake SMS code, like measure.mjs):
//   pnpm build && pnpm start -p 3100   then   node scripts/perf/speed.mjs [http://localhost:3100] [--runs 3] [--cpu 6]
// Profile: Playwright "Pixel 5", Fast 4G (150 ms, 9 Mbit/s down, 3 Mbit/s up), CPU slowed 6× (a ₹12k phone).
// Each run is a cold page load in a fresh tab with the browser cache cleared. Not a CI gate (machine noise).
const { chromium, devices } = await import("@playwright/test");
import { execFileSync } from "node:child_process";
import { localSessions } from "./local-session.mjs";

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:/.test(a)) ?? "http://localhost:3100").replace(/\/$/, "");
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const RUNS = Number(opt("runs", "3"));
const CPU = Number(opt("cpu", "6"));
const DB = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-qtAX", "-c", q], { encoding: "utf8" }).trim();

const s = await localSessions(base, { keepBrowser: true });
const biz = sql(`select id from public.business where owner_id = '${s.hostId}' order by created_at desc limit 1`);
const code = sql(`select page_code from public.business where id = '${biz}'`);
const batch = sql(`select id from public.batch where business_id = '${biz}' limit 1`);
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
// A live food page (same host, a second business).
const food = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at, fssai_no, fssai_status, status, published_at)
  values ('${s.hostId}', 'food', 'cakes_bakes', 'Perf Bakes', 'tower', (select id from public.tower where code = 'B2'), '{everyone}', 'Home baker. Eggless every day.', 'Pickup after 5 PM',
  '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now(), '12345678901234', 'checked', 'live', now()) returning id`).split("\n")[0];
sql(`insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values ('${food}', 'Plum cake', 60000, 'egg', '{egg,gluten,milk}')`);
const foodCode = sql(`select page_code from public.business where id = '${food}'`);

const SCREENS = [
  ["Home (signed out)", "/", null],
  ["Home (signed in)", "/", "resident"],
  ["Class page /p/…", `/p/${code}`, null],
  ["Host Today", "/host/today", "host"],
  ["Mark attendance", `/host/attendance/${batch}/${today}`, "host"],
  ["Fees", "/host/fees", "host"],
  ["Profile", "/profile", "resident"],
  ["Food page /p/…", `/p/${foodCode}`, null],
];

const browser = s.browser ?? (await chromium.launch());
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const rows = [];
for (const [label, path, who] of SCREENS) {
  const res = { fcp: [], lcp: [], tbt: [] };
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ ...devices["Pixel 5"] });
    const cookies = who === "host" ? s.hostCookies : who === "resident" ? s.residentCookies : [];
    if (cookies.length) await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.clearBrowserCache");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 });
    await page.addInitScript(() => {
      window.__lcp = 0;
      window.__tbt = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__tbt += Math.max(0, e.duration - 50); }).observe({ type: "longtask", buffered: true });
    });
    const resp = await page.goto(base + path, { waitUntil: "load" });
    if (!resp || resp.status() >= 400 || !page.url().startsWith(base + path.split("?")[0])) throw new Error(`${label}: landed on ${page.url()} (${resp?.status()})`);
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => ({
      fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
      lcp: window.__lcp,
      tbt: window.__tbt,
    }));
    res.fcp.push(m.fcp);
    res.lcp.push(m.lcp);
    res.tbt.push(m.tbt);
    await ctx.close();
  }
  rows.push([label, path.replace(/[0-9a-f-]{36}/g, "…"), median(res.fcp), median(res.lcp), median(res.tbt)]);
}
await browser.close();
console.log(`\nPixel 5 · Fast 4G · CPU ${CPU}× · median of ${RUNS}\n`);
console.log("| Screen | FCP ms | LCP ms | TBT ms | < 2 s? |");
console.log("|---|---:|---:|---:|---|");
for (const [l, , f, lc, t] of rows) console.log(`| ${l} | ${Math.round(f)} | ${Math.round(lc)} | ${Math.round(t)} | ${Math.max(f, lc) < 2000 ? "yes" : "**no**"} |`);
