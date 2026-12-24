import { describe, expect, it } from "vitest";
import {
  applyExisting,
  csvCell,
  failedRowCount,
  mapCategory,
  parseCsv,
  parseLanguage,
  parsePhone,
  parseSeenOn,
  parseSheet,
  parseTower,
  parseType,
  toCsv,
  type Cell,
} from "./parse";
import { COLUMNS, SAMPLE_ROWS } from "./template";

const NOW = new Date("2026-11-30T10:00:00Z");
const header = [...COLUMNS] as Cell[];
const row = (o: Partial<Record<(typeof COLUMNS)[number], Cell>>): Cell[] =>
  COLUMNS.map((c) => o[c] ?? "");
const good = { business_name: "Kathak with Asha", type: "class", category: "Kathak", tower: "B2", contact_phone: "9811234567", seen_on: "20-11-2026" };

describe("phone formats", () => {
  it.each([
    ["9811234567", "919811234567"],
    ["+91 98112 34567", "919811234567"],
    ["+919811234567", "919811234567"],
    ["98-11-23-45-67", "919811234567"],
    ["98112-34567", "919811234567"],
    ["(+91) 98112.34567", "919811234567"],
    ["09811234567", "919811234567"],
    ["919811234567", "919811234567"],
    ["9.811234567E+09", "919811234567"],
    ["9.811234567e9", "919811234567"],
  ])("%s → %s", (input, want) => {
    expect(parsePhone(input)).toEqual({ ok: true, phone: want });
  });

  it("accepts a real number cell from an XLSX file", () => {
    expect(parsePhone(9811234567)).toEqual({ ok: true, phone: "919811234567" });
    expect(parsePhone(919811234567)).toEqual({ ok: true, phone: "919811234567" });
  });

  it("refuses Excel's shortened 9.81E+09 (digits are lost) with its own reason", () => {
    expect(parsePhone("9.81E+09")).toEqual({ ok: false, reason: "phone_shortened" });
    expect(parsePhone("9.8112E+09")).toEqual({ ok: false, reason: "phone_shortened" });
  });

  it.each(["12345", "5811234567", "98112345678", "+1 415 555 0100", "98112abc67", "", "9.811234567123E+09", "1.5", "981 123 456"])("refuses %s", (input) => {
    expect(parsePhone(input).ok).toBe(false);
  });
});

describe("fields", () => {
  it("tower: tolerant spelling, never a flat number", () => {
    expect(parseTower("B2")).toBe("B2");
    expect(parseTower(" b-2 ")).toBe("B2");
    expect(parseTower("Tower A6")).toBe("A6");
    expect(parseTower("B24")).toBe("B24");
    expect(parseTower("B25")).toBeNull();
    expect(parseTower("A7")).toBeNull();
    expect(parseTower("B2-102")).toBeNull();
    expect(parseTower("C1")).toBeNull();
  });

  it("type: our five, plural and spaced forms", () => {
    expect(parseType("Class")).toBe("class");
    expect(parseType("services")).toBe("service");
    expect(parseType("made at home")).toBe("made");
    expect(parseType("shop")).toBeNull();
  });

  it("category: free text maps to our keys; unknown keeps the text as other", () => {
    expect(mapCategory("class", "Kathak")).toEqual({ category: "dance", category_other: null });
    expect(mapCategory("class", "art_craft")).toEqual({ category: "art_craft", category_other: null });
    expect(mapCategory("class", "Spoken English")).toEqual({ category: "languages", category_other: null });
    expect(mapCategory("food", "Home tiffin")).toEqual({ category: "tiffin", category_other: null });
    expect(mapCategory("service", "Alterations")).toEqual({ category: "tailoring", category_other: null });
    expect(mapCategory("service", "Home tutor maths")).toEqual({ category: "tutoring_1on1", category_other: null });
    expect(mapCategory("made", "Soy candles")).toEqual({ category: "candles", category_other: null });
    expect(mapCategory("class", "Calligraphy")).toEqual({ category: "other", category_other: "Calligraphy" });
    expect(mapCategory("food", "कढ़ी चावल")).toEqual({ category: "other", category_other: "कढ़ी चावल" });
  });

  it("language: en/hi, words, default en", () => {
    expect(parseLanguage("")).toBe("en");
    expect(parseLanguage("HI")).toBe("hi");
    expect(parseLanguage("Hindi")).toBe("hi");
    expect(parseLanguage("हिंदी")).toBe("hi");
    expect(parseLanguage("ta")).toBeNull();
  });

  it("dates: DD-MM-YYYY and friends, real dates only, not future, not before 2020", () => {
    expect(parseSeenOn("20-11-2026", NOW)).toEqual({ ok: true, date: "2026-11-20" });
    expect(parseSeenOn("5/1/2026", NOW)).toEqual({ ok: true, date: "2026-01-05" });
    expect(parseSeenOn("05.01.2026", NOW)).toEqual({ ok: true, date: "2026-01-05" });
    expect(parseSeenOn(new Date(Date.UTC(2026, 10, 20)), NOW)).toEqual({ ok: true, date: "2026-11-20" });
    expect(parseSeenOn(46346, NOW)).toEqual({ ok: true, date: "2026-11-20" }); // Excel serial
    expect(parseSeenOn("1-12-2026", NOW)).toEqual({ ok: true, date: "2026-12-01" }); // one day of slack (IST)
    expect(parseSeenOn("31-02-2026", NOW)).toEqual({ ok: false, reason: "date_invalid" });
    expect(parseSeenOn("2026-11-20", NOW)).toEqual({ ok: false, reason: "date_invalid" });
    expect(parseSeenOn("11/20/2026", NOW)).toEqual({ ok: false, reason: "date_invalid" });
    expect(parseSeenOn("20-12-2026", NOW)).toEqual({ ok: false, reason: "date_future" });
    expect(parseSeenOn("01-01-2019", NOW)).toEqual({ ok: false, reason: "date_old" });
  });
});

