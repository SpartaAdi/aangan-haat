import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { HelpButton } from "../HelpButton";
import { SupportEmail } from "../SupportEmail";
import { TopBar } from "../TopBar";
import { LEGAL_EFFECTIVE_FROM, LEGAL_PAGES, LEGAL_PATH, LEGAL_VERSION, type LegalPage } from "@/lib/legal/config";
import { loadLegal } from "@/lib/legal/load";
import { LegalMarkdown } from "./LegalMarkdown";

/** Same look as BackLink, as a plain link: the legal pages ship no client JS of their own. */
function PlainBack({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} aria-label={label} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink" data-testid="back">
      <ArrowLeft className="size-6" aria-hidden />
    </a>
  );
}

const SUMMARY_LINES = ["s1", "s2", "s3", "s4", "s5", "s6"] as const;
/** Where the ← arrow goes when the page was opened from inside the app (?from=…). */
const BACK: Record<string, string> = { legal: "/profile/legal", help: "/profile/help", host: "/host/agreement", updated: "/signin/updated" };

/**
 * S7c · Terms of Use, Privacy Notice, Complaints & contact. Rendered on the server only (no client JS beyond the
 * shared layout): title, version line, a short summary in the chosen language, then the full English text, which
 * is the one that applies. Opens logged out and without the language screen (proxy NO_LANGUAGE_GATE).
 */
export async function LegalDocPage({ page, from }: { page: LegalPage; from?: string }) {
  const [t, tc, locale] = await Promise.all([getTranslations("legalDoc"), getTranslations("common"), getLocale()]);
  const blocks = loadLegal(page);
  const date = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(
    new Date(`${LEGAL_EFFECTIVE_FROM}T12:00:00+05:30`),
  );
  const toc = page === "contact" ? [] : blocks.filter((b) => b.t === "h" && b.level === 2);
  const back = from ? BACK[from] : undefined;
  // Carry a known ?from through the "Also read" links, so Terms → Privacy keeps its ← arrow.
  const carry = back && from ? `?from=${encodeURIComponent(from)}` : "";

  return (
    <>
      <TopBar title={t(`${page}.title`)} start={back ? <PlainBack href={back} label={tc("back")} /> : undefined} />
      <main className="mx-auto max-w-lg space-y-5 px-4 pt-2 pb-16" data-testid={`legal-${page}`}>
        <header className="space-y-1">
          <h1 className="font-display text-h1 text-ink">{t(`${page}.title`)}</h1>
          <p className="text-small text-ink-3" data-testid="legal-version">
            {t("version", { version: LEGAL_VERSION, date })}
          </p>
        </header>

        <section aria-labelledby="legal-summary" className="rounded-card bg-surface p-4 shadow-card">
          <h2 id="legal-summary" className="text-micro font-semibold uppercase tracking-micro text-ink-3">
            {t("summaryTitle")}
          </h2>
          <ul className="mt-2 space-y-2" data-testid="legal-summary">
            {SUMMARY_LINES.map((k) => (
              <li key={k} className="flex gap-2.5 text-body text-ink">
                <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-pill bg-marigold" />
                <span className="min-w-0 break-words">{t(`${page}.${k}`)}</span>
              </li>
            ))}
          </ul>
          {locale === "hi" && (
            <p className="mt-3 border-t border-line pt-3 text-small text-ink-2" data-testid="legal-english-applies">
              {t("englishApplies")}
            </p>
          )}
        </section>

        {page === "contact" && (
          <div className="space-y-1">
            <HelpButton className="w-full" />
            <SupportEmail />
          </div>
        )}

        {toc.length > 0 && (
          <nav aria-labelledby="legal-toc" className="rounded-card bg-surface p-4 shadow-card">
            <h2 id="legal-toc" className="text-micro font-semibold uppercase tracking-micro text-ink-3">
              {t("onThisPage")}
            </h2>
            <ol className="mt-1">
              {toc.map((h) => (
                <li key={h.t === "h" ? h.id : ""}>
                  <a href={`#${h.t === "h" ? h.id : ""}`} lang="en" className="pressable flex min-h-11 items-center text-body text-brand underline-offset-4 hover:underline">
                    {h.t === "h" ? h.text.map((x) => x.v).join("") : ""}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <article lang="en" aria-label={t("fullText")}>
          <LegalMarkdown blocks={blocks} />
        </article>

        <nav aria-label={t("otherPages")} className="border-t border-line pt-4">
          <h2 className="text-micro font-semibold uppercase tracking-micro text-ink-3">{t("otherPages")}</h2>
          <ul className="mt-1">
            {LEGAL_PAGES.filter((p) => p !== page).map((p) => (
              <li key={p}>
                <a href={`${LEGAL_PATH[p]}${carry}`} className="pressable flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
                  {t(`${p}.title`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </>
  );
}
