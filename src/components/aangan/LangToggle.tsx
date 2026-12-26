"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Sheet = typeof import("./LangSheet").LangSheet;

/** A sign, not a word: the same in both languages. */
const BIGGER = "A+";

/**
 * One small button for language and text size, on every screen (redesign R1, PLAN.md §7). It names the other language
 * in its own letters ("हिं A+" on an English screen), so a person who can't read this screen still finds it.
 */
export function LangToggle({ className }: { className?: string }) {
  const t = useTranslations("lang");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  // The sheet (and Vaul with it) loads on the first tap, so the button costs every screen almost nothing.
  const [LangSheet, setSheet] = useState<Sheet | null>(null);
  const show = () => {
    setOpen(true);
    // The sheet's file didn't come: online (a newer version is out) a fresh page brings it, offline the next tap tries again.
    if (!LangSheet) import("./LangSheet").then((m) => setSheet(() => m.LangSheet)).catch(() => (navigator.onLine ? location.reload() : setOpen(false)));
  };
  // Keep <html lang> in step so screen readers and fonts switch with the words.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const other = t("other");
  return (
    <>
      <button
        type="button"
        // Spoken name starts with the visible text (WCAG 2.5.3 label-in-name), then says what it does.
        aria-label={`${other} ${BIGGER} · ${t("sheetTitle")}`}
        aria-haspopup="dialog"
        onClick={show}
        className={cn("pressable flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-1 rounded-pill px-2 text-small font-bold text-ink-2", className)}
        data-testid="lang-button"
      >
        <span lang={locale === "hi" ? "en" : "hi"}>{other}</span>{" "}
        <span className="text-h2 leading-none">{BIGGER}</span>
      </button>
      {LangSheet && <LangSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}
