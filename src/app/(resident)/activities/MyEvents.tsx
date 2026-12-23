import { CalendarCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Confirm } from "@/components/aangan/Confirm";
import type { Locale } from "@/i18n/config";
import { cancelAnswer } from "@/lib/events/actions";
import { eventPath, eventWhen, type MyEvent } from "@/lib/events/rules";

/** S13d1 · My activities › "You're going · {event}" + Cancel, until it's over (S13d2: a competition 7 days longer, for its entry and certificate). A cancelled one says so. No browser code. */
export async function MyEvents({ events, locale }: { events: MyEvent[]; locale: Locale }) {
  const [t, tl] = await Promise.all([getTranslations("event"), getTranslations("listing")]);
  return (
    <ul className="space-y-2" data-testid="my-events">
      {events.map((e) => {
        const over = e.state === "over"; // only a competition, only for someone Going with children
        const off = e.state === "cancelled" || e.state === "page_off" ? e.state : null;
        return (
          <li key={e.id} className="rounded-card bg-surface p-4 shadow-card" data-testid="my-event" data-state={e.state}>
            <div className="flex items-start gap-3">
              <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-pill ${off ? "bg-warn/10 text-warn-ink" : "bg-brand-tint text-brand"}`}>
                <CalendarCheck className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`break-words text-small font-semibold ${off ? "text-warn-ink" : over ? "text-ink-2" : "text-success-ink"}`}>{off ? t(`state.${off}`) : over ? t("state.over") : t("youreGoing")}</p>
                <Link href={eventPath(e.id)} prefetch={false} className="pressable inline-flex min-h-11 max-w-full items-center text-body-strong text-ink underline underline-offset-4">
                  <span className="min-w-0 break-words">{e.name}</span>
                </Link>
                <p className="break-words text-small text-ink-2">{eventWhen(e, locale)}</p>
                <p className="break-words text-small text-ink-2">
                  {e.place === "home" ? tl("tower", { code: e.tower ?? "" }) : tl("clubhouse")} · {t("people", { adults: e.adults, children: e.children })}
                </p>
                {over && <p className="break-words text-small text-ink" data-testid="my-event-after">{t("afterComp")}</p>}
                {e.state === "open" && (
                  <Confirm label={t("cantCome")} question={t("cantComeSure")} body={t(e.competition ? "cantComeBodyComp" : "cantComeBody")} yes={t("cantComeYes")} no={t("cantComeNo")} action={cancelAnswer} hidden={{ event: e.id, from: "activities" }} testId="my-event-cancel" />
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
