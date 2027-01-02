// S9d · Bundle report (not a CI gate). Static first-load JS per route, read from the build output, plus the
// shared chunks and the biggest modules in each, so the numbers can be re-run after any change.
//
// Usage:  ANALYZE=true pnpm build   (writes .next/analyze/client.json; ANALYZE is off in CI and on Vercel)
//         node scripts/perf/bundle-report.mjs [--routes host/attendance,host/today] [--modules 5] [--lazy] [--exact]
// --exact prints three decimals (bytes matter: F2 grew Home by 44 bytes and the one-decimal report rounded it away).
//
// "First load" here = the chunks Next.js lists as initial for a route's page + its layouts + the app runtime,
// gzip -9 of the files on disk (same compression as scripts/measure-js.mjs). It does NOT include chunks a screen
// loads later (on tap, after idle). For what a phone really fetches, until idle and after the first tap, use
// scripts/measure-js.mjs (guest) and scripts/measure-signed-in.mjs (signed in).
// Flags the budget rule (adopted by Aditya, 13 Dec 2026; docs/DESIGN.md › Performance budget): first load > 170 KB,
// any on-tap chunk > 30 KB, and the soft target (> 155 KB first load) on Mark attendance and host Today. Informational.
import { readFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? dflt : args[i + 1];
};
const only = (opt("routes", "") || "").split(",").filter(Boolean);
const topN = Number(opt("modules", "5"));
const showLazy = args.includes("--lazy");
const FIRST_LOAD_KB = 170;
const ON_TAP_KB = 30;
const SOFT_KB = 155;
const SOFT_ROUTES = ["host/attendance", "host/today"];

const NEXT = path.resolve(".next");
const report = path.join(NEXT, "analyze/client.json");
if (!existsSync(report)) {
  console.error("No .next/analyze/client.json. Run: ANALYZE=true pnpm build");
  process.exit(1);
}
const chunks = JSON.parse(readFileSync(report, "utf8"));
const exact = args.includes("--exact");
const kb = (b) => (b / 1024).toFixed(exact ? 3 : 1);

const gzCache = new Map();
function gz(label) {
  if (!gzCache.has(label)) {
    const file = path.join(NEXT, label);
    gzCache.set(label, existsSync(file) ? gzipSync(readFileSync(file), { level: 9 }).length : 0);
  }
  return gzCache.get(label);
}

function leaves(group, out = []) {
  for (const g of group.groups ?? []) {
    if (g.groups) leaves(g, out);
    else out.push(g);
  }
  return out;
}
function moduleName(p = "") {
  const pkg = p.match(/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)/);
  if (pkg) return pkg[1];
  return p.replace(/ \+ \d+ modules \(concatenated\).*/, "").replace(/^\.\//, "");
}
function topModules(chunkList, n) {
  const sizes = new Map();
  for (const c of chunkList) for (const m of leaves(c)) sizes.set(moduleName(m.path ?? m.label), (sizes.get(moduleName(m.path ?? m.label)) ?? 0) + (m.gzipSize ?? 0));
  return [...sizes].sort((a, b) => b[1] - a[1]).slice(0, n);
}

// Entry points: "app/<route>/page", "app/<segment>/layout", "main-app".
const byEntry = new Map();
for (const c of chunks) {
  for (const entry of Object.keys(c.isInitialByEntrypoint ?? {})) {
    if (!byEntry.has(entry)) byEntry.set(entry, []);
    byEntry.get(entry).push(c);
  }
}
// The webpack runtime chunk carries no modules, so the analyzer lists it under no entry point.
const runtime = chunks.filter((c) => /static\/chunks\/webpack-/.test(c.label));

