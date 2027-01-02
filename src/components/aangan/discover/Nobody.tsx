import { MessageCircle, SearchX, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { appOrigin } from "@/lib/site";
import { StartOwnLink } from "./StartOwnLink";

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
    // F3 (A9): lighter, like every empty screen: no white box, the drawing on a short marigold line.
    <section className="px-2 pt-5 pb-2 text-center" data-testid={testId}>
      <div aria-hidden className="mx-auto grid h-14 w-20 place-items-center border-b-2 border-marigold text-brand [&_svg]:size-10 [&_svg]:stroke-[1.5]">
        {whole ? <Sparkles /> : <SearchX />}
      </div>
      <h2 className="mt-4 font-display text-h2 text-ink">{whole ? th("emptyTitle") : t("nobodyTitle")}</h2>
      <p className="mt-1 text-body text-ink-2">{whole ? th("emptyBody") : t("nobodyBody")}</p>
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
