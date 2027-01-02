import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { TopBar } from "@/components/aangan/TopBar";
import { Confirm } from "@/components/aangan/Confirm";
import Link from "next/link";
import { accountOrGuest } from "@/lib/auth/guard";
import { takeBackEntry } from "@/lib/events/actions";
import { certificatePath } from "@/lib/events/rules";
import { LEGAL_PATH } from "@/lib/legal/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { progressStop } from "@/app/(resident)/progress-actions";
import { takeBackAlerts, takeBackChild } from "./actions";

export const metadata = { title: "What you agreed to" };

type Row = { purpose: string; granted: boolean; version: string; at: string };
type Child = { kind: "student" | "trial" | "waitlist"; id: string; child: string | null; page: string; granted: boolean | null; version: string | null; at: string | null };
/** S13b: the yes for levels and badges, per child and class. */
type Progress = { id: string; child: string | null; adult: boolean; class: string; page: string; version: string; at: string };
/** S13d2: the yes for a child in a competition, one per child and event. Listed whatever the switches say. */
type Competition = { id: string; child: string; event: string; date: string; page: string; version: string; at: string; certificate: boolean };

const REQUIRED = new Set(["adult_declaration", "terms_privacy"]);
const card = "rounded-card bg-surface px-4 py-1 shadow-card";

/**
 * S12a · Profile → Privacy & data → What you agreed to. Every choice with its date and wording version; each optional
 * one and each child's details can be taken back with one tap + one confirm (no browser code: <details> + form).
 */
