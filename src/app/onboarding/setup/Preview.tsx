import { getTranslations } from "next-intl/server";
import { Batches } from "@/app/p/[code]/[[...slug]]/Batches";
import { CatalogSection } from "@/app/p/[code]/[[...slug]]/CatalogSection";
import { FoodMenu } from "@/app/p/[code]/[[...slug]]/FoodMenu";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import { DOT } from "@/components/aangan/Dotted";
import type { PublicCatalog } from "@/lib/catalog/load";
import type { MenuItem } from "@/lib/food/load";
import type { MyPage } from "@/lib/host/load";
import type { PhotoView } from "@/lib/host/photo-views";
import type { PublicBatch } from "@/lib/host/public";
import { hostStateKeysFor } from "@/lib/host/rules";
import { TYPE_TO_CARD_CATEGORY } from "@/lib/onboarding/catalog";
import { cn } from "@/lib/utils";

/**
 * R4a · The page as neighbours will see it, before it is sent: made of the same parts as the public page, in one frame.
 * A photo that wasn't accepted is not part of it, and the flat never is.
 */
export async function Preview({ page, category, host, photos, batches, menu, catalog }: { page: MyPage; category: string; host: string; photos: PhotoView[]; batches: PublicBatch[]; menu: MenuItem[] | null; catalog: PublicCatalog | null }) {
  const [t, ts, tl, tp] = await Promise.all([getTranslations("pub"), getTranslations("states"), getTranslations("listing"), getTranslations("photos")]);
  const c = TYPE_TO_CARD_CATEGORY[page.type];
  const shown = photos.filter((p) => p.status !== "rejected" && p.src);
  const place = page.location_kind === "clubhouse" ? tl("clubhouse") : tl("tower", { code: page.tower?.code ?? "" });
  const states = hostStateKeysFor(page.type).filter((k) => typeof page.host_answers?.[k] === "boolean");
  return (
    <article className="overflow-hidden rounded-sheet bg-surface shadow-card" data-testid="page-preview">
      {shown.length > 0 && (
        <ul className="flex snap-x gap-1 overflow-x-auto" aria-label={tp("title")}>
          {shown.map((p) => (
            <li key={p.id} className={cn("h-40 shrink-0 snap-start bg-sand", shown.length === 1 ? "w-full" : "w-[86%]")}>
              {/* eslint-disable-next-line @next/next/no-img-element -- signed storage link, for the host alone */}
              <img src={p.src!} alt="" className="size-full object-cover" />
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-4 p-4">
        <header>
          <h2 className="font-display text-h1 leading-tight text-ink [overflow-wrap:anywhere]">{page.name}</h2>
          <p className="mt-1 text-body text-ink-2 [overflow-wrap:anywhere]">
            <CategoryIcon category={c} className={cn("mr-1.5 inline size-4 align-[-0.125em]", categoryClasses[c].ink)} />
            {category}
            {host && (
              <>
                {DOT}
                {t("by", { name: host })}
              </>
            )}
            {DOT}
            <span className="font-semibold whitespace-nowrap text-ink">{place}</span>
          </p>
        </header>
        {batches.length > 0 && <Batches batches={batches} waitlists={new Map()} />}
        {menu && menu.length > 0 && <FoodMenu items={menu} fssaiNo={null} />}
        {catalog && catalog.items.length > 0 && <CatalogSection catalog={catalog} kind={page.type === "made" ? "made" : "service"} host={host} tower={page.tower?.code ?? null} awayText={null} photoBase={null} pageId={page.id} />}
        {states.length > 0 && (
          <section>
            <h3 className="text-small font-semibold text-ink-2">{ts("titleN")}</h3>
            <ul className="mt-1 grid gap-x-4 gap-y-1 text-small min-[380px]:grid-cols-2">
              {states.map((k) => (
                <li key={k} className="flex justify-between gap-2">
                  <span className="min-w-0 break-words text-ink-2">{ts(`items.${k === "camera" && page.type !== "class" && page.type !== "event" ? "cameraWork" : k}`)}</span>
                  <b className="shrink-0 text-ink">{page.host_answers?.[k] ? ts("yes") : ts("no")}</b>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
