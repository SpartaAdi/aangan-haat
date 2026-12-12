// S9b · what a tab tap feels like: ms from the tap to the first visible response (the tapped tab lit, a skeleton, or the
// new screen) and to the new screen's content, plus long tasks. Pixel 5, CPU 4× slower, 4G (≈ 9 Mbit/s, +150 ms).
//
//   node scripts/perf/taps.mjs <base-url> [--rounds 3] [--fast]       (--fast = no throttling)
//
// Signed in as a local resident (LOCAL build + local Supabase; see local-session.mjs). Against another URL it runs as
// a guest. Not a CI gate.
import { localSessions } from "./local-session.mjs";

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:/.test(a)) ?? "http://localhost:3100").replace(/\/$/, "");
const ROUNDS = Number(args[args.indexOf("--rounds") + 1] || 3) || 3;
const fast = args.includes("--fast");
const local = /localhost|127\.0\.0\.1/.test(base);
const { chromium, devices } = await import("@playwright/test");

const s = local ? await localSessions(base, { keepBrowser: true }) : null;
const browser = s?.browser ?? (await chromium.launch());
const ctx = await browser.newContext({ ...devices["Pixel 5"] });
await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }, { name: "aangan_onboarded", value: "1", url: base }, ...(s?.residentCookies ?? [])]);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
if (!fast) {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 });
}
await page.addInitScript(() => {
  window.__long = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true });
});
await page.goto(base + "/", { waitUntil: "networkidle" });

const TABS = [
  ["Saved", "/saved"],
  ["My activities", "/activities"],
  ["Profile", "/profile"],
  ["Home", "/"],
];
const results = Object.fromEntries(TABS.map(([l]) => [l, { first: [], content: [], long: [] }]));
for (let round = 0; round < ROUNDS; round++) {
  for (const [label, path] of TABS) {
    await page.waitForTimeout(800); // a person doesn't tap twice in a frame; lets prefetches land like on a phone
    await page.evaluate(() => (window.__long = []));
    const nav = page.getByRole("navigation", { name: "Main" });
    const t = await page.evaluate(
      ({ label, path }) =>
        new Promise((resolve) => {
          const link = [...document.querySelectorAll('nav[aria-label="Main"] a')].find((a) => a.textContent?.trim() === label);
          const main = () => [...document.querySelectorAll("main")].find((m) => m.getBoundingClientRect().height > 0);
          const before = main();
          const t0 = performance.now();
          let first = null;
          const tick = () => {
            const now = performance.now() - t0;
            const lit = link?.getAttribute("aria-current") === "page";
            const skeleton = !!document.querySelector('[data-skeleton]');
            const m = main();
            const swapped = m && m !== before;
            if (first == null && (lit || skeleton || swapped)) first = now;
            if (location.pathname === path && swapped && !document.querySelector("[data-skeleton]")) return resolve({ first: first ?? now, content: now });
            if (now > 20000) return resolve({ first: first ?? now, content: now });
            requestAnimationFrame(tick);
          };
          link?.click();
          requestAnimationFrame(tick);
        }),
      { label, path },
    );
    void nav;
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const long = await page.evaluate(() => window.__long);
    results[label].first.push(Math.round(t.first));
    results[label].content.push(Math.round(t.content));
    results[label].long.push(long.length ? Math.max(...long) : 0);
  }
}
const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
console.log(`\n${base} · ${local ? "resident" : "guest"} · Pixel 5 ${fast ? "(no throttling)" : "· CPU 4× · 4G +150 ms"} · ${ROUNDS} rounds · ms median / worst\n`);
console.log("| tap | first visible response | content on screen | longest task |");
console.log("|---|---|---|---|");
for (const [label] of TABS) {
  const r = results[label];
  console.log(`| ${label} | ${med(r.first)} / ${Math.max(...r.first)} | ${med(r.content)} / ${Math.max(...r.content)} | ${med(r.long)} / ${Math.max(...r.long)} |`);
}
await browser.close();
