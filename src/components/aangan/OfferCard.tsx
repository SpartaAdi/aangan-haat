import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { dismissOffer, turnOnTool } from "@/app/host/offers/actions";

const yes = "pressable inline-flex min-h-11 items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white";

/**
 * S13c run 2 · one-time offers (plan B.4). Server-rendered forms only: 0 B of JavaScript. One per screen; never on
 * Today or Mark attendance. Showing one writes nothing; only "Not now" is remembered.
 */
async function Offer({ title, body, children, offer, target, back }: { title: string; body?: string; children: React.ReactNode; offer: "waitlist" | "pause" | "levels" | "families"; target: string; back: string }) {
  const t = await getTranslations("offer");
  return (
    <section className="rounded-card bg-brand-tint p-4" data-testid={`offer-${offer}`}>
      <p className="break-words text-body-strong text-ink">{title}</p>
      {body && <p className="mt-1 break-words text-small text-ink-2">{body}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        {children}
        <form action={dismissOffer}>
          <input type="hidden" name="offer" value={offer} />
          <input type="hidden" name="target" value={target} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="offer-not-now">
            {t("notNow")}
          </button>
        </form>
      </div>
    </section>
  );
}

function TurnOn({ next, back, label, tool = "scheduling" }: { next: string; back: string; label: string; tool?: "scheduling" | "levels_badges" | "families_campaigns" }) {
  return (
    <form action={turnOnTool}>
      <input type="hidden" name="tool" value={tool} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="back" value={back} />
      <button type="submit" className={yes} data-testid="offer-turn-on">
        {label}
      </button>
    </form>
  );
}

/** O1 · "{batch} is full. Keep a waitlist?" (the class's page, and Trial requests after Enrol was refused as full). */
export async function WaitlistOffer({ batch, back }: { batch: { id: string; name: string }; back: string }) {
  const t = await getTranslations("offer");
  return (
    <Offer title={t("waitlist", { batch: batch.name })} body={t("waitlistBody")} offer="waitlist" target={batch.id} back={back}>
      <TurnOn next={`/host/batches/${batch.id}/waitlist`} back={back} label={t("turnOn")} />
    </Offer>
  );
}

/** O2 · "Track each student's level?" (the class's page, after 4 marked classes; the waitlist offer goes first). */
export async function LevelsOffer({ batch, back }: { batch: string; back: string }) {
  const t = await getTranslations("offer");
  return (
    <Offer title={t("levels")} body={t("levelsBody")} offer="levels" target={batch} back={back}>
      <TurnOn tool="levels_badges" next={`/host/batches/${batch}/levels`} back={back} label={t("turnOn")} />
    </Offer>
  );
}

/** O4 · "See all your families in one place?" (Message's first step, from 10 families). Its target is her page. */
export async function FamiliesOffer({ page }: { page: string }) {
  const t = await getTranslations("offer");
  return (
    <Offer title={t("families")} body={t("familiesBody")} offer="families" target={page} back="/host/message">
      <TurnOn tool="families_campaigns" next="/host/families" back="/host/message" label={t("turnOn")} />
    </Offer>
  );
}

export type PauseOfferData = { notice: string; enrollment: string; child: string; days: number; on: boolean };

/** O3 · "{child} is away 9 days. Pause the fee?" (above the Fees list, this month). */
export async function PauseOffer({ offer, month }: { offer: PauseOfferData; month: string }) {
  const t = await getTranslations("offer");
  const next = `/host/fees/pause?e=${offer.enrollment}&m=${month}`;
  return (
    <Offer title={t("pause", { child: offer.child, n: offer.days })} body={offer.on ? undefined : t("waitlistBody")} offer="pause" target={offer.notice} back="/host/fees">
      {offer.on ? (
        <Link href={next} prefetch={false} className={yes} data-testid="offer-open">
          {t("open")}
        </Link>
      ) : (
        <TurnOn next={next} back="/host/fees" label={t("turnOn")} />
      )}
    </Offer>
  );
}
