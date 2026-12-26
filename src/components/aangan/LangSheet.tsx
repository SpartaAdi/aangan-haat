"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setTextSize } from "@/app/onboarding/actions";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";
import { BottomSheet } from "./BottomSheet";
import { Segmented } from "./Segmented";

/** Language and text size (PLAN.md §7). Both change at once, behind the sheet; "Done" only closes it. */
export function LangSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("lang");
  const current = useLocale() as Locale;
  const router = useRouter();
  const [pending, start] = useTransition();
  // The tapped language shows until the page has really changed (its locale is no longer the one we left). Clearing it
  // as soon as the save returned flashed the old language (Aditya, 4 Dec: EN → हिं → EN → हिं).
  const [asked, setAsked] = useState<{ to: Locale; from: Locale } | null>(null);
  const lang = asked && current === asked.from ? asked.to : current;
  const [big, setBig] = useState(() => document.documentElement.dataset.text === "large");

  const chooseLang = (to: Locale) => {
    // The language already shown counts as a choice too, once: "हिंदी में देखें" then stops asking.
    if (to === lang && document.cookie.includes(`${LOCALE_COOKIE}=`)) return;
    setAsked({ to, from: current });
    start(async () => {
      try {
        await setLocale(to);
        router.refresh();
      } catch {
        setAsked(null); // not saved (offline): show the language the page is really in
      }
    });
  };
  const chooseSize = (size: "normal" | "large") => {
    const large = size === "large";
    if (large === big) return;
    setBig(large);
    if (large) document.documentElement.dataset.text = "large";
    else delete document.documentElement.dataset.text;
    start(() => setTextSize(size).catch(() => undefined));
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("sheetTitle")}
      footer={
        <Button variant="tint" onClick={() => onOpenChange(false)} data-testid="lang-done">
          {t("done")}
        </Button>
      }
    >
      <div className="space-y-5" data-testid="lang-sheet" aria-busy={pending}>
        <Segmented
          label={t("groupLabel")}
          value={lang}
          onChange={chooseLang}
          options={[
            { value: "en", label: "English", lang: "en" },
            { value: "hi", label: "हिंदी", lang: "hi" },
          ]}
        />
        <Segmented
          label={t("textSize")}
          value={big ? "large" : "normal"}
          onChange={chooseSize}
          options={[
            { value: "normal", label: t("normal") },
            { value: "large", label: <span className="text-h1 leading-none">{t("bigger")}</span> },
          ]}
        />
      </div>
    </BottomSheet>
  );
}