describe("parseSheet", () => {
  it("parses a good row into a draft", () => {
    const r = parseSheet([header, row({ ...good, contact_name: "Asha Devi", claim_language: "hi", timings_note: "Mon/Wed 4:30 pm" })], NOW);
    expect(r.file).toBeNull();
    expect(r.failed).toEqual([]);
    expect(r.ok).toEqual([
      {
        row: 2,
        data: {
          business_name: "Kathak with Asha", type: "class", category: "dance", category_other: null, tower: "B2",
          contact_phone: "919811234567", contact_name: "Asha", timings_note: "Mon/Wed 4:30 pm", claim_language: "hi",
          seen_on: "2026-11-20", admin_note: null,
        },
      },
    ]);
  });

  it("keeps Hindi names intact", () => {
    const r = parseSheet([header, row({ ...good, business_name: "गीता की रसोई", type: "food", category: "Tiffin", contact_name: "गीता" })], NOW);
    expect(r.ok[0]?.data.business_name).toBe("गीता की रसोई");
    expect(r.ok[0]?.data.contact_name).toBe("गीता");
  });

  it("refuses extra columns (flat number, fees…) with their names", () => {
    const r = parseSheet([[...header, "flat_no", "Fees"], row(good)], NOW);
    expect(r.file).toEqual({ kind: "extra_columns", columns: ["flat_no", "fees"] });
    expect(r.ok).toEqual([]);
  });

  it("refuses missing required columns and duplicated headers", () => {
    expect(parseSheet([["business_name", "type"], ["A", "class"]], NOW).file).toEqual({ kind: "missing_columns", columns: ["category", "tower", "contact_phone", "seen_on"] });
    expect(parseSheet([[...header, "tower"]], NOW).file).toEqual({ kind: "duplicate_columns", columns: ["tower"] });
  });

  it("accepts headers in any order and case, optional columns left out", () => {
    const r = parseSheet([["Seen On", "Tower", "Contact Phone", "Category", "Type", "Business Name"], ["20-11-2026", "a1", "+91 98112 34567", "Chess", "class", "Chess Club"]], NOW);
    expect(r.file).toBeNull();
    expect(r.ok[0]?.data).toMatchObject({ tower: "A1", category: "chess", claim_language: "en", contact_name: null });
  });

  it("says empty for a header-only or blank file, and caps rows", () => {
    expect(parseSheet([header], NOW).file).toEqual({ kind: "empty" });
    expect(parseSheet([], NOW).file).toEqual({ kind: "empty" });
    const many = Array.from({ length: 1001 }, () => row(good));
    expect(parseSheet([header, ...many], NOW).file).toEqual({ kind: "too_many_rows", max: 1000 });
  });

  it("reports every problem in a bad row with its sheet row number, skips blank rows", () => {
    const r = parseSheet(
      [
        header,
        row(good),
        row({}), // blank: ignored
        row({ business_name: "", type: "shop", category: "x", tower: "B30", contact_phone: "9.81E+09", seen_on: "31-02-2026", claim_language: "ta" }),
      ],
      NOW,
    );
    expect(r.ok.map((o) => o.row)).toEqual([2]);
    expect(r.failed).toEqual([
      { row: 4, field: "business_name", reason: "required" },
      { row: 4, field: "type", reason: "type_invalid" },
      { row: 4, field: "tower", reason: "tower_invalid" },
      { row: 4, field: "contact_phone", reason: "phone_shortened" },
      { row: 4, field: "claim_language", reason: "language_invalid" },
      { row: 4, field: "seen_on", reason: "date_invalid" },
    ]);
    expect(failedRowCount(r)).toBe(1);
  });

  it("refuses meat / fish food rows", () => {
    const r = parseSheet([header, row({ ...good, business_name: "Sunday Chicken Curry", type: "food", category: "tiffin" })], NOW);
    expect(r.failed).toEqual([{ row: 2, field: "business_name", reason: "food_not_allowed" }]);
  });

  it("refuses the same words as the app and the database, by page type", () => {
    const one = (o: object) => parseSheet([header, row({ ...good, ...o })], NOW).failed.map((f) => `${f.field}:${f.reason}`);
    expect(one({ business_name: "Home Tiffin", type: "service", category: "tailoring" })).toEqual(["business_name:food_wrong_page"]);
    expect(one({ business_name: "Baking class", type: "class", category: "Baking" })).toEqual([]);
    expect(one({ business_name: "Art with Asha B2-102", type: "class", category: "art_craft" })).toEqual(["business_name:flat_or_phone"]);
    expect(one({ business_name: "Little ones", type: "service", category: "Daycare" })).toEqual(["category:not_listed"]);
    expect(one({ business_name: "Asha Snacks", type: "food", category: "snacks", timings_note: "Call 98765 43210" })).toEqual(["timings_note:flat_or_phone"]);
  });

  it("too long values fail, not truncate", () => {
    const r = parseSheet([header, row({ ...good, business_name: "x".repeat(61), admin_note: "y".repeat(501) })], NOW);
    expect(r.failed.map((f) => `${f.field}:${f.reason}`)).toEqual(["business_name:too_long", "admin_note:too_long"]);
  });

  it("skips duplicates inside the file (same phone + same name, any case/spaces) and reports the first row", () => {
    const r = parseSheet([header, row(good), row({ ...good, business_name: "  kathak   WITH asha", contact_phone: "+91 98112-34567" }), row({ ...good, business_name: "Kathak Juniors" })], NOW);
    expect(r.ok.map((o) => o.row)).toEqual([2, 4]);
    expect(r.skipped).toEqual([{ row: 3, field: "row", reason: "duplicate_in_file", dupOf: 2 }]);
  });

  it("skips rows the database already has", () => {
    const r = applyExisting(parseSheet([header, row(good), row({ ...good, business_name: "Second" })], NOW), [0]);
    expect(r.ok.map((o) => o.row)).toEqual([3]);
    expect(r.skipped).toEqual([{ row: 2, field: "row", reason: "duplicate_existing" }]);
  });

  it("the SAMPLE file parses cleanly into 3 drafts", () => {
    const r = parseSheet([header, ...SAMPLE_ROWS.map((s) => COLUMNS.map((c) => s[c]))], NOW);
    expect(r.file).toBeNull();
    expect(r.failed).toEqual([]);
    expect(r.ok).toHaveLength(3);
    expect(r.ok.every((o) => o.data.business_name.startsWith("SAMPLE"))).toBe(true);
  });
});

