import { withWords } from "@/i18n/words";
import { ShieldAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { loadPhotoViews } from "@/lib/host/photo-views";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { PhotoManager } from "./PhotoManager";

export const metadata = { title: "Photos" };
export const dynamic = "force-dynamic";

/**
 * Photos of the space (S4): 2–6, no children. Live photos come from the public bucket; photos under
 * review are shown to her only, through 2-minute signed links from the private review bucket.
 */
async function PhotosPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/photos");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const [t, views] = await Promise.all([getTranslations("photos"), loadPhotoViews(supabase, page.id)]);

  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("intro")}</p>
        <div className="flex gap-3 rounded-card border-[1.5px] border-warn/40 bg-surface p-4" role="note">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
          <div>
            <p className="text-body font-semibold text-ink">{t("noChildren")}</p>
            <p className="mt-0.5 text-small text-ink-2">{t("noPersonal")}</p>
          </div>
        </div>
        <PhotoManager pageId={page.id} photos={views} paused={page.status === "paused"} />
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

export default withWords("app/host/photos/page", PhotosPage);
