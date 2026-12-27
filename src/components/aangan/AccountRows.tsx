import { ALargeSmall, BadgeCheck, BellRing, Building2, ChevronDown, ChevronRight, Download, FileText, ListChecks, Repeat, ShieldCheck, Star, Store, Trash2, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { switchMode } from "@/app/onboarding/actions";
import { TextSizeSwitch, TowerEdit } from "@/app/(resident)/profile/ProfileControls";
import { ListRow } from "@/components/aangan/ListRow";
import { NeedHelp } from "@/components/aangan/NeedHelp";
import { Button } from "@/components/ui/button";
import type { Account } from "@/lib/auth/account";
import { passkeysAllowedFor } from "@/lib/auth/passkey";
import { loadMyTrust } from "@/lib/trust/load";
import { hasTrust } from "@/lib/trust/rules";
import type { ResidentView } from "@/lib/verification/rules";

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

/** "Privacy & data" as one line that opens in place: the private rows and the rules, under the names the legal texts use. */
export async function PrivacyDoor({ account }: { account: Account | null }) {
  const [t, td] = await Promise.all([getTranslations("hostMore"), getTranslations("myData")]);
  return (
    <details className="group" data-testid="privacy-door">
      <summary className="pressable flex min-h-15 cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden" data-more-row="privacy">
        <ShieldCheck className="size-5.5 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body-strong text-ink">{td("groupPrivacy")}</span>
          <span className="block break-words text-small text-ink-2">{account ? t("privacyNote") : td("legalRowShort")}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="mb-3 rounded-card bg-surface px-4 py-1 shadow-card" data-testid="privacy-group">
        <PrivacyRows account={account} />
      </div>
    </details>
  );
}

/**
 * R3b · the eight rows of Profile (host More has its own short list; the privacy rows, the tower, the text size and the
 * help sheet are the same parts on both, so they can't drift apart).
 */
export async function AccountRows({
  account,
  flat,
  isAdmin,
  large,
  ideas,
}: {
  account: Account | null;
  flat: ResidentView | null;
  isAdmin: boolean;
  large: boolean;
  /** No page of their own yet: "Run something from home?". */
  ideas: boolean;
}) {
  const [t, tf, th, ti, alertsNote] = await Promise.all([getTranslations("profile"), getTranslations("flat"), getTranslations("home"), getTranslations("ideas"), alertsRowNote(account, isAdmin)]);
  const confirmed = flat?.state === "confirmed";
  return (
    <ul className="lines">
      <li className="flex gap-3 py-1" data-testid={account ? "profile-you" : undefined}>
        <UserRound className="mt-3.5 size-5.5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          {account && (
            // A long name keeps whole words at 320 px: the link goes under it.
            <div className="flex flex-wrap items-center justify-between gap-x-3 pt-1" data-more-row="edit-profile">
              <h1 className="min-w-0 break-words font-display text-h2 text-ink">{account.fullName}</h1>
              <Link href="/profile/name" prefetch={false} className="pressable inline-flex min-h-11 items-center px-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="edit-profile">
                {t("editProfile")}
              </Link>
            </div>
          )}
          <div data-more-row="tower">
            <TowerEdit initial={account?.profile.tower?.code ?? null} signedIn={!!account} />
          </div>
        </div>
      </li>
      {account && flat && (
        <ListRow
          href="/profile/flat"
          data-more-row="flat"
          data-testid="flat-row"
          icon={confirmed ? <BadgeCheck aria-hidden /> : <Building2 aria-hidden />}
          title={confirmed ? <span className="text-success-ink" data-testid="flat-confirmed">{tf("status.confirmed")}</span> : tf("title")}
          note={confirmed ? undefined : <span className={flat.state === "rejected" || flat.state === "expired" ? "text-danger" : undefined}>{tf(`status.${flat.state}`)}</span>}
        />
      )}
      <li className="flex gap-3" data-more-row="bigger-text">
        <ALargeSmall className="mt-4 size-5.5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <TextSizeSwitch initial={large} />
        </div>
      </li>
      {account && <ListRow href="/profile/settings" data-testid="settings-row" data-more-row="settings" icon={<BellRing aria-hidden />} title={t("settingsN")} note={alertsNote} />}
      {ideas && (
        <li data-testid="ideas-card">
          <Link href="/ideas" prefetch={false} className="pressable flex min-h-15 items-center gap-3 py-2.5" data-testid="ideas-row">
            <Store className="size-5.5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body-strong text-ink">{th("hostRowTitle")}</span>
              <span className="block break-words text-small text-ink-2">{ti("cardBody")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
          {account && (
            <Link href="/onboarding/host?s=1" prefetch={false} data-testid="start-page" className="pressable -mt-2 mb-1 ml-[2.125rem] inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {ti("cardStart")}
            </Link>
          )}
        </li>
      )}
      <li data-more-row="need-help">
        <NeedHelp asRow />
      </li>
      <ListRow href="/profile/help" data-testid="help-row" data-more-row="help" icon={<FileText aria-hidden />} title={t("helpRow")} />
      <li>
        <PrivacyDoor account={account} />
      </li>
    </ul>
  );
}
