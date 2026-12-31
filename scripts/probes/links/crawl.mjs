// R5b · Follows every link a person can reach, with Aangan's own switches Off (the launch state), each one On alone, and all On.
// Reports: a link that ends on "This page isn't here" or an error · a heading with nothing under it · a word of a tool whose switch is Off.
// LOCAL database only. The people and pages come from the picture run, which keeps them in a file:
//   node scripts/ui-audit.mjs http://localhost:3100 out --only=offline --envs=en-390 --data=normal --save=people.json
//   node scripts/probes/links/crawl.mjs http://localhost:3100 people.json [state …]      (off, all, proof, or a switch's name)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("@playwright/test");
const [base, file, ...only] = process.argv.slice(2);
if (!/localhost|127\.0\.0\.1/.test(base ?? "") || !file) throw new Error("usage: crawl.mjs <local base-url> <people.json> [state …]");
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const { states } = JSON.parse(readFileSync(file, "utf8"));

// Words that only a switched-on tool may put on a screen.
const WORDS = {
  events: /\b(Your events|Winter dance evening|Terrace rehearsal|Add an event|I'm coming(?! after all)|Ask for the clubhouse|You're going)\b/,
  competitions: /\b(competition|(?<!Download the )certificate)\b/i,
  levels_badges: /\b(Levels and badges|Levels|Badges|progress)\b/,
  families_campaigns: /\b(Families list|Offer text)\b/,
  ratings: /\b(Rate this|Ratings|Your stars)\b|★/,
  recommendations: /\b(neighbours? recommend|Recommend)\b/,
};
const SWITCHES = Object.keys(WORDS);
const START = {
  guest: ["/", "/search", "/signin", "/contact"],
  parent: ["/", "/search", "/activities", "/updates", "/profile", "/saved"],
  host: ["/host/today", "/host/students", "/host", "/host/more", "/profile"],
  foodHost: ["/host/today", "/host/food/orders", "/host", "/host/more", "/profile"],
  svcHost: ["/host/today", "/host/catalog/jobs", "/host", "/host/more", "/profile"],
  madeHost: ["/host/today", "/host/catalog/jobs", "/host", "/host/more", "/profile"],
  admin: ["/admin"],
};
// Filters can be combined without end: one filter counts with its value, two by their names, more as one kind.
const shape = (u) => {
  const [path, q = ""] = u.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "*").replace(/\/p\/[a-z0-9]{6}[^?#]*/, "/p/*").replace(/\d{4}-\d{2}(-\d{2})?/g, "#").split("?");
  const names = q.split("&").filter(Boolean);
  return path + (names.length > 2 ? "?…" : names.length === 2 ? "?" + names.map((n) => n.split("=")[0]).sort().join("&") : q && "?" + q.replace(/=\d+/, "=n"));
};
const NOT_A_SCREEN = /^\/(auth|api|_next|icons)\/|^\/host\/(qr|go\/page)|export|template|^\/again|\/import\/template/;

const browser = await chromium.launch();
/** One person, one state: every link, at most two of a kind, three screens at a time. */
async function walk(who, off) {
  const ctx = await browser.newContext({ storageState: who === "guest" ? undefined : states[who], viewport: { width: 390, height: 800 } });
  await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }]);
  // Only the words and links count here, so pictures and script files stay out. Scripts as such must stay on: the few lines
  // inside the page that put a screen's content in its place are one (R5b: without them the crawl read empty frames).
  await ctx.route(/\.(js|css|woff2?|png|jpe?g|webp|svg|ico)(\?|$)/, (r) => r.abort());
  const queue = START[who].map((u) => [u, "start"]);
  const kinds = new Map(), seen = new Set(), bad = [];
  let busy = 0;
  const one = async (page) => {
    const next = queue.shift();
    if (!next) return void (await new Promise((r) => setTimeout(r, 50)));
    const [url, from] = next;
    if (seen.has(url)) return;
    const k = shape(url), n = kinds.get(k) ?? 0;
    if (n >= 2) return;
    seen.add(url);
    kinds.set(k, n + 1);
    busy++;
    if (process.env.SHOW) console.error(who, url);
    await look(page, url, from).finally(() => busy--);
  };
  const look = async (page, url, from) => {
    const go = () => page.goto(base + url, { waitUntil: "domcontentloaded" });
    // The screen before may still be sending us on: that ends this address once, not twice.
    const r = await go().catch(go).catch((e) => ({ status: () => String(e).slice(0, 80) }));
    const read = () => page.evaluate(() => {
      const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
      const hollow = [];
      for (const h of document.querySelectorAll("main h2, main h3")) {
        if (!clean(h.textContent) || h.closest("[hidden],[aria-hidden=true]")) continue;
        // Everything between this heading and the next one, up to its section.
        const box = h.closest("section, article, li, details") ?? document.querySelector("main");
        const all = clean(box.innerText), title = clean(h.innerText);
        const media = box.querySelector("a, button, input, img, svg, ul, ol, table, textarea");
        if (all === title && !media) hollow.push(title);
      }
      return { words: clean(document.body.innerText), hollow, links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")) };
    });
    // The content of a screen arrives hidden and takes the place of its frame a moment later. Read before that, a host's
    // screen has links but no words, and every "nothing found" is worth nothing ("proof" shows it).
    const half = () => page.evaluate(() => document.readyState === "loading" || !!document.querySelector('[hidden][id^="S:"]')).catch(() => true);
    let tries = 0;
    while ((await half()) && tries++ < 100) await page.waitForTimeout(50);
    if (tries > 100) bad.push(`${who}: ${url} never shows its content`);
    // A redirect that comes after the page has begun arrives as a second load.
    const at = await read().catch(async () => (await page.waitForLoadState("load"), read()));
    const status = r?.status?.();
    if (status !== 200 || /This page isn't here|Something went wrong/.test(at.words)) bad.push(`${who}: ${url} (${status}) from ${from}`);
    for (const h of at.hollow) bad.push(`${who}: ${url} heading “${h}” with nothing under it`);
    for (const s of off) { const m = at.words.match(WORDS[s]); if (m && !/^\/(terms|privacy|contact|host-agreement|ideas|host\/(agreement|tips)|admin)/.test(url)) bad.push(`${who}: ${url} says “${at.words.slice(Math.max(0, m.index - 30), m.index + 40)}” with ${s} Off`); }
    for (let l of at.links) {
      if (!l || !l.startsWith("/") || l.startsWith("//")) continue;
      l = l.split("#")[0];
      if (l && !NOT_A_SCREEN.test(l) && !seen.has(l)) queue.push([l, url]);
    }
  };
  await Promise.all([1, 2, 3].map(async () => {
    const page = await ctx.newPage();
    while (queue.length || busy) await one(page);
  }));
  await ctx.close();
  return { who, screens: seen.size, kinds: kinds.size, bad };
}

const set = (on) => sql(SWITCHES.map((s) => `update private.app_setting set value = '${on.includes(s) ? "on" : "off"}' where key = '${s}'`).join(";"));
// Competitions stand on Events: alone they are nothing.
const STATES = { off: [], ...Object.fromEntries(SWITCHES.map((s) => [s, s === "competitions" ? ["events", s] : [s]])), all: SWITCHES };
// "proof": everything On, but judged as if it were Off. It must find words of every tool, or this probe proves nothing.
const PROOF = { proof: SWITCHES };
let wrong = 0;
for (const [name, on] of Object.entries(only.includes("proof") ? PROOF : STATES)) {
  if (only.length && !only.includes(name)) continue;
  set(on);
  const off = SWITCHES.filter((s) => name === "proof" || !on.includes(s));
  const t0 = Date.now();
  const res = await Promise.all(Object.keys(START).filter((w) => w === "guest" || states[w]).map((w) => walk(w, off)));
  console.log(`\n${name}: ${res.map((r) => `${r.who} ${r.kinds}/${r.screens}`).join(" · ")} (${Math.round((Date.now() - t0) / 1000)} s)`);
  for (const b of res.flatMap((r) => r.bad)) { wrong++; console.log("  ✗ " + b); }
}
set([]);
await browser.close();
console.log(wrong ? `\n${wrong} to look at` : "\nnothing wrong");
