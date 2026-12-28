import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { closePause } from "@/app/host/features/actions";
import { askNo, askYes } from "./prompts/AskCard";
import { ToolOffer } from "./tools/ToolOffer";

export type PauseOfferData = { notice: string; enrollment: string; child: string; days: number; on: boolean };

/**
 * S13c, R4b · "{child} is away 9 days. Pause the fee?" above the Fees list, this month. With the tool Off it is an offer
 * like every other one, so it stands in line. With it On it is a plain helper: a link to that pause, and no script.
 */
export async function PauseOffer({ offer, month }: { offer: PauseOfferData; month: string }) {
  const [t, tx] = await Promise.all([getTranslations("offer"), getTranslations("extraTools")]);
  const next = `/host/fees/pause?e=${offer.enrollment}&m=${month}`;
  const title = t("pause", { child: offer.child, n: offer.days });
  if (!offer.on) return <ToolOffer tool="pause_fee" from="fees" title={title} body={tx("ask.pause_fee.body")} first={next} target={offer.notice} />;
  return (
    <section className="rounded-card bg-brand-tint p-4" data-testid="offer-pause">
      <p className="break-words text-body-strong text-ink">{title}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href={next} prefetch={false} className={askYes} data-testid="offer-open">
          {t("open")}
        </Link>
        <form action={closePause}>
          <input type="hidden" name="target" value={offer.notice} />
          <button type="submit" className={askNo} data-testid="offer-not-now">
            {tx("notNow")}
          </button>
        </form>
      </div>
    </section>
  );
}
