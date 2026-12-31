import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { ACCEPTED_CONSENT_VERSIONS, CONSENT_VERSION, EARLIER_CONSENT_VERSIONS, hasRequiredConsent, needsReaccept } from "@/lib/consent";
import { HOST_AGREEMENT_VERSION, LEGAL_PAGES, LEGAL_PATH, LEGAL_VERSION, OPERATOR } from "./config";
import { fillTokens, parseMarkdown } from "./markdown";

vi.mock("server-only", () => ({}));

const read = (page: string) => readFileSync(path.join(process.cwd(), "content", "legal", LEGAL_VERSION, `${page}.en.md`), "utf8");
const strings = (o: unknown): string[] => (typeof o === "string" ? [o] : Object.values(o as object).flatMap(strings));
const legalMessages = [
  ...strings((en as Record<string, unknown>).legalDoc),
  ...strings((hi as Record<string, unknown>).legalDoc),
  ...strings((en.consent as Record<string, unknown>)["launch-1"]),
  ...strings((hi.consent as Record<string, unknown>)["launch-1"]),
  ...strings((en as Record<string, unknown>).reaccept),
  ...strings((hi as Record<string, unknown>).reaccept),
  ...strings((en as Record<string, unknown>).hostAgreement),
  ...strings((hi as Record<string, unknown>).hostAgreement),
];

describe("S12b · legal version launch-1", () => {
  const rows = (v: string) => [
    { purpose: "adult_declaration", granted: true, text_version: v },
    { purpose: "terms_privacy", granted: true, text_version: v },
  ];

  it("is launch-1 everywhere: legal pages, every new consent and the Host Agreement", () => {
    expect(LEGAL_VERSION).toBe("launch-1");
    expect(CONSENT_VERSION).toBe(LEGAL_VERSION);
    expect(HOST_AGREEMENT_VERSION).toBe(LEGAL_VERSION);
  });

  it("five pages, each at its own address", () => {
    expect([...LEGAL_PAGES]).toEqual(["terms", "privacy", "contact", "host", "disclaimer"]);
    expect(LEGAL_PATH.host).toBe("/host-agreement");
    expect(LEGAL_PATH.disclaimer).toBe("/ideas/disclaimer");
  });

  it("only launch-1 counts as agreed; draft-1 and pilot-1 see the re-accept screen once; anything else starts over", () => {
    expect(ACCEPTED_CONSENT_VERSIONS).toEqual(["launch-1"]);
    expect(EARLIER_CONSENT_VERSIONS).toEqual(["draft-1", "pilot-1"]);
    expect(hasRequiredConsent(rows("launch-1"))).toBe(true);
    for (const v of ["draft-1", "pilot-1"]) {
      expect(hasRequiredConsent(rows(v))).toBe(false);
      expect(needsReaccept(rows(v))).toBe(true);
    }
    expect(needsReaccept(rows("launch-1"))).toBe(false);
    expect(needsReaccept(rows("draft-0"))).toBe(false);
    expect(needsReaccept([])).toBe(false);
    // Mixed: agreed to pilot-1 once, then took back Terms → the full consent screen, not the short one.
    expect(needsReaccept([{ purpose: "adult_declaration", granted: true, text_version: "pilot-1" }])).toBe(false);
  });

  it("has the consent wording for launch-1 in both languages, with the Terms and Privacy links", () => {
    for (const m of [en, hi]) {
      const w = (m.consent as unknown as Record<string, Record<string, string>>)["launch-1"]!;
      expect(Object.keys(w).sort()).toEqual(["adultBody", "adultTitle", "alertsBody", "alertsTitle", "termsBody", "termsTitle"]);
      expect(w.termsBody).toContain("<terms>");
      expect(w.termsBody).toContain("<privacy>");
      expect(w.termsBody).not.toMatch(/never shown to neighbours|कभी नहीं दिखता/); // S13g1: it named no exception
    }
  });
});

/** The words people agreed to under launch-1, compared with the last version before the redesign (1f925c0) in run R5b.
 *  Red here = a consent or legal text changed. Never just write the new mark: a new meaning needs a new version (and a new yes),
 *  a factual correction needs Aditya's OK and its line in docs/legal/CHANGES-launch-1.md. Then update the mark.
 *  The child sentences are locked in src/lib/consent/child-versions.test.ts, the food declaration in src/lib/food/declaration.test.ts. */
