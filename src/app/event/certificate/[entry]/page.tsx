import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { Toran } from "@/components/aangan/Toran";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { certificateLines } from "@/lib/events/certificate-draw";
import { loadCertificate } from "@/lib/events/load";
import { certificatePath, eventPath } from "@/lib/events/rules";
import { isUuid } from "@/lib/waitlist/rules";
import { SaveCertificate } from "./SaveCertificate";

export const metadata = { title: "Certificate", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * S13d2 · one child's certificate, only for the person who entered the child: the host, the admin and everyone else get
 * "not here" (the database decides). First name, what was recorded, event, date and who recorded it. Nothing more:
 * never a surname, age, tower, flat, photo, seal or signature, and no word that Aangan judged or checked it.
 */
async function CertificatePage({ params }: { params: Promise<{ entry: string }> }) {
  const { entry } = await params;
  if (!isUuid(entry)) notFound();
  if (!(await accountOrGuest())) redirect(`/signin?next=${certificatePath(entry)}`);
  const c = await loadCertificate(entry);
  if (!c) notFound();
  const [t, tc, tp, locale] = await Promise.all([getTranslations("certificate"), getTranslations("common"), getTranslations("pub"), getLocale() as Promise<Locale>]);
  const spec = {
    lang: locale,
    title: t("title"),
    child: c.child,
    result: t(c.result),
    event: c.event,
    date: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${c.date}T12:00:00+05:30`)),
    recorded: c.host ? t("recorded", { host: c.host, page: c.page }) : t("recordedPage", { page: c.page }),
    society: tp("society"),
  };
  const middle = {
    result: <p key="result" className="break-words text-body text-ink-2" data-testid="certificate-result">{spec.result}</p>,
    event: <p key="event" className="break-words font-display text-h2 text-ink" data-testid="certificate-event">{spec.event}</p>,
  };
  return (
    <>
      <TopBar title={spec.title} start={<BackLink href={eventPath(c.event_id)} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <article className="space-y-3 rounded-card bg-surface px-4 pb-8 text-center shadow-card" data-testid="certificate">
          <Toran className="-mx-4 h-10 w-[calc(100%+2rem)]" />
          <p className="font-display text-h2 text-brand">{spec.title}</p>
          <h1 className="break-words font-display text-h1 text-ink" data-testid="certificate-child">{spec.child}</h1>
          {certificateLines(spec).map((k) => middle[k])}
          <p className="text-body text-ink-2" data-testid="certificate-date">{spec.date}</p>
          <p className="break-words text-small text-ink-2" data-testid="certificate-by">{spec.recorded}</p>
          <p className="text-small text-ink-2">{spec.society}</p>
        </article>
        <SaveCertificate key={locale} spec={spec} labels={{ save: t("save"), preparing: t("preparing"), failed: t("failed") }} />
        <p className="break-words text-small text-ink-2" data-testid="certificate-kept">{t("kept")}</p>
      </main>
    </>
  );
}

export default withWords("app/event/certificate/[entry]/page", CertificatePage);
