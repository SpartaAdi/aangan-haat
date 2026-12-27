"use server";

import { createTranslator } from "next-intl";
import { revalidatePath } from "next/cache";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { loadAdminGate } from "@/lib/admin/session";
import { loadHostBoard } from "@/lib/admin/host-board";
import { adminT as t } from "@/lib/admin/t";
import { readImportFile } from "@/lib/concierge/files";
import { applyExisting, failedRowCount, parseSheet, type DraftInput, type ParseResult, type RowProblem } from "@/lib/concierge/parse";
import { COLUMNS } from "@/lib/concierge/template";
import { loadPageChecks } from "@/lib/admin/page-checks";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * Concierge admin actions (S3b). Each re-checks the gate; every database function re-checks
 * role + aal2 + fresh TOTP and writes audit_log itself.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Fail<P extends string> = { ok: false; problem: P; message: string };
const fail = <P extends string>(problem: P, message: string): Fail<P> => ({ ok: false, problem, message });
const notAdmin = () => fail("not_admin", t("common.notAdmin"));

async function gateOk(): Promise<boolean> {
  return (await loadAdminGate()).gate === "ok";
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

export type PreviewRow = { row: number; name: string; type: string; category: string; tower: string; phone: string };
export type ProblemRow = { row: number; field: string; reason: string };
export type Preview = {
  ok: true;
  fileName: string;
  rows: PreviewRow[];
  failed: ProblemRow[];
  skipped: ProblemRow[];
  failedRows: number;
};

function reasonText(p: RowProblem): string {
  return p.reason === "duplicate_in_file" ? t("import.reason.duplicate_in_file", { row: p.dupOf ?? 0 }) : t(`import.reason.${p.reason}`);
}

async function parseUpload(form: FormData): Promise<{ ok: true; fileName: string; result: ParseResult } | Fail<"file" | "not_admin">> {
  if (!(await gateOk())) return notAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("file", t("import.fileProblem.empty"));
  const read = await readImportFile(file.name, await file.arrayBuffer());
  if (!read.ok) return fail("file", t(`import.fileProblem.${read.problem}`));
  let result = parseSheet(read.rows);
  if (result.file) {
    const f = result.file;
    const msg =
      f.kind === "too_many_rows" ? t("import.fileProblem.too_many_rows", { max: f.max })
      : f.kind === "empty" ? t("import.fileProblem.empty")
      : t(`import.fileProblem.${f.kind}`, { columns: f.columns.join(", ") });
    return fail("file", msg);
  }
  if (result.ok.length) {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("admin_import_duplicates", {
      p_keys: result.ok.map((o) => ({ phone: o.data.contact_phone, name: o.data.business_name })),
    });
    if (error) return error.code === "42501" ? notAdmin() : fail("file", t("common.failed"));
    result = applyExisting(result, (data ?? []) as number[]);
  }
  return { ok: true, fileName: file.name.slice(0, 120), result };
}

export async function adminImportPreview(form: FormData): Promise<Preview | Fail<"file" | "not_admin">> {
  const parsed = await parseUpload(form);
  if (!parsed.ok) return parsed;
  const { result } = parsed;
  const tc = createTranslator({ locale: "en", messages: en, namespace: "hostCategories" });
  return {
    ok: true,
    fileName: parsed.fileName,
    rows: result.ok.map(({ row, data }) => ({
      row,
      name: data.business_name,
      type: t(`common.type.${data.type}`),
      category: data.category === "other" ? t("import.otherCategory", { text: data.category_other ?? "" }) : tc(data.category as "dance"),
      tower: data.tower,
      phone: t("import.phoneEnd", { last4: data.contact_phone.slice(-4) }),
    })),
    failed: result.failed.map((p) => ({ row: p.row, field: p.field, reason: reasonText(p) })),
    skipped: result.skipped.map((p) => ({ row: p.row, field: p.field, reason: reasonText(p) })),
    failedRows: failedRowCount(result),
  };
}

export async function adminImportConfirm(form: FormData, expected: number): Promise<{ ok: true; created: number } | Fail<"file" | "not_admin" | "changed" | "save">> {
  const parsed = await parseUpload(form);
  if (!parsed.ok) return parsed;
  const { result } = parsed;
  if (result.ok.length === 0 || result.ok.length !== expected) return fail("changed", t("import.changed"));
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("admin_import_drafts", {
    p_file_name: parsed.fileName,
    p_rows: result.ok.map((o) => o.data),
    p_failed: failedRowCount(result),
    p_skipped: result.skipped.length,
  });
  if (error) {
    if (error.code === "42501") return notAdmin();
    return fail(error.code === "23505" ? "changed" : "save", error.code === "23505" ? t("import.duplicateSince") : t("import.failedSave"));
  }
  revalidatePath("/admin", "layout");
  const created = ((data ?? []) as { created: number }[])[0]?.created ?? 0;
  return { ok: true, created };
}

// ---------------------------------------------------------------------------
// Drafts: save / delete
// ---------------------------------------------------------------------------

export type DraftFields = {
  business_name: string;
  type: string;
  category: string;
  category_other: string;
  tower: string;
  contact_phone: string;
  contact_name: string;
  timings_note: string;
  claim_language: string;
  /** YYYY-MM-DD from the date input */
  seen_on: string;
  admin_note: string;
};

export type SaveResult = { ok: true; id: string } | (Fail<"fields" | "duplicate" | "gone" | "not_admin" | "failed"> & { fields?: Record<string, string> });

/** Same rules as the import: the form is run through the sheet parser as a one-row sheet. */
function validateDraft(f: DraftFields): { ok: true; data: DraftInput } | { ok: false; fields: Record<string, string> } {
  const iso = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(f.seen_on ?? ""));
  const seen = iso ? `${iso[3]}-${iso[2]}-${iso[1]}` : String(f.seen_on ?? "");
  const category = f.category === "other" ? String(f.category_other ?? "").trim() || "" : String(f.category ?? "");
  const values: Record<string, string> = { ...f, category, seen_on: seen } as Record<string, string>;
  const r = parseSheet([[...COLUMNS], COLUMNS.map((c) => String(values[c] ?? ""))]);
  if (r.ok[0] && r.failed.length === 0) {
    const data = r.ok[0].data;
    // A category picked from our list stays exactly that key.
    if (f.category && f.category !== "other") return { ok: true, data: { ...data, category: f.category, category_other: null } };
    return { ok: true, data };
  }
  const fields: Record<string, string> = {};
  for (const p of r.failed) fields[p.field === "category" && f.category === "other" ? "category_other" : p.field] ??= reasonText(p);
  return { ok: false, fields };
}

