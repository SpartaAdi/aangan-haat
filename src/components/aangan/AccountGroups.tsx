import { BellRing, ChevronRight, Download, FileText, LifeBuoy, ListChecks, LogOut, Repeat, Star, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { switchMode } from "@/app/onboarding/actions";
import { signOut } from "@/app/signin/actions";
import { TextSizeSwitch, TowerEdit } from "@/app/(resident)/profile/ProfileControls";
import { NeedHelp } from "@/components/aangan/NeedHelp";
import { Button } from "@/components/ui/button";
import type { Account } from "@/lib/auth/account";
import { passkeysAllowedFor } from "@/lib/auth/passkey";
import { loadMyTrust } from "@/lib/trust/load";
import { hasTrust } from "@/lib/trust/rules";
import type { ResidentView } from "@/lib/verification/rules";

const card = "rounded-card bg-surface px-4 py-1 shadow-card";
export const groupHead = "pt-3 font-display text-h2 text-ink";
const row = "pressable flex min-h-14 items-center gap-3 py-3";

/** "Switch to resident view" / "Switch to host view" (Profile, top; host More, under Help & account). */
export async function SwitchView({ account }: { account: Account }) {
  const t = await getTranslations("profile");
  const toResident = account.profile.last_mode === "host";
  return (
    <form id="switch-view" className="scroll-mt-20" action={switchMode.bind(null, toResident ? "resident" : "host")}>
      <Button type="submit" variant="secondary" data-testid="switch-view" data-more-row="switch-view">
        <Repeat aria-hidden />
        {toResident ? t("toResident") : t("toHost")}
      </Button>
    </form>
  );
}

/** What she can do with her own details, and what the rules are: the same five rows on Profile and on host More. */
export async function PrivacyRows({ account }: { account: Account | null }) {
  const [td, tt, trust] = await Promise.all([getTranslations("myData"), getTranslations("trust"), account ? loadMyTrust() : null]);
  return (
    <>
      {account && (
        <>
          <Link href="/profile/data" prefetch={false} className={row} data-testid="data-row" data-more-row="data">
            <Download className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{td("downloadRow")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
          <Link href="/profile/consents" prefetch={false} className={`${row} border-t border-line`} data-testid="consents-row" data-more-row="consents">
            <ListChecks className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{td("agreedRow")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
          {hasTrust(trust) && (
            <Link href="/profile/ratings" prefetch={false} className={`${row} border-t border-line`} data-testid="ratings-row" data-more-row="my-ratings">
              <Star className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{tt("mineTitle")}</span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          )}
          <Link href="/profile/delete" prefetch={false} className={`${row} border-t border-line`} data-testid="delete-row" data-more-row="delete">
            <Trash2 className="size-5 shrink-0 text-danger" aria-hidden />
            <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{td("deleteRow")}</span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </>
      )}
      <Link href="/profile/legal" prefetch={false} className={`${row} ${account ? "border-t border-line" : ""}`} data-testid="legal-profile-row" data-more-row="legal">
        <FileText className="size-5 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{td("legalRowShort")}</span>
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
      </Link>
    </>
  );
}

/** The Alerts row names only what else is inside it (no "Face ID" while passkeys are off for this person). */
export async function alertsRowNote(account: Account | null, isAdmin: boolean): Promise<string> {
  const t = await getTranslations("profile");
  const pk = passkeysAllowedFor(account?.session.userId);
  return isAdmin ? (pk ? t("settingsBodyAdmin") : t("settingsBodyAdminBasicN")) : pk ? t("settingsBody") : t("settingsBodyBasicN");
}

/**
 * S-IA build · the account, privacy and help rows, for Profile (R2a: host More has its own short list; the
 * privacy rows, the tower, the text size and the help sheet are the same parts on both, so they can't drift apart).
 */
export async function AccountGroups({
  account,
  flat,
  isAdmin,
  large,
}: {
  account: Account | null;
  flat: ResidentView | null;
  isAdmin: boolean;
  large: boolean;
}) {
  const [t, tf, td, settingsBody] = await Promise.all([getTranslations("profile"), getTranslations("flat"), getTranslations("myData"), alertsRowNote(account, isAdmin)]);
  const confirmed = flat?.state === "confirmed";

  return (
    <>
      <h2 className={groupHead}>{td("groupAccount")}</h2>
      <div className="row-group">
      <section className={card} data-more-row="tower">
        <TowerEdit initial={account?.profile.tower?.code ?? null} signedIn={!!account} />
      </section>

      {/* Not confirmed yet (or asked, or turned down): the card stays, so people can act on it. */}
      {account && flat && !confirmed && (
        <section className={card}>
          <Link href="/profile/flat" className={row} data-more-row="flat">
            <span className="min-w-0 flex-1">
              <span className="block text-body font-semibold text-ink">{tf("title")}</span>
              <span className={`block text-small ${flat.state === "rejected" || flat.state === "expired" ? "text-danger" : "text-ink-2"}`}>{tf(`status.${flat.state}`)}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </section>
      )}

      <section className={card} data-more-row="bigger-text">
        <TextSizeSwitch initial={large} />
      </section>

      {account && (
        <section className={card}>
          <Link href="/profile/settings" prefetch={false} className={row} data-testid="settings-row" data-more-row="settings">
            <BellRing className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-body font-semibold text-ink">{t("settingsN")}</span>
              <span className="block break-words text-small text-ink-2">{settingsBody}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        </section>
      )}
      </div>

      <h2 className={groupHead}>{td("groupPrivacy")}</h2>
      <section className={card} data-testid="privacy-group">
        <PrivacyRows account={account} />
      </section>

      <h2 className={groupHead}>{td("groupHelp")}</h2>
      <section className={card}>
        <Link href="/profile/help" className={row} data-testid="help-row" data-more-row="help">
          <LifeBuoy className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{t("helpRow")}</span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      </section>

      <div data-more-row="need-help">
        <NeedHelp className="w-full" />
      </div>

      {account && (
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="text-danger" data-more-row="sign-out">
            <LogOut aria-hidden />
            {t("signOut")}
          </Button>
        </form>
      )}
    </>
  );
}
