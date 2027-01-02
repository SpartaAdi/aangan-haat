import { withWords } from "@/i18n/words";
import { Share2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { MessageSwitch } from "@/components/aangan/WorkSwitch";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { pageUrl } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { CopyShare } from "../../food/CopyShare";
import { Back } from "../../food/ui";

export const metadata = { title: "Share" };
export const dynamic = "force-dynamic";

/** S11b · Share my page: one line + the page link, Copy and Share to WhatsApp (product rule 3). The poster / QR stays under More. */
async function CatalogSharePage() {
  const { page, kind } = await chosenCatalogPage("/host/catalog/share");
  const [t, origin] = await Promise.all([getTranslations("catalog"), appOrigin()]);
  const text = t("shareText", { kind, page: page.name, url: pageUrl(origin, page.page_code, page.name) });
  return (
    <>
      <TopBar main title={t("shareTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <MessageSwitch at={page.id} />
        {page.status !== "live" ? (
          <EmptyState className={kind === "made" ? "empty-cat-made" : "empty-cat-services"} icon={<Share2 />} title={t("shareNotLive")} cta={{ label: t("shareNotLiveCta"), href: "/host" }} />
        ) : (
          <>
            <p className="text-body text-ink-2">{t("shareIntro")}</p>
            <pre className={`msg-bubble px-3.5 py-3 whitespace-pre-wrap break-words font-sans text-body`} data-testid="catalog-share-text">
              {text}
            </pre>
            <CopyShare text={text} testId="catalog-share" />
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/catalog/share/page", CatalogSharePage);
