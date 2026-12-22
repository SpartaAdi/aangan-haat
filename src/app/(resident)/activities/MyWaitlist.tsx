import { Hourglass } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Confirm } from "@/components/aangan/Confirm";
import type { Locale } from "@/i18n/config";
import { leaveWaitlist } from "@/lib/waitlist/actions";
import type { MyWait } from "@/lib/waitlist/rules";

/** S13c run 2 · My activities › "On the waitlist · {batch}" + Leave. No position, no count. No browser code. */
export async function MyWaitlist({ waits, locale }: { waits: MyWait[]; locale: Locale }) {
  const [t, tc] = await Promise.all([getTranslations("myWaitlist"), getTranslations("consentChild")]);
  const day = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  return (
    <ul className="space-y-2" data-testid="my-waitlist">
      {waits.map((w) => {
        const host = w.host ?? tc("theHost");
        return (
          <li key={w.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="my-wait" data-offered={w.offered ? "1" : "0"}>
            <div className="flex items-start gap-3">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-warn/10 text-warn-ink">
                <Hourglass className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-body-strong text-ink">{t("line", { batch: w.batch })}</p>
                <p className="break-words text-small text-ink-2">
                  {w.for_self ? t("forMe") : t("for", { child: w.child ?? tc("myChild") })} · {w.page}
                </p>
                <p className={`mt-1 break-words text-body ${w.offered ? "font-semibold text-success-ink" : "text-ink-2"}`}>
                  {w.offered ? t("offered", { host, date: day.format(new Date(w.offered)) }) : t("wait", { host })}
                </p>
                <Confirm label={t("leave")} question={t("sure")} body={t("sureBody")} yes={t("yes")} no={t("no")} action={leaveWaitlist} hidden={{ id: w.id }} testId="waitlist-leave" />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
