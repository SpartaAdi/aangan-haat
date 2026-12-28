"use client";

import { ChevronRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import { BUSINESS_TYPES, TYPE_TO_CARD_CATEGORY, type BusinessType } from "@/lib/onboarding/catalog";
import { cn } from "@/lib/utils";

/**
 * R4a · screen 1: four choices, one tap goes on. Plain links that carry the choice, so a tap counts before the page's
 * code has loaded. "Event" stands here only while Events is on, or for a draft that is one already.
 */
export function Kind({ chosen, events, fresh, onPick }: { chosen: BusinessType | null; events: boolean; fresh: boolean; onPick: (t: BusinessType) => void }) {
  const t = useTranslations("host");
  return (
    <>
      <ul className="space-y-2">
        {BUSINESS_TYPES.filter((k) => k !== "event" || events || chosen === "event").map((k) => {
          const c = categoryClasses[TYPE_TO_CARD_CATEGORY[k]];
          return (
            <li key={k}>
              <Link
                href={`/onboarding/host?s=2&kind=${k}${fresh ? "&new=1" : ""}`}
                prefetch={false}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  onPick(k);
                }}
                aria-current={chosen === k || undefined}
                data-testid={`kind-${k}`}
                className={cn("pressable flex min-h-16 items-center gap-3 rounded-card border-[1.5px] px-3 py-2", chosen === k ? "border-brand bg-brand-tint" : "border-line bg-surface")}
              >
                <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-chip", c.tint, c.ink)}>
                  <CategoryIcon category={TYPE_TO_CARD_CATEGORY[k]} className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-body font-semibold leading-snug text-ink">{t(`type.${k}.title`)}</span>
                  <span className="block break-words text-small leading-snug text-ink-3">{t(`type.${k}.example`)}</span>
                </span>
                {chosen === k ? <Check className="size-5 shrink-0 text-brand" aria-hidden /> : <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ul>
      <Example />
    </>
  );
}

/** What it will become: a finished page, drawn small. Labels stand where a host's own things will be; no host, no number. */
function Example() {
  const t = useTranslations("setup.example");
  return (
    <figure className="mt-5" data-testid="example-page">
      <figcaption className="mb-2 flex items-center gap-2 text-small text-ink-2">
        <span className="rounded-pill bg-wait px-2.5 py-0.5 font-semibold text-warn-ink">{t("tag")}</span>
        {t("line")}
      </figcaption>
      <div className="mx-auto max-w-72 overflow-hidden rounded-card bg-surface shadow-card">
        <div className="relative grid h-18 place-items-center bg-cat-learn-tint">
          <svg viewBox="0 0 288 72" className="absolute inset-0 size-full text-cat-learn-ink" aria-hidden preserveAspectRatio="xMidYMax slice">
            <rect x="0" y="54" width="288" height="18" fill="currentColor" opacity="0.1" />
            <path d="M24 54V20h40v34M44 20v34M24 36h40" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.35" />
            <path d="M236 54c0-9 4-13 4-20m0 20c0-7 9-9 9-17m-9 17c0-6-10-7-10-15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
            <path d="M232 54h16l-2 10h-12z" fill="currentColor" opacity="0.35" />
          </svg>
          <span className="relative rounded-pill bg-surface px-3 py-0.5 text-small font-semibold text-cat-learn-ink">{t("photos")}</span>
        </div>
        <div className="space-y-2 p-3">
          <p className="flex flex-wrap gap-1.5 text-small font-semibold text-ink-2">
            <span className="rounded-pill bg-sand px-2.5 py-0.5">{t("when")}</span>
            <span className="rounded-pill bg-sand px-2.5 py-0.5">{t("price")}</span>
          </p>
          <p className="rounded-chip bg-brand-tint px-3 py-2 text-center text-small font-bold text-brand">{t("book")}</p>
        </div>
      </div>
    </figure>
  );
}
