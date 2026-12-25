"use client";

import { Copy, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import type { SameUpi } from "@/lib/host/upi";
import { isValidVpa, upiLink } from "@/lib/rules/links";
import { notify } from "@/lib/toast";
import { saveUpi } from "./actions";

const quiet = "pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4";

/**
 * The UPI ID people pay to, one for each page (the host's own: money never passes through Aangan). "Test: pay ₹1 to
 * yourself" opens her UPI app with her own ID, so she sees that it works before parents use it. "Use the same as {page}"
 * only fills the box (S13a); she still saves. An empty box saved = the ID is removed.
 */
export function UpiSheet({ pageId, page, upi, same, onClose }: { pageId: string; /** Its name, when she has more than one. */ page?: string; upi: string | null; same: SameUpi | null; onClose: () => void }) {
  const t = useTranslations("fees");
  const tp = useTranslations("pay");
  const [value, setValue] = useState(upi ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (v && !isValidVpa(v)) return setProblem(t("upiBad"));
    start(async () => {
      const r = await saveUpi(pageId, v).catch(() => ({ ok: false, problem: undefined }));
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "upiBad" : "failed"));
      void notify(v ? t("upiSaved") : t("upiCleared"));
      onClose();
    });
  };

  return (
    <BottomSheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={page ? t("upiFor", { page }) : t("upiTitle")}
      description={tp("upiHint")}
      footer={
        <div className="pb-3">
          <Button type="submit" form="upi-form" disabled={pending || value.trim() === (upi ?? "")} aria-busy={pending} data-testid="upi-save">
            {t("upiSave")}
          </Button>
        </div>
      }
    >
      <form id="upi-form" onSubmit={save} className="space-y-2" data-testid="upi-sheet" noValidate>
        <input
          value={value}
          onChange={(e) => {
            setProblem(null);
            setValue(e.target.value);
          }}
          aria-label={page ? t("upiFor", { page }) : t("upiTitle")}
          aria-invalid={problem !== null}
          inputMode="email"
          enterKeyHint="done"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          placeholder="name@okicici"
          className="min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand"
          data-testid="upi-input"
        />
        {problem && <p role="alert" className="text-small text-danger" data-testid="upi-problem">{problem}</p>}
        {same && !upi && value.trim() !== same.upi && (
          <button
            type="button"
            onClick={() => {
              setProblem(null);
              setValue(same.upi);
            }}
            className="pressable inline-flex min-h-11 max-w-full items-center rounded-card border-[1.5px] border-line bg-surface px-3 text-left text-body font-semibold text-ink"
            data-testid="upi-same"
          >
            <span className="min-w-0 break-words">{t("upiSame", { page: same.page })}</span>
          </button>
        )}
        {/* Only what is saved can be tested or copied: that is the ID people pay to. */}
        {upi && value.trim() === upi && (
          <div className="flex flex-wrap gap-x-6">
            <a href={upiLink({ vpa: upi, name: t("upiTestName"), amount: 1, note: t("upiTestNote") })} className={quiet} data-testid="upi-test">
              <IndianRupee className="size-4" aria-hidden />
              {t("upiTest")}
            </a>
            <button type="button" onClick={async () => void ((await copyText(upi)) && notify(t("upiCopied")))} className={quiet} data-testid="upi-copy">
              <Copy className="size-4" aria-hidden />
              {t("upiCopy")}
            </button>
          </div>
        )}
      </form>
    </BottomSheet>
  );
}
