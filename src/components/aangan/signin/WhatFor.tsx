import { getLocale, getTranslations } from "next-intl/server";
import { loadPublicPage } from "@/lib/host/public";
import { orderRoad } from "@/lib/host/order-road";
import { trialRoad } from "@/lib/trials/road";
import { phoneKey } from "@/lib/trials/who";
import { WaitingTrial } from "./WaitingTrial";

/** Where each road into sign-in comes from. Only the first word of our own address decides; anything else says nothing. */
const ROADS = { trial: "trial", event: "event", activities: "classes", join: "join", tiffin: "tiffin", waitlist: "waitlist", saved: "saved" } as const;

export const roadOf = (next: string): (typeof ROADS)[keyof typeof ROADS] | null => {
  const first = next.split(/[/?#]/)[1] ?? "";
  return Object.hasOwn(ROADS, first) ? ROADS[first as keyof typeof ROADS] : null;
};

/** R1 · "What you were doing", one quiet line above the sign-in question, so nobody wonders why they are asked. */
export async function WhatFor({ next, last = false, user }: { next: string; /** The mobile is all that is missing now. */ last?: boolean; /** Signed in already: whose the waiting trial is. */ user?: string }) {
  const trial = trialRoad(next);
  if (trial) return <WhatTrial code={trial.code} waits={trial.waits} last={last} user={user} />;
  const order = orderRoad(next);
  if (order) return <WhatOrder code={order.code} />;
  const road = roadOf(next);
  if (!road) return null;
  const t = await getTranslations("signin.for");
  return <p className="mt-4 -mb-2 break-words text-small font-semibold text-brand" data-testid="signin-for">{t(road)}</p>;
}

/**
 * R3a · "Trial at Meera's Kathak", with the day and class the person has chosen. Those stand on their phone only, so the
 * phone fills them in (WaitingTrial); the server knows just the page. Someone who tapped before the page had started
 * (?trial=1) has chosen nothing yet and reads the page's name alone.
 */
async function WhatTrial({ code, waits, last, user }: { code: string; waits: boolean; last: boolean; user?: string }) {
  const page = await loadPublicPage(code);
  if (page.state !== "live") return null;
  const [t, tt, ta, locale] = await Promise.all([getTranslations("signin"), getTranslations("trial"), getTranslations("addMobile"), getLocale()]);
  const host = page.host_first_name ?? tt("theHostIn");
  return (
    <div className="mt-4 rounded-card bg-brand-tint px-4 py-3" data-testid="signin-for">
      <p className="text-body text-ink-2 [overflow-wrap:anywhere]">
        {t("trialAt")} <span className="font-semibold text-ink">{page.name}</span>
      </p>
      {waits && <WaitingTrial code={code} who={user && phoneKey(user)} locale={locale === "hi" ? "hi" : "en"} goes={(last ? ta : t)("trialGoes", { host })} />}
    </div>
  );
}

/**
 * F2 (A21) · "Your order at Annapurna Tiffin", and the one true reason for the question: a host's number is shown only
 * after sign-in. It doesn't say "neighbours": signing in doesn't prove where somebody lives.
 */
async function WhatOrder({ code }: { code: string }) {
  const page = await loadPublicPage(code);
  if (page.state !== "live") return null;
  const t = await getTranslations("signin");
  return (
    <div className="mt-4 rounded-card bg-brand-tint px-4 py-3" data-testid="signin-for">
      <p className="text-body text-ink-2 [overflow-wrap:anywhere]">
        {t(page.type === "service" ? "requestAt" : "orderAt")} <span className="font-semibold text-ink">{page.name}</span>
      </p>
      <p className="mt-1 text-small text-ink-2" data-testid="signin-why">{t("orderWhy")}</p>
    </div>
  );
}
