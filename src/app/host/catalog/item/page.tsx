import { withWords } from "@/i18n/words";
import { SafeForm } from "@/components/aangan/KeepForm";
import { getTranslations } from "next-intl/server";
import { PriceHelp } from "@/components/aangan/price/PriceHelp";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { loadCatalogMine } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { contentProblem } from "@/lib/host/content";
import { photoUrl } from "@/lib/host/rules";
import { supabaseConfig } from "@/lib/supabase/config";
import { Back, Problem, input, label } from "../../food/ui";
import { deleteCatalogItem, saveCatalogItem } from "../actions";

export const metadata = { title: "Item" };
export const dynamic = "force-dynamic";

const ERR = {
  name: "errName",
  price: "errPrice",
  content: "errGeneric",
  mode: "errMode",
  stock_n: "errStockN",
  lead: "errLead",
  full: "errFull",
  save: "errGeneric",
} as const;

const chip =
  "pressable inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-line bg-surface px-3 text-body text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";

/**
 * S11b · Add / edit one service or made-at-home item. A plain form (no client JS). Made: "N in stock" or "Made to
 * order · ready in N days" (exactly one), and optionally one of the page's own photos (Qa: shown once approved).
 */
async function CatalogItemPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { supabase, page, kind } = await chosenCatalogPage("/host/catalog/item");
  const [t, tf, tx, sp, mine] = await Promise.all([getTranslations("catalog"), getTranslations("food"), getTranslations("content"), searchParams, loadCatalogMine(supabase, page.id)]);
  const item = sp.id ? mine.items.find((m) => m.id === sp.id) : undefined;
  if (sp.id && !item) redirect("/host/catalog");
  const bad = sp.e === "content" ? contentProblem(kind, sp.n, sp.u, sp.o) : null;
  const err = bad ? tx(bad.kind, { word: bad.word }) : sp.e && sp.e in ERR ? t(ERR[sp.e as keyof typeof ERR], { kind }) : null;
  const title = item ? t("editItem", { kind }) : t("addItem", { kind });
  const back = sp.e ? sp : null;
  const v = {
    name: back ? (back.n ?? "") : (item?.name ?? ""),
    price: back ? (back.p ?? "") : item ? String(item.price / 100) : "",
    unit: back ? (back.u ?? "") : (item?.unit ?? ""),
    note: back ? (back.o ?? "") : (item?.note ?? ""),
    mode: back ? back.m : item ? (item.lead !== null ? "order" : "stock") : "stock",
    stock: back ? (back.s ?? "") : item?.stock !== null && item?.stock !== undefined ? String(item.stock) : "",
    lead: back ? (back.l ?? "") : item?.lead ? String(item.lead) : "",
    photo: back ? (back.ph ?? "") : (item?.photo_set ?? ""),
  };
  const url = supabaseConfig()?.url ?? "";
  return (
    <>
      <TopBar main title={title} start={<Back href="/host/catalog" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <Problem text={err} />
        <SafeForm action={saveCatalogItem} failed={tf("dropErr.save")} className="space-y-5" data-testid="catalog-form">
          <input type="hidden" name="page" value={page.id} />
          <input type="hidden" name="kind" value={kind} />
          {item && <input type="hidden" name="item" value={item.id} />}
          <div className="space-y-1.5">
            <label htmlFor="name" className={label}>{t("itemName", { kind })}</label>
            <input id="name" name="name" className={input} defaultValue={v.name} maxLength={60} placeholder={t("itemNameHint", { kind })} required />
          </div>
          {/* The two boxes stand level, also when one label takes two lines. */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            <div className="row-span-3 grid grid-rows-subgrid">
              <label htmlFor="price" className={`${label} self-end`}>{tf("price")}</label>
              <input id="price" name="price" className={input} inputMode="decimal" defaultValue={v.price} required />
              <PriceHelp per="item" target="price" />
            </div>
            <div className="row-span-3 grid grid-rows-subgrid">
              <label htmlFor="unit" className={`${label} self-end`}>{t("unit", { kind })}</label>
              <input id="unit" name="unit" className={input} defaultValue={v.unit} maxLength={20} placeholder={t("unitHint", { kind })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="note" className={label}>{t("note")}</label>
            <input id="note" name="note" className={input} defaultValue={v.note} maxLength={80} placeholder={t("noteHint", { kind })} />
          </div>

          {kind === "made" && (
            <>
              <fieldset className="space-y-2">
                <legend className={label}>{t("modeTitle")}</legend>
                <label className={`${chip} w-full`}>
                  <input type="radio" name="mode" value="stock" defaultChecked={v.mode === "stock"} className="size-5 accent-brand" data-testid="mode-stock" />
                  <span className="min-w-0 flex-1">{t("modeStock")}</span>
                  <input name="stock" aria-label={t("modeStockN")} className="min-h-11 w-20 rounded-chip border-[1.5px] border-field bg-surface px-2 text-body text-ink" inputMode="numeric" pattern="[0-9]*" maxLength={3} defaultValue={v.stock} data-testid="stock-n" />
                </label>
                <label className={`${chip} w-full`}>
                  <input type="radio" name="mode" value="order" defaultChecked={v.mode === "order"} className="size-5 accent-brand" data-testid="mode-order" />
                  <span className="min-w-0 flex-1">{t("modeOrder")}</span>
                  <input name="lead" aria-label={t("modeOrderN")} className="min-h-11 w-20 rounded-chip border-[1.5px] border-field bg-surface px-2 text-body text-ink" inputMode="numeric" pattern="[0-9]*" maxLength={2} defaultValue={v.lead} data-testid="lead-n" />
                </label>
                <p className="text-small text-ink-3">{t("modeNote")}</p>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className={label}>{t("photoTitle")}</legend>
                <p className="text-small text-ink-2">{t("photoNote")}</p>
                {mine.photos.length === 0 ? (
                  <p className="text-small text-ink-3">{t("photoNone")}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <label className={chip}>
                      <input type="radio" name="photo" value="" defaultChecked={!v.photo} className="size-5 accent-brand" />
                      {t("photoNo")}
                    </label>
                    {mine.photos.map((ph, i) => (
                      <label key={ph.id} className={`${chip} p-1 pr-3`}>
                        <input type="radio" name="photo" value={ph.id} defaultChecked={v.photo === ph.id} className="size-5 accent-brand" data-testid="photo-pick" />
                        {ph.live && url ? (
                          // eslint-disable-next-line @next/next/no-img-element -- public bucket file, no image service (S4)
                          <img src={photoUrl(url, page.id, ph.id, "small")} alt={t("photoN", { n: i + 1 })} width={48} height={48} className="size-12 rounded-chip object-cover" />
                        ) : (
                          <span className="text-small">{t("photoReview", { n: i + 1 })}</span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            </>
          )}

          <Button type="submit" data-testid="save-catalog-item">{tf("saveItem")}</Button>
        </SafeForm>
        {item && (
          <form action={deleteCatalogItem}>
            <input type="hidden" name="item" value={item.id} />
            <Button type="submit" variant="dangerOutline" size="md" className="w-full" data-testid="delete-catalog-item">
              {tf("deleteItem")}
            </Button>
          </form>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/catalog/item/page", CatalogItemPage);
