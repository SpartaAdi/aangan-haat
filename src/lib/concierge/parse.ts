/**
 * Noticeboard import: turns sheet rows into draft rows, or says exactly why a row failed.
 * Pure (no I/O) so every rule is unit-tested. The server re-runs it on confirm; the database
 * checks again (constraints + duplicates) inside one transaction.
 */
import { contentProblem, type ContentKind } from "@/lib/host/content";
import { CATEGORIES, type BusinessType } from "@/lib/onboarding/catalog";
import { isTower } from "@/lib/society";
import { COLUMNS, LIMITS, REQUIRED, type Column } from "./template";

export type Cell = string | number | boolean | Date | null | undefined;

export type DraftInput = {
  business_name: string;
  type: BusinessType;
  category: string;
  category_other: string | null;
  tower: string;
  /** 91XXXXXXXXXX */
  contact_phone: string;
  contact_name: string | null;
  timings_note: string | null;
  claim_language: "en" | "hi";
  /** YYYY-MM-DD */
  seen_on: string;
  admin_note: string | null;
};

export type Reason =
  | "required"
  | "too_long"
  | "type_invalid"
  | "tower_invalid"
  | "phone_invalid"
  | "phone_shortened"
  | "language_invalid"
  | "date_invalid"
  | "date_future"
  | "date_old"
  | "food_not_allowed"
  | "food_wrong_page"
  | "flat_or_phone"
  | "not_listed"
  | "duplicate_in_file"
  | "duplicate_existing";

export type RowProblem = { row: number; field: Column | "row"; reason: Reason; dupOf?: number };
export type OkRow = { row: number; data: DraftInput };
export type FileProblem =
  | { kind: "empty" }
  | { kind: "too_many_rows"; max: number }
  | { kind: "extra_columns"; columns: string[] }
  | { kind: "missing_columns"; columns: string[] }
  | { kind: "duplicate_columns"; columns: string[] };

export type ParseResult = {
  file: FileProblem | null;
  ok: OkRow[];
  failed: RowProblem[];
  skipped: RowProblem[];
};

// ---------------------------------------------------------------------------
// Field cleaners (exported for tests)
// ---------------------------------------------------------------------------

const clean = (v: Cell): string => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  return String(v)
    .replace(/[ ​﻿]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    // A leading apostrophe forces text in Excel, and our own CSVs add one before = + - @.
    .replace(/^'(?=[=+\-@0-9])/, "");
};

export function normalizeHeader(h: Cell): string {
  return clean(h).toLowerCase().replace(/[\s-]+/g, "_");
}

const TYPE_ALIASES: Record<string, BusinessType> = {
  class: "class", classes: "class",
  food: "food",
  service: "service", services: "service",
  made: "made", made_at_home: "made", "made-at-home": "made", "made at home": "made",
  event: "event", events: "event",
};
export function parseType(v: Cell): BusinessType | null {
  return TYPE_ALIASES[clean(v).toLowerCase()] ?? null;
}

/** "b 2", "B-2", "tower b2" → "B2"; anything else → null. */
export function parseTower(v: Cell): string | null {
  const s = clean(v).toUpperCase().replace(/^TOWER\s*/, "").replace(/[\s-]/g, "");
  const m = /^([AB])0*([1-9][0-9]?)$/.exec(s);
  if (!m) return null;
  const code = `${m[1]}${m[2]}`;
  return isTower(code) ? code : null;
}

/**
 * 10-digit Indian mobile → "91XXXXXXXXXX". Accepts +91, 91, 0, spaces, dashes, dots, brackets, and
 * Excel's scientific notation when it still holds every digit (9.811234567E+09). A shortened one
 * (9.81E+09) lost digits: refused with its own reason so the admin knows to re-save as Text.
 */
export function parsePhone(v: Cell): { ok: true; phone: string } | { ok: false; reason: "phone_invalid" | "phone_shortened" } {
  let digits: string;
  if (typeof v === "number") {
    if (!Number.isSafeInteger(v)) return { ok: false, reason: "phone_invalid" };
    digits = String(v);
  } else {
    const s = clean(v);
    const sci = /^([0-9])(?:\.([0-9]+))?e\+?([0-9]{1,2})$/i.exec(s.replace(/\s/g, ""));
    if (sci) {
      const [, lead, frac = "", expS] = sci;
      const exp = Number(expS);
      // Every digit must still be there: a 10-digit number needs 9 decimals (9.811234567E+09).
      // 9.81E+09 lost its last 7 digits — refuse rather than guess.
      if (frac.length < exp) return { ok: false, reason: "phone_shortened" };
      if (/[^0]/.test(frac.slice(exp))) return { ok: false, reason: "phone_invalid" };
      digits = (lead + frac).slice(0, exp + 1);
    } else {
      if (/[^0-9+\s\-().]/.test(s)) return { ok: false, reason: "phone_invalid" };
      digits = s.replace(/[^0-9]/g, "");
      if (s.startsWith("+") && !digits.startsWith("91")) return { ok: false, reason: "phone_invalid" };
    }
  }
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9][0-9]{9}$/.test(digits)) return { ok: false, reason: "phone_invalid" };
  return { ok: true, phone: `91${digits}` };
}