describe("R5b · word for word", () => {
  const mark = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);
  const words = (key: string) => mark(JSON.stringify([en, hi].map((m) => key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], m))));

  it.each([
    ["consent.launch-1", "e9c36326e9cbf4fc"],
    ["reaccept", "5931910b4877c890"],
    ["hostAgreement", "239054bdb1410825"],
    ["legalDoc", "42ff9d9f4bcfaae4"],
    ["myProgress.box", "f079563e16e3e159"],
    ["event.entry.box", "13a229114a8bd5d4"],
  ])("%s, English and Hindi", (key, want) => {
    expect(words(key)).toBe(want);
  });

  it.each([
    ["terms", "8d42f3c9a13cd9b7"],
    ["privacy", "2b91475bc7913091"],
    ["contact", "e9fb8200809690cd"],
    ["host", "5d835053b0ca928d"],
    ["disclaimer", "8608e081a8845ca8"],
  ])("the %s page", (page, want) => {
    expect(mark(read(page))).toBe(want);
  });
});

describe("S7c · legal text files", () => {
  it.each(LEGAL_PAGES)("%s: no lawyer notes, placeholders or TODOs ship", (page) => {
    const text = read(page);
    expect(text).not.toMatch(/LAWYER CHECK|\[LAWYER|placeholder|TODO|\[dedicated|update at launch/i);
  });

  it("no lawyer notes or placeholder text in the new message keys", () => {
    for (const s of legalMessages) expect(s).not.toMatch(/LAWYER CHECK|\[LAWYER|placeholder|TODO/i);
  });

  it.each(LEGAL_PAGES)("%s: contact details come from the shared config, never typed in the file", (page) => {
    const text = read(page);
    expect(text).not.toContain(OPERATOR.email);
    expect(text).not.toMatch(/(\+91|\b91)?[\s-]?[6-9]\d{4}[\s-]?\d{5}\b/);
    // Every {{TOKEN}} is one the config fills (fillTokens throws on an unknown one).
    const tokens = Object.fromEntries([...text.matchAll(/\{\{([A-Z_]+)\}\}/g)].map((m) => [m[1]!, "x"]));
    expect(Object.keys(tokens).every((k) => ["OPERATOR", "EMAIL", "ADDRESS", "HOURS", "VERSION", "WHATSAPP", "SITE"].includes(k))).toBe(true);
    expect(() => fillTokens(text, tokens)).not.toThrow();
  });

  it.each(LEGAL_PAGES)("%s: never calls a person or page verified, safe, trusted or approved; 'certify' only to say we don't", (page) => {
    const text = read(page);
    expect(text).not.toMatch(/\b(verified|verify|safe|trusted|approved|top rated|bestseller)\b/i);
    // S13d2: a child's competition certificate is a thing the app shows, not a claim; only these two phrases are let through.
    for (const sentence of text.replace(/your child's certificate\b|A certificate you saved\b/g, "").split(/(?<=[.!?])\s+/)) {
      if (/certif/i.test(sentence)) expect(sentence).toMatch(/\bnot\b|n't/);
    }
  });

  it("@critical S13d2: competitions are in Privacy §2, §3, §4, §5 and §8 and Host Agreement §4, and only after a yes", () => {
    const privacy = read("privacy");
    for (const line of [
      "unless you enter your child in a competition (below: the first name, never the age)",
      "| Competition entry, **only if you say yes** for that child and that event:",
      "the level and badges for that class and a competition result.",
      "never a child's name, except the first name of a child you enter in her competition. Only you and that host see the entry and its result; other parents and people going never do.",
      "| Your child's competition entry and result, and your yes for them | Deleted 90 days after the event ends. Deleted at once when you take it back, cancel Going or delete your account,",
      "(alerts, a child's details, a competition entry)",
    ])
      expect(privacy).toContain(line);
    expect(read("host")).toContain("Never post or share a list of children's names and results from Aangan.");
  });

  it("@critical S13g2 run 2: the RWA gets totals only; hosts are told, and 'you will be asked first' is still there", () => {
    const host = read("host");
    const kept = "- Aangan does not send the RWA any report about you or your page. If that ever changes, you will be asked first.\n";
    expect(host).toContain(
      kept +
        "- {{OPERATOR}} may give the RWA a monthly page of totals for the whole society, such as how many classes were held. It never names or points to a host, a page, a tower or a family, and a total that comes from fewer than 5 hosts is left out.\n",
    );
    expect(read("privacy")).toContain(
      "| The RWA | {{OPERATOR}} may give it a monthly page of totals for the whole society, such as how many classes were held. A total that comes from fewer than 5 hosts is left out. Never a name, number, flat, tower, page, fee or child |",
    );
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

  it("Privacy says the self-service buttons exist and names every processor in use", () => {
    const privacy = read("privacy");
    for (const s of ["Download my data", "What you agreed to", "Delete my account", "7-day"]) expect(privacy).toContain(s);
    expect(privacy).not.toMatch(/no download, delete or withdraw buttons/i);
    for (const s of ["Supabase", "Vercel", "Speed Insights", "Firebase", "reCAPTCHA", "PostHog", "Apple", "Mozilla"]) expect(privacy).toContain(s);
  });

  it("Host Agreement and disclaimer promise nothing Aangan hasn't built", () => {
    const host = read("host");
    expect(host).not.toMatch(/periodic report|Featured page|batch feature|CCTV guide|public register/i);
    expect(host).toContain("1098");
    const disclaimer = read("disclaimer");
    expect(disclaimer).not.toMatch(/Discover Yourself|recipe cost calculator/i);
  });
});

describe("S-AUDIT 2a · every line the audit named is corrected, and the database tests prove the periods", () => {
  const terms = read("terms");
  const privacy = read("privacy");
  const contact = read("contact");

  it("only pages can be paused; class messages are kept 90 days; the 6 hours are during reply hours", () => {
    expect(terms + contact).not.toMatch(/\baccount that breaks|pause the page or account/);
    expect(terms).toContain("a class message from a host, for example, for 90 days");
    expect(privacy).toContain("| Class messages from a host | Deleted after 90 days |");
    for (const text of [terms, privacy, contact])
      for (const line of text.split("\n").filter((l) => /6 hours/.test(l))) expect(line).toMatch(/reply hours/i);
  });

  it("names what the host keeps after a take-back, the tiffin customer's row and when an alert address goes", () => {
    for (const line of [
      "Attendance and notices for a class are deleted 90 days after the child leaves that class.",
      "the host keeps only the age group, which class it was with the joining and leaving dates, and the fee records",
      "The reason a host typed for a discount is erased with the names",
      "The customer's row (first name, tower, flat, plan and dates) is deleted 13 months after the month of the last tiffin",
      "when you take alerts back or tap \"Stop all alerts\" (then for every phone)",
      "| Usage | Daily totals without names: 180 days.",
    ])
      expect(privacy).toContain(line);
    expect(privacy).not.toContain("stays until the seller deletes it");
  });

  it("names everything we hold: open sign-ins, passkeys, the yes for a child, notes on orders, the scrambled name, the Host Agreement", () => {
    for (const line of [
      "| Each sign-in that is open:",
      "a passkey: its ID and public key",
      "your yes or no for each child's details",
      "a short pickup note she types",
      "a short note she types",
      "a scrambled copy of the child's name",
      "| Your yes to the Host Agreement | Until your account is deleted |",
      "| A host's page: its name, words,",
      "If Aangan had paused that page, it is kept, closed,",
    ])
      expect(privacy).toContain(line);
  });

  it("the Hindi food declaration says what the English one says", () => {
    const e = en.food as unknown as Record<string, string>;
    const h = hi.food as unknown as Record<string, string>;
    const same: Array<[string, RegExp, RegExp]> = [
      ["decl1", /Food Safety and Standards Act 2006/, /Food Safety and Standards Act 2006/],
      ["decl2", /14-digit/, /14 अंकों/],
      ["decl3", /label/, /लेबल/],
      ["decl3", /does not take orders/, /ऑर्डर लेता/],
      ["decl3", /store, deliver/, /न रखता है, न पहुँचाता है/],
      ["decl4", /labelling/, /लेबल/],
      ["decl4", /hygiene/, /साफ़-सफ़ाई/],
      ["decl6", /24 hours/, /24 घंटे/],
    ];
    for (const [k, a, b] of same) {
      expect(e[k], k).toMatch(a);
      expect(h[k], k).toMatch(b);
    }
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
    if (page === "privacy" || page === "contact") expect(blocks.some((b) => b.t === "table")).toBe(true);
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

describe("S-DOMAIN · legal pages name the domain", () => {
  it("{{SITE}} is the canonical domain, never a preview or env value", async () => {
    const { LEGAL_SITE } = await import("./config");
    expect(LEGAL_SITE).toBe("aanganhaat.com");
  });
  it.each(["terms", "privacy", "contact", "host"] as const)("%s names {{SITE}} and no old address", (page) => {
    const text = read(page);
    expect(text).toContain("{{SITE}}");
    expect(text).not.toContain("vercel.app");
  });
});
