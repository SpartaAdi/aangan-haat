import { Send } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { demandSend } from "@/app/(resident)/discover-actions";
import { ONE_OFF, withQuery } from "@/lib/discovery/url";

const EXAMPLES = ["ex1", "ex2", "ex3", "ex4"] as const;

/**
 * "What are you looking for?" (S9). One line, no form fields beyond the text, no category picker. A plain server
 * form (no JS): Send → saved (signed in) or sign-in first (guests come back with the text still in the box).
 * Examples to tap fill the box (a link that re-renders Home with ?ask=…). Raw text is never shown to residents.
 */
export async function DemandBox({ back, prefill = "", asked }: { back: string; prefill?: string; asked?: string }) {
  const t = await getTranslations("discover");
  const exampleHref = (text: string) => withQuery(back, { ...ONE_OFF, ask: text }, "#ask");
  return (
    <section id="ask" className="scroll-mt-20 rounded-card bg-surface p-4 shadow-card" data-testid="demand-box">
      <form action={demandSend}>
        <label htmlFor="ask-text" className="block font-display text-h2 text-ink">
          {t("askTitle")}
        </label>
        <input type="hidden" name="back" value={back} />
        <div className="mt-2 flex gap-2">
          <input
            id="ask-text"
            name="text"
            maxLength={80}
            required
            autoComplete="off"
            defaultValue={prefill}
            key={prefill}
            placeholder={t("askPlaceholder")}
            aria-describedby="ask-privacy"
            className="min-h-12 min-w-0 flex-1 rounded-chip border-[1.5px] border-ink/15 bg-surface px-3 text-body text-ink outline-none placeholder:text-ink-3 focus:border-brand"
            data-testid="demand-input"
          />
          <button type="submit" className="pressable inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-card bg-brand px-4 text-body font-semibold text-white" data-testid="demand-send">
            <Send className="size-4" aria-hidden />
            {t("askSend")}
          </button>
        </div>
        {/* S9b: demand texts are free text; raw texts stay admin-only, and this asks people not to put children in them. */}
        <p id="ask-privacy" className="mt-2 text-small text-ink-2" data-testid="demand-privacy">
          {t("askPrivacy")}
        </p>
      </form>
      {asked === "1" ? (
        <p role="status" className="mt-2 text-small font-semibold text-success" data-testid="demand-thanks">
          {t("askThanks")}
        </p>
      ) : asked === "limit" ? (
        <p role="status" className="mt-2 text-small text-warn">{t("askLimit")}</p>
      ) : asked === "empty" ? (
        <p role="alert" className="mt-2 text-small text-danger">{t("askEmpty")}</p>
      ) : asked === "error" ? (
        <p role="alert" className="mt-2 text-small text-danger">{t("askError")}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label={t("askExamples")}>
          {EXAMPLES.map((k) => (
            <li key={k}>
              <Link href={exampleHref(t(k))} scroll={false} prefetch={false} replace className="pressable inline-flex min-h-11 items-center rounded-pill border border-ink/10 px-3 text-small text-ink-2">
                {t(k)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
