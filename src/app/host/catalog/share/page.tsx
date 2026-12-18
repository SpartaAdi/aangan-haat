import { Share2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { pageUrl } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { CopyShare } from "../../food/CopyShare";
import { Back, card } from "../../food/ui";

export const metadata = { title: "Share" };
export const dynamic = "force-dynamic";

/** S11b · Share my page: one line + the page link, Copy and Share to WhatsApp (product rule 3). The poster / QR stays under More. */
export default async function CatalogSharePage() {
  const { page, kind } = await chosenCatalogPage("/host/catalog/share");
  const [t, origin] = await Promise.all([getTranslations("catalog"), appOrigin()]);
  const text = t("shareText", { kind, page: page.name, url: pageUrl(origin, page.page_code, page.name) });
  return (
    <>
      <TopBar title={t("shareTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("shareTitle")}</h1>
        {page.status !== "live" ? (
          <EmptyState className={kind === "made" ? "empty-cat-made" : "empty-cat-services"} icon={<Share2 />} title={t("shareNotLive")} cta={{ label: t("shareNotLiveCta"), href: "/host" }} />
        ) : (
          <>
            <p className="text-body text-ink-2">{t("shareIntro")}</p>
            <pre className={`${card} whitespace-pre-wrap break-words font-sans text-body text-ink`} data-testid="catalog-share-text">
              {text}
            </pre>
            <CopyShare text={text} testId="catalog-share" />
          </>
        )}
      </main>
    </>
  );
}