export async function adminDraftSave(id: string | null, f: DraftFields): Promise<SaveResult> {
  if (id !== null && !UUID.test(String(id))) return fail("failed", t("common.failed"));
  if (!(await gateOk())) return notAdmin();
  // Editing: an empty mobile box keeps the stored number (never shown in full). A stand-in passes the parser.
  const keepPhone = id !== null && !String(f.contact_phone ?? "").trim();
  const v = validateDraft(keepPhone ? { ...f, contact_phone: "9000000000" } : f);
  if (!v.ok) return { ...fail("fields", t("drafts.fixFields")), fields: v.fields };
  const payload: Partial<DraftInput> = { ...v.data };
  if (keepPhone) delete payload.contact_phone;
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("admin_draft_save", { p_id: id, p: payload });
  if (error) {
    if (error.code === "42501") return notAdmin();
    if (error.code === "23505") return fail("duplicate", t("drafts.duplicate"));
    if (error.code === "P0002") return fail("gone", t("drafts.gone"));
    return fail("failed", t("common.failed"));
  }
  revalidatePath("/admin", "layout");
  return { ok: true, id: String(data) };
}

export async function adminDraftDelete(id: string): Promise<{ ok: true } | Fail<"gone" | "not_admin" | "failed">> {
  if (!UUID.test(String(id))) return fail("failed", t("common.failed"));
  if (!(await gateOk())) return notAdmin();
  const { error } = await (await createSupabaseServer()).rpc("admin_draft_delete", { p_id: id });
  if (error) return error.code === "42501" ? notAdmin() : error.code === "P0002" ? fail("gone", t("drafts.gone")) : fail("failed", t("common.failed"));
  revalidatePath("/admin", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Claim link + WhatsApp (opening a phone is audited inside the database)
// ---------------------------------------------------------------------------

const translator = (locale: string | null) =>
  createTranslator({ locale: locale === "hi" ? "hi" : "en", messages: locale === "hi" ? hi : en, namespace: "concierge" });

function wa(text: string, phone: string | null): string | null {
  try {
    return phone ? whatsappMessaging.whatsappLink(text, phone) : null;
  } catch {
    return null;
  }
}

export type MessageResult = { ok: true; text: string; whatsapp: string | null; until?: string } | Fail<"gone" | "no_phone" | "not_admin" | "failed">;

export async function adminClaimLink(businessId: string): Promise<MessageResult> {
  if (!UUID.test(String(businessId))) return fail("failed", t("common.failed"));
  if (!(await gateOk())) return notAdmin();
  const supabase = await createSupabaseServer();
  const [{ data, error }, list] = await Promise.all([
    supabase.rpc("admin_claim_link_new", { p_business: businessId }),
    supabase.rpc("admin_draft_list"),
  ]);
  if (error) return error.code === "42501" ? notAdmin() : error.code === "P0002" ? fail("gone", t("drafts.gone")) : fail("failed", t("common.failed"));
  const row = ((data ?? []) as { token: string; phone: string; contact_name: string | null; claim_language: string; expires_at: string }[])[0];
  if (!row) return fail("failed", t("common.failed"));
  const name = ((list.data ?? []) as { id: string; name: string }[]).find((d) => d.id === businessId)?.name ?? "";
  const link = `${await appOrigin()}/claim/${row.token}`;
  const tr = translator(row.claim_language);
  const text = row.contact_name ? tr("wa.claim", { name: row.contact_name, business: name, link }) : tr("wa.claimNoName", { business: name, link });
  return { ok: true, text, whatsapp: wa(text, row.phone), until: row.expires_at };
}

/** WhatsApp a requester / complainant / host (S13g1), in their language. The phone opening is audited with its reason. */
export async function adminContact(kind: "help_request" | "grievance" | "host" | "page_ready", id: string): Promise<MessageResult> {
  if (!UUID.test(String(id)) || !["help_request", "grievance", "host", "page_ready"].includes(kind)) return fail("failed", t("common.failed"));
  if (!(await gateOk())) return notAdmin();
  const supabase = await createSupabaseServer();
  // Context for the greeting (no phone in these lists).
  let reason: "reply_request" | "confirm_claim" | "reply_grievance" | "host_help" | "page_ready" = "reply_grievance";
  let build: (tr: ReturnType<typeof translator>, name: string, locale: string) => string;
  if (kind === "help_request") {
    const [open, done] = await Promise.all([supabase.rpc("admin_request_list", { p_open: true }), supabase.rpc("admin_request_list", { p_open: false })]);
    const r = [...((open.data ?? []) as { id: string; kind: string; business_name: string | null }[]), ...((done.data ?? []) as { id: string; kind: string; business_name: string | null }[])].find((x) => x.id === id);
    if (!r) return fail("gone", t("common.failed"));
    reason = r.kind === "claim_confirm" ? "confirm_claim" : "reply_request";
    build = (tr, name, locale) => {
      if (r.kind === "claim_confirm") return tr("wa.claimConfirm", { name, business: r.business_name ?? "" });
      const ts = createTranslator({ locale: locale === "hi" ? "hi" : "en", messages: locale === "hi" ? hi : en, namespace: "support" });
      return tr("wa.request", { name, kind: ts(`kind.${r.kind as "make_page"}`) });
    };
  } else if (kind === "host") {
    const page = (await loadHostBoard(supabase))?.find((x) => x.id === id);
    if (!page) return fail("gone", t("common.failed"));
    reason = "host_help";
    build = (tr, name) => tr("wa.hostHelp", { name, business: page.name });
  } else if (kind === "page_ready") {
    // R4a: only when everything is through, asked again now.
    const page = (await loadPageChecks())?.find((x) => x.id === id && x.state.ready);
    if (!page) return fail("gone", t("common.failed"));
    reason = "page_ready";
    // Today has the "Go live" button; an event page has no Today yet, there it is My page.
    const link = `${await appOrigin()}${page.type === "event" ? "/host" : "/host/today"}`;
    build = (tr, name) => tr("wa.pageReady", { name, page: page.name, link });
  } else {
    const { data } = await supabase.rpc("admin_grievance_list");
    const g = ((data ?? []) as { id: string; ref: number }[]).find((x) => x.id === id);
    if (!g) return fail("gone", t("common.failed"));
    build = (tr, name) => tr("wa.grievance", { name, ref: String(g.ref).padStart(4, "0") });
  }
  const { data, error } = await supabase.rpc("admin_contact_phone", { p_kind: kind === "page_ready" ? "host" : kind, p_id: id, p_reason: reason });
  if (error) return error.code === "42501" ? notAdmin() : fail("failed", t("common.failed"));
  const c = ((data ?? []) as { phone: string; first_name: string | null; locale: string | null }[])[0];
  if (!c?.phone) return fail("no_phone", t("common.noPhone"));
  const text = build(translator(c.locale), c.first_name ?? "", c.locale ?? "en");
  return { ok: true, text, whatsapp: wa(text, c.phone) };
}

// ---------------------------------------------------------------------------
// Inboxes
// ---------------------------------------------------------------------------

export async function adminRequestClose(id: string, outcome: "done" | "approved" | "refused"): Promise<{ ok: true } | Fail<"gone" | "not_admin" | "failed">> {
  if (!UUID.test(String(id)) || !["done", "approved", "refused"].includes(outcome)) return fail("failed", t("common.failed"));
  if (!(await gateOk())) return notAdmin();
  const { error } = await (await createSupabaseServer()).rpc("admin_request_close", { p_id: id, p_outcome: outcome });
  if (error) return error.code === "42501" ? notAdmin() : error.code === "P0002" ? fail("gone", t("drafts.gone")) : fail("failed", t("common.failed"));
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function adminGrievanceUpdate(id: string, status: "acknowledged" | "resolved", reply: string): Promise<{ ok: true } | Fail<"gone" | "not_admin" | "failed">> {
  if (!UUID.test(String(id)) || (status !== "acknowledged" && status !== "resolved")) return fail("failed", t("common.failed"));
  if (!(await gateOk())) return notAdmin();
  const note = String(reply ?? "").trim().slice(0, 1000);
  const { error } = await (await createSupabaseServer()).rpc("admin_grievance_update", { p_id: id, p_status: status, p_reply: note || null });
  if (error) return error.code === "42501" ? notAdmin() : error.code === "P0002" ? fail("gone", t("common.failed")) : fail("failed", t("common.failed"));
  revalidatePath("/admin", "layout");
  return { ok: true };
}
