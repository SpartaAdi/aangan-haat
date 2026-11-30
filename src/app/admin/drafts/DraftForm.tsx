"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, BUSINESS_TYPES, type BusinessType } from "@/lib/onboarding/catalog";
import { TOWERS } from "@/lib/society";
import { at } from "../client-t";
import { adminDraftDelete, adminDraftSave, type DraftFields } from "../concierge-actions";

const input = "block min-h-11 w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink focus:border-brand focus:outline-none";
const btn = "pressable inline-flex min-h-11 items-center justify-center rounded-card px-4 text-body font-semibold disabled:opacity-60";

export type DraftFormProps = {
  id: string | null;
  initial: DraftFields;
  /** "…0011" on edit (the full number is never sent to the page). */
  phoneLast4: string | null;
  categoryLabels: Record<string, string>;
};

/** Same fields as the import template (S3b). Batches, menu and photos come later (greyed). */
export function DraftForm({ id, initial, phoneLast4, categoryLabels }: DraftFormProps) {
  const router = useRouter();
  const [f, setF] = useState<DraftFields>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (k: keyof DraftFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF((p) => ({ ...p, [k]: e.target.value, ...(k === "type" ? { category: "", category_other: "" } : {}) }));
    setSaved(false);
  };
  const type = (BUSINESS_TYPES as readonly string[]).includes(f.type) ? (f.type as BusinessType) : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    setErrors({});
    const r = await adminDraftSave(id, f).catch(() => null);
    setBusy(false);
    if (!r) return setProblem(at("common.failed"));
    if (!r.ok) {
      setProblem(r.message);
      if ("fields" in r && r.fields) setErrors(r.fields);
      return;
    }
    setSaved(true);
    if (!id) router.push(`/admin/drafts/${r.id}?new=1`);
    else router.refresh();
  };

  const remove = async () => {
    if (!id) return;
    setBusy(true);
    const r = await adminDraftDelete(id).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(r?.message ?? at("common.failed"));
    router.push("/admin/drafts?deleted=1");
  };

  const field = (k: keyof DraftFields, control: React.ReactNode, hint?: string) => (
    <label className="block space-y-1">
      <span className="block text-small font-semibold text-ink">{at(`drafts.field.${k === "category_other" ? "categoryOther" : k}` as "drafts.field.type")}</span>
      {control}
      {hint && <span className="block text-small text-ink-3">{hint}</span>}
      {errors[k] && <span role="alert" className="block text-small text-danger" data-testid={`error-${k}`}>{errors[k]}</span>}
    </label>
  );

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      <div className="grid gap-4 rounded-card bg-surface p-4 shadow-card md:grid-cols-2">
        {field("business_name", <input name="business_name" className={input} value={f.business_name} onChange={set("business_name")} maxLength={60} required />)}
        {field("type",
          <select name="type" className={input} value={f.type} onChange={set("type")} required>
            <option value="">{at("drafts.pickType")}</option>
            {BUSINESS_TYPES.map((x) => <option key={x} value={x}>{at(`common.type.${x}`)}</option>)}
          </select>,
        )}
        {field("category",
          <select name="category" className={input} value={f.category} onChange={set("category")} disabled={!type} required>
            <option value="">{at("drafts.pickCategory")}</option>
            {type && CATEGORIES[type].map((c) => <option key={c} value={c}>{categoryLabels[c] ?? c}</option>)}
            <option value="other">{at("drafts.other")}</option>
          </select>,
        )}
        {f.category === "other" && field("category_other", <input name="category_other" className={input} value={f.category_other} onChange={set("category_other")} maxLength={40} />)}
        {field("tower",
          <select name="tower" className={input} value={f.tower} onChange={set("tower")} required>
            <option value="">{at("drafts.pickTower")}</option>
            {TOWERS.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>,
        )}
        {field("contact_phone",
          <input name="contact_phone" className={input} value={f.contact_phone} onChange={set("contact_phone")} inputMode="tel" autoComplete="off" placeholder={phoneLast4 ? `…${phoneLast4}` : "98112 34567"} />,
          at("drafts.phoneHint"),
        )}
        {field("contact_name", <input name="contact_name" className={input} value={f.contact_name} onChange={set("contact_name")} maxLength={30} autoComplete="off" />)}
        {field("claim_language",
          <select name="claim_language" className={input} value={f.claim_language} onChange={set("claim_language")}>
            <option value="en">{at("common.lang.en")}</option>
            <option value="hi">{at("common.lang.hi")}</option>
          </select>,
        )}
        {field("timings_note", <input name="timings_note" className={input} value={f.timings_note} onChange={set("timings_note")} maxLength={200} />)}
        {field("seen_on", <input name="seen_on" type="date" className={input} value={f.seen_on} onChange={set("seen_on")} required />)}
        <div className="md:col-span-2">
          {field("admin_note", <textarea name="admin_note" className={`${input} min-h-20 py-2`} value={f.admin_note} onChange={set("admin_note")} maxLength={500} />)}
        </div>
      </div>

      <div className="rounded-card bg-surface p-4 shadow-card" aria-disabled="true">
        <p className="text-micro font-semibold uppercase tracking-micro text-ink-3">{at("drafts.comingLater")}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {(["batches", "menu", "photos"] as const).map((k) => (
            <li key={k} className="rounded-chip bg-chip-neutral px-3 py-2 text-small text-ink-3">{at(`drafts.later.${k}`)}</li>
          ))}
        </ul>
      </div>

      {problem && <p role="alert" className="text-body text-danger">{problem}</p>}
      {saved && id && <p role="status" className="text-body font-semibold text-success">{at("drafts.saved")}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className={`${btn} bg-brand text-white`} data-testid="save-draft">
          {busy ? at("drafts.saving") : at("drafts.save")}
        </button>
        {id && !confirmDelete && (
          <button type="button" onClick={() => setConfirmDelete(true)} className={`${btn} text-danger`}>
            {at("drafts.delete")}
          </button>
        )}
      </div>
      {id && confirmDelete && (
        <div role="alertdialog" aria-label={at("drafts.delete")} className="space-y-3 rounded-card border-[1.5px] border-danger bg-surface p-4">
          <p className="text-body text-ink">{at("drafts.deleteConfirm")}</p>
          <div className="flex gap-3">
            <button type="button" onClick={remove} disabled={busy} className={`${btn} bg-danger text-white`}>{at("drafts.deleteYes")}</button>
            <button type="button" onClick={() => setConfirmDelete(false)} className={`${btn} text-brand`}>{at("drafts.cancel")}</button>
          </div>
        </div>
      )}
    </form>
  );
}
