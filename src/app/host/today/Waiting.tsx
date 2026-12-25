import { ChevronRight, ImageOff } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { firstName } from "@/lib/attendance/rules";
import type { FeeRow } from "@/lib/fees/format";
import { inRange, rangeText } from "@/lib/rules/age-range";
import { formatINR } from "@/lib/rules/format";
import { bandText, type HostTrial } from "@/lib/trials/rules";
import { AfterTrials } from "./AfterTrials";

/** "Neha says paid" lines before "3 more" (at most three lines wait on Today, PLAN.md §11). */
const SAID = 2;

/** One thing that waits: what, about whom, and the word for what a tap does. */
function Row({ href, testId, title, action, children }: { href: string; testId: string; title: ReactNode; action: string; children?: ReactNode }) {
  return (
    <Link href={href} prefetch={false} className="pressable flex min-h-14 items-center gap-3 rounded-card bg-wait px-4 py-2.5" data-testid={testId}>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body-strong text-ink">{title}</span>
        {children}
      </span>
      <span className="shrink-0 text-body font-bold text-lead-ink underline underline-offset-4">{action}</span>
    </Link>
  );
}

/**
 * R2a · Waiting for you: right below the three big actions (Aditya, 25 Dec 2026). A trial request, a trial whose class is
 * over, a parent who says they paid, a photo that wasn't accepted. Nothing waits = nothing here.
 */
export async function Waiting({ trials, said, photo, locale }: { trials: HostTrial[]; said: FeeRow[]; photo: string | null; locale: Locale }) {
  const [t, tt] = await Promise.all([getTranslations("queue"), getTranslations("hostTrials")]);
  const asked = trials.filter((r) => r.state === "requested" && !r.off);
  const after = trials.filter((r) => r.state === "accepted" && r.decide);
  const coming = trials.filter((r) => r.state === "accepted" && !r.decide && !r.off);
  const off = trials.filter((r) => r.off);
  const nameOf = (r: HostTrial) => (r.for_self ? tt("self") : (r.child ?? tt("trialChip")));
  const names = (rows: HostTrial[]) => rows.slice(0, 2).map(nameOf).join(", ") + (rows.length > 2 ? ` +${rows.length - 2}` : "");
  const first = asked[0];
  const wait = asked.length > 0 || after.length > 0 || said.length > 0 || photo;
  if (!wait && !coming.length && !off.length) return null;
  return (
    <section className="space-y-2" aria-labelledby={wait ? "waiting-h" : undefined} data-testid="waiting">
      {wait && <h2 id="waiting-h" className="font-display text-h2 text-ink">{t("waiting")}</h2>}
      {first && (
        <Row href="/host/trials" testId="today-trials" title={tt("todayCard", { n: asked.length })} action={t("answer")}>
          <span className="block break-words text-small text-ink-2">
            {[
              first.for_self ? tt("self") : tt("child", { child: first.child ?? "", band: bandText(first.age_band) }),
              `${first.batch}, ${dayDate(first.date, locale)}`,
              asked.length > 1 ? t("more", { n: asked.length - 1 }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {!first.for_self && first.batch_band && !inRange(first.age_band, first.batch_band, first.batch_band_to) && (
            <span className="block break-words text-small font-semibold text-danger">
              {tt("ageVsClass", { child: bandText(first.age_band), range: rangeText(first.batch_band, first.batch_band_to) })}
            </span>
          )}
        </Row>
      )}
      {after.length > 0 && <AfterTrials rows={after} locale={locale} only="after" />}
      {said.slice(0, SAID).map((r) => (
        <Row
          key={r.id}
          href="/host/fees"
          testId="today-said"
          title={r.parent ? t("saysPaid", { name: firstName(r.parent) || r.parent }) : t("parentSaysPaid")}
          action={t("see")}
        >
          <span className="block break-words text-small text-ink-2">{[r.child, formatINR(r.amount, locale)].filter(Boolean).join(" · ")}</span>
        </Row>
      ))}
      {said.length > SAID && (
        <Link href="/host/fees" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="today-said-more">
          {t("more", { n: said.length - SAID })}
        </Link>
      )}
      {photo && (
        <Row href={photo} testId="today-photo" title={<span className="flex items-center gap-2"><ImageOff className="size-5 shrink-0" aria-hidden />{t("photo")}</span>} action={t("see")}>
          <span className="block break-words text-small text-ink-2">{t("photoNote")}</span>
        </Row>
      )}
      {(coming.length > 0 || off.length > 0) && (
        <Link href="/host/trials" prefetch={false} className="pressable flex min-h-11 items-center gap-1 text-body font-semibold text-ink-2" data-testid="today-trials-accepted">
          <span className="min-w-0 break-words">
            {[coming.length ? t("accepted", { names: names(coming) }) : null, off.length ? t("classOff", { names: names(off) }) : null].filter(Boolean).join(" · ")}
          </span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}
    </section>
  );
}