function layoutsFor(page) {
  const parts = page.replace(/^app\//, "").replace(/\/page$/, "").split("/");
  const out = ["app/layout"];
  for (let i = 1; i <= parts.length; i++) {
    const l = `app/${parts.slice(0, i).join("/")}/layout`;
    if (byEntry.has(l)) out.push(l);
  }
  return out;
}

const pages = [...byEntry.keys()].filter((e) => e.startsWith("app/") && e.endsWith("/page") && !e.includes("/dev/"));
const rows = [];
for (const page of pages) {
  const route = page.replace(/^app/, "").replace(/\/page$/, "").replace(/\/\([^)]+\)/g, "") || "/";
  const set = new Map();
  for (const entry of ["main-app", ...layoutsFor(page), page]) for (const c of byEntry.get(entry) ?? []) set.set(c.label, c);
  for (const c of runtime) set.set(c.label, c);
  const list = [...set.values()];
  const own = (byEntry.get(page) ?? []).filter((c) => Object.keys(c.isInitialByEntrypoint).length === 1);
  rows.push({ route, total: list.reduce((a, c) => a + gz(c.label), 0), own: own.reduce((a, c) => a + gz(c.label), 0), list });
}
rows.sort((a, b) => a.route.localeCompare(b.route));

// Shared base = chunks initial on at least half of the routes.
const count = new Map();
for (const r of rows) for (const c of r.list) count.set(c.label, (count.get(c.label) ?? 0) + 1);
const shared = [...count].filter(([, n]) => n >= rows.length / 2).map(([label]) => chunks.find((c) => c.label === label));
const sharedLabels = new Set(shared.map((c) => c.label));
const sharedKb = shared.reduce((a, c) => a + gz(c.label), 0);

console.log(`First-load JS per route (gzip -9, static, before any tap) · shared base ${kb(sharedKb)} KB\n`);
console.log("route".padEnd(46), "first".padStart(7), "shared".padStart(7), "route".padStart(7), "  flag");
const shown = only.length ? rows.filter((r) => only.some((o) => r.route.includes(o))) : rows;
for (const r of shown) {
  const base = r.list.filter((c) => sharedLabels.has(c.label)).reduce((a, c) => a + gz(c.label), 0);
  const soft = SOFT_ROUTES.some((s) => r.route.includes(s)) && r.total / 1024 > SOFT_KB;
  const flag = r.total / 1024 > FIRST_LOAD_KB ? `  > ${FIRST_LOAD_KB} KB` : soft ? `  > soft ${SOFT_KB} KB` : "";
  console.log(r.route.padEnd(46), kb(r.total).padStart(7), kb(base).padStart(7), kb(r.total - base).padStart(7), flag);
  if (topN > 0 && only.length) {
    const own = r.list.filter((c) => !sharedLabels.has(c.label));
    for (const [m, s] of topModules(own, topN)) console.log("   ", kb(s).padStart(6), m);
  }
}

console.log(`\nShared chunks (initial on ≥ half the routes)`);
for (const c of shared.sort((a, b) => gz(b.label) - gz(a.label))) {
  console.log(kb(gz(c.label)).padStart(7), c.label.replace("static/chunks/", ""), `· on ${count.get(c.label)} of ${rows.length} routes`);
  for (const [m, s] of topModules([c], 3)) console.log("        ", kb(s).padStart(6), m);
}

const lazy = chunks.filter((c) => c.label.startsWith("static/chunks/") && !Object.keys(c.isInitialByEntrypoint ?? {}).length && !/webpack-|polyfills-/.test(c.label));
const big = lazy.filter((c) => gz(c.label) / 1024 > ON_TAP_KB);
console.log(`\nLoaded later (on tap / after idle): ${lazy.length} chunks. Over ${ON_TAP_KB} KB:`);
for (const c of big.sort((a, b) => gz(b.label) - gz(a.label))) {
  console.log(kb(gz(c.label)).padStart(7), c.label.replace("static/chunks/", ""), "·", topModules([c], 2).map(([m]) => m).join(", "));
}
if (showLazy) {
  console.log("\nAll later chunks:");
  for (const c of lazy.sort((a, b) => gz(b.label) - gz(a.label))) console.log(kb(gz(c.label)).padStart(7), c.label.replace("static/chunks/", ""), "·", topModules([c], 2).map(([m]) => m).join(", "));
}
console.log("\n(Big later chunks that only load after idle, e.g. PostHog or Sentry, are not on-tap chunks: see docs/plans/S9d-bundle-diet.md.)");
