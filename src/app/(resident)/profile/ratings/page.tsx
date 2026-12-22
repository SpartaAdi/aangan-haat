import { ChevronRight, Star } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { trustRemove } from "@/app/(resident)/trust-actions";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyTrust } from "@/lib/trust/load";
import { hasTrust, ratePath } from "@/lib/trust/rules";

export const metadata = { title: "Your ratings and recommendations" };
export const dynamic = "force-dynamic";

const card = "rounded-card bg-surface p-4 shadow-card";
const link = "pressable inline-flex min-h-11 items-center text-body font-semibold underline underline-offset-4";

/**
 * S13e · Profile → Privacy & data → Your ratings and recommendations: what this person gave (also while a switch is
 * Off, so they can always remove it) and the classes they can rate, including ones they left.
 */
export default async function MyRatingsPage({ searchParams }: { searchParams: Promise<{ done?: string; e?: string }> }) {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/ratings");
  const [mine, t, tc, locale, sp] = await Promise.all([loadMyTrust(), getTranslations("trust"), getTranslations("common"), getLocale(), searchParams]);
  const day = (iso: string) => new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));
  const done = sp.done === "rating" ? t("removed") : sp.done === "rec" ? t("recRemoved") : null;
  const problem = sp.e === "1" || mine === null;

  const remove = (kind: "rating" | "rec", id: string, label: string) => (
    <form action={trustRemove}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button type="submit" aria-label={label} className={`${link} text-danger`} data-testid={`remove-${kind}`}>
        {t("removeShort")}
      </button>
    </form>
  );

  return (
    <>
      <TopBar title={t("mineRatings")} start={<BackToAccount label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-5 px-4 pt-2 pb-32">
        <div className="space-y-1">
          <h1 className="break-words font-display text-h1 text-ink">{t("mineTitle")}</h1>
          <p className="text-body text-ink-2">{t("mineIntro")}</p>
        </div>
        {done && <p role="status" className="text-body font-semibold text-success-ink" data-testid="ratings-done">{done}</p>}
        {problem && <p role="alert" className="text-body font-semibold text-danger">{t("failed")}</p>}

        {mine && !hasTrust(mine) && <EmptyState icon={<Star />} title={t("emptyTitle")} body={t("emptyBody")} cta={{ label: t("emptyCta"), href: "/activities" }} />}

        {mine && mine.ratings.length > 0 && (
          <section className="space-y-2" aria-labelledby="gave-h">
            <h2 id="gave-h" className="font-display text-h2 text-ink">{t("mineRatings")}</h2>
            <ul className="space-y-2" data-testid="my-ratings">
              {mine.ratings.map((r) => (
                <li key={r.business} className={card}>
                  <p className="break-words text-body-strong text-ink">{r.page}</p>
                  <p className="text-small text-ink-2">
                    {t("starN", { n: r.overall })} · {day(r.date)}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-5">
                    {r.can_change && (
                      <Link href={ratePath(r.code)} prefetch={false} aria-label={t("changeRating", { page: r.page })} className={`${link} text-brand`} data-testid="change-rating">
                        {t("changeShort")}
                      </Link>
                    )}
                    {remove("rating", r.business, t("removeRating", { page: r.page }))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine && mine.can_rate.length > 0 && (
          <section className="space-y-2" aria-labelledby="can-h">
            <h2 id="can-h" className="font-display text-h2 text-ink">{t("canRate")}</h2>
            <ul className="space-y-2" data-testid="can-rate">
              {mine.can_rate.map((p) => (
                <li key={p.code}>
                  <Link href={ratePath(p.code)} prefetch={false} className={`${card} pressable flex min-h-14 items-center gap-3`}>
                    <Star className="size-5 shrink-0 text-brand" aria-hidden />
                    <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{p.page}</span>
                    <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine && mine.recommendations.length > 0 && (
          <section className="space-y-2" aria-labelledby="rec-h">
            <h2 id="rec-h" className="font-display text-h2 text-ink">{t("mineRecs")}</h2>
            <ul className="space-y-2" data-testid="my-recommendations">
              {mine.recommendations.map((r) => (
                <li key={r.business} className={card}>
                  <p className="break-words text-body-strong text-ink">{r.page}</p>
                  <p className="text-small text-ink-2">{day(r.date)}</p>
                  {remove("rec", r.business, t("removeRec", { page: r.page }))}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
