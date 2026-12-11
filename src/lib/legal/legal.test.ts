import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { ACCEPTED_CONSENT_VERSIONS, CONSENT_VERSION, hasRequiredConsent } from "@/lib/consent";
import { LEGAL_PAGES, LEGAL_VERSION, OPERATOR } from "./config";
import { fillTokens, parseMarkdown } from "./markdown";

vi.mock("server-only", () => ({}));

const read = (page: string) => readFileSync(path.join(process.cwd(), "content", "legal", LEGAL_VERSION, `${page}.en.md`), "utf8");
const strings = (o: unknown): string[] => (typeof o === "string" ? [o] : Object.values(o as object).flatMap(strings));
const legalMessages = [
  ...strings((en as Record<string, unknown>).legalDoc),
  ...strings((hi as Record<string, unknown>).legalDoc),
  ...strings((en.consent as Record<string, unknown>)["pilot-1"]),
  ...strings((hi.consent as Record<string, unknown>)["pilot-1"]),
];

describe("S7c · legal version", () => {
  it("is pilot-1 everywhere: legal pages and every new consent", () => {
    expect(LEGAL_VERSION).toBe("pilot-1");
    expect(CONSENT_VERSION).toBe(LEGAL_VERSION);
  });

  it("keeps accounts that agreed to draft-1 (no re-accept screen until S12), and refuses unknown wordings", () => {
    const rows = (v: string) => [
      { purpose: "adult_declaration", granted: true, text_version: v },
      { purpose: "terms_privacy", granted: true, text_version: v },
    ];
    expect(ACCEPTED_CONSENT_VERSIONS).toEqual(["draft-1", "pilot-1"]);
    expect(hasRequiredConsent(rows("draft-1"))).toBe(true);
    expect(hasRequiredConsent(rows("pilot-1"))).toBe(true);
    expect(hasRequiredConsent(rows("draft-0"))).toBe(false);
  });

  it("has the consent wording for pilot-1 in both languages, with the Terms and Privacy links", () => {
    for (const m of [en, hi]) {
      const w = (m.consent as unknown as Record<string, Record<string, string>>)["pilot-1"]!;
      expect(Object.keys(w).sort()).toEqual(["adultBody", "adultTitle", "alertsBody", "alertsTitle", "termsBody", "termsTitle"]);
      expect(w.termsBody).toContain("<terms>");
      expect(w.termsBody).toContain("<privacy>");
    }
  });
});

