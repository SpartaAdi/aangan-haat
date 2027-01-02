import { withWords } from "@/i18n/words";
import { KeyRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { HelpButton } from "@/components/aangan/HelpButton";
import { TopBar } from "@/components/aangan/TopBar";
import { HindiOffer } from "@/components/aangan/HindiOffer";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { isClaimToken } from "@/lib/concierge/claim";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ClaimFlow, type ClaimPreview } from "./ClaimFlow";

export const metadata = { title: "My page", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * /claim/<key> (S3b, DESIGN.md §5.0): a host takes over the draft Aangan made from her flyer.
 * Signed out → sign in first (nothing about the business is shown before that). Signed in →
 * "Is this your business?" → Yes (only if her verified mobile matches) / Not mine.
 */
async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations("claim");
  const account = await accountOrGuest();

  if (!account) {
    const next = isClaimToken(token) ? `/claim/${token}` : "/";
    return (
      <>
        <TopBar title={t("bar")} />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-4 pb-12">
          <HindiOffer />
          <div aria-hidden className="grid size-16 place-items-center rounded-pill bg-brand-tint text-brand">
            <KeyRound className="size-8" />
          </div>
          <h1 className="font-display text-h1 text-ink">{t("signInTitle")}</h1>
          <p className="text-body text-ink-2">{t("signInBody")}</p>
          <Button asChild>
            <Link href={`/signin?as=host&next=${encodeURIComponent(next)}`}>{t("signIn")}</Link>
          </Button>
          <p className="text-small text-ink-3">{t("reassure")}</p>
          <HelpButton className="w-full" />
        </main>
      </>
    );
  }

  let preview: ClaimPreview = { state: "invalid", is_mine: false, name: null, type: null, category: null, category_other: null, tower: null, timings_note: null, contact_name: null, has_phone: !!account.phone, phone_matches: false };
  if (isClaimToken(token)) {
    const { data } = await (await createSupabaseServer()).rpc("claim_preview", { p_token: token });
    const row = ((data ?? []) as ClaimPreview[])[0];
    if (row) preview = row;
  }

  return (
    <>
      <TopBar title={t("bar")} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-4 pb-12">
        <HindiOffer />
        <ClaimFlow token={isClaimToken(token) ? token : ""} preview={preview} hostName={account.fullName ?? ""} />
        <HelpButton className="w-full" />
      </main>
    </>
  );
}

export default withWords("app/claim/[token]/page", ClaimPage);
