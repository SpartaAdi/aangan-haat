"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/**
 * LangToggle — EN / हिं (DESIGN.md §3). Saved in a cookie; reload keeps it.
 * Updates instantly (optimistic), then the server re-renders every string.
 */
export function LangToggle({ className }: { className?: string }) {
  const t = useTranslations("lang");
  const current = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The tapped language shows until the page has really re-rendered (its locale is no longer the one we
  // left). Clearing it as soon as the save returned flashed the old language (Aditya, 4 Dec: EN → हिं → EN → हिं).
  const [optimistic, setOptimistic] = useState<{ to: Locale; from: string } | null>(null);
  const active = optimistic && current === optimistic.from ? optimistic.to : current;

  // Keep <html lang> in step so screen readers and fonts switch with the words.
  useEffect(() => {
    document.documentElement.lang = active;
  }, [active]);

  const choose = (next: Locale) => {
    if (next === active) return;
    setOptimistic({ to: next, from: current });
    startTransition(async () => {
      try {
        await setLocale(next);
        router.refresh();
      } catch {
        setOptimistic(null); // not saved (offline): show the language the page is really in
      }
    });
  };

  const options: Array<{ value: Locale; label: string; aria: string; lang: string }> = [
    { value: "en", label: t("en"), aria: t("toEnglish"), lang: "en" },
    { value: "hi", label: t("hi"), aria: t("toHindi"), lang: "hi" },
  ];

  return (
    <div
      role="group"
      aria-label={t("groupLabel")}
      aria-busy={pending}
      className={cn("inline-flex rounded-pill border border-line bg-surface p-1 shadow-card", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.lang}
          // Spoken name starts with the visible text (WCAG 2.5.3 label-in-name), then says what it does.
          aria-label={`${o.label} · ${o.aria}`}
          aria-pressed={active === o.value}
          onClick={() => choose(o.value)}
          className={cn(
            "pressable min-h-11 min-w-12 rounded-pill px-3 text-body font-semibold",
            active === o.value ? "bg-brand text-white" : "text-ink-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
