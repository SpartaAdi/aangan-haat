// F3 · A27 · Which words does each screen need on the phone?
//
// Until 2 Jan 2027 every visitor got every sentence of the app once (59 KB in English, 71 KB in Hindi, compressed),
// also a neighbour who looks at one page. Now each screen hands the phone only the groups of words its own on-phone
// parts use. This script reads the code and writes that list: src/i18n/words.gen.json.
//
// How it reads:
//  - A "screen file" is a page.tsx, layout.tsx, error.tsx, not-found.tsx, loading.tsx, template.tsx or default.tsx
//    under src/app.
//  - From a screen file it follows every import. Code runs on the server until a file says "use client"; from there on
//    everything it imports runs on the phone, also parts that load later on a tap (`import()`), because they read their
//    words from the same place.
//  - In every file that runs on the phone it collects the group named in `useTranslations("group")`.
//  - A page gets the groups of its own parts. A layout gets its own plus those of every error, not-found and loading
//    screen below it (they are drawn inside the layout, outside the page), down to the next layout. A layout whose
//    groups the layouts above it already hand out gets no list and is not wrapped.
//
// The danger is a forgotten sentence, shown as a raw key. So this script is strict:
//  - `useTranslations()` without a group, or with a group it can't read, stops it (exit 1).
//  - `useMessages()` stops it (it would need every word).
// And tests hold the rest: tests/unit/words.test.ts (the list is fresh; every page and layout is wrapped with its own
// key) and the phone tests, where any "MISSING_MESSAGE" in the browser fails the test that met it (tests/e2e/fixtures.ts).
//
// Usage: node scripts/words/scan.mjs            check: exit 1 when the list in the repo is stale
//        node scripts/words/scan.mjs --write    write src/i18n/words.gen.json
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// The project being read: this repository, or a small made-up one in a test (tests/unit/words.test.ts).
let ROOT = REPO;
let SRC = path.join(ROOT, "src");
let APP = path.join(SRC, "app");
export const OUT = path.join(REPO, "src/i18n/words.gen.json");

const SCREEN_FILES = ["page", "layout", "error", "not-found", "loading", "template", "default"];
/** Drawn inside the nearest layout, outside any page. */
const INSIDE_LAYOUT = ["error", "not-found", "loading", "template", "default"];

const rel = (file) => path.relative(ROOT, file).split(path.sep).join("/");

/** @type {Map<string, {client: boolean, server: boolean, imports: string[], groups: string[], problems: string[]}>} */
const parsed = new Map();

function resolve(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null; // a package, or @messages/*.json (read on the server or as plain data)
  for (const tail of ["", ".ts", ".tsx", ".mts", "/index.ts", "/index.tsx"]) {
    const file = base + tail;
    if (existsSync(file) && statSync(file).isFile()) return /\.(ts|tsx|mts)$/.test(file) ? file : null; // css, json, svg: no code
  }
  return null;
}

function parse(file) {
  if (parsed.has(file)) return parsed.get(file);
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const info = { client: false, server: false, imports: [], groups: [], problems: [] };
  for (const statement of source.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break;
    if (statement.expression.text === "use client") info.client = true;
    if (statement.expression.text === "use server") info.server = true;
  }
  const add = (spec) => {
    const target = resolve(file, spec);
    if (target) info.imports.push(target);
  };
  const where = (node) => `${rel(file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.importClause?.isTypeOnly) add(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.isTypeOnly) add(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (callee.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) add(node.arguments[0].text);
      if (ts.isIdentifier(callee) && callee.text === "useMessages") info.problems.push(`${where(node)}: useMessages() would need every word of the app. Use useTranslations("group").`);
      if (ts.isIdentifier(callee) && callee.text === "useTranslations") {
        const arg = node.arguments[0];
        if (!arg) info.problems.push(`${where(node)}: useTranslations() without a group. Name the group: useTranslations("group").`);
        else if (ts.isStringLiteralLike(arg)) info.groups.push(arg.text);
        else if (ts.isTemplateExpression(arg) && /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*\.$/.test(arg.head.text)) {
          // `consent.${CONSENT_VERSION}`: the part that is written out, "consent".
          info.groups.push(arg.head.text.slice(0, -1));
        } else info.problems.push(`${where(node)}: useTranslations(…) with a group this script can't read. Write the group as plain text.`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  parsed.set(file, info);
  return info;
}

