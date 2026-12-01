import { ArrowRight, LifeBuoy } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { switchMode } from "@/app/onboarding/actions";
import { HelpButton } from "@/components/aangan/HelpButton";
import { SupportEmail } from "@/components/aangan/SupportEmail";
import { ListingCard } from "@/components/aangan/ListingCard";
import { PasskeyOfferSlot } from "@/components/aangan/PasskeyOfferSlot";
import { ProgressSteps } from "@/components/aangan/ProgressSteps";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { TYPE_TO_CARD_CATEGORY, type BusinessType } from "@/lib/onboarding/catalog";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadFlatView } from "@/lib/verification/load";

export const metadata = { title: "Your page" };
// Links below are not prefetched: on a ₹12k phone the page must stay under the 170 KB JS budget
// (prefetching /profile/flat + the resident layout pushed it to 171.5 KB). They load on tap instead.

type Draft = {
  id: string;
  type: BusinessType;
  category: string;
  category_other: string | null;
  name: string;
  location_kind: "tower" | "clubhouse";
  status: string;
  tower: { code: string } | null;
};

/**
 * "Your page is a draft" (S-06), DESIGN.md §5.4. Two items start done (✓ Page created · ✓ Signed in).
 * Every item in §5.4 is listed, so a class shows 2 of 6 and a food page 2 of 7 (FSSAI step).
 */
export default async function HostDraftPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host");
  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from("business")
    .select("id, type, category, category_other, name, location_kind, status, tower:tower_id(code)")
    // A claimed concierge draft counts as her newest page.
    .order("claimed_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) redirect("/onboarding/host");
  const d = data as unknown as Draft;
  const [t, tf, th, flat] = await Promise.all([getTranslations("draft"), getTranslations("flat"), getTranslations("help"), loadFlatView(account)]);
  const flatNote = flat.state === "none" ? undefined : tf(`status.${flat.state}`);

  // Steps 3+ arrive in later segments: greyed out, not tappable, labelled — never a dead end.
  const soon = t("nextUpdate");
  const steps = [
    { label: t("created"), done: true },
    { label: t("signedIn"), done: true },
    { label: d.type === "food" ? t("firstMenu") : d.type === "service" || d.type === "made" ? t("firstItem") : t("firstBatch"), done: false, comingSoon: soon },
    { label: t("photos"), done: false, comingSoon: soon },
    // Live since S3a: opens Profile → Confirm your flat and shows its status.
    { label: t("flat"), done: flat.state === "confirmed", href: "/profile/flat", note: flatNote },
    ...(d.type === "food" ? [{ label: t("fssai"), done: false, comingSoon: soon }] : []),
    { label: t("publish"), done: false, comingSoon: soon },
  ];

  return (
    <>
      <TopBar title={t("bar")} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
        <p className="text-body text-ink-2">{t("body")}</p>
        <ProgressSteps steps={steps} />
        <p className="text-small text-ink-3">{t("saved")}</p>
        <ListingCard
          title={d.name}
          hostName={account.fullName ?? ""}
          category={TYPE_TO_CARD_CATEGORY[d.type]}
          place={d.location_kind === "clubhouse" ? { kind: "clubhouse" } : { kind: "tower", code: d.tower?.code ?? "" }}
        />
        <Button asChild variant="secondary">
          <Link href="/profile/help#ask" prefetch={false} data-testid="ask-aangan">
            <LifeBuoy aria-hidden />
            {th("askAangan")}
          </Link>
        </Button>
        <HelpButton className="w-full" />
        <SupportEmail />
        <form action={switchMode.bind(null, "resident")}>
          <button type="submit" className="pressable inline-flex min-h-11 w-full items-center justify-center gap-2 text-body font-semibold text-brand">
            {t("toResident")}
            <ArrowRight className="size-5" aria-hidden />
          </button>
        </form>
        <p className="text-center">
          <Link href="/profile" prefetch={false} className="inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("profile")}
          </Link>
        </p>
        <PasskeyOfferSlot userId={account.session.userId} />
      </main>
    </>
  );
}