export function parseLanguage(v: Cell): "en" | "hi" | null {
  const s = clean(v).toLowerCase();
  if (s === "" || s === "en" || s === "english" || s === "eng") return "en";
  if (s === "hi" || s === "hindi" || s === "हिंदी" || s === "हिन्दी") return "hi";
  return null;
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
function realDate(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
/** Today in India (YYYY-MM-DD). */
export function todayIST(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

/**
 * DD-MM-YYYY (also D/M/YYYY, DD.MM.YYYY), a real Excel date cell, or an Excel serial number.
 * Not in the future (India time, one day of slack), not before 2020.
 */
export function parseSeenOn(v: Cell, now = new Date()): { ok: true; date: string } | { ok: false; reason: "date_invalid" | "date_future" | "date_old" } {
  let date: string | null = null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    // Excel stores a date-only cell as midnight UTC.
    date = iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  } else if (typeof v === "number" && Number.isInteger(v) && v > 40000 && v < 80000) {
    const dt = new Date(Date.UTC(1899, 11, 30) + v * 86400_000);
    date = iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  } else {
    const m = /^([0-9]{1,2})[-/.]([0-9]{1,2})[-/.]([0-9]{4})$/.exec(clean(v));
    if (m) {
      const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (realDate(y, mo, d)) date = iso(y, mo, d);
    }
  }
  if (!date) return { ok: false, reason: "date_invalid" };
  if (date < "2020-01-01") return { ok: false, reason: "date_old" };
  const t = new Date(`${todayIST(now)}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  if (date > t.toISOString().slice(0, 10)) return { ok: false, reason: "date_future" };
  return { ok: true, date };
}

// Free text → one of our category keys for that type; unknown → "other" + the text.
// Checked in order: the first key whose words appear in the text wins.
const SYNONYMS: Record<BusinessType, [string, string[]][]> = {
  class: [
    ["public_speaking", ["public speaking", "speech", "debate", "elocution"]],
    ["yoga_fitness", ["yoga", "fitness", "zumba", "aerobics", "pilates", "workout"]],
    ["dance", ["dance", "kathak", "bharatanatyam", "hip hop", "hiphop", "ballet", "garba", "bollywood"]],
    ["art_craft", ["art", "craft", "drawing", "painting", "sketch", "clay", "pottery"]],
    ["music", ["music", "guitar", "keyboard", "piano", "singing", "vocal", "tabla", "violin", "harmonium"]],
    ["phonics", ["phonics"]],
    ["abacus", ["abacus", "vedic math"]],
    ["chess", ["chess"]],
    ["coding", ["coding", "robotics", "scratch", "programming", "computer"]],
    ["languages", ["language", "french", "spanish", "german", "sanskrit", "english speaking", "spoken english"]],
    ["tuition", ["tuition", "tution", "maths", "math", "science", "homework", "coaching"]],
  ],
  food: [
    ["cakes_bakes", ["cake", "bake", "baking", "bakery", "cookie", "brownie", "cupcake"]],
    ["festive_sweets", ["sweet", "mithai", "laddoo", "ladoo", "barfi"]],
    ["pickles", ["pickle", "achaar", "achar"]],
    ["healthy_meals", ["healthy", "salad", "diet", "millet"]],
    ["snacks", ["snack", "samosa", "namkeen", "chaat"]],
    ["tiffin", ["tiffin", "lunch", "dinner", "dabba", "meal", "thali"]],
  ],
  service: [
    ["tutoring_1on1", ["home tutor", "1:1", "1 on 1", "one on one", "1-on-1", "private tutor"]],
    ["tailoring", ["tailor", "stitch", "alteration", "boutique", "blouse"]],
    ["mehendi", ["mehendi", "mehndi", "henna"]],
    ["beauty", ["beauty", "salon", "makeup", "make-up", "threading", "facial", "parlour", "parlor", "waxing"]],
    ["pet_sitting", ["pet", "dog", "cat sitting"]],
  ],
  made: [
    ["candles", ["candle"]],
    ["jewellery", ["jewel", "jewelry", "earring", "necklace"]],
    ["plants", ["plant", "garden", "succulent"]],
    ["gifts", ["gift", "hamper"]],
    ["crafts_decor", ["decor", "craft", "diya", "rangoli", "macrame"]],
  ],
  event: [
    ["playdate", ["playdate", "play date"]],
    ["workshop", ["workshop"]],
    ["birthday", ["birthday"]],
    ["competition", ["competition", "contest"]],
    ["movie_story", ["movie", "story", "storytelling", "film"]],
  ],
};

export function mapCategory(type: BusinessType, v: Cell): { category: string; category_other: string | null } {
  const text = clean(v);
  const low = text.toLowerCase();
  const key = low.replace(/[\s&-]+/g, "_");
  if ((CATEGORIES[type] as readonly string[]).includes(key)) return { category: key, category_other: null };
  for (const [cat, words] of SYNONYMS[type]) {
    if (words.some((w) => low.includes(w))) return { category: cat, category_other: null };
  }
  return { category: "other", category_other: text };
}

// S-AUDIT 2a: the words a page can't have, by page type: one list for the import, the app and the database.
const CONTENT_REASON: Record<ContentKind, Reason> = {
  flat: "flat_or_phone", phone: "flat_or_phone", food_rules: "food_not_allowed", made_food: "food_wrong_page", class_food: "food_wrong_page", nogo: "not_listed",
};

export const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------------
// The whole sheet
// ---------------------------------------------------------------------------

export function parseSheet(rows: Cell[][], now = new Date()): ParseResult {
  const result: ParseResult = { file: null, ok: [], failed: [], skipped: [] };
  const header = (rows[0] ?? []).map(normalizeHeader);
  // Trailing empty header cells are ignored (Excel often leaves them).
  while (header.length && header[header.length - 1] === "") header.pop();
  if (header.length === 0) return { ...result, file: { kind: "empty" } };

  const known = COLUMNS as readonly string[];
  const extra = header.filter((h) => !known.includes(h));
  if (extra.length) return { ...result, file: { kind: "extra_columns", columns: extra.map((h) => h || "(empty header)") } };
  const dupes = header.filter((h, i) => header.indexOf(h) !== i);
  if (dupes.length) return { ...result, file: { kind: "duplicate_columns", columns: [...new Set(dupes)] } };
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) return { ...result, file: { kind: "missing_columns", columns: missing } };

  const body = rows.slice(1);
  const nonEmpty = body.filter((r) => r.some((c) => clean(c) !== ""));
  if (nonEmpty.length === 0) return { ...result, file: { kind: "empty" } };
  if (nonEmpty.length > LIMITS.rows) return { ...result, file: { kind: "too_many_rows", max: LIMITS.rows } };

  const col = (r: Cell[], c: Column): Cell => {
    const i = header.indexOf(c);
    return i === -1 ? undefined : r[i];
  };
  const seen = new Map<string, number>();

  body.forEach((r, idx) => {
    const row = idx + 2; // sheet row number: header is row 1
    if (!r.some((c) => clean(c) !== "")) return;
    const problems: RowProblem[] = [];
    const fail = (field: Column, reason: Reason) => problems.push({ row, field, reason });

    for (const c of REQUIRED) if (clean(col(r, c)) === "") fail(c, "required");

    const name = clean(col(r, "business_name"));
    if (name.length > LIMITS.business_name) fail("business_name", "too_long");

    const typeRaw = clean(col(r, "type"));
    const type = parseType(typeRaw);
    if (typeRaw && !type) fail("type", "type_invalid");

    const catRaw = clean(col(r, "category"));
    const cat = type && catRaw ? mapCategory(type, catRaw) : null;
    if (cat?.category_other && cat.category_other.length > LIMITS.category_other) fail("category", "too_long");
    const refuse = (field: Column, text: string | null | undefined) => {
      const bad = type ? contentProblem(type, text) : null;
      if (bad) fail(field, CONTENT_REASON[bad.kind]);
    };
    refuse("business_name", name);
    // A food word on a food page maps to one of our categories; the typed word is still looked at.
    refuse("category", type === "food" ? catRaw : cat?.category_other);

    const towerRaw = clean(col(r, "tower"));
    const tower = parseTower(towerRaw);
    if (towerRaw && !tower) fail("tower", "tower_invalid");

    const phoneRaw = col(r, "contact_phone");
    const phone = clean(phoneRaw) ? parsePhone(phoneRaw) : null;
    if (phone && !phone.ok) fail("contact_phone", phone.reason);

    // First name only: the first word.
    const contact = clean(col(r, "contact_name")).split(" ")[0] ?? "";
    if (contact.length > LIMITS.contact_name) fail("contact_name", "too_long");

    const timings = clean(col(r, "timings_note"));
    if (timings.length > LIMITS.timings_note) fail("timings_note", "too_long");
    refuse("timings_note", timings);

    const lang = parseLanguage(col(r, "claim_language"));
    if (!lang) fail("claim_language", "language_invalid");

    const seenRaw = col(r, "seen_on");
    const seenOn = clean(seenRaw) ? parseSeenOn(seenRaw, now) : null;
    if (seenOn && !seenOn.ok) fail("seen_on", seenOn.reason);

    const note = clean(col(r, "admin_note"));
    if (note.length > LIMITS.admin_note) fail("admin_note", "too_long");

    if (problems.length) {
      result.failed.push(...problems);
      return;
    }
    const data: DraftInput = {
      business_name: name,
      type: type!,
      category: cat!.category,
      category_other: cat!.category_other,
      tower: tower!,
      contact_phone: (phone as { ok: true; phone: string }).phone,
      contact_name: contact || null,
      timings_note: timings || null,
      claim_language: lang!,
      seen_on: (seenOn as { ok: true; date: string }).date,
      admin_note: note || null,
    };
    const key = `${data.contact_phone}|${nameKey(data.business_name)}`;
    const first = seen.get(key);
    if (first !== undefined) {
      result.skipped.push({ row, field: "row", reason: "duplicate_in_file", dupOf: first });
      return;
    }
    seen.set(key, row);
    result.ok.push({ row, data });
  });
  return result;
}

/** Mark rows that already exist in the database (positions in `ok`) as skipped. */
export function applyExisting(result: ParseResult, existing: number[]): ParseResult {
  if (!existing.length) return result;
  const set = new Set(existing);
  return {
    ...result,
    ok: result.ok.filter((_, i) => !set.has(i)),
    skipped: [...result.skipped, ...result.ok.filter((_, i) => set.has(i)).map((o) => ({ row: o.row, field: "row" as const, reason: "duplicate_existing" as const }))].sort((a, b) => a.row - b.row),
  };
}

/** Rows that failed (one entry per row), for the counts. */
export function failedRowCount(result: ParseResult): number {
  return new Set(result.failed.map((f) => f.row)).size;
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** RFC 4180: quotes, doubled quotes, commas and newlines inside quotes, CRLF, a UTF-8 BOM. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** One CSV cell, safe to open in Excel (no formula injection). */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number)[][]): string {
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
