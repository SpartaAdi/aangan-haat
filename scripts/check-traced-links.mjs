// F3 · A guard for publishing (part of the "Merge gate"; runs after `pnpm build`).
//
// What happened, 1 Jan 2027: every test of PR #67 was green and its preview was built, but Vercel refused the Production
// build of the same files: `invalid_zip_file`, "files in symlinked directories". The cause was one line in
// next.config.ts, `outputFileTracingIncludes: ["./node_modules/harfbuzzjs/dist/*"]`. With pnpm, `node_modules/harfbuzzjs`
// is a link into `node_modules/.pnpm/…`. So the package for that route held the link AND files "inside" the link,
// and a zip can't hold both. A green preview was no proof.
//
// What this checks: Next.js writes, for every route, a list of the files it needs at run time (`*.nft.json`). No file on
// such a list may lie below a folder that is itself a link. (A link as a list entry of its own is fine: Next.js lists
// the link and, separately, the real files under `.pnpm`.)
//
// Usage: node scripts/check-traced-links.mjs [build folder, default .next]
// Exit 0 = fine. Exit 1 = at least one traced file lies below a link; each is printed with the link and the route.
import { lstatSync, readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const buildDir = path.resolve(process.argv[2] ?? ".next");
if (!existsSync(buildDir)) {
  console.error(`No build folder at ${path.relative(root, buildDir) || buildDir}. Run: pnpm build`);
  process.exit(1);
}

/** Every *.nft.json below `dir` (the build cache holds none and is large, so it is skipped). */
function traceFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === "cache") continue;
      traceFiles(path.join(dir, entry.name), out);
    } else if (entry.name.endsWith(".nft.json")) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

const linkCache = new Map();
function isLink(dir) {
  if (!linkCache.has(dir)) {
    let link = false;
    try {
      link = lstatSync(dir).isSymbolicLink();
    } catch {
      // A listed file that isn't on disk is not this guard's business.
    }
    linkCache.set(dir, link);
  }
  return linkCache.get(dir);
}

/** The first folder above `file` (inside the project) that is a link, or null. */
function linkAbove(file) {
  const rel = path.relative(root, file);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null; // outside the project: not packed from here
  const parts = rel.split(path.sep);
  let dir = root;
  for (let i = 0; i < parts.length - 1; i++) {
    dir = path.join(dir, parts[i]);
    if (isLink(dir)) return dir;
  }
  return null;
}

const traces = traceFiles(buildDir);
if (traces.length === 0) {
  console.error("No *.nft.json files in the build: the guard has nothing to read, so it can't say the build is fine.");
  process.exit(1);
}

const bad = new Map(); // "file (below link)" -> routes
let checked = 0;
for (const trace of traces) {
  const { files = [] } = JSON.parse(readFileSync(trace, "utf8"));
  for (const f of files) {
    checked++;
    const file = path.resolve(path.dirname(trace), f);
    const link = linkAbove(file);
    if (!link) continue;
    const key = `${path.relative(root, file)}  (below the link ${path.relative(root, link)})`;
    if (!bad.has(key)) bad.set(key, new Set());
    bad.get(key).add(path.relative(buildDir, trace).replace(/\.nft\.json$/, ""));
  }
}

if (bad.size > 0) {
  console.error(`RED: ${bad.size} traced file(s) lie below a folder that is a link. Vercel refuses such a package ("invalid_zip_file").`);
  for (const [key, routes] of bad) {
    const list = [...routes];
    console.error(`  ${key}\n      needed by: ${list.slice(0, 3).join(", ")}${list.length > 3 ? ` and ${list.length - 3} more` : ""}`);
  }
  console.error("Usual cause: a path through node_modules/<package>/ in next.config.ts › outputFileTracingIncludes. Take it out: Next.js finds a package's real files by itself.");
  process.exit(1);
}
console.log(`Traced files: ${checked} entries in ${traces.length} lists, none below a linked folder.`);