async function ConsentsPage({ searchParams }: { searchParams: Promise<{ done?: string; e?: string }> }) {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/consents");
  const [t, tp, te, tc, tl, locale, sp, supabase] = await Promise.all([getTranslations("myData"), getTranslations("myProgress"), getTranslations("event.entry"), getTranslations("common"), getTranslations("legalDoc"), getLocale(), searchParams, createSupabaseServer()]);
  // Purposes come from the database; an unknown one shows its raw name rather than a missing-key error.
  const purposeLabel = (p: string) => {
    const key = `purpose.${p}` as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : p;
  };
  const { data } = await supabase.rpc("my_consents");
  const mine = (data ?? { account: [], children: [] }) as { account: Row[]; children: Child[]; progress?: Progress[]; competitions?: Competition[]; host_agreement?: { version: string; at: string } | null };
  const progress = mine.progress ?? [];
  const competitions = mine.competitions ?? [];
  const fmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const when = (iso: string) => fmt.format(new Date(iso));

  return (
    <>
      <TopBar main title={t("agreedTitle")} start={<BackToAccount label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <p className="text-body text-ink-2">{t("agreedIntro")}</p>
        {(sp.done === "1" || sp.done === "progress" || sp.done === "entry") && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="consent-done">
            {sp.done === "1" ? t("takenBack") : sp.done === "entry" ? te("removed") : t("progressStopped")}
          </p>
        )}
        {sp.e === "1" && (
          <p role="alert" className="text-body font-semibold text-danger">
            {t("takeBackFailed")}
          </p>
        )}

        <section className={card}>
          <ul className="divide-y divide-line">
            {mine.account.map((r) => (
              <li key={r.purpose} className="space-y-1 py-3" data-testid={`consent-${r.purpose}`}>
                <p className="text-body font-semibold text-ink">{purposeLabel(r.purpose)}</p>
                <p className="text-small text-ink-2">{r.granted ? t("stateYes", { date: when(r.at), version: r.version }) : t("stateNo", { date: when(r.at) })}</p>
                {REQUIRED.has(r.purpose) ? (
                  <p className="text-small text-ink-3">{t("requiredNote")}</p>
                ) : (
                  r.granted &&
                  r.purpose === "alerts" && (
                    <Confirm label={t("takeBack")} question={t("alertsSure")} yes={t("alertsYes")} no={t("cancel")} action={takeBackAlerts} testId="take-back-alerts" />
                  )
                )}
              </li>
            ))}
            {mine.host_agreement && (
              <li className="space-y-1 py-3" data-testid="consent-host-agreement">
                <a href={LEGAL_PATH.host} className="pressable flex min-h-11 w-fit items-center text-body font-semibold text-brand underline underline-offset-4">
                  {tl("host.title")}
                </a>
                <p className="text-small text-ink-2">{t("stateYes", { date: when(mine.host_agreement.at), version: mine.host_agreement.version })}</p>
                <p className="text-small text-ink-3">{t("hostAgreementNote")}</p>
              </li>
            )}
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-h2 text-ink">{t("childrenTitle")}</h2>
          {mine.children.length === 0 ? (
            <p className="text-body text-ink-2" data-testid="consent-no-children">
              {t("childrenNone")}
            </p>
          ) : (
            <ul className={`${card} divide-y divide-line`}>
              {mine.children.map((c) => {
                const child = c.child ?? "—";
                return (
                  <li key={c.id} className="space-y-1 py-3" data-testid="consent-child">
                    <p className="break-words text-body font-semibold text-ink">{t("childLine", { child, page: c.page })}</p>
                    <p className="text-small text-ink-2">
                      {c.kind === "trial" ? `${t("childTrial")} · ` : c.kind === "waitlist" ? `${t("childWaitlist")} · ` : ""}
                      {c.at ? (c.granted ? t("stateYes", { date: when(c.at), version: c.version ?? "" }) : t("stateNo", { date: when(c.at) })) : t("childNoChoice")}
                    </p>
                    <Confirm
                      label={t("takeBack")}
                      question={t("childSure", { child })}
                      body={c.kind === "waitlist" ? t("waitlistSureBody", { child }) : t("childSureBody", { child, page: c.page })}
                      yes={t("childYes")}
                      no={t("cancel")}
                      action={takeBackChild}
                      hidden={{ id: c.id }}
                      testId="take-back-child"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {progress.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-display text-h2 text-ink">{t("progressTitle")}</h2>
            <ul className={`${card} divide-y divide-line`}>
              {progress.map((p) => (
                <li key={p.id} className="space-y-1 py-3" data-testid="consent-progress">
                  <p className="break-words text-body font-semibold text-ink">{p.adult ? t("progressSelf", { class: p.class }) : t("childLine", { child: p.child ?? "—", page: p.class })}</p>
                  <p className="break-words text-small text-ink-2">{p.page}</p>
                  <p className="text-small text-ink-2">{t("stateYes", { date: when(p.at), version: p.version })}</p>
                  <Confirm label={tp("stop")} question={tp("stopSure")} body={tp("stopBody")} yes={tp("stopYes")} no={tp("stopNo")} action={progressStop} hidden={{ id: p.id, from: "consents" }} testId="progress-stop" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {competitions.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-display text-h2 text-ink">{t("entriesTitle")}</h2>
            <ul className={`${card} divide-y divide-line`}>
              {competitions.map((c) => (
                <li key={c.id} className="space-y-1 py-3" data-testid="consent-entry">
                  <p className="break-words text-body font-semibold text-ink">{t("childLine", { child: c.child, page: c.event })}</p>
                  <p className="break-words text-small text-ink-2">{c.page} · {when(`${c.date}T12:00:00+05:30`)}</p>
                  <p className="text-small text-ink-2">{t("stateYes", { date: when(c.at), version: c.version })}</p>
                  {c.certificate && (
                    <Link href={certificatePath(c.id)} prefetch={false} className="pressable flex min-h-11 w-fit items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="consent-certificate">
                      {te("certificate")}
                    </Link>
                  )}
                  <Confirm label={te("takeBack")} question={te("sure", { child: c.child })} body={te("sureBody")} yes={te("yes")} no={te("no")} action={takeBackEntry} hidden={{ entry: c.id }} testId="take-back-entry" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/consents/page", ConsentsPage);
