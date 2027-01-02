import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { differsFromBatch } from "@/lib/attendance/rules";
import type { FeeState } from "@/lib/fees/states";
import { daysShort } from "@/lib/roster/batch-name";
import { feeAfterDiscount } from "@/lib/roster/discount";
import { discountText, shortDate } from "@/lib/roster/format";
import type { RosterRow } from "@/lib/roster/load";
import { showPhone } from "@/lib/roster/phone";
import { formatINR } from "@/lib/rules/format";
import { cn } from "@/lib/utils";
import type { RosterBatch } from "./StudentRow";

const tag = "rounded-chip px-2 py-0.5 text-small font-semibold whitespace-nowrap";
const line = "block break-words text-small text-ink-2";

/**
 * R2a · what a student's row says. Only what isn't usual: a trial, a name or a parent still missing, some days only, a
 * discount, an open fee. Two lines wait for the list to ask: the batch's name (everyone in one list, `data-all`) and the
 * parent's name (found by it, `data-by-parent`).
 */
export async function StudentFacts({ row: r, batch, fee, locale, now = null, joinSaid = false }: { row: RosterRow; batch: RosterBatch; fee: FeeState | null; locale: Locale; /** Left this batch, and is in this one now. */ now?: string | null; /** F4 (A11): the list says once per batch who hasn't joined, so the row doesn't. */ joinSaid?: boolean }) {
  const [t, ts, tw, tf] = await Promise.all([getTranslations("roster"), getTranslations("students"), getTranslations("when"), getTranslations("fees")]);
  const s = r.student;
  const adult = s.age_band === "adults";
  const left = r.status === "left";
  const disc = discountText(r, locale, t("offWord"), (x) => (x === "sibling" || x === "early_joiner" ? t(`reasons.${x}`) : x));
  const words = { days: [1, 2, 3, 4, 5, 6, 7].map((n) => tw(`d${n}` as "d1")), weekdays: tw("weekdays"), weekends: tw("weekends"), everyDay: tw("everyDay") };
  const small = [
    left && now ? ts("nowIn", { batch: now }) : left && r.left_on ? t("leftOn", { date: shortDate(r.left_on, locale) }) : null,
    // No child's name yet: the parent's number tells two rows apart.
    s.child_first_name ? null : adult ? (s.parent_name ? null : showPhone(s.parent_phone)) : `${ts("noName")} · ${showPhone(s.parent_phone)}`,
    left || joinSaid || s.consent_state === "parent_confirmed" ? null : ts(adult ? "notJoinedAdult" : "notJoined"),
  ].filter(Boolean);
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className={cn("block break-words text-body-strong", s.child_first_name || s.parent_name ? "text-ink" : "text-ink-3")}>
          {s.child_first_name ?? s.parent_name ?? t("nameMissing")}
          {r.status === "trial" && <span className={cn(tag, "ml-2 inline-block bg-brand-tint text-brand")}>{t("status.trial")}</span>}
        </span>
        <span className={cn(line, !small.length && "hidden group-data-all/list:block")}>
          <span className="hidden group-data-all/list:inline">{[batch.name, ...(small.length ? [""] : [])].join(" · ")}</span>
          {small.join(" · ")}
        </span>
        {s.child_first_name && s.parent_name && <span className={cn(line, "hidden group-data-by-parent/row:block")}>{ts("parentIs", { name: s.parent_name })}</span>}
        {!left && differsFromBatch(r.days, batch.days) && (
          <span className={line} data-testid="days-chip">
            {t("daysOnly", { days: daysShort(r.days, words) })}
          </span>
        )}
        {disc && (
          <span className={line} data-testid="fee-line">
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
    </>
  );
}
