/**
 * The noticeboard import template (S3b). One header row, these columns, in this order.
 * Never add columns for flat number, fees, children or photos: any extra column is refused.
 */
export const COLUMNS = [
  "business_name",
  "type",
  "category",
  "tower",
  "contact_phone",
  "contact_name",
  "timings_note",
  "claim_language",
  "seen_on",
  "admin_note",
] as const;
export type Column = (typeof COLUMNS)[number];

export const REQUIRED: readonly Column[] = ["business_name", "type", "category", "tower", "contact_phone", "seen_on"];

export const LIMITS = {
  business_name: 60,
  category_other: 40,
  contact_name: 30,
  timings_note: 200,
  admin_note: 500,
  rows: 1000,
  fileBytes: 1_000_000,
} as const;

/** What each column means — printed on the "How to fill" sheet of the XLSX template. */
export const COLUMN_RULES: Record<Column, string> = {
  business_name: "Required. As written on the flyer (Hindi is fine). Max 60 characters.",
  type: "Required. One of: class, food, service, made, event.",
  category: "Required. Free text, e.g. Kathak, tiffin, tailoring. Unknown ones are kept as 'other'.",
  tower: "Required. A1–A6 or B1–B24. Never the flat number.",
  contact_phone: "Required. 10-digit Indian mobile. +91, spaces and dashes are fine. Keep this column as Text.",
  contact_name: "Optional. First name only, used to greet her in the claim message.",
  timings_note: "Optional. Timings from the flyer, e.g. Mon/Wed 4:30 pm.",
  claim_language: "Optional. en or hi (default en): the language of the claim message.",
  seen_on: "Required. Date seen on the noticeboard, DD-MM-YYYY.",
  admin_note: "Optional. Admin-only, never shown to the host.",
};

/** The filled example file. Fake people and numbers, clearly labelled SAMPLE. Don't send claim links to them. */
export const SAMPLE_ROWS: Record<Column, string>[] = [
  {
    business_name: "SAMPLE Kathak with Asha",
    type: "class",
    category: "Kathak",
    tower: "B2",
    contact_phone: "+91 90000 00001",
    contact_name: "Asha",
    timings_note: "Mon/Wed 4:30 pm",
    claim_language: "hi",
    seen_on: "20-11-2026",
    admin_note: "SAMPLE row, fake number. Don't send.",
  },
  {
    business_name: "SAMPLE गीता की रसोई",
    type: "food",
    category: "Tiffin",
    tower: "A3",
    contact_phone: "90000-00002",
    contact_name: "गीता",
    timings_note: "Lunch, Mon–Sat",
    claim_language: "hi",
    seen_on: "21-11-2026",
    admin_note: "SAMPLE row, fake number. Don't send.",
  },
  {
    business_name: "SAMPLE Stitch & Fit Tailoring",
    type: "service",
    category: "Alterations",
    tower: "B14",
    contact_phone: "9000000003",
    contact_name: "",
    timings_note: "",
    claim_language: "en",
    seen_on: "22-11-2026",
    admin_note: "SAMPLE row, fake number. Don't send.",
  },
];
