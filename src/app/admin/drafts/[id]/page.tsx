import { withWords } from "@/i18n/words";
import Link from "next/link";
import { notFound } from "next/navigation";
import { categoryLabels } from "@/lib/admin/categories";
import { loadDrafts } from "@/lib/admin/drafts";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, messageStrings } from "@/lib/admin/ui";
import { MessageButton } from "../../MessageButton";
import { DraftForm } from "../DraftForm";

/** /admin/drafts/[id] (S3b): edit / delete an unclaimed draft, and send its claim link. */
async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { id } = await params;
  const d = (await loadDrafts()).find((x) => x.id === id);
  if (!d) notFound();
  const claimed = d.link_state === "claimed";

  return (
    <section className="max-w-4xl space-y-5">
      <Link href="/admin/drafts" className="inline-flex min-h-11 items-center text-body font-semibold text-brand underline-offset-4 hover:underline">
        {t("drafts.back")}
      </Link>
      <div className="space-y-1">
        <h1 className="break-words font-display text-h1 text-ink">{d.name}</h1>
        <p className="text-small text-ink-3">
          {t(`common.type.${d.type}`)} · {d.tower} · {t(`drafts.source.${d.source}`)}
          {d.expires_at && <> · {t("drafts.col.expires")} {adminDay(d.expires_at)}</>}
        </p>
        {d.flagged_not_mine_at && <p className="text-body font-semibold text-danger">{t("drafts.flagged")}</p>}
        {d.claim_asked && (
          <p className="text-body font-semibold text-warn">
            <Link href="/admin/requests" className="underline underline-offset-4">{t("drafts.asked")}</Link>
          </p>
        )}
      </div>

      {claimed ? (
        <div className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid="claimed-note">
          <p className="text-body text-ink">{t("drafts.claimedNote", { date: adminDay(d.claimed_at ?? d.created_at), name: d.owner_name ?? t("common.dash") })}</p>
          {d.admin_note && (
            <p className="text-small text-ink-2">
              {t("drafts.noteAfterClaim")} {d.admin_note}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="claim-panel">
            <h2 className="font-display text-h2 text-ink">{t("drafts.claimTitle")}</h2>
            <p className="text-small text-ink-3">{t("drafts.claimHint")}</p>
            <p className="text-small text-ink-2" data-testid="link-state">
              {d.link_state === "live" && d.link_expires_at ? t("drafts.link.live", { date: adminDay(d.link_expires_at) }) : t(`drafts.link.${d.link_state}`)}
            </p>
            <MessageButton
              target={{ kind: "claim", id: d.id }}
              label={d.link_state === "none" ? t("drafts.makeLink") : t("drafts.newLink")}
              strings={messageStrings(t.raw("drafts.linkMade") as string)}
            />
          </div>
          <h2 className="font-display text-h2 text-ink">{t("drafts.editTitle")}</h2>
          <DraftForm
            id={d.id}
            phoneLast4={d.phone_last4}
            categoryLabels={categoryLabels()}
            initial={{
              business_name: d.name,
              type: d.type,
              category: d.category,
              category_other: d.category_other ?? "",
              tower: d.tower ?? "",
              contact_phone: "",
              contact_name: d.contact_name ?? "",
              timings_note: d.timings_note ?? "",
              claim_language: d.claim_language,
              seen_on: d.seen_on,
              admin_note: d.admin_note ?? "",
            }}
          />
        </>
      )}
    </section>
  );
}

export default withWords("app/admin/drafts/[id]/page", DraftPage);
