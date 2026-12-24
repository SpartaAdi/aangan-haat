import { getLocale, getTranslations } from "next-intl/server";
import { MarkBox } from "@/components/aangan/MarkBox";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import type { CatalogJob } from "@/lib/catalog/load";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { card } from "../food/ui";
import { deleteCatalogJob, setCatalogJobPaid, setCatalogJobStatus } from "./actions";

const pill = "pressable inline-flex min-h-11 items-center gap-2 rounded-pill border-[1.5px] px-3 text-body font-semibold";

/** S11b · one logged job / order: who (first name · tower[-flat], hers only), what, when; Done; Paid UPI / cash / other. */
export async function JobRow({ job: j, kind }: { job: CatalogJob; kind: "service" | "made" }) {
  const [t, tf, locale] = await Promise.all([getTranslations("catalog"), getTranslations("food"), getLocale() as Promise<Locale>]);
  const done = j.status === "done";
  return (
    <li className={card} data-testid="job-row" data-status={j.status} data-paid={j.paid_method ? "1" : "0"}>
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 break-words text-body-strong text-ink">
          {j.name} · {j.tower}
          {j.flat ? `-${j.flat}` : ""}
        </span>
        <span className="shrink-0 num-value text-h2 text-ink">{rupees(j.total)}</span>
      </p>
      <p className="mt-1 break-words text-body text-ink-2">{j.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</p>
      <p className="text-small text-ink-2">
        {dayDate(j.on, locale)}
        {j.note ? ` · ${j.note}` : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <form action={setCatalogJobStatus}>
          <input type="hidden" name="job" value={j.id} />
          <input type="hidden" name="status" value={done ? "open" : "done"} />
          <button type="submit" aria-pressed={done} className={cn(pill, done ? "border-success bg-success-tint text-success-ink" : "border-line bg-surface text-ink")} data-testid="job-done">
            <MarkBox on={done} />
            {t("done", { kind })}
          </button>
        </form>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {j.paid_method ? (
          <>
            <span className="rounded-chip bg-success-tint px-2 py-1 text-small font-semibold text-success-ink">{tf("paidVia", { method: tf(`method.${j.paid_method}`) })}</span>
            <form action={setCatalogJobPaid}>
              <input type="hidden" name="job" value={j.id} />
              <input type="hidden" name="method" value="" />
              <button type="submit" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="job-unpaid">
                {tf("undoPaid")}
              </button>
            </form>
          </>
        ) : (
          <>
            <span className="text-small font-semibold text-ink-2">{tf("markPaid")}:</span>
            {(["upi", "cash", "other"] as const).map((m) => (
              <form key={m} action={setCatalogJobPaid}>
                <input type="hidden" name="job" value={j.id} />
                <input type="hidden" name="method" value={m} />
                <button type="submit" className={cn(pill, "border-line bg-surface text-ink")} data-testid={`job-paid-${m}`}>
                  {tf(`method.${m}`)}
                </button>
              </form>
            ))}
          </>
        )}
      </div>
      <form action={deleteCatalogJob} className="mt-1">
        <input type="hidden" name="job" value={j.id} />
        <button type="submit" className="pressable inline-flex min-h-11 items-center text-small font-semibold text-danger underline underline-offset-4" data-testid="job-delete">
          {t("deleteJob", { kind })}
        </button>
      </form>
    </li>
  );
}
