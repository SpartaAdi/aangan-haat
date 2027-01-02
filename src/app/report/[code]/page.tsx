import { withWords } from "@/i18n/words";
import { Flag } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SafeForm } from "@/components/aangan/KeepForm";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadPublicPage } from "@/lib/host/public";
import { isPageCode, pagePath } from "@/lib/host/rules";
import { sendReport } from "./actions";

export const metadata = { title: "Report this page", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const REASONS = ["child_safety", "misleading", "food_safety", "other"] as const;
const DONE = ["sentPaused", "sentChild", "sent", "already"] as const;
const PROBLEMS = ["pick", "limit", "limit_child", "own", "gone", "failed"] as const;

const chip =
  "pressable flex min-h-12 cursor-pointer items-center gap-3 rounded-card border-[1.5px] border-line bg-surface px-3 text-body text-ink has-[:checked]:border-brand has-[:checked]:bg-brand-tint has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";

/**
 * /report/<code> (S12a Part 6): a quiet "Report this page" link at the foot of every public page lands here.
 * Signed in only (Q4), one report per person per page. Child safety pauses the page at once; the rest go to the
 * admin inbox. Works without JavaScript (plain form + server action).
 * S12c: limit_child (2 child-safety reports a day) shows the 112 line and the Grievance Officer link.
 */
async function ReportPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ r?: string; ref?: string }> }) {
  const [{ code }, sp, t, account] = await Promise.all([params, searchParams, getTranslations("report"), accountOrGuest()]);
  const page = isPageCode(code) ? await loadPublicPage(code) : ({ state: "gone" } as const);
  const done = DONE.find((d) => d === sp.r);
  const problem = PROBLEMS.find((p) => p === sp.r) ?? (page.state === "gone" && !done ? "gone" : null);
  const ref = /^\d{1,9}$/.test(sp.ref ?? "") ? sp.ref! : "";
  const name = page.state === "live" ? page.name : "";
  const back = page.state === "live" ? pagePath(page.code, page.name) : "/";

  return (
    <>
      <TopBar main title={t("title")} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-4 pb-12">
        <div aria-hidden className="grid size-14 place-items-center rounded-pill bg-sand text-ink-2">
          <Flag className="size-7" />
        </div>

        {done ? (
          <p role="status" className="rounded-card bg-success-tint p-3 text-body font-semibold text-success-ink" data-testid="report-done" data-r={done}>
            {t(done, { ref })}
          </p>
        ) : problem === "limit_child" ? (
          <div role="alert" className="space-y-2 rounded-card bg-danger-tint p-3" data-testid="report-problem" data-r={problem}>
            <p className="text-body font-semibold text-danger">{t("limit_child")}</p>
            <p className="text-body font-semibold text-ink" data-testid="report-112">{t("limitChild112")}</p>
            <a href="/contact" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="report-grievance">
              {t("limitChildContact")}
            </a>
          </div>
        ) : problem && problem !== "pick" ? (
          <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="report-problem" data-r={problem}>
            {t(problem)}
          </p>
        ) : !account ? (
          <>
            <p className="text-body text-ink-2">{t("signInWhy")}</p>
            <Button asChild className="w-full">
              <Link href={`/signin?next=${encodeURIComponent(`/report/${code}`)}`} data-testid="report-signin">
                {t("signIn")}
              </Link>
            </Button>
          </>
        ) : (
          <SafeForm action={sendReport} failed={t("failed")} className="space-y-4">
            <input type="hidden" name="code" value={code} />
            <p className="text-body text-ink-2">{t("intro", { name })}</p>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-body font-semibold text-ink">{t("reasonLabel")}</legend>
              {problem === "pick" && (
                <p role="alert" className="text-small font-semibold text-danger" data-testid="report-pick">
                  {t("pickReason")}
                </p>
              )}
              {REASONS.map((r) => (
                <label key={r} className={chip} data-testid={`report-reason-${r}`}>
                  <input type="radio" name="reason" value={r} className="size-5 accent-brand" required />
                  <span className="min-w-0 flex-1 break-words">{t(`reason.${r}`)}</span>
                </label>
              ))}
              <p className="text-small text-ink-2">{t("childNote")}</p>
            </fieldset>
            <label className="block space-y-1">
              <span className="block text-body font-semibold text-ink">{t("textLabel")}</span>
              <textarea
                name="note"
                maxLength={300}
                rows={3}
                className="block w-full rounded-chip border-[1.5px] border-field bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand"
                data-testid="report-note"
              />
              <span className="block text-small text-ink-3">{t("textHint")}</span>
            </label>
            <Button type="submit" className="w-full" data-testid="report-send">
              {t("send")}
            </Button>
          </SafeForm>
        )}

        <div className="flex flex-wrap gap-x-4">
          {page.state === "live" && (
            <Link href={back} prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="report-back">
              {t("back")}
            </Link>
          )}
          <a href="/contact" className="inline-flex min-h-11 items-center text-body text-ink-2 underline underline-offset-4">
            {t("complaints")}
          </a>
        </div>
      </main>
    </>
  );
}

export default withWords("app/report/[code]/page", ReportPage);
