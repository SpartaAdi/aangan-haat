"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { toCsv } from "@/lib/concierge/parse";
import { at } from "../client-t";
import { adminImportConfirm, adminImportPreview, type Preview } from "../concierge-actions";

type Stage = { kind: "pick" } | { kind: "preview"; p: Preview } | { kind: "done"; created: number };

const th = "px-3 py-2 text-left text-micro font-semibold uppercase tracking-micro text-ink-3";
const td = "px-3 py-2 align-top text-small text-ink";
const btn = "pressable inline-flex min-h-11 items-center justify-center rounded-card px-4 text-body font-semibold disabled:opacity-60";

/** Upload → preview (rows OK / failed + why / duplicates skipped) → "Create N drafts" (one transaction). */
export function ImportFlow() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const form = () => {
    const f = new FormData();
    if (file) f.set("file", file);
    return f;
  };

  const check = async () => {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    const r = await adminImportPreview(form()).catch(() => null);
    setBusy(false);
    if (!r) return setProblem(at("common.failed"));
    if (!r.ok) return setProblem(r.message);
    setStage({ kind: "preview", p: r });
  };

  const create = async (expected: number) => {
    setBusy(true);
    setProblem(null);
    const r = await adminImportConfirm(form(), expected).catch(() => null);
    setBusy(false);
    if (!r) return setProblem(at("common.failed"));
    if (!r.ok) return setProblem(r.message);
    setStage({ kind: "done", created: r.created });
  };

  const download = (p: Preview) => {
    const rows = [...p.failed, ...p.skipped].sort((a, b) => a.row - b.row).map((x) => [x.row, x.field, x.reason]);
    const csv = toCsv([[at("import.reportHeader.row"), at("import.reportHeader.field"), at("import.reportHeader.reason")], ...rows]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = at("import.reportName");
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const reset = () => {
    setFile(null);
    setStage({ kind: "pick" });
    setProblem(null);
    if (input.current) input.current.value = "";
  };

  if (stage.kind === "done") {
    return (
      <section className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="import-done">
        <p role="status" className="text-body font-semibold text-success">{at("import.created", { count: stage.created })}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/drafts" className={`${btn} bg-brand text-white`}>{at("import.seeDrafts")}</Link>
          <button type="button" onClick={reset} className={`${btn} border-[1.5px] border-brand bg-surface text-brand`}>{at("import.another")}</button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="space-y-3 rounded-card bg-surface p-4 shadow-card">
        {/* Browser file picker hidden behind a real button: the default "Choose File" is small, can't be
            translated and widened the page at 320 px (S7b audit). Still a native input, so the keyboard works. */}
        <label className="block space-y-2">
          <span className="block text-body font-semibold text-ink">{at("import.file")}</span>
          <input
            ref={input}
            type="file"
            name="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setStage({ kind: "pick" });
              setProblem(null);
            }}
            className="peer sr-only"
          />
          {/* The ring sits on the visible button: the input is its earlier sibling, so peer-focus-visible reaches it. */}
          <span className={`${btn} w-full border-[1.5px] border-brand bg-surface text-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand sm:w-auto`}>{at("import.pick")}</span>
          <span className="block break-words text-small text-ink-2" data-testid="picked-file">{file ? file.name : at("import.noFile")}</span>
        </label>
        <button type="button" onClick={check} disabled={!file || busy} className={`${btn} bg-brand text-white`}>
          {busy && stage.kind === "pick" ? at("import.checking") : at("import.check")}
        </button>
        {problem && <p role="alert" className="text-body text-danger">{problem}</p>}
      </div>

      {stage.kind === "preview" && (
        <div className="space-y-4" data-testid="import-preview">
          <h2 className="font-display text-h2 text-ink">{at("import.previewTitle", { file: stage.p.fileName })}</h2>
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-body font-semibold">
            <span className="text-success" data-testid="ok-count">{at("import.okCount", { count: stage.p.rows.length })}</span>
            <span className={stage.p.failedRows ? "text-danger" : "text-ink-2"} data-testid="failed-count">{at("import.failedCount", { count: stage.p.failedRows })}</span>
            <span className="text-ink-2" data-testid="skipped-count">{at("import.skippedCount", { count: stage.p.skipped.length })}</span>
          </p>

          {stage.p.rows.length > 0 && (
            <div tabIndex={0} role="region" aria-label={at("common.table")} className="overflow-x-auto rounded-card bg-surface shadow-card">
              <table className="stack-table w-full min-w-[760px] border-collapse">
                <thead className="border-b border-line">
                  <tr>
                    {(["row", "name", "type", "category", "tower", "phone"] as const).map((c) => <th key={c} className={th}>{at(`import.col.${c}`)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {stage.p.rows.map((r) => (
                    <tr key={r.row} className="border-b border-line last:border-0" data-testid="ok-row">
                      <td className={td}>{r.row}</td>
                      <td data-label={at("import.col.name")} className={`${td} break-words font-semibold`}>{r.name}</td>
                      <td data-label={at("import.col.type")} className={td}>{r.type}</td>
                      <td data-label={at("import.col.category")} className={`${td} break-words`}>{r.category}</td>
                      <td data-label={at("import.col.tower")} className={td}>{r.tower}</td>
                      <td data-label={at("import.col.phone")} className={`${td} tabular-nums`}>{r.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {stage.p.failed.length + stage.p.skipped.length > 0 && (
            <div className="space-y-2">
              <div tabIndex={0} role="region" aria-label={at("common.table")} className="overflow-x-auto rounded-card border-[1.5px] border-danger/40 bg-surface shadow-card">
                <table className="stack-table w-full min-w-[600px] border-collapse">
                  <thead className="border-b border-line">
                    <tr>
                      {(["row", "field", "reason"] as const).map((c) => <th key={c} className={th}>{at(`import.col.${c}`)}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {[...stage.p.failed, ...stage.p.skipped].sort((a, b) => a.row - b.row).map((r, i) => (
                      <tr key={`${r.row}-${r.field}-${i}`} className="border-b border-line last:border-0" data-testid="problem-row">
                        <td className={td}>{r.row}</td>
                        <td data-label={at("import.col.field")} className={`${td} font-mono`}>{r.field}</td>
                        <td data-label={at("import.col.reason")} className={`${td} break-words ${r.field === "row" ? "text-ink-2" : "text-danger"}`}>{r.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" onClick={() => download(stage.p)} className={`${btn} border-[1.5px] border-brand bg-surface text-brand`} data-testid="failure-report">
                {at("import.report")}
              </button>
            </div>
          )}

          {stage.p.rows.length > 0 ? (
            <button type="button" onClick={() => create(stage.p.rows.length)} disabled={busy} className={`${btn} bg-brand text-white`} data-testid="create-drafts">
              {busy ? at("import.creating") : at("import.create", { count: stage.p.rows.length })}
            </button>
          ) : (
            <p className="text-body text-ink-2">{at("import.nothingToCreate")}</p>
          )}
        </div>
      )}
    </section>
  );
}
