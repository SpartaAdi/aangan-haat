"use client";

import { Copy, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import { isValidVpa, upiLink } from "@/lib/rules/links";
import { notify } from "@/lib/toast";
import type { SameUpi } from "@/lib/host/upi";
import { saveUpi } from "./actions";

const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";

/**
 * The UPI ID parents pay to (the host's own — money never passes through Aangan). "Test: pay ₹1 to yourself"
 * opens her UPI app with her own ID, so she can see it works before parents use it. "Copy" puts the ID on the
 * clipboard (S7c: iPhone opens whichever app claimed upi://, so she may want to paste it elsewhere).
 * S7c: one card per class page; `label` (the page name) is set only when she has more than one.
 * S13a Part 1: when this page has no UPI ID and another of her own pages has one, a chip "Use the same as {page}"
 * fills the box. It never saves by itself: she still taps Save.
 */
export function UpiCard({ pageId, upi, label, same }: { pageId: string; upi: string | null; label?: string; /** S13a: her other page's UPI ID, offered when this page has none. */ same?: SameUpi | null }) {
  const t = useTranslations("fees");
  const router = useRouter();
  const id = useId();
  const [editing, setEditing] = useState(upi === null);
  const [value, setValue] = useState(upi ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () => {
    const v = value.trim();
    if (v && !isValidVpa(v)) return setProblem(t("upiBad"));
    start(async () => {
      const r = await saveUpi(pageId, v);
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "upiBad" : "failed"));
      void notify(v ? t("upiSaved") : t("upiCleared"));
      setEditing(false);
      router.refresh();
    });
  };

  if (!editing && upi) {
    return (
      <section className="rounded-card bg-surface p-4 shadow-card" aria-label={label ? t("upiFor", { page: label }) : undefined} data-testid="upi-card">
        <p className="text-small text-ink-3">{t("upiPaysTo")}</p>
        <p className="break-all text-body font-semibold text-ink" data-testid="upi-id">{upi}</p>
        <div className="mt-2 flex flex-wrap gap-x-5">
          <a href={upiLink({ vpa: upi, name: t("upiTestName"), amount: 1, note: t("upiTestNote") })} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="upi-test">
            <IndianRupee className="size-4" aria-hidden />
            {t("upiTest")}
          </a>
          <button
            type="button"
            onClick={async () => {
              if (await copyText(upi)) void notify(t("upiCopied"));
            }}
            className="pressable inline-flex min-h-11 min-w-11 items-center justify-center gap-2 text-body font-semibold text-brand underline underline-offset-4"
            data-testid="upi-copy"
          >
            <Copy className="size-4" aria-hidden />
            {t("upiCopy")}
          </button>
          <button type="button" onClick={() => setEditing(true)} className="pressable inline-flex min-h-11 min-w-11 items-center justify-center text-body font-semibold text-brand underline underline-offset-4" data-testid="upi-change">
            {t("upiChange")}
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="space-y-2 rounded-card bg-surface p-4 shadow-card" aria-label={label ? t("upiFor", { page: label }) : undefined} data-testid="upi-card">
      <label htmlFor={id} className="block text-body font-semibold text-ink">{t("upiTitle")}</label>
      <p className="text-small text-ink-2">{t("upiHint")}</p>
      <input
        id={id}
        value={value}
        onChange={(e) => {
          setProblem(null);
          setValue(e.target.value);
        }}
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        placeholder="name@okicici"
        className={input}
        data-testid="upi-input"
      />
      {same && !upi && value.trim() !== same.upi && (
        <button
          type="button"
          onClick={() => {
            setProblem(null);
            setValue(same.upi);
          }}
          className="pressable inline-flex min-h-11 max-w-full items-center rounded-chip border-[1.5px] border-brand/40 bg-surface px-3 text-left text-body font-semibold text-brand"
          data-testid="upi-same"
        >
          <span className="min-w-0 break-words">{t("upiSame", { page: same.page })}</span>
        </button>
      )}
      {problem && <p role="alert" className="text-small text-danger" data-testid="upi-problem">{problem}</p>}
      <Button type="button" onClick={save} disabled={pending} aria-busy={pending} data-testid="upi-save">
        {t("upiSave")}
      </Button>
    </section>
  );
}
