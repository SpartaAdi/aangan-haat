import { withWords } from "@/i18n/words";
import { Soup } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { HelpButton } from "@/components/aangan/HelpButton";
import { TopBar } from "@/components/aangan/TopBar";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { acceptTiffin } from "../actions";

export const metadata = { title: "Your tiffin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PROBLEMS = ["invalid", "expired", "own", "busy"] as const;

/**
 * /tiffin/<link> (S11a Part F): a tiffin subscriber opens the link the cook sent on WhatsApp. Signed out → sign in
 * first (nothing about the kitchen is shown before that). Signed in → one tap links this subscription to them; it then
 * lives in My classes. The link works once (the database forgets it after use). Same pattern as /claim.
 */
async function TiffinJoinPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ r?: string }> }) {
  const [{ token }, sp, t, account] = await Promise.all([params, searchParams, getTranslations("food"), accountOrGuest()]);
  const valid = /^[A-Za-z0-9_-]{32}$/.test(token);
  const problem = PROBLEMS.find((p) => p === sp.r) ?? (valid ? null : "invalid");
  return (
    <>
      <TopBar title={t("joinBar")} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-4 pb-12">
        <HindiOffer />
        <div aria-hidden className="grid size-16 place-items-center rounded-pill bg-cat-food-tint text-cat-food-ink">
          <Soup className="size-8" />
        </div>
        <h1 className="font-display text-h1 text-ink">{t("joinTitle")}</h1>
        {problem ? (
          <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" data-testid="join-problem" data-r={problem}>
            {t(`join.${problem}`)}
          </p>
        ) : !account ? (
          <>
            <p className="text-body text-ink-2">{t("joinBody")}</p>
            <Button asChild>
              <Link href={`/signin?next=${encodeURIComponent(`/tiffin/${token}`)}`} data-testid="join-signin">
                {t("joinSignIn")}
              </Link>
            </Button>
          </>
        ) : (
          <form action={acceptTiffin}>
            <input type="hidden" name="token" value={token} />
            <Button type="submit" className="w-full" data-testid="join-go">
              {t("joinBtn")}
            </Button>
          </form>
        )}
        <HelpButton className="w-full" />
      </main>
    </>
  );
}

export default withWords("app/tiffin/[token]/page", TiffinJoinPage);
