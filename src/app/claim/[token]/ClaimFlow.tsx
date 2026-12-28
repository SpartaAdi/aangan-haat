"use client";

import { CircleCheck, Clock, Link2Off, MessageCircleQuestion, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ListingCard } from "@/components/aangan/ListingCard";
import { Button } from "@/components/ui/button";
import { TYPE_TO_CARD_CATEGORY, type BusinessType } from "@/lib/onboarding/catalog";
import { claimAccept, claimAskConfirm, claimReject, type ClaimOutcome } from "../actions";

export type ClaimPreview = {
  state: "ok" | "used" | "claimed" | "revoked" | "expired" | "invalid";
  is_mine: boolean;
  name: string | null;
  type: BusinessType | null;
  category: string | null;
  category_other: string | null;
  tower: string | null;
  timings_note: string | null;
  contact_name: string | null;
  has_phone: boolean;
  phone_matches: boolean;
};

type Screen = "preview" | "sure" | Exclude<ClaimOutcome, "failed">;

function Outcome({ icon, title, body, tone = "brand", children }: { icon: ReactNode; title: string; body: string; tone?: "brand" | "success" | "warn"; children?: ReactNode }) {
  const tint = tone === "success" ? "bg-success-tint text-success-ink" : tone === "warn" ? "bg-wait text-warn-ink" : "bg-brand-tint text-brand";
  return (
    <section className="step-enter space-y-3" role="status">
      <div aria-hidden className={`grid size-16 place-items-center rounded-pill [&_svg]:size-8 ${tint}`}>{icon}</div>
      <h1 className="font-display text-h1 text-ink">{title}</h1>
      <p className="text-body text-ink-2">{body}</p>
      {children}
    </section>
  );
}

/** "Is this your business?" → Yes / Not mine, and every answer the database can give back. */
export function ClaimFlow({ token, preview, hostName }: { token: string; preview: ClaimPreview; hostName: string }) {
  const t = useTranslations("claim");
  const tc = useTranslations("hostCategories");
  const initial: Screen = preview.state === "ok" ? "preview" : preview.state === "claimed" ? "claimed_other" : preview.state;
  const [screen, setScreen] = useState<Screen>(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const act = async (fn: (token: string) => Promise<ClaimOutcome>) => {
    setBusy(true);
    setFailed(false);
    const r = await fn(token).catch((): ClaimOutcome => "failed");
    setBusy(false);
    if (r === "failed") return setFailed(true);
    setScreen(r);
  };

  const goToPage = (
    <Button asChild>
      <Link href="/host">{t("goToPage")}</Link>
    </Button>
  );
  // R4a: what the flyer didn't say is asked right away; it ends on "Check and send", like every new page.
  const carryOn = (
    <Button asChild>
      <Link href="/onboarding/setup" data-testid="claim-carry-on">
        {t("carryOn")}
      </Link>
    </Button>
  );
  const home = (
    <Button asChild variant="secondary">
      <Link href="/">{t("home")}</Link>
    </Button>
  );
  const ask = (
    <Button onClick={() => act(claimAskConfirm)} disabled={busy}>
      {busy ? t("working") : t("askConfirm")}
    </Button>
  );
  const problem = failed && (
    <p role="alert" className="text-body text-danger">
      {t("failed")}
    </p>
  );

  switch (screen) {
    case "claimed":
      return <Outcome icon={<CircleCheck />} tone="success" title={t("claimedTitle")} body={t("claimedBody")}>{carryOn}</Outcome>;
    case "mismatch":
      return <Outcome icon={<ShieldAlert />} tone="warn" title={t("mismatchTitle")} body={t("mismatchBody")}>{ask}{problem}</Outcome>;
    case "no_phone":
      return <Outcome icon={<ShieldAlert />} tone="warn" title={t("noPhoneTitle")} body={t("noPhoneBody")}>{ask}{problem}</Outcome>;
    case "asked":
      return <Outcome icon={<Clock />} title={t("askedTitle")} body={t("askedBody")}>{home}</Outcome>;
    case "rejected":
      return <Outcome icon={<MessageCircleQuestion />} title={t("rejectedTitle")} body={t("rejectedBody")}>{home}</Outcome>;
    case "used":
      return preview.is_mine ? (
        <Outcome icon={<CircleCheck />} title={t("state.usedTitle")} body={t("state.mineBody")}>{goToPage}</Outcome>
      ) : (
        <Outcome icon={<Link2Off />} title={t("state.usedTitle")} body={t("state.usedBody")}>{home}</Outcome>
      );
    case "claimed_other":
      return <Outcome icon={<Link2Off />} title={t("state.claimedTitle")} body={t("state.claimedBody")}>{home}</Outcome>;
    case "revoked":
    case "expired":
    case "invalid":
      return <Outcome icon={<Link2Off />} title={t(`state.${screen}Title`)} body={t(`state.${screen}Body`)}>{home}</Outcome>;
  }

  // preview / sure
  const type = preview.type ?? "class";
  return (
    <section className="step-enter space-y-4">
      <h1 className="font-display text-h1 text-ink">{preview.contact_name ? t("previewTitle", { name: preview.contact_name }) : t("previewTitleNoName")}</h1>
      <ListingCard
        title={preview.name ?? ""}
        hostName={preview.phone_matches ? hostName : (preview.contact_name ?? "")}
        category={TYPE_TO_CARD_CATEGORY[type]}
        place={{ kind: "tower", code: preview.tower ?? "" }}
        facts={[preview.category === "other" || !preview.category ? (preview.category_other ?? "") : tc(preview.category as "dance")].filter(Boolean)}
      />
      {preview.timings_note && (
        <p className="rounded-card bg-surface px-4 py-3 text-body text-ink shadow-card">
          <span className="block text-small font-semibold text-ink-2">{t("timings")}</span>
          <span className="break-words">{preview.timings_note}</span>
        </p>
      )}
      <h2 className="font-display text-h2 text-ink">{t("question")}</h2>
      {screen === "sure" ? (
        <div className="space-y-3 rounded-card border-[1.5px] border-danger/40 bg-surface p-4" role="alertdialog" aria-label={t("no")}>
          <p className="text-body text-ink">{t("notMineSure")}</p>
          <Button variant="danger" onClick={() => act(claimReject)} disabled={busy}>
            {busy ? t("working") : t("notMineYes")}
          </Button>
          <Button variant="ghost" size="md" className="w-full" onClick={() => setScreen("preview")} disabled={busy}>
            {t("back")}
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Button onClick={() => act(claimAccept)} disabled={busy} data-testid="claim-yes">
            {busy ? t("working") : t("yes")}
          </Button>
          <Button variant="ghost" size="md" className="w-full" onClick={() => setScreen("sure")} disabled={busy}>
            {t("no")}
          </Button>
          <p className="text-center text-small text-ink-3">{t("reassure")}</p>
        </div>
      )}
      {problem}
    </section>
  );
}
