import { withWords } from "@/i18n/words";
import { ChevronRight, FileText, Handshake, Lightbulb, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { TopBar } from "@/components/aangan/TopBar";
import { LEGAL_PATH, LEGAL_VERSION, type LegalPage } from "@/lib/legal/config";

export const metadata = { title: "Terms, privacy & complaints" };

const ICON = { terms: FileText, privacy: ShieldCheck, contact: MessageSquareWarning, host: Handshake, disclaimer: Lightbulb } as const;

/** S7c · Profile → "Terms, privacy & complaints": the legal pages (S12b: five), each opening with ← back to here. */
async function ProfileLegalPage() {
  const [t, tc] = await Promise.all([getTranslations("legalDoc"), getTranslations("common")]);
  return (
    <>
      <TopBar main title={t("profileRow")} start={<BackToAccount label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <section className="rounded-card bg-surface px-4 py-1 shadow-card">
          <ul className="divide-y divide-line">
            {(["terms", "privacy", "contact", "host", "disclaimer"] as const satisfies readonly LegalPage[]).map((p) => {
              const Icon = ICON[p];
              return (
                <li key={p}>
                  <a href={`${LEGAL_PATH[p]}?from=legal`} className="pressable flex min-h-14 items-center gap-3 py-3" data-testid={`legal-row-${p}`}>
                    <Icon className="size-5 shrink-0 text-brand" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold text-ink">{t(`${p}.title`)}</span>
                      <span className="block text-small text-ink-2">{t(`${p}.row`)}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
        <p className="text-small text-ink-3">{t("profileVersion", { version: LEGAL_VERSION })}</p>
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/legal/page", ProfileLegalPage);
