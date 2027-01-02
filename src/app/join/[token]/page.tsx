import { withWords } from "@/i18n/words";
import { UserCheck } from "lucide-react";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { HelpButton } from "@/components/aangan/HelpButton";
import { SafariHint } from "@/components/aangan/SafariHint";
import { TopBar } from "@/components/aangan/TopBar";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { allow, clientIp } from "@/lib/auth/phone-guard";
import { invitesOn, isInviteToken } from "@/lib/roster/invite";
import { createSupabaseServer } from "@/lib/supabase/server";
import { JoinFlow } from "./JoinFlow";

export const metadata = { title: "Class invite", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Peek = { state: "ok" | "mine" | "used" | "expired" | "revoked" | "locked" | "invalid"; business_name: string | null; host_first_name: string | null };

/**
 * /join/<key> (S5): a parent opens the host's WhatsApp invite. Before sign-in the page shows only the class name
 * and the host's first name (roster_invite_peek). Signed in → "Yes, confirm" → linked only if her confirmed
 * mobile matches the number the host added. Nothing else about the batch, child or phone is ever shown here.
 */
async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations("join");
  let peek: Peek = { state: "invalid", business_name: null, host_first_name: null };
  let paused = !invitesOn();
  let busy = false;
  if (!paused && isInviteToken(token)) {
    busy = !(await allow("join_peek", `ip:${clientIp(await headers())}`, 120, 3600));
    if (!busy) {
      const { data } = await (await createSupabaseServer()).rpc("roster_invite_peek", { p_token: token });
      peek = ((data ?? []) as Peek[])[0] ?? peek;
    }
  }
  if (busy) paused = false;
  const account = await accountOrGuest();
  const host = peek.host_first_name;

  const shell = (body: React.ReactNode) => (
    <>
      <TopBar title={t("bar")} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-4 pb-12">
        <SafariHint />
        <HindiOffer />
        {body}
        <HelpButton className="w-full" />
      </main>
    </>
  );

  if (paused || busy || (peek.state !== "ok" && peek.state !== "mine")) {
    const key = paused ? "paused" : busy ? "busy" : peek.state === "ok" || peek.state === "mine" ? "invalid" : peek.state;
    return shell(
      <section className="rounded-card bg-surface p-5 shadow-card" data-testid="join-state">
        <h1 className="font-display text-h1 text-ink">{t(`state.${key}`)}</h1>
        <p className="mt-2 text-body text-ink-2">{t("stateBody")}</p>
      </section>,
    );
  }

  const intro = (
    <>
      <div aria-hidden className="grid size-16 place-items-center rounded-pill bg-brand-tint text-brand">
        <UserCheck className="size-8" />
      </div>
      <h1 className="font-display text-h1 text-ink" data-testid="join-title">
        {host ? t("title", { host }) : t("titleNoHost")}
      </h1>
      <p className="break-words text-body text-ink-2">{t("body", { page: peek.business_name ?? "" })}</p>
    </>
  );

  if (!account) {
    return shell(
      <>
        {intro}
        <Button asChild>
          <Link href={`/signin?next=${encodeURIComponent(`/join/${token}`)}`} prefetch={false} data-testid="join-signin">
            {t("signIn")}
          </Link>
        </Button>
        <p className="text-small text-ink-3">{t("reassure")}</p>
      </>,
    );
  }

  return shell(
    <>
      {intro}
      <JoinFlow token={token} host={host} done={peek.state === "mine"} />
    </>,
  );
}

export default withWords("app/join/[token]/page", JoinPage);
