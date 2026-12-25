import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import type { CatalogJob } from "@/lib/catalog/load";
import { rupees } from "@/lib/food/rules";
import { MarkButton, PaidButtons, RecordRow } from "../food/RecordRow";
import { deleteCatalogJob, setCatalogJobPaid, setCatalogJobStatus } from "./actions";

/** S11b, R2a · one job / order on a line: who (first name, tower[-flat], hers only), what, when; Done is one tap, the line opens the rest. */
export async function JobRow({ job: j, kind, today }: { job: CatalogJob; kind: "service" | "made"; today: string }) {
  const [t, tf, to, locale] = await Promise.all([getTranslations("catalog"), getTranslations("food"), getTranslations("orders"), getLocale() as Promise<Locale>]);
  const done = j.status === "done";
  return (
    <RecordRow
      testId="job-row"
      status={j.status}
      who={j.name}
      where={`${j.tower}${j.flat ? `-${j.flat}` : ""}`}
      what={`${j.lines.map((l) => `${l.qty}\u00a0×\u00a0${l.name}`).join(", ")}${j.note ? ` · ${j.note}` : ""}`}
      when={j.on === today ? t("today") : dayDate(j.on, locale)}
      total={rupees(j.total)}
      paid={{ yes: !!j.paid_method, label: j.paid_method ? tf("paid") : to("notPaid") }}
      openLabel={to("open", { name: j.name })}
      mark={
        <form action={setCatalogJobStatus}>
          <input type="hidden" name="job" value={j.id} />
          <input type="hidden" name="status" value={done ? "open" : "done"} />
          <MarkButton on={done} label={t("done", { kind })} testId="job-done" />
        </form>
      }
    >
      <PaidButtons
        action={setCatalogJobPaid}
        id={j.id}
        name="job"
        method={j.paid_method}
        testId="job"
        words={{
          how: to("howPaid"),
          undo: tf("undoPaid"),
          paid: j.paid_method ? tf("paidVia", { method: tf(`method.${j.paid_method}`) }) : "",
          methods: { upi: tf("method.upi"), cash: tf("method.cash"), other: tf("method.other") },
        }}
      />
      <form action={deleteCatalogJob}>
        <input type="hidden" name="job" value={j.id} />
        <button type="submit" className="pressable inline-flex min-h-11 items-center text-small font-semibold text-danger underline underline-offset-4" data-testid="job-delete">
          {t("deleteJob", { kind })}
        </button>
      </form>
    </RecordRow>
  );
}
