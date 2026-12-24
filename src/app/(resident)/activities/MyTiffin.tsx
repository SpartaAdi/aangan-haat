import { Soup } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CopyShare } from "@/app/host/food/CopyShare";
import { NoticeFields } from "@/app/host/food/tiffin/NoticeFields";
import { cancelTiffinNotice, sendTiffinNotice } from "@/app/tiffin/actions";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import type { TiffinMine } from "@/lib/food/load";
import { rupees } from "@/lib/food/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

const card = "rounded-card bg-surface p-4 shadow-card";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
type Sent = { sub?: string; kind?: string; from?: string; to?: string; error?: string };

/**
 * S11a Part F · My activities › Your tiffin: the plan from the cook's kitchen, upcoming skips / pauses, and a form to
 * send one. A notice to the cook, never an order. After sending: "Also tell on WhatsApp" with the message pre-filled
 * (Copy + Share, locked rule 3). Only the subscriber's own rows reach here (tiffin_mine; never the flat).
 */
export async function MyTiffin({ tiffins, locale, sent }: { tiffins: TiffinMine[]; locale: Locale; sent: Sent }) {
  const t = await getTranslations("food");
  const today = indiaToday();
  const just = tiffins.find((x) => x.id === sent.sub);
  // The cook's WhatsApp number, only right after a send (one read, same rate limit as the page's own contact button).
  let phone: string | undefined;
  if (just) {
    const { data } = await (await createSupabaseServer()).rpc("page_contact", { p_code: just.code });
    phone = typeof data === "string" ? data : undefined;
  }
  const waText =
    just && sent.from && DAY.test(sent.from)
      ? sent.kind === "pause" && sent.to && DAY.test(sent.to)
        ? t("waPause", { from: dayMonth(sent.from, locale), to: dayMonth(sent.to, locale) })
        : t("waSkip", { date: dayMonth(sent.from, locale) })
      : null;
  return (
    <section id="tiffin" className="space-y-2" aria-labelledby="tiffin-h" data-testid="my-tiffin">
      <h2 id="tiffin-h" className="flex items-center gap-2 font-display text-h2 text-ink">
        <Soup className="size-6 text-ink-2" aria-hidden />
        {t("tiffinMineTitle")}
      </h2>
      {sent.error && (
        <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="tiffin-error">
          {t(`tiffinErr.${sent.error === "dates" ? "dates" : "save"}`)}
        </p>
      )}
      {tiffins.map((x) => (
        <article key={x.id} className={`${card} space-y-3`} data-testid="tiffin-card">
          <p>
            <span className="block break-words text-body-strong text-ink">{t("tiffinMineLine", { plan: x.plan, kitchen: x.kitchen })}</span>
            <span className="block text-small text-ink-2">
              {t("planLine", { meals: x.meals, days: x.days.map((d) => t(`day.${d as 1 | 2 | 3 | 4 | 5 | 6 | 7}`)).join(", "), price: rupees(x.price) })}
            </span>
          </p>
          {just?.id === x.id && waText && (
            <div className="space-y-2 rounded-card bg-brand-tint p-3" data-testid="tiffin-sent">
              <p role="status" className="text-body font-semibold text-ink">
                {t("tiffinSent", { kitchen: x.kitchen })}
              </p>
              <p className="text-small font-semibold text-ink-2">{t("tellWa")}</p>
              <CopyShare text={waText} phone={phone} testId="tiffin-wa" />
            </div>
          )}
          {x.notices.length > 0 && (
            <ul className="divide-y divide-line" data-testid="my-notices">
              {x.notices.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2" data-testid="my-notice" data-kind={n.kind}>
                  <span className="text-body text-ink">
                    {n.kind === "skip" ? t("noticeSkip", { date: dayMonth(n.from, locale) }) : t("noticePause", { from: dayMonth(n.from, locale), to: dayMonth(n.to, locale) })}
                  </span>
                  <form action={cancelTiffinNotice}>
                    <input type="hidden" name="notice" value={n.id} />
                    <button type="submit" className="pressable inline-flex min-h-11 items-center px-1 text-body font-semibold text-brand underline underline-offset-4" data-testid="my-notice-cancel">
                      {t("noticeCancel")}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary className="pressable flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand" data-testid="tiffin-notice-open">
              {t("noticeAdd")}
            </summary>
            <NoticeFields action={sendTiffinNotice} subs={[{ id: x.id, name: x.plan }]} today={today} t={t} submit={t("noticeSend")} />
          </details>
        </article>
      ))}
    </section>
  );
}
