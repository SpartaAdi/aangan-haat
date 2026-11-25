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
  const [optimistic, setOptimistic] = useState<Locale | null>(null);
  const active = optimistic ?? current;

  // Keep <html lang> in step so screen readers and fonts switch with the words.
  useEffect(() => {
    document.documentElement.lang = active;
  }, [active]);

  const choose = (next: Locale) => {
    if (next === active) return;
    setOptimistic(next);
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
      setOptimistic(null);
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
          aria-label={o.aria}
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
