"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setLocale } from "@/i18n/actions";

/**
 * First visit from a shared link: instead of the full-screen language choice (which would hide the
 * page from WhatsApp's preview reader and cost a 4G round trip), a slim bar offers both languages.
 * Both labels are shown in their own script, like the language screen.
 */
export function LanguageBar() {
  const t = useTranslations("language");
  const router = useRouter();
  const [gone, setGone] = useState(false);
  const [pending, start] = useTransition();
  if (gone) return null;
  const choose = (l: "hi" | "en") =>
    start(async () => {
      document.documentElement.lang = l;
      await setLocale(l);
      setGone(true);
      router.refresh();
    });
  return (
    <div className="border-b border-line bg-brand-tint" data-testid="language-bar">
      <div className="mx-auto flex max-w-lg flex-wrap items-center gap-2 px-4 py-2">
        <p className="min-w-0 flex-1 text-small text-ink">
          <span lang="hi">{t("titleHi")}</span>
          <span aria-hidden> · </span>
          <span lang="en">{t("titleEn")}</span>
        </p>
        <button type="button" lang="hi" disabled={pending} onClick={() => choose("hi")} className="pressable min-h-11 rounded-chip bg-brand px-4 text-body font-semibold text-white">
          {t("hindi")}
        </button>
        <button type="button" lang="en" disabled={pending} onClick={() => choose("en")} className="pressable min-h-11 rounded-chip border-[1.5px] border-brand bg-surface px-4 text-body font-semibold text-brand">
          {t("english")}
        </button>
      </div>
    </div>
  );
}
