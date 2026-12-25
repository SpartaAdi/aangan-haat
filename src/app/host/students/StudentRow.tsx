"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { Locale } from "@/i18n/config";
import { differsFromBatch } from "@/lib/attendance/rules";
import type { FeeState } from "@/lib/fees/states";
import { daysShort, type AgeBand } from "@/lib/roster/batch-name";
import { feeAfterDiscount } from "@/lib/roster/discount";
import { discountText, shortDate } from "@/lib/roster/format";
import type { RosterRow } from "@/lib/roster/load";
import { showPhone } from "@/lib/roster/phone";
import { formatINR } from "@/lib/rules/format";
import { cn } from "@/lib/utils";

export type RosterBatch = { id: string; name: string; capacity: number; live: number; fee: number; age_band: AgeBand; days: number[] };
export type StudentItem = { row: RosterRow; batch: RosterBatch; fee: FeeState | null };

const tag = "rounded-chip px-2 py-0.5 text-small font-semibold whitespace-nowrap";

/**
 * R2a · one student, on Students and on the batch's own screen. Only what isn't usual is said: a trial, a name or a
 * parent still missing, some days only, a discount, an open fee. A tap opens the student's card.
 */
export function StudentRow({ item: { row: r, batch, fee }, inAll = false, asked = "", locale, onOpen }: { item: StudentItem; /** Everyone in one list: the batch is named. */ inAll?: boolean; /** What is typed in the find box. */ asked?: string; locale: Locale; onOpen: () => void }) {
  const t = useTranslations("roster");
  const ts = useTranslations("students");
  const tw = useTranslations("when");
  const tf = useTranslations("fees");
  const s = r.student;
  const adult = s.age_band === "adults";
  const left = r.status === "left";
  const disc = discountText(r, locale, t("offWord"), (x) => (x === "sibling" || x === "early_joiner" ? t(`reasons.${x}`) : x));
  const words = { days: [1, 2, 3, 4, 5, 6, 7].map((n) => tw(`d${n}` as "d1")), weekdays: tw("weekdays"), weekends: tw("weekends"), everyDay: tw("everyDay") };
  // Found by the parent's name: say whose parent that is.
  const byParent = !!asked && !!s.child_first_name && !s.child_first_name.toLowerCase().includes(asked) && !!s.parent_name;
  const small = [
    left && r.left_on ? t("leftOn", { date: shortDate(r.left_on, locale) }) : null,
    inAll ? batch.name : null,
    byParent ? ts("parentIs", { name: s.parent_name! }) : null,
    // No child's name yet: the parent's number tells two rows apart.
    s.child_first_name ? null : adult ? (s.parent_name ? null : showPhone(s.parent_phone)) : `${ts("noName")} · ${showPhone(s.parent_phone)}`,
    left || s.consent_state === "parent_confirmed" ? null : ts(adult ? "notJoinedAdult" : "notJoined"),
  ].filter(Boolean);
  return (
    <button type="button" onClick={onOpen} className="pressable flex min-h-15 w-full items-center gap-3 py-2.5 text-left" data-testid="student-row">
      <span className="min-w-0 flex-1">
        <span className={cn("block break-words text-body-strong", s.child_first_name || s.parent_name ? "text-ink" : "text-ink-3")}>
          {s.child_first_name ?? s.parent_name ?? t("nameMissing")}
          {r.status === "trial" && <span className={cn(tag, "ml-2 inline-block bg-brand-tint text-brand")}>{t("status.trial")}</span>}
        </span>
        {small.length > 0 && <span className="block break-words text-small text-ink-2">{small.join(" · ")}</span>}
        {!left && differsFromBatch(r.days, batch.days) && (
          <span className="block break-words text-small text-ink-2" data-testid="days-chip">
            {t("daysOnly", { days: daysShort(r.days, words) })}
          </span>
        )}
        {disc && (
          <span className="block break-words text-small text-ink-2" data-testid="fee-line">
            {t("feeLineReason", { fee: formatINR(batch.fee, locale), final: formatINR(feeAfterDiscount(batch.fee, r.discount_pct, r.discount_off), locale), reason: disc })}
          </span>
        )}
        {s.consent_state === "host_only" && s.parent_not_them_at && (
          <span className="block break-words text-small font-semibold text-danger" data-testid="not-them-chip">
            {t("notThem")}
          </span>
        )}
      </span>
      {fee && (
        <span className={cn(tag, "shrink-0", fee === "waived" ? "bg-chip-neutral text-ink-2" : "bg-wait text-warn-ink")} data-testid="row-fee" data-fee={fee}>
          {fee === "due" ? ts("notPaid") : tf(`chip.${fee}`)}
        </span>
      )}
    </button>
  );
}

/** Back from WhatsApp (an invite sent) or from the phone's Back: show the fresh list. */
export function useFreshList() {
  const router = useRouter();
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && router.refresh();
    const shown = (e: PageTransitionEvent) => e.persisted && router.refresh();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", shown);
    };
  }, [router]);
}
