/**
 * Paste-a-list (S5): read one pasted line → an Indian mobile (10 digits, 6–9 first) + an optional parent name.
 * Pure, unit-tested; the database checks the number again (roster_add). Accepts +91, 91, 0-prefix, spaces,
 * dashes, dots and brackets ("+91 98765-43210", "098765 43210", "Neha - 9876543210").
 */
export type LineReason = "no_number" | "too_short" | "too_long" | "not_mobile" | "two_numbers" | "bad_name";
export type ParsedLine =
  | { kind: "blank" }
  | { kind: "ok"; phone: string; name: string | null }
  | { kind: "invalid"; reason: LineReason };

export const NAME_MAX = 60;
export const CHILD_NAME_MAX = 30;

/** A run of digits with the separators people type inside a phone number. */
const RUN = /\+?\d[\d\s\-().]*\d|\d/g;

/** Names that look like a phone number or a flat ("B2-102") are refused — mirrors private.name_ok. */
export function nameOk(name: string, max = NAME_MAX): boolean {
  const s = name.trim();
  return s.length >= 1 && s.length <= max && !/\d{5}/.test(s) && !/\b[ab]\s?\d{1,2}\s?[-/]\s?\d{2,4}\b/i.test(s);
}

/** 10-digit mobile from the digits of one run, or why not. */
export function mobileFrom(raw: string): { ok: true; phone: string } | { ok: false; reason: LineReason } {
  let d = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+") && !d.startsWith("91")) return { ok: false, reason: "not_mobile" };
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 13 && d.startsWith("091")) d = d.slice(3);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length < 10) return { ok: false, reason: "too_short" };
  if (d.length > 10) return { ok: false, reason: "too_long" };
  if (!/^[6-9]/.test(d)) return { ok: false, reason: "not_mobile" };
  return { ok: true, phone: d };
}

export function parseLine(line: string): ParsedLine {
  const text = line.replace(/[‎‏‪-‮⁦-⁩]/g, "").trim();
  if (!text) return { kind: "blank" };
  // A flat number ("B2-102") would merge into the phone's digits — refuse the line instead.
  if (/\b[ab]\s?\d{1,2}\s?[-/]\s?\d{2,4}\b/i.test(text)) return { kind: "invalid", reason: "bad_name" };
  const runs = [...text.matchAll(RUN)].filter((m) => m[0].replace(/\D/g, "").length >= 5);
  if (runs.length === 0) return { kind: "invalid", reason: "no_number" };
  if (runs.length > 1) return { kind: "invalid", reason: "two_numbers" };
  const run = runs[0]!;
  const m = mobileFrom(run[0]);
  if (!m.ok) return { kind: "invalid", reason: m.reason };
  const rest = (text.slice(0, run.index) + " " + text.slice((run.index ?? 0) + run[0].length))
    .replace(/[\s,:;|–—\-.()]+/g, " ")
    .trim();
  if (!rest) return { kind: "ok", phone: m.phone, name: null };
  if (!nameOk(rest)) return { kind: "invalid", reason: "bad_name" };
  return { kind: "ok", phone: m.phone, name: rest };
}

/** "98765 43210" — how a number is shown to the host. */
export function showPhone(phone: string): string {
  return phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
}
