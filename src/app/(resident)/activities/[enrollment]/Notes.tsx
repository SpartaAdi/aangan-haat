import { getTranslations } from "next-intl/server";
import type { TakeBackWords } from "@/components/aangan/day/notes";
import { TakeBack } from "@/components/aangan/day/TakeBack";
import { WhyPick } from "@/components/aangan/day/WhyPick";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { canCancel, type ClassTimes, type Notice } from "@/lib/attendance/notices";
import { REASONS, type Reason } from "@/lib/attendance/rules";

/** The words of the reason chips, for notes and for days the host marked. */
export async function whyWords() {
  const [t, ta, tc] = await Promise.all([getTranslations("parentClass"), getTranslations("attendance"), getTranslations("common")]);
  return {
    reasons: REASONS.map((k): [Reason, string] => [k, ta(`reasons.${k}`)]),
    saved: t("reasonSaved"),
    cleared: t("reasonCleared"),
    failed: t("failed"),
    slow: { slow: tc("slow"), retry: tc("tryAgain") },
  };
}

/** S6b · What this parent told the host about this child in this class: today and later. Why, "Seen ✓", take it back. */
export async function Notes({ enrollment, notices, host, times, today, now, expected, locale }: { enrollment: string; notices: Notice[]; host: string | null; times: ClassTimes; today: string; now: number; expected: boolean; locale: Locale }) {
  if (!notices.length) return null;
  const [t, why] = await Promise.all([getTranslations("parentClass"), whyWords()]);
  const words: TakeBackWords = { failed: t("failed"), cancelled: t("cancelled"), undo: t("undo"), slow: why.slow };
  const day = (d: string) => dayMonth(d, locale);
  return (
    <ul className="space-y-2" data-testid="my-notices">
      {notices.map((n) => (
        <li key={n.id} className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid="my-notice" data-kind={n.kind}>
          <div>
            <p className="break-words text-body-strong text-ink">
              {n.kind === "late" ? t("kindLate") : n.kind === "absent" ? t("kindAbsent") : n.from === n.to ? t("kindLeaveOne", { date: day(n.from) }) : t("kindLeave", { from: day(n.from), to: day(n.to) })}
            </p>
            <p className="mt-0.5 text-small text-ink-2" data-testid="notice-status">
              {host ? t("sentTo", { host }) : t("sentToNoName")}
              {n.seen && (
                <span className="ml-2 font-semibold text-success-ink" data-testid="notice-seen">
                  {t("seen")}
                </span>
              )}
            </p>
          </div>
          {n.kind !== "late" && (
            <div className="space-y-1.5">
              <p className="text-small font-semibold text-ink-2">{t("reasonLabel")}</p>
              <WhyPick key={n.reason ?? ""} on={{ enrollment, note: n }} value={n.reason} words={why} label={t("reasonLabel")} testId="notice-reason" />
            </div>
          )}
          {canCancel(n, times, today, now, expected) && (
            <TakeBack
              enrollment={enrollment}
              note={n}
              today={today}
              words={words}
              text={n.kind === "leave" ? t("cancelLeave") : t("cancel")}
              className="pressable min-h-11 text-left text-body font-semibold text-danger underline underline-offset-4 disabled:opacity-60"
              testId="notice-cancel"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