describe("CSV", () => {
  it("parses quotes, commas, newlines, CRLF and a BOM", () => {
    expect(parseCsv('﻿a,b,c\r\n"x, y","say ""hi""","line\nbreak"\r\n')).toEqual([
      ["a", "b", "c"],
      ["x, y", 'say "hi"', "line\nbreak"],
    ]);
    expect(parseCsv("a,b\n1,")).toEqual([["a", "b"], ["1", ""]]);
  });

  it("writes cells Excel can't run as formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(toCsv([["row", "field"], [2, "tower"]])).toBe("﻿row,field\r\ntower".replace("tower", "2,tower") + "\r\n");
  });

  it("round-trips the SAMPLE through CSV", () => {
    const csv = toCsv([[...COLUMNS], ...SAMPLE_ROWS.map((s) => COLUMNS.map((c) => s[c]))]);
    const r = parseSheet(parseCsv(csv), NOW);
    expect(r.ok).toHaveLength(3);
    expect(r.ok[1]?.data.business_name).toBe("SAMPLE गीता की रसोई");
  });
});

describe("apostrophes", () => {
  it("drops Excel's leading apostrophe (text marker) before a phone", () => {
    expect(parsePhone("'+91 98112 34567")).toEqual({ ok: true, phone: "919811234567" });
    expect(parsePhone("'9811234567")).toEqual({ ok: true, phone: "919811234567" });
  });
});
