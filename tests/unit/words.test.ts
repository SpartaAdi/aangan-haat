// @vitest-environment node
// F3 · A27 · Each screen sends the phone only the words its parts name. These checks hold the list and the wrapping;
// the phone tests hold the rest (tests/e2e/fixtures.ts: any "MISSING_MESSAGE" in the browser fails the test).
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { pickWords, type WordTree } from "@/i18n/pick";
// @ts-expect-error a plain script without types
import { OUT, render, scan } from "../../scripts/words/scan.mjs";

type Scan = { list: Record<string, string[]>; problems: string[] };
const real = scan() as Scan;

function files(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files(full, out);
    else out.push(full);
  }
  return out;
}
const APP_FILES = files("src/app").map((f) => f.split(path.sep).join("/"));

describe("the words each screen sends to the phone (src/i18n/words.gen.json)", () => {
  it("can be read from the code: every part names its word group in plain text", () => {
    expect(real.problems).toEqual([]);
  });

  it("is fresh: `node scripts/words/scan.mjs --write` would change nothing", () => {
    expect(readFileSync(OUT, "utf8")).toBe(render(real.list));
  });

  it("names only word groups that exist, in English and in Hindi", () => {
    const has = (all: WordTree, group: string) => group.split(".").reduce<WordTree | string | undefined>((at, part) => (typeof at === "object" ? at[part] : undefined), all) !== undefined;
    const unknown = [...new Set(Object.values(real.list).flat())].filter((g) => !has(en as WordTree, g) || !has(hi as WordTree, g));
    expect(unknown).toEqual([]);
  });

  it("every page, and every layout with words of its own, is wrapped with its own key, so its parts get their words", () => {
    const wrong: string[] = [];
    const listed = new Set(Object.keys(real.list));
    const seen: string[] = [];
    for (const file of APP_FILES) {
      const name = path.basename(file);
      if (name !== "page.tsx" && name !== "layout.tsx") continue;
      const key = file.replace(/^src\//, "").replace(/\.tsx$/, "");
      const text = readFileSync(file, "utf8");
      if (file === "src/app/layout.tsx") {
        if (!text.includes('<Words screen="app/layout">')) wrong.push(file);
        seen.push(key);
        continue;
      }
      // A layout whose words the layouts above it already hand out has no list and must not carry the sender:
      // each one costs every page below it about 65 bytes of script.
      if (name === "layout.tsx" && !listed.has(key)) {
        if (/withWords|<Words/.test(text)) wrong.push(`${file} (wrapped, but it has no words of its own)`);
        continue;
      }
      seen.push(key);
      if (!new RegExp(`^export default withWords\\("${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}", \\w+\\);$`, "m").test(text)) wrong.push(file);
      if ((text.match(/export default/g) ?? []).length !== 1) wrong.push(`${file} (two default exports)`);
    }
    expect(wrong).toEqual([]);
    expect([...listed].sort()).toEqual(seen.sort());
    // Every page has a list, always.
    expect(APP_FILES.filter((f) => /\/page\.tsx$/.test(f)).map((f) => f.replace(/^src\//, "").replace(/\.tsx$/, "")).filter((k) => !listed.has(k))).toEqual([]);
  });

  it("nothing hands the phone every word again", () => {
    // The one place that sends words is src/i18n/words.tsx. A bare <NextIntlClientProvider> in a server file sends all.
    const offenders = files("src")
      .map((f) => f.split(path.sep).join("/"))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.startsWith("src/test/") && f !== "src/i18n/words.tsx")
      .filter((f) => /<NextIntlClientProvider|useMessages\(|getMessages\(/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("the root layout carries the words of the screens drawn inside it: something went wrong, not here", () => {
    expect(real.list["app/layout"]).toEqual(expect.arrayContaining(["problemScreen"]));
  });

  it("sends far less than everything: Home under a fifth of all words", () => {
    const size = (tree: WordTree) => JSON.stringify(tree).length;
    const home = size(pickWords(en as WordTree, [...real.list["app/layout"]!, ...real.list["app/(resident)/page"]!]));
    expect(home).toBeLessThan(size(en as WordTree) / 5);
  });
});

describe("pickWords", () => {
  const all: WordTree = { a: { x: "1", y: { z: "2", w: "3" } }, b: { k: "4" }, c: "5" };
  it("takes a whole group, or only a named part of it", () => {
    expect(pickWords(all, ["b"])).toEqual({ b: { k: "4" } });
    expect(pickWords(all, ["a.y"])).toEqual({ a: { y: { z: "2", w: "3" } } });
    expect(pickWords(all, ["a.y.z", "b"])).toEqual({ a: { y: { z: "2" } }, b: { k: "4" } });
  });
  it("two parts of one group stand side by side; a whole group beside its part stays whole", () => {
    expect(pickWords(all, ["a.x", "a.y.w"])).toEqual({ a: { x: "1", y: { w: "3" } } });
    expect(pickWords(all, ["a", "a.y.z"])).toEqual({ a: all.a });
  });
  it("never changes the full list and leaves an unknown group out", () => {
    const before = JSON.stringify(all);
    expect(pickWords(all, ["a.y.z", "nope", "c.d"])).toEqual({ a: { y: { z: "2" } } });
    expect(JSON.stringify(all)).toBe(before);
  });
});

// The script's rules, on a small made-up project.
describe("scripts/words/scan.mjs reads", () => {
  const root = mkdtempSync(path.join(tmpdir(), "words-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  const put = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  const base = () => {
    rmSync(path.join(root, "src"), { recursive: true, force: true });
    put("src/app/layout.tsx", `import { Bar } from "@/parts/Bar";\nexport default function L({ children }: { children: unknown }) { return <>{children}<Bar /></>; }`);
    put("src/parts/Bar.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nexport function Bar() { return useTranslations("bar")("x"); }`);
    put("src/app/error.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nexport default function E() { return useTranslations("problem")("x"); }`);
    put("src/app/page.tsx", `import { Screen } from "./Screen";\nimport { ServerPart } from "@/parts/ServerPart";\nexport default function P() { return <><Screen /><ServerPart /></>; }`);
    put("src/parts/ServerPart.tsx", `import { useTranslations } from "next-intl";\nexport function ServerPart() { return useTranslations("serverOnly")("x"); }`);
    put("src/app/Screen.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nimport { Shared } from "@/parts/Shared";\nimport { save } from "./actions";\nexport function Screen() { void save; const t = useTranslations("home"); void import("./Sheet"); return <Shared label={t("x")} />; }`);
    put("src/parts/Shared.tsx", `import { useTranslations } from "next-intl";\nexport function Shared({ label }: { label: string }) { return useTranslations("shared.deep")("x") + label; }`);
    put("src/app/Sheet.tsx", `import { useTranslations } from "next-intl";\nconst V = "v3";\nexport default function Sheet() { return useTranslations(\`consent.\${V}\`)("x"); }`);
    put("src/app/actions.ts", `"use server";\nimport { helper } from "@/parts/helper";\nexport async function save() { return helper(); }`);
    put("src/parts/helper.ts", `import { useTranslations } from "next-intl";\nexport const helper = () => useTranslations("neverOnPhone");`);
    put("src/app/host/layout.tsx", `export default function L({ children }: { children: unknown }) { return children; }`);
    put("src/app/host/page.tsx", `export default function P() { return null; }`);
    put("src/app/host/deep/loading.tsx", `import { Spinner } from "@/parts/Spinner";\nexport default function Loading() { return <Spinner />; }`);
    put("src/parts/Spinner.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nexport function Spinner() { return useTranslations("wait")("x"); }`);
  };

  it("a page's on-phone parts, the files they import and the part that loads on a tap; nothing that stays on the server", () => {
    base();
    const { list, problems } = scan(root) as Scan;
    expect(problems).toEqual([]);
    // "home" (the part itself), "shared.deep" (a file without "use client", imported by one), "consent" (loads on a tap).
    // Not "serverOnly" (drawn on the server) and not "neverOnPhone" (behind a server action).
    expect(list["app/page"]).toEqual(["consent", "home", "shared.deep"]);
  });

  it("a layout carries its own parts and the error, not-found and loading screens below it, down to the next layout", () => {
    base();
    const { list } = scan(root) as Scan;
    expect(list["app/layout"]).toEqual(["bar", "problem"]);
    expect(list["app/host/layout"]).toEqual(["wait"]);
    expect(list["app/host/page"]).toEqual([]);
    // A layout with nothing beyond what the layouts above it hand out gets no list (and is not wrapped)…
    put("src/app/shop/layout.tsx", `import { Bar } from "@/parts/Bar";\nexport default function L({ children }: { children: unknown }) { return <>{children}<Bar /></>; }`);
    put("src/app/shop/inner/layout.tsx", `export default function L({ children }: { children: unknown }) { return children; }`);
    put("src/app/shop/inner/error.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nexport default function E() { return useTranslations("problem")("x"); }`);
    // …but one below a layout with a list of its own is measured against THAT list: "bar" is not handed out under /host.
    put("src/app/host/side/layout.tsx", `import { Bar } from "@/parts/Bar";\nexport default function L({ children }: { children: unknown }) { return <>{children}<Bar /></>; }`);
    const more = (scan(root) as Scan).list;
    expect("app/shop/layout" in more).toBe(false);
    expect("app/shop/inner/layout" in more).toBe(false);
    expect(more["app/host/side/layout"]).toEqual(["bar"]);
  });

  it("stops when a part asks for words without naming the group, or asks for all of them", () => {
    base();
    put("src/app/Screen.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nexport function Screen() { return useTranslations()("home.x"); }`);
    expect((scan(root) as Scan).problems.join("\n")).toMatch(/src\/app\/Screen\.tsx:3: useTranslations\(\) without a group/);
    put("src/app/Screen.tsx", `"use client";\nimport { useTranslations } from "next-intl";\nexport function Screen({ g }: { g: string }) { return useTranslations(g)("x"); }`);
    expect((scan(root) as Scan).problems.join("\n")).toMatch(/can't read/);
    put("src/app/Screen.tsx", `"use client";\nimport { useMessages } from "next-intl";\nexport function Screen() { return Object.keys(useMessages()).length; }`);
    expect((scan(root) as Scan).problems.join("\n")).toMatch(/useMessages\(\) would need every word/);
  });
});
