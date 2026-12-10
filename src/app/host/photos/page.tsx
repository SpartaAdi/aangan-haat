import { ShieldAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage, loadMyPhotos } from "@/lib/host/load";
import { photoUrl } from "@/lib/host/rules";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { PhotoManager, type PhotoView } from "./PhotoManager";

export const metadata = { title: "Photos" };
export const dynamic = "force-dynamic";

/**
 * Photos of the space (S4): 2–6, no children. Live photos come from the public bucket; photos under
 * review are shown to her only, through 2-minute signed links from the private review bucket.
 */
export default async function PhotosPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/photos");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const [t, photos] = await Promise.all([getTranslations("photos"), loadMyPhotos(supabase, page.id)]);
  const base = supabaseConfig()?.url ?? "";
  const storage = new SupabaseStorageAdapter(supabase);

  const views: PhotoView[] = await Promise.all(
    photos.map(async (p) => {
      let src: string | null = null;
      if (p.status === "live" && p.moved_at) src = photoUrl(base, p.business_id, p.id, "small");
      else if (p.status === "pending" || p.status === "live") {
        const link = await storage.signedReadUrl("photo-review", `${p.business_id}/${p.id}_s.jpg`, 120);
        src = link.ok ? link.url : null;
      }
      return { id: p.id, status: p.status === "live" ? "live" : p.status === "pending" ? "pending" : "rejected", src, reason: p.reason, note: p.reason_note };
    }),
  );

  return (
    <>
      <TopBar title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
        <p className="text-body text-ink-2">{t("intro")}</p>
        <div className="flex gap-3 rounded-card border-[1.5px] border-warn/40 bg-surface p-4" role="note">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
          <div>
            <p className="text-body font-semibold text-ink">{t("noChildren")}</p>
            <p className="mt-0.5 text-small text-ink-2">{t("noPersonal")}</p>
          </div>
        </div>
        <PhotoManager photos={views} paused={page.status === "paused"} />
        {/* Ideas after Add photo: the one action comes first; the no-children rule stays above it (S7b audit). */}
        {views.length < 2 && (
          <section className="rounded-card bg-surface p-4 shadow-card">
            <h2 className="text-small font-semibold text-ink-3">{t("ideasTitle")}</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-body text-ink-2">
              {(["s1", "s2", "s3"] as const).map((k) => (
                <li key={k}>{t(`ideas.${k}`)}</li>
              ))}
            </ul>
          </section>
        )}
        {views.some((v) => v.status === "pending") && <p className="text-small text-ink-3">{t("reviewNote")}</p>}
      </main>
    </>
  );
}