/** The word groups of every part that runs on the phone, starting at one screen file. */
function groupsFrom(entry, problems) {
  const groups = new Set();
  const seen = new Set(); // "file|s" on the server, "file|c" on the phone
  const walk = (file, onPhone) => {
    const info = parse(file);
    if (info.server && onPhone) return; // a server action called from the phone: its code stays on the server
    const phone = onPhone || info.client;
    const key = `${file}|${phone ? "c" : "s"}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (phone) {
      for (const g of info.groups) groups.add(g);
      for (const p of info.problems) problems.add(p);
    }
    for (const next of info.imports) walk(next, phone);
  };
  walk(entry, false);
  return groups;
}

function screenFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) screenFiles(full, out);
    else if (entry.name.endsWith(".tsx") && SCREEN_FILES.includes(entry.name.slice(0, -4))) out.push(full);
  }
  return out;
}

/** "app/(resident)/page" for src/app/(resident)/page.tsx */
export const keyOf = (file) => rel(file).replace(/^src\//, "").replace(/\.tsx$/, "");

/** A group that lies inside another listed group adds nothing ("consent.v3" beside "consent"). */
function tidy(groups) {
  const all = [...groups].sort();
  return all.filter((g) => !all.some((other) => other !== g && g.startsWith(other + ".")));
}

export function scan(root = REPO) {
  ROOT = root;
  SRC = path.join(ROOT, "src");
  APP = path.join(SRC, "app");
  parsed.clear();
  const problems = new Set();
  const files = screenFiles(APP).sort();
  const layouts = files.filter((f) => path.basename(f) === "layout.tsx").map((f) => path.dirname(f));
  /** The folder of the nearest layout at or above a file. */
  const layoutOf = (file) => {
    let dir = path.dirname(file);
    while (!layouts.includes(dir)) {
      if (dir === APP) throw new Error("No root layout?");
      dir = path.dirname(dir);
    }
    return dir;
  };
  const byEntry = new Map();
  for (const file of files) {
    const kind = path.basename(file, ".tsx");
    if (kind === "page" || kind === "layout") byEntry.set(file, groupsFrom(file, problems));
  }
  for (const file of files) {
    const kind = path.basename(file, ".tsx");
    if (!INSIDE_LAYOUT.includes(kind)) continue;
    const layout = path.join(layoutOf(file), "layout.tsx");
    for (const g of groupsFrom(file, problems)) byEntry.get(layout).add(g);
  }
  // A layout whose groups the layouts above it already hand out needs no list of its own: its parts read the words
  // from there. (Each list costs every page below it about 65 bytes of script, so an unneeded one is left out.)
  const ROOT_LAYOUT = path.join(APP, "layout.tsx");
  const given = new Map([[APP, tidy(byEntry.get(ROOT_LAYOUT))]]);
  const covered = (group, have) => have.some((h) => group === h || group.startsWith(`${h}.`));
  for (const dir of layouts.filter((d) => d !== APP).sort((a, b) => a.length - b.length)) {
    const file = path.join(dir, "layout.tsx");
    const above = given.get(layoutOf(path.dirname(dir) + path.sep + "x"));
    const own = tidy(byEntry.get(file));
    if (own.every((g) => covered(g, above))) {
      byEntry.delete(file);
      given.set(dir, above);
    } else given.set(dir, own);
  }
  const list = {};
  for (const [file, groups] of [...byEntry].sort((a, b) => keyOf(a[0]).localeCompare(keyOf(b[0])))) list[keyOf(file)] = tidy(groups);
  return { list, problems: [...problems].sort() };
}

export const render = (list) => JSON.stringify(list, null, 1) + "\n";

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { list, problems } = scan();
  if (problems.length) {
    console.error("Words a screen needs: can't be listed.\n  " + problems.join("\n  "));
    process.exit(1);
  }
  const text = render(list);
  if (process.argv.includes("--write")) {
    writeFileSync(OUT, text);
    console.log(`Wrote ${rel(OUT)}: ${Object.keys(list).length} screens.`);
  } else if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== text) {
    console.error(`${rel(OUT)} is stale. Run: node scripts/words/scan.mjs --write`);
    process.exit(1);
  } else console.log(`${rel(OUT)} is fresh: ${Object.keys(list).length} screens.`);
}