describe("S7c · legal text files", () => {
  it.each(LEGAL_PAGES)("%s: no lawyer notes, placeholders or TODOs ship", (page) => {
    const text = read(page);
    expect(text).not.toMatch(/LAWYER|placeholder|TODO|\[dedicated|update at launch/i);
  });

  it("no lawyer notes or placeholder text in the new message keys", () => {
    for (const s of legalMessages) expect(s).not.toMatch(/LAWYER|placeholder|TODO/i);
  });

  it.each(LEGAL_PAGES)("%s: contact details come from the shared config, never typed in the file", (page) => {
    const text = read(page);
    expect(text).not.toContain(OPERATOR.email);
    expect(text).not.toMatch(/(\+91|\b91)?[\s-]?[6-9]\d{4}[\s-]?\d{5}\b/);
    // Every {{TOKEN}} is one the config fills (fillTokens throws on an unknown one).
    const tokens = Object.fromEntries([...text.matchAll(/\{\{([A-Z_]+)\}\}/g)].map((m) => [m[1]!, "x"]));
    expect(Object.keys(tokens).every((k) => ["OPERATOR", "EMAIL", "ADDRESS", "HOURS", "VERSION", "WHATSAPP"].includes(k))).toBe(true);
    expect(() => fillTokens(text, tokens)).not.toThrow();
  });

  it.each(LEGAL_PAGES)("%s: never calls a person or page verified, safe, trusted or approved; 'certify' only to say we don't", (page) => {
    const text = read(page);
    expect(text).not.toMatch(/\b(verified|verify|safe|trusted|approved|top rated|bestseller)\b/i);
    for (const sentence of text.split(/(?<=[.!?])\s+/)) {
      if (/certif/i.test(sentence)) expect(sentence).toMatch(/\bnot\b|n't/);
    }
  });

  it("the address is a tower, never a flat", () => {
    expect(OPERATOR.address).toMatch(/Tower B2/);
    expect(OPERATOR.address).not.toMatch(/[AB]\d{1,2}-\d{3,4}/);
    for (const page of LEGAL_PAGES) expect(read(page)).not.toMatch(/\b[AB]\d{1,2}-\d{3,4}\b/);
  });

  it("states the clocks Aditya confirmed and the emergency numbers", () => {
    const contact = read("contact");
    for (const s of ["24 hours", "15 days", "72 hours", "6 hours", "112", "1098"]) expect(contact).toContain(s);
    const privacy = read("privacy");
    expect(privacy).toContain("30 days");
    expect(privacy).toMatch(/Mumbai/);
  });
});

describe("S7c · Markdown reader", () => {
  it("reads headings, paragraphs, lists, notes, tables, bold and links", () => {
    const blocks = parseMarkdown(
      [
        "<!-- comment -->",
        "## 1. Who runs Aangan",
        "Line one",
        "continues here with **bold** and a [link](/contact).",
        "",
        "- first",
        "- second",
        "",
        "> **Emergency?** Call 112.",
        "",
        "| Who | Sees |",
        "|---|---|",
        "| A host | Her **own** students |",
      ].join("\n"),
    );
    expect(blocks.map((b) => b.t)).toEqual(["h", "p", "ul", "note", "table"]);
    expect(blocks[0]).toMatchObject({ t: "h", level: 2, id: "who-runs-aangan" });
    expect(blocks[1]).toMatchObject({ t: "p" });
    const p = blocks[1] as { text: Array<{ t: string; v: string; href?: string }> };
    expect(p.text).toEqual([
      { t: "text", v: "Line one continues here with " },
      { t: "b", v: "bold" },
      { t: "text", v: " and a " },
      { t: "a", v: "link", href: "/contact" },
      { t: "text", v: "." },
    ]);
    const table = blocks[4] as { head: unknown[]; rows: unknown[][] };
    expect(table.head).toHaveLength(2);
    expect(table.rows).toHaveLength(1);
  });

  it("refuses an unknown token instead of shipping it", () => {
    expect(() => fillTokens("Hello {{NOPE}}", {})).toThrow(/NOPE/);
    expect(fillTokens("Hi {{OPERATOR}}", { OPERATOR: "Aditya" })).toBe("Hi Aditya");
  });

  it("renders headings with anchors and tables with a column label on every cell", async () => {
    const { LegalMarkdown } = await import("@/components/aangan/legal/LegalMarkdown");
    const html = renderToStaticMarkup(LegalMarkdown({ blocks: parseMarkdown("## 4. Who sees what\n\n| Who | Sees |\n|---|---|\n| A host | Her students |") }));
    expect(html).toContain('<h2 id="who-sees-what"');
    expect(html).toContain('class="legal-table');
    expect(html).toContain('data-label="Sees"');
    expect(html).not.toContain("dangerouslySetInnerHTML");
  });

  it.each(LEGAL_PAGES)("%s.en.md parses into headings and renders", async (page) => {
    const { legalTokens } = await import("./load");
    const blocks = parseMarkdown(fillTokens(read(page), legalTokens()));
    expect(blocks.some((b) => b.t === "h")).toBe(true);
    if (page !== "contact") expect(blocks.filter((b) => b.t === "h" && b.level === 2).length).toBeGreaterThan(5);
    if (page !== "terms") expect(blocks.some((b) => b.t === "table")).toBe(true);
  });
});

describe("S7c · new message keys", () => {
  it("every legal page has a title, a row line and six summary lines in English and Hindi", () => {
    for (const m of [en, hi]) {
      const l = (m as Record<string, unknown>).legalDoc as Record<string, Record<string, string>>;
      for (const page of LEGAL_PAGES) {
        for (const k of ["title", "row", "s1", "s2", "s3", "s4", "s5", "s6"]) expect(l[page]?.[k], `${page}.${k}`).toBeTruthy();
      }
    }
  });
});
