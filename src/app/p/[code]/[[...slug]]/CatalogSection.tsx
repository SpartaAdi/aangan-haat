import { DOT } from "@/components/aangan/Dotted";
import { CalendarOff, Home, MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { StockFact } from "@/app/host/catalog/ui";
import type { PublicCatalog } from "@/lib/catalog/load";
import { rupees } from "@/lib/food/rules";
import { photoUrl } from "@/lib/host/rules";
import { cn } from "@/lib/utils";

/**
 * S11b · what a service / made-at-home page offers: price + unit, note, "3 in stock" / "Sold out" / "Ready in 5
 * days", one approved photo per item. Where (services): at her home shows the tower only, never the flat. Away
 * until a date: said plainly at the top. No items yet: "Ask {host} on WhatsApp" (pages live before S11b stay live).
 */
export async function CatalogSection({
  catalog,
  kind,
  host,
  tower,
  awayText,
  photoBase,
  pageId,
}: {
  catalog: PublicCatalog;
  kind: "service" | "made";
  host: string;
  tower: string | null;
  awayText: string | null;
  photoBase: string | null;
  pageId: string;
}) {
  const t = await getTranslations("catalog");
  const serves = catalog.serves_at ?? [];
  return (
    <section className="space-y-3" data-testid="public-catalog" data-kind={kind}>
      {awayText && (
        <p className="flex items-center gap-2 rounded-card bg-brand-tint p-3 text-body font-semibold text-ink" data-testid="public-away">
          <CalendarOff className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 break-words">{awayText}</span>
        </p>
      )}
      <h2 className="font-display text-h2 text-ink">{t("pubTitle", { kind })}</h2>
      {kind === "service" && serves.length > 0 && (
        <ul className="flex flex-wrap gap-2" data-testid="public-where">
          {serves.includes("home") && (
            <li className="inline-flex items-center gap-1.5 rounded-chip bg-chip-neutral px-3 py-1.5 text-small font-semibold text-ink" data-testid="where-home-chip">
              <MapPin className="size-4 shrink-0 text-ink-2" aria-hidden />
              {tower ? t("whereHome", { tower }) : t("whereHomeNoTower")}
            </li>
          )}
          {serves.includes("visit") && (
            <li className="inline-flex items-center gap-1.5 rounded-chip bg-chip-neutral px-3 py-1.5 text-small font-semibold text-ink" data-testid="where-visit-chip">
              <Home className="size-4 shrink-0 text-ink-2" aria-hidden />
              {t("whereVisit")}
            </li>
          )}
        </ul>
      )}
      {catalog.items.length === 0 ? (
        <p className="text-body text-ink-2" data-testid="catalog-ask">{t("pubAsk", { name: host })}</p>
      ) : (
        <ul className="lines">
          {catalog.items.map((i) => (
            <li key={i.id} className={cn("flex gap-3 py-3", i.kind === "made" && i.lead === null && (i.stock ?? 0) === 0 && "opacity-70")} data-testid="public-catalog-item">
              {i.photo && photoBase && (
                // Approved page photo only (business_photo live); never a child (rule 7 is checked at photo review).
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl(photoBase, pageId, i.photo, "small")} alt="" width={72} height={72} loading="lazy" className="size-18 shrink-0 rounded-chip object-cover" />
              )}
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words text-body-strong text-ink">{i.name}</span>
                  <span className="max-w-[55%] shrink-0 text-right text-small text-ink-2">
                    <span className="num-value text-h2 text-ink">{rupees(i.price)}</span>
                  {i.unit && (/^\d/.test(i.unit) ? DOT : " ")}
                  {i.unit}
                  </span>
                </p>
                {i.note && <p className="mt-1 break-words text-small text-ink-2">{i.note}</p>}
                <StockFact item={i} className="mt-1.5" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
