import { withWords } from "@/i18n/words";
import { CheckCircle2, ChevronRight, Circle, LifeBuoy } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { displayRating } from "@/components/aangan/ListingCardView";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPageOnce } from "@/lib/host/load";
import { loadHostTitle, loadHostTrust } from "@/lib/trust/load";
import { SCORES, milestones, type HostTrust } from "@/lib/trust/rules";
import { BackToPage } from "../BackToPage";

export const metadata = { title: "Ratings and milestones" };
export const dynamic = "force-dynamic";

const card = "rounded-card bg-surface p-4 shadow-card";

async function Stars({ r }: { r: NonNullable<HostTrust["ratings"]> }) {
  const [t, tl] = await Promise.all([getTranslations("hostTrust"), getTranslations("listing")]);
  const n = r.n ?? 0;
  return (
    <section className={`${card} space-y-2`} aria-labelledby="stars-h" data-testid="host-stars">
      <h2 id="stars-h" className="font-display text-h2 text-ink">{t("starsTitle")}</h2>
      {r.hidden ? (
        <p className="break-words text-body text-ink">{t("hidden")}</p>
      ) : r.avg === undefined ? (
        <p className="break-words text-body text-ink">{n === 0 ? t("none") : t("few", { n })}</p>
      ) : (
        <>
          <p className="break-words font-display text-h1 text-ink" data-testid="host-average">{tl(r.learners ? "ratingMixed" : "rating", { rating: displayRating(r.avg), count: n })}</p>
          <p className="break-words text-small text-ink-2">{t("publicNote")}</p>
          <div className="space-y-1 border-t border-line pt-3">
            <h3 className="text-body-strong text-ink">{t("privateTitle")}</h3>
            <p className="break-words text-small text-ink-2">{t("privateNote")}</p>
            <ul data-testid="host-scores">
              {SCORES.map((k) => (
                <Score key={k} name={k} avg={r[k]?.avg ?? null} />
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

async function Score({ name, avg }: { name: (typeof SCORES)[number]; avg: number | null }) {
  const [t, tt] = await Promise.all([getTranslations("hostTrust"), getTranslations("trust")]);
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line py-2 first:border-t-0" data-testid={`score-${name}`}>
      <span className="min-w-0 break-words text-body text-ink-2">{tt(name)}</span>
      {avg === null ? <span className="text-small text-ink-3">{t("notYet")}</span> : <span className="text-body-strong text-ink">{t("outOf", { avg: displayRating(avg) })}</span>}
    </li>
  );
}

/**
 * S13e · Ratings and milestones, for the page she is working on (from Your page and More → Grow). Totals only: never a
 * name, date, class or single rating, no alert, no warning, no comparison with anyone. Server-rendered.
 */
async function HostRatingsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/ratings");
  const page = await loadMyPageOnce();
  const title = await loadHostTitle(page);
  if (!page || !title) redirect("/host");
  const [trust, t] = await Promise.all([loadHostTrust(page.id), getTranslations("hostTrust")]);
  if (!trust) redirect("/host");
  const list = milestones(trust.milestones);

  return (
    <>
      <TopBar main title={t(title)} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32" data-testid="host-ratings">
        <p className="break-words text-small text-ink-3">{page.name}</p>

        {trust.ratings && <Stars r={trust.ratings} />}

        {trust.recommends !== null && (
          <section className={`${card} space-y-1`} aria-labelledby="recs-h" data-testid="host-recommends">
            <h2 id="recs-h" className="font-display text-h2 text-ink">{t("recsTitle")}</h2>
            <p className="break-words text-body text-ink">
              {trust.recommends === 0 ? t("recsNone") : trust.recommends < 5 ? t("recsFew", { n: trust.recommends }) : t("recsShown", { n: trust.recommends })}
            </p>
          </section>
        )}

        {list.length > 0 && (
          <section className={`${card} space-y-2`} aria-labelledby="ms-h" data-testid="host-milestones">
            <h2 id="ms-h" className="font-display text-h2 text-ink">{t("milestonesTitle")}</h2>
            <p className="break-words text-small text-ink-2">{t("milestonesNote")}</p>
            <ul>
              {list.map((m) => (
                <li key={m.key} className="flex items-start gap-3 border-t border-line py-3 first:border-t-0" data-testid={`milestone-${m.key}`} data-done={m.done}>
                  {m.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden />}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-body text-ink">{t(`m.${m.key}`)}</span>
                    <span className="block text-small text-ink-2">{m.done ? t("reached", { n: m.n }) : t("progress", { n: m.n, goal: m.goal })}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Link href="/profile/help" prefetch={false} className={`${card} pressable flex min-h-14 items-center gap-3`} data-testid="ratings-ask">
          <LifeBuoy className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{t("ask")}</span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      </main>
    </>
  );
}

export default withWords("app/host/ratings/page", HostRatingsPage);
