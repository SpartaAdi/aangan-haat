import { MessageCircle, SearchX, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { appOrigin } from "@/lib/site";

/**
 * Empty states (DESIGN §7, never a dead end): "Nobody offers this here yet" (a category with nothing live) or the
 * whole feed empty (a fresh society). Next steps: tell us what you need (the demand box, pre-filled), invite someone
 * who runs one (WhatsApp with the app link and a ready line; no numbers), and for the whole feed, start your own page.
 */
export async function Nobody({ whole, askHref, testId = "nobody" }: { whole: boolean; askHref: string; testId?: string }) {
  const t = await getTranslations("discover");
  const th = await getTranslations("home");
  const invite = whatsappMessaging.whatsappLink(t("inviteText", { link: await appOrigin() }));
  return (
    <section className="rounded-card border border-dashed border-ink/20 p-5 text-center" data-testid={testId}>
      {whole ? <Sparkles className="mx-auto size-7 text-marigold" aria-hidden /> : <SearchX className="mx-auto size-7 text-ink-3" aria-hidden />}
      <h2 className="mt-2 font-display text-h2 text-ink">{whole ? th("emptyTitle") : t("nobodyTitle")}</h2>
      <p className="mt-1 text-body text-ink-2">{whole ? th("emptyBody") : t("nobodyBody")}</p>
      <div className="mt-4 flex flex-col items-stretch gap-2">
        <Link href={askHref} scroll={false} prefetch={false} className="pressable inline-flex min-h-12 items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white" data-testid="tell-us">
          {t("tellUs")}
        </Link>
        <a href={invite} target="_blank" rel="noopener noreferrer" className="pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-card border-[1.5px] border-whatsapp px-4 text-body font-semibold text-whatsapp" data-testid="invite">
          <MessageCircle className="size-5" aria-hidden />
          {t("invite")}
        </a>
        {whole && (
          <Link href="/onboarding/host" prefetch={false} className="pressable inline-flex min-h-11 items-center justify-center text-body font-semibold text-brand underline underline-offset-4">
            {th("runSomething")}
          </Link>
        )}
      </div>
    </section>
  );
}
