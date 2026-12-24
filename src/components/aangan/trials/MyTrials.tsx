"use client";

import { CalendarCheck, CalendarClock, CalendarX2, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { dayDate } from "@/lib/attendance/format";
import { pagePath } from "@/lib/host/rules";
import { timeRange } from "@/lib/host/time-range";
import { cancelTrial } from "@/lib/trials/actions";
import type { MyTrial } from "@/lib/trials/rules";
import { cn } from "@/lib/utils";
import { trialAnchor } from "@/lib/week/rules";
import { ContactButton } from "@/app/p/[code]/[[...slug]]/ContactButton";

/**
 * S10 · My activities › Trials, on top: Waiting · Accepted (address + note) · Ended / Declined. Plain words, no blame.
 * The address is in the data only inside the reveal window (the database decides).
 */
export function MyTrials({ trials, locale }: { trials: MyTrial[]; locale: "en" | "hi" }) {
  const t = useTranslations("myTrials");
  return (
    <section aria-labelledby="my-trials" className="space-y-2" data-testid="my-trials">
      <h2 id="my-trials" className="font-display text-h2 text-ink">{t("title")}</h2>
      <ul className="space-y-2">
        {trials.map((x) => (
          <TrialRow key={x.id} x={x} locale={locale} />
        ))}
      </ul>
    </section>
  );
}

function TrialRow({ x, locale }: { x: MyTrial; locale: "en" | "hi" }) {
  const t = useTranslations("myTrials");
  const [state, setState] = useState(x.state);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const host = x.host ?? t("theHost");
  // S13f: the class that day was cancelled. S13g1: also before the host answered; the child can ask for another day.
  const off = x.off === true && state !== "cancelled";
  const line =
    off ? t("off")
    : state === "requested" ? t("waiting", { host })
    : state === "accepted" ? t("accepted", { host })
    : state === "declined" ? t("declined", { host })
    : state === "expired" ? t("expired", { host })
    : state === "cancelled" ? t("cancelled")
    : state === "enrolled" ? t("enrolled")
    : t("ended");
  const good = (state === "accepted" && !off) || state === "enrolled";
  const Icon = good ? CalendarCheck : state === "requested" && !off ? CalendarClock : CalendarX2;
  const canCancel = x.can_cancel && (state === "requested" || state === "accepted");
  return (
    <li id={trialAnchor(x.id)} className="scroll-mt-20 rounded-card bg-surface p-4 shadow-card" data-testid="my-trial" data-state={state}>
      <div className="flex items-start gap-3">
        <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", good ? "bg-success-tint text-success-ink" : state === "requested" || off ? "bg-wait text-warn-ink" : "bg-chip-neutral text-ink-3")}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-body-strong text-ink" data-testid="my-trial-line">{line}</p>
          <p className="break-words text-small text-ink-2">
            {x.batch} · {x.page}
          </p>
          <p className="break-words text-small text-ink-2">
            {dayDate(x.date, locale)} · {timeRange(x.start, x.end)}{x.for_self ? ` · ${t("forYou")}` : x.child && ` · ${t("forChild", { child: x.child })}`}
          </p>
          {x.flat && good && (
            <p className="mt-2 flex items-start gap-1.5 break-words text-body font-semibold text-ink" data-testid="my-trial-address">
              <MapPin className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
              {t("address", { flat: x.flat })}
            </p>
          )}
          {x.note && state === "accepted" && !off && <p className="mt-1 break-words text-body text-ink-2" data-testid="my-trial-note">{t("note", { note: x.note })}</p>}
          {/* S10c: agree details in one tap. The host's number is fetched on tap (as on the class page); the parent's
              phone never goes to the host through the app. */}
          {state === "accepted" && (
            <div className="mt-2" data-testid="my-trial-whatsapp-host">
              <ContactButton code={x.code} label={t("whatsappHost", { host })} quiet />
            </div>
          )}
          {(state === "expired" || (off && x.again)) && (
            <Link href={pagePath(x.code, x.page) + (off ? "?trial=1" : "")} prefetch={false} className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid={off ? "my-trial-again" : "my-trial-whatsapp"}>
              {off ? t("again") : t("whatsappAsk", { host })}
            </Link>
          )}
          {canCancel && !asking && (
            <button type="button" onClick={() => setAsking(true)} className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="my-trial-cancel">
              {t("cancel")}
            </button>
          )}
          {canCancel && asking && (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending}
                aria-busy={pending}
                className="pressable inline-flex min-h-11 items-center rounded-chip bg-danger px-4 text-body font-semibold text-white disabled:opacity-60"
                data-testid="my-trial-cancel-yes"
                onClick={() =>
                  start(async () => {
                    setFailed(false);
                    try {
                      const r = await cancelTrial(x.id);
                      if (r.ok) setState("cancelled");
                      else setFailed(true);
                    } catch {
                      setFailed(true);
                    }
                    setAsking(false);
                  })
                }
              >
                {t("cancelSure")}
              </button>
              <button type="button" onClick={() => setAsking(false)} className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-line bg-surface px-4 text-body font-semibold text-ink">
                {t("keep")}
              </button>
            </div>
          )}
          {failed && <p role="alert" className="mt-1 text-small text-danger">{t("cancelFailed")}</p>}
        </div>
      </div>
    </li>
  );
}
