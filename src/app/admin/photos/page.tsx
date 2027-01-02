import { withWords } from "@/i18n/words";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { loadAdminGate } from "@/lib/admin/session";
import { adminDate, adminT as t } from "@/lib/admin/t";
import { card } from "@/lib/admin/ui";
import { pagePath, photoUrl, PHOTO_REASONS } from "@/lib/host/rules";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ReadyHosts } from "../ReadyHosts";
import { ModeSwitch, PhotoDecision, type PhotoStrings } from "./PhotoReview";

type Item = {
  photo_id: string;
  business_id: string;
  business_name: string;
  page_code: string;
  business_status: string;
  status: "pending" | "live";
  review_mode: "pre" | "post" | null;
  submitted_at: string | null;
  large_path: string;
  small_path: string;
};

/**
 * /admin/photos (S4): photos waiting (oldest first, hidden from the public until approved), the
 * "New photos" list for post mode, and the review switch. Previews are 2-minute signed links.
 */
async function AdminPhotosPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const supabase = await createSupabaseServer();
  const [queue, mode] = await Promise.all([supabase.rpc("admin_photo_queue"), supabase.rpc("admin_photo_review_mode")]);
  const items = (queue.data ?? []) as Item[];
  const current = mode.data === "post" ? "post" : "pre";
  const storage = new SupabaseStorageAdapter(supabase);
  const base = supabaseConfig()?.url ?? "";
  const withSrc = await Promise.all(
    items.map(async (i) => {
      const link = await storage.signedReadUrl("photo-review", i.large_path, 120);
      // A post-mode photo may already have moved to the public bucket.
      return { ...i, src: link.ok ? link.url : photoUrl(base, i.business_id, i.photo_id, "large") };
    }),
  );
  const waiting = withSrc.filter((i) => i.status === "pending");
  const fresh = withSrc.filter((i) => i.status === "live");

  const strings: PhotoStrings = {
    approve: t("photos.approve"),
    ok: t("photos.ok"),
    reject: t("photos.reject"),
    remove: t("photos.remove"),
    reasonLabel: t("photos.reasonLabel"),
    reasons: Object.fromEntries(PHOTO_REASONS.map((r) => [r, t(`photos.reason.${r}`)])) as PhotoStrings["reasons"],
    noteLabel: t("photos.noteLabel"),
    confirmReject: t("photos.confirmReject"),
    cancel: t("photos.cancel"),
    working: t("photos.working"),
    approved: t("photos.approved"),
    rejected: t("photos.rejected"),
    looked: t("photos.looked"),
    needNote: t("photos.needNote"),
    failed: t("photos.failed"),
  };

  const grid = (list: typeof withSrc, kind: "pending" | "live") => (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {list.map((i) => (
        <li key={i.photo_id} className={`${card} overflow-hidden`} data-testid={kind === "pending" ? "photo-waiting" : "photo-new"}>
          {/* eslint-disable-next-line @next/next/no-img-element -- short signed storage link */}
          <img src={i.src} alt="" className="aspect-[4/3] w-full bg-sand object-contain" />
          <div className="space-y-2 p-4">
            <p className="break-words text-body font-semibold text-ink">{i.business_name}</p>
            <p className="text-small text-ink-3">
              {i.submitted_at ? t("photos.sent", { date: adminDate(i.submitted_at) }) : ""}
              {i.business_status === "live" && (
                <>
                  {" · "}
                  <a href={pagePath(i.page_code, i.business_name)} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-4">
                    {t("photos.viewPage")}
                  </a>
                </>
              )}
            </p>
            <PhotoDecision id={i.photo_id} kind={kind} strings={strings} />
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-10">
      <ReadyHosts />
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="font-display text-h1 text-ink">{t("photos.title")}</h1>
          <p className="text-body font-semibold text-ink-2">{t("photos.waiting", { count: waiting.length })}</p>
        </div>
        <p className="text-small text-ink-3">{t("photos.waitingHint")}</p>
        {waiting.length === 0 ? <p className={`${card} p-6 text-body text-ink-2`}>{t("photos.empty")}</p> : grid(waiting, "pending")}
      </section>

      {(current === "post" || fresh.length > 0) && (
        <section className="space-y-3">
          <h2 className="font-display text-h2 text-ink">{t("photos.newTitle")}</h2>
          <p className="text-small text-ink-3">{t("photos.newHint")}</p>
          {fresh.length === 0 ? <p className={`${card} p-6 text-body text-ink-2`}>{t("photos.empty")}</p> : grid(fresh, "live")}
        </section>
      )}

      {/* The setting sits under the queue: the page opens on the photos waiting, not on a switch (S7b audit). */}
      <section className={`${card} space-y-3 p-4`} data-testid="photo-mode">
        <h2 className="font-display text-h2 text-ink">{t("photos.modeTitle")}</h2>
        <p className="text-body font-semibold text-ink">{current === "pre" ? t("photos.modeNowPre") : t("photos.modeNowPost")}</p>
        <p className="text-small text-ink-2">{current === "pre" ? t("photos.modePre") : t("photos.modePost")}</p>
        <ModeSwitch current={current} labels={{ toPre: t("photos.switchToPre"), toPost: t("photos.switchToPost"), working: t("photos.working"), failed: t("photos.failed") }} />
      </section>
    </div>
  );
}

export default withWords("app/admin/photos/page", AdminPhotosPage);
