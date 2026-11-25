"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { chooseLanguage } from "@/app/onboarding/actions";

export function LanguageChoice({ next }: { next: string | null }) {
  const t = useTranslations("language");
  const [pending, start] = useTransition();
  const choose = (locale: "hi" | "en") =>
    start(async () => {
      document.documentElement.lang = locale;
      await chooseLanguage(locale, next);
    });
  return (
    <div className="mt-8 grid gap-3" aria-busy={pending}>
      <button
        type="button"
        lang="hi"
        disabled={pending}
        onClick={() => choose("hi")}
        className="pressable min-h-20 rounded-card bg-brand px-5 font-display text-display text-white shadow-card disabled:opacity-60"
      >
        {t("hindi")}
      </button>
      <button
        type="button"
        lang="en"
        disabled={pending}
        onClick={() => choose("en")}
        className="pressable min-h-20 rounded-card border-[1.5px] border-brand bg-surface px-5 font-display text-display text-brand shadow-card disabled:opacity-60"
      >
        {t("english")}
      </button>
    </div>
  );
}
