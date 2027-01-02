import { withWords } from "@/i18n/words";
import { CalendarClock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { Confirm } from "@/components/aangan/Confirm";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { keepAccount, requestDelete } from "./actions";

export const metadata = { title: "Delete my account" };

const card = "rounded-card bg-surface p-4 shadow-card";

/**
 * S12a · Profile → Privacy & data → Delete my account. What goes, what stays and why, then one confirm. While a
 * deletion is waiting (7 days), the screen shows the date and "Keep my account". No browser code.
 */
async function DeletePage({ searchParams }: { searchParams: Promise<{ e?: string; kept?: string }> }) {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/delete");
  const [t, tc, locale, sp, supabase] = await Promise.all([getTranslations("myData"), getTranslations("common"), getLocale(), searchParams, createSupabaseServer()]);
  const [state, admin] = await Promise.all([supabase.rpc("account_delete_state"), supabase.rpc("has_admin_role")]);
  const due = typeof state.data === "string" ? state.data : null;
  const isHost = account.profile.roles.includes("host");
  const fmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
  // The database sets the date (now + 7 days); this is only the line on the confirm sheet.
  const dateIn7 = fmt.format(new Date(`${addDays(indiaToday(), 7)}T00:00:00Z`));

  return (
    <>
      <TopBar main title={t("deleteTitle")} start={<BackToAccount label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {sp.kept === "1" && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="delete-kept">
            {t("kept")}
          </p>
        )}
        {(sp.e === "1" || sp.e === "keep") && (
          <p role="alert" className="text-body font-semibold text-danger">
            {sp.e === "keep" ? t("keepFailed") : t("deleteFailed")}
          </p>
        )}

        {due ? (
          <section className={`${card} space-y-3 border-[1.5px] border-danger`} data-testid="delete-pending">
            <p className="flex items-start gap-2 text-body font-semibold text-danger">
              <CalendarClock className="mt-0.5 size-5 shrink-0" aria-hidden />
              {t("deletingOn", { date: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date(due)) })}
            </p>
            <form action={keepAccount}>
              <Button type="submit" data-testid="delete-keep">
                {t("keep")}
              </Button>
            </form>
          </section>
        ) : admin.data === true || sp.e === "admin" ? (
          <p className="text-body text-ink-2" data-testid="delete-admin">
            {t("deleteAdmin")}
          </p>
        ) : null}

        <section className={card}>
          <h2 className="text-body-strong text-ink">{t("deleteGoes")}</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-body text-ink-2">
            <li>{t("deleteGoes1")}</li>
            <li>{t("deleteGoes2")}</li>
            <li>{t("deleteGoes3")}</li>
            <li>{t("deleteGoes4")}</li>
            {isHost && <li>{t("deleteGoesHost")}</li>}
          </ul>
          <h2 className="mt-4 text-body-strong text-ink">{t("deleteStays")}</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-body text-ink-2">
            <li>{t("deleteStays1")}</li>
            <li>{t("deleteStays2")}</li>
            <li data-testid="delete-stays-typed">{t("deleteStays3")}</li>
            <li>{t("deleteStays4")}</li>
          </ul>
        </section>

        <p className="text-body text-ink-2">{t("deleteGrace")}</p>
        {isHost && <p className="text-body text-ink-2">{t("deleteGraceHost")}</p>}
        <p className="text-body text-ink-2">{t("deleteSameNumber")}</p>

        <Link href="/profile/data" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="delete-download-first">
          {t("deleteDownloadFirst")}
        </Link>

        {!due && admin.data !== true && (
          <Confirm label={t("deleteButton")} question={t("deleteSure", { date: dateIn7 })} yes={t("deleteYes")} no={t("keep")} action={requestDelete} testId="delete-account" />
        )}
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/delete/page", DeletePage);
