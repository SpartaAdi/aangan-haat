import { withWords } from "@/i18n/words";
import { CheckCircle2, Clock, FileX2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFlatView } from "@/lib/verification/load";
import { FlatForm } from "./FlatForm";

export const metadata = { title: "Confirm your flat" };

const card = "rounded-card bg-surface p-4 shadow-card";

/**
 * Profile → Confirm your flat (S3a). Status first; the form only when there's something to do.
 * The flat number is shown only here, to its owner.
 */
async function FlatPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/flat");
  const [t, locale, view] = await Promise.all([getTranslations("flat"), getLocale(), loadFlatView(account)]);
  const tc = await getTranslations("common");
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
  const showForm = view.state === "none" || view.state === "rejected" || view.state === "expired";
  // Once confirmed, "Confirm your flat" over a "Flat confirmed" card reads as a to-do (S7b audit).
  const title = view.state === "confirmed" ? t("titleDone") : t("title");

  return (
    <>
      <TopBar main title={title} start={<BackToAccount label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">

        {view.state === "review" && (
          <section className={card} aria-live="polite">
            <p className="flex items-center gap-2 text-body font-semibold text-warn-ink">
              <Clock className="size-5 shrink-0" aria-hidden />
              {t("status.review")}
            </p>
            <p className="mt-1 text-body text-ink-2">{t("reviewBody", { date: date(view.submittedAt) })}</p>
          </section>
        )}

        {view.state === "confirmed" && (
          <section className={card} aria-live="polite">
            <p className="flex items-center gap-2 text-body font-semibold text-success-ink">
              <CheckCircle2 className="size-5 shrink-0" aria-hidden />
              {t("status.confirmed")}
            </p>
            <p className="mt-1 text-body text-ink-2">{t("confirmedBody", { flat: view.flatNo })}</p>
          </section>
        )}

        {(view.state === "rejected" || view.state === "expired") && (
          <section className={card} aria-live="polite">
            <p className="flex items-center gap-2 text-body font-semibold text-danger">
              <FileX2 className="size-5 shrink-0" aria-hidden />
              {view.state === "rejected" ? t("status.rejected") : t("status.expired")}
            </p>
            {view.state === "rejected" ? (
              <>
                <p className="mt-1 text-body text-ink-2">{t("rejectedBody", { reason: t(`reason.${view.reason}`) })}</p>
                {view.note && <p className="mt-1 break-words text-body text-ink">{t("note", { note: view.note })}</p>}
              </>
            ) : (
              <p className="mt-1 text-body text-ink-2">{t("expiredBody")}</p>
            )}
            <p className="mt-1 text-small text-ink-3">{t("deletedLine")}</p>
          </section>
        )}

        {showForm && (
          <>
            {view.state === "none" && <p className="text-body text-ink-2">{t("intro")}</p>}
            {view.state !== "none" && <h2 className="font-display text-h2 text-ink">{t("tryAgain")}</h2>}
            <FlatForm initialTower={account.profile.tower?.code ?? ("tower" in view ? view.tower : null)} />
          </>
        )}

        <p className="text-small text-ink-3">{t("privacy")}</p>
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/flat/page", FlatPage);
