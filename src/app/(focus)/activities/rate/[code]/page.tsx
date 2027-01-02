import { withWords } from "@/i18n/words";
import { CheckCircle2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ratingSave, trustRemove } from "@/app/(resident)/trust-actions";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { isPageCode } from "@/lib/host/rules";
import { loadMyRating } from "@/lib/trust/load";
import { SCORES, ratePath } from "@/lib/trust/rules";
import { OverallPick, ScorePick } from "./StarPick";

export const metadata = { title: "Rate a class", robots: { index: false } };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * S13e · Rate a class (server-rendered, plain form, no browser code of its own). Someone who may not rate gets "not
 * found": no reason, no hint, no countdown. No text box. Someone who rated already can always remove it here.
 * It lives in its own route group, outside (resident): that group's loading skeleton needs JavaScript to swap in the
 * real screen, and this form has to work without it. One task, no bottom bar (like the trial and waitlist screens).
 */
async function RatePage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ c?: string; e?: string; done?: string }> }) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  if (!isPageCode(code)) notFound();
  const c = sp.c && UUID.test(sp.c) ? sp.c : null;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?next=${encodeURIComponent(ratePath(code, c))}`);
  const [r, t, tc] = await Promise.all([loadMyRating(code), getTranslations("trust"), getTranslations("common")]);
  if (!r || (r.state !== "ok" && !r.mine)) notFound();
  const back = c ? `/activities/${c}` : "/profile/ratings";
  const host = r.host ?? t("host");
  const problem = sp.e === "overall" ? t("needOverall") : sp.e ? t("failed") : null;
  const saved = sp.done === "1" && !!r.mine;

  return (
    <>
      <TopBar title={r.mine ? t("change") : t("rate")} start={<BackLink href={back} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-32">
        <h1 className="break-words font-display text-h1 text-ink">{t("rateTitle", { page: r.page })}</h1>
        {saved && (
          <section className="space-y-1 rounded-card bg-surface p-4 shadow-card" data-testid="rate-saved">
            <p role="status" className="flex items-start gap-2 text-body-strong text-ink">
              <CheckCircle2 className="tick-in mt-0.5 size-5 shrink-0 text-success" aria-hidden />
              {t("saved")}
            </p>
            <Link href={back} prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="rate-back">
              {c ? t("backToClass") : t("seeMine")}
            </Link>
          </section>
        )}
        {problem && (
          <p role="alert" className="text-body font-semibold text-danger" data-testid="rate-problem">
            {problem}
          </p>
        )}
        {r.state === "ok" ? (
          <form action={ratingSave} className="space-y-6" data-testid="rate-form">
            <input type="hidden" name="code" value={code} />
            {c && <input type="hidden" name="c" value={c} />}
            <OverallPick value={r.mine?.overall ?? null} />
            <section className="space-y-5 rounded-card bg-surface p-4 shadow-card" aria-labelledby="more-h">
              <div className="space-y-1">
                <h2 id="more-h" className="font-display text-h2 text-ink">{t("moreTitle")}</h2>
                <p className="break-words text-small text-ink-2">{t("moreBody")}</p>
              </div>
              {SCORES.map((k) => (
                <ScorePick key={k} name={k} value={r.mine?.[k] ?? null} />
              ))}
            </section>
            <div className="space-y-3">
              <p className="break-words text-body text-ink" data-testid="rate-private">{t("private", { host })}</p>
              <Button type="submit" className="w-full" data-testid="rate-save">
                {t("save")}
              </Button>
            </div>
          </form>
        ) : (
          <p className="break-words text-body text-ink-2" data-testid="rate-cant-change">{t("cantChange")}</p>
        )}
        {r.mine && (
          <form action={trustRemove}>
            <input type="hidden" name="kind" value="rating" />
            <input type="hidden" name="id" value={r.business} />
            <Button type="submit" variant="ghost" className="w-full text-danger" data-testid="rate-remove">
              {t("remove")}
            </Button>
          </form>
        )}
      </main>
    </>
  );
}

export default withWords("app/(focus)/activities/rate/[code]/page", RatePage);
