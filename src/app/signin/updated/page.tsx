import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { SignInBar } from "@/components/aangan/signin/SignInBar";
import { Button } from "@/components/ui/button";
import { readIntent } from "@/lib/auth/account";
import { requireStep } from "@/lib/auth/guard";
import { safeNext } from "@/lib/auth/flow";
import { CONSENT_VERSION } from "@/lib/consent";
import { LEGAL_PATH } from "@/lib/legal/config";
import { acceptUpdatedTerms, signOut } from "../actions";

export const metadata = { title: "We've updated our terms" };

const LINES = ["l1", "l2", "l3", "l4", "l5"] as const;
const PAGES = ["terms", "privacy", "host"] as const;

/**
 * S12b · re-accept (Q1). Shown once to anyone whose latest Terms + Privacy agreement is on an earlier wording
 * (draft-1 / pilot-1). "I agree" logs the two required purposes at the current wording, so both sentences are shown
 * above the button (S-AUDIT 2a), and goes back to where they were; "Not now" signs out (no half-access). Plain forms: no client JS of its own.
 */
async function UpdatedTermsPage({ searchParams }: { searchParams: Promise<{ next?: string; failed?: string }> }) {
  await requireStep("reaccept");
  const sp = await searchParams;
  // R3a: without an address of its own, back to what the person was on the way to (their trial).
  const next = sp.next ? safeNext(sp.next) : (await readIntent()).next;
  const [t, tl, tw] = await Promise.all([getTranslations("reaccept"), getTranslations("legalDoc"), getTranslations(`consent.${CONSENT_VERSION}`)]);
  return (
    <>
      <SignInBar />
      <main className="mx-auto max-w-lg space-y-4 px-4 pb-16" data-testid="reaccept">
        <h1 className="mt-4 font-display text-h1 text-ink">{t("title")}</h1>
        <p className="text-body text-ink-2">{t("intro")}</p>
        <ul className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid="reaccept-lines">
          {LINES.map((k) => (
            <li key={k} className="flex gap-2.5 text-body text-ink">
              <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-pill bg-marigold" />
              <span className="min-w-0 break-words">{t(k)}</span>
            </li>
          ))}
        </ul>
        <nav aria-label={t("read")}>
          <h2 className="text-small font-semibold text-ink-2">{t("read")}</h2>
          <ul className="mt-1">
            {PAGES.map((p) => (
              <li key={p}>
                <a href={LEGAL_PATH[p]} target="_blank" rel="noopener" className="pressable flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
                  {tl(`${p}.title`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <section className="space-y-2 rounded-card bg-brand-tint p-4" data-testid="reaccept-means">
          <p className="text-small text-ink-2">{t("means")}</p>
          <ul className="space-y-2 text-body font-semibold text-ink">
            <li className="break-words">{tw("adultTitle")}</li>
            <li className="break-words">{tw("termsTitle")}</li>
          </ul>
        </section>
        {sp.failed === "1" && (
          <p role="alert" className="text-body text-danger" data-testid="reaccept-failed">
            {t("failed")}
          </p>
        )}
        <form action={acceptUpdatedTerms}>
          <input type="hidden" name="next" value={next} />
          <Button type="submit" className="w-full" data-testid="reaccept-agree">
            {t("agree")}
          </Button>
        </form>
        <form action={signOut}>
          <Button type="submit" variant="secondary" className="w-full" data-testid="reaccept-later">
            {t("later")}
          </Button>
        </form>
        <p className="text-small text-ink-3">{t("laterNote")}</p>
      </main>
    </>
  );
}

export default withWords("app/signin/updated/page", UpdatedTermsPage);
