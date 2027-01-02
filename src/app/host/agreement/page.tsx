import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { safeNext } from "@/lib/auth/flow";
import { hostAgreementDone } from "@/lib/host/agreement";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Back, Problem, card } from "../food/ui";
import { acceptHostAgreement as acceptHostAgreementAction } from "./actions";

export const metadata = { title: "Host Agreement" };
export const dynamic = "force-dynamic";

/**
 * S12b Part 3 (Q3) · Host Agreement, once per version: the 6-line summary, a link to the full text, one box, Continue.
 * Shown before a host's first publish, and once to every host who already has a live or paused page.
 * The Food Seller Declaration (§7A, S11a) stays its own screen.
 */
async function HostAgreementPage({ searchParams }: { searchParams: Promise<{ next?: string; e?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next ?? null, "/host");
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(`/host/agreement?next=${next}`)}`);
  const supabase = await createSupabaseServer();
  if (await hostAgreementDone(supabase)) redirect(next);
  const [t, tl] = await Promise.all([getTranslations("hostAgreement"), getTranslations("legalDoc.host")]);
  const lines = (["s1", "s2", "s3", "s4", "s5", "s6"] as const).map((k) => tl(k));
  return (
    <>
      <TopBar title={tl("title")} start={<Back href="/profile" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("title")}</h1>
        <Problem text={sp.e === "tick" ? t("needTick") : sp.e ? t("failed") : null} />
        <section className={card}>
          <p className="text-body-strong text-ink">{t("intro")}</p>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-body text-ink-2" data-testid="host-agreement-lines">
            {lines.map((l) => (
              <li key={l} className="break-words">{l}</li>
            ))}
          </ul>
          <Link href="/host-agreement?from=host" prefetch={false} className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("read")}
          </Link>
        </section>
        <form action={acceptHostAgreementAction} className="space-y-3" data-testid="host-agreement-form">
          <input type="hidden" name="next" value={next} />
          <label className={`${card} pressable flex cursor-pointer items-start gap-3 has-[:checked]:bg-brand-tint`}>
            <input type="checkbox" name="agree" required className="mt-1 size-6 shrink-0 accent-brand" data-testid="host-agreement-tick" />
            <span className="min-w-0 break-words text-body text-ink">{t("tick")}</span>
          </label>
          <Button type="submit" data-testid="host-agreement-continue">{t("continue")}</Button>
        </form>
      </main>
    </>
  );
}

export default withWords("app/host/agreement/page", HostAgreementPage);
