"use client";

import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** The sheet (and Vaul with it) loads on the first tap, so the button costs every screen almost nothing. */
const LangSheet = dynamic(() => import("./LangSheet").then((m) => m.LangSheet), { ssr: false });

/** A sign, not a word: the same in both languages. */
const BIGGER = "A+";

/**
 * One small button for language and text size, on every screen (redesign R1, PLAN.md §7). It names the other language
 * in its own letters ("हिं A+" on an English screen), so a person who can't read this screen still finds it.
 */
export function LangToggle({ className }: { className?: string }) {
  const t = useTranslations("lang");
  const locale = useLocale();
  const [open, setOpen] = useState<boolean | null>(null);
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
        onClick={() => setOpen(true)}
        className={cn("pressable flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-1 rounded-pill px-2 text-small font-bold text-ink-2", className)}
        data-testid="lang-button"
      >
        <span lang={locale === "hi" ? "en" : "hi"}>{other}</span>
        <span className="text-h2 leading-none">{BIGGER}</span>
      </button>
      {open !== null && <LangSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}
