import { Lightbulb, Send } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { demandSend } from "@/app/(resident)/discover-actions";

/**
 * S9c A-2 · "Didn't find it?" — the one way to ask, shown only when a search finds nothing (the old "What are you
 * looking for?" box on Home is gone; there is one search box). One button sends the words the person searched for,
 * through the same demand_add flow as before: signed in, 5 a day, scrubbed in SQL before storage, raw text admin-only,
 * public terms only when ≥ 2 people asked. Guests sign in first and come back to this step with the words kept.
 * Plain server form: no JS. The S9b privacy line stays visible at this step.
 */
export async function DemandBox({ back, text, asked }: { back: string; /** The searched words (already trimmed, ≤ 80). */ text: string; asked?: string }) {
  const t = await getTranslations("discover");
  return (
    <section id="ask" className="scroll-mt-20 rounded-card bg-surface p-4 shadow-card" data-testid="demand-box">
      <h2 className="font-display text-h2 text-ink">{t("noMatchTitle")}</h2>
      <p className="mt-1 text-body text-ink-2">{t("noMatchBody")}</p>
      {asked === "1" ? (
        <p role="status" className="mt-3 text-body font-semibold text-success-ink" data-testid="demand-thanks">
          {t("askThanks")}
        </p>
      ) : (
        <form action={demandSend} className="mt-3">
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="text" value={text} data-testid="demand-text" />
          <p className="text-small text-ink-3">
            {t("noMatchWords")} <q className="break-words font-semibold text-ink">{text}</q>
          </p>
          {/* S9b: demand texts are free text; raw texts stay admin-only, and this asks people not to put children in them. */}
          <p id="ask-privacy" className="mt-1 text-small text-ink-2" data-testid="demand-privacy">
            {t("askPrivacy")}
          </p>
          <button type="submit" aria-describedby="ask-privacy" className="pressable mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-card bg-brand px-4 text-body font-semibold text-white" data-testid="demand-send">
            <Send className="size-5 shrink-0" aria-hidden />
            {t("noMatchSend")}
          </button>
          {asked === "limit" ? (
            <p role="status" className="mt-2 text-small text-warn-ink">{t("askLimit")}</p>
          ) : asked === "empty" ? (
            <p role="alert" className="mt-2 text-small text-danger">{t("askEmpty")}</p>
          ) : asked === "error" ? (
            <p role="alert" className="mt-2 text-small text-danger">{t("askError")}</p>
          ) : null}
        </form>
      )}
    </section>
  );
}

/** A-4b: the secondary "Start one yourself" link in Home's empty states and search with no results. */
export async function StartOwnLink() {
  const t = await getTranslations("discover");
  return (
    <Link href="/ideas" prefetch={false} className="pressable inline-flex min-h-11 items-center justify-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="start-own">
      <Lightbulb className="size-5 shrink-0" aria-hidden />
      {t("startOwn")}
    </Link>
  );
}
