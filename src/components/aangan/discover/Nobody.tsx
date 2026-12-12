import { MessageCircle, SearchX, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { appOrigin } from "@/lib/site";
import { StartOwnLink } from "./DemandBox";

/**
 * Empty states (DESIGN §7, never a dead end): "Nobody offers this here yet" (a category with nothing live) or the
 * whole feed empty (a fresh society). S9c H-4/Q5: one primary button, "Tell neighbours what you need", which opens
 * search (the same flow as a search with no results: type, search, and if nobody offers it, one tap tells
 * neighbours); then a text link to invite someone who runs one (WhatsApp with the app link; no numbers) and the
 * ideas-and-kits link (A-4b).
 */
export async function Nobody({ whole, testId = "nobody" }: { whole: boolean; testId?: string }) {
  const t = await getTranslations("discover");
  const th = await getTranslations("home");
  const invite = whatsappMessaging.whatsappLink(t("inviteText", { link: await appOrigin() }));
  return (
    <section className="rounded-card border border-dashed border-ink/20 p-5 text-center" data-testid={testId}>
      {whole ? <Sparkles className="mx-auto size-7 text-marigold" aria-hidden /> : <SearchX className="mx-auto size-7 text-ink-3" aria-hidden />}
      <h2 className="mt-2 font-display text-h2 text-ink">{whole ? th("emptyTitle") : t("nobodyTitle")}</h2>
      <p className="mt-1 text-body text-ink-2">{whole ? th("emptyBody") : t("noMatchBody")}</p>
      <div className="mt-4 flex flex-col items-stretch gap-1">
        <Link href="/search?need=1" prefetch={false} className="pressable inline-flex min-h-12 items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white" data-testid="tell-us">
          {t("tellNeed")}
        </Link>
        <a href={invite} target="_blank" rel="noopener noreferrer" className="pressable inline-flex min-h-11 items-center justify-center gap-2 text-body font-semibold text-whatsapp underline underline-offset-4" data-testid="invite">
          <MessageCircle className="size-5 shrink-0" aria-hidden />
          {t("inviteLink")}
        </a>
        <StartOwnLink />
      </div>
    </section>
  );
}
