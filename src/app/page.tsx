import { HandCoins, Search, Sparkles, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { InstallPrompt } from "@/components/aangan/InstallPrompt";
import { TopBar } from "@/components/aangan/TopBar";
import { Toran } from "@/components/aangan/Toran";
import { isDevGalleryEnabled } from "@/lib/env";

function ValueCard({ icon, title, body, tint }: { icon: ReactNode; title: string; body: string; tint: string }) {
  return (
    <li className="flex gap-3.5 rounded-card bg-surface p-4 shadow-card">
      <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-chip [&_svg]:size-6 ${tint}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-body font-semibold text-ink">{title}</h2>
        <p className="mt-0.5 text-small text-ink-2">{body}</p>
      </div>
    </li>
  );
}

export default async function HomePage() {
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  const showGallery = isDevGalleryEnabled();

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-lg px-4 pb-10">
        <Toran className="-mx-4 h-10 w-[calc(100%+2rem)]" />
        <section className="pt-4">
          <p className="text-micro font-semibold uppercase tracking-micro text-brand">{tc("appName")}</p>
          <h1 className="mt-1 font-display text-display text-ink">{t("title")}</h1>
          <p className="mt-2 text-body text-ink-2">{t("subtitle")}</p>
        </section>

        <ul className="mt-6 space-y-3">
          <ValueCard icon={<Search />} title={t("card1Title")} body={t("card1Body")} tint="bg-cat-learn-tint text-cat-learn-ink" />
          <ValueCard icon={<Store />} title={t("card2Title")} body={t("card2Body")} tint="bg-cat-food-tint text-cat-food-ink" />
          <ValueCard icon={<HandCoins />} title={t("card3Title")} body={t("card3Body")} tint="bg-cat-services-tint text-cat-services-ink" />
        </ul>

        <section className="mt-6 rounded-card border border-dashed border-ink-3/30 p-5 text-center">
          <Sparkles className="mx-auto size-7 text-marigold" aria-hidden />
          <h2 className="mt-2 font-display text-h2 text-ink">{t("emptyTitle")}</h2>
          <p className="mt-1 text-body text-ink-2">{t("emptyBody")}</p>
        </section>

        <div className="mt-6">
          <InstallPrompt />
        </div>

        {showGallery && (
          <p className="mt-8 text-center">
            <Link href="/dev/ui" className="inline-flex min-h-11 items-center text-small font-semibold text-brand underline underline-offset-4">
              {t("galleryLink")}
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
