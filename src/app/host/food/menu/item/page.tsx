import { withWords } from "@/i18n/words";
import { SafeForm } from "@/components/aangan/KeepForm";
import { getTranslations } from "next-intl/server";
import { PriceHelp } from "@/components/aangan/price/PriceHelp";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { loadMenu } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { ALLERGENS } from "@/lib/food/rules";
import { contentProblem } from "@/lib/host/content";
import { deleteMenuItem, saveMenuItem } from "../../actions";
import { Back, Problem, VegMark, input, label } from "../../ui";

export const metadata = { title: "Menu item" };
export const dynamic = "force-dynamic";

const ERR = { name: "errName", price: "errPrice", mark: "errMark", allergens: "errAllergens", eggmark: "errEggMark", content: "errGeneric", full: "errFull", save: "errGeneric", max: "errGeneric" } as const;

const chip =
  "pressable inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-line bg-surface px-3 text-body text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";

/**
 * S11a Part A · Add / edit one menu item. A plain form (no client JS): the veg/egg mark and an allergen choice are
 * required (refused here and in the database); "None of these" stands alone.
 */
async function MenuItemPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/menu/item");
  const [t, tx, sp, items] = await Promise.all([getTranslations("food"), getTranslations("content"), searchParams, loadMenu(supabase, page.id)]);
  const item = sp.id ? items.find((m) => m.id === sp.id) : undefined;
  if (sp.id && !item) redirect("/host/food/menu");
  const bad = sp.e === "content" ? contentProblem("food", sp.n, sp.u, sp.sn) : null;
  const err = bad ? tx(bad.kind, { word: bad.word }) : sp.e && sp.e in ERR ? t(ERR[sp.e as keyof typeof ERR]) : null;
  const title = item ? t("editItem") : t("addItem");
  // Back from a problem: what she typed wins over the saved item.
  const back = sp.e ? sp : null;
  const v = {
    name: back ? (back.n ?? "") : (item?.name ?? ""),
    price: back ? (back.p ?? "") : item ? String(item.price / 100) : "",
    unit: back ? (back.u ?? "") : (item?.unit ?? ""),
    veg: back ? back.v : item?.veg,
    allergens: back ? (back.a ?? "").split(",").filter(Boolean) : ((item?.allergens ?? []) as string[]),
    keeps: back ? back.s === "keeps" : !!item?.shelf,
    shelf: back ? (back.sn ?? "") : (item?.shelf ?? ""),
    max: back ? (back.m ?? "") : item?.max ? String(item.max) : "",
  };
  const has = (a: string) => v.allergens.includes(a);
  return (
    <>
      <TopBar main title={title} start={<Back href="/host/food/menu" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <Problem text={err} />
        <SafeForm action={saveMenuItem} failed={t("dropErr.save")} className="space-y-5" data-testid="item-form">
          <input type="hidden" name="page" value={page.id} />
          {item && <input type="hidden" name="item" value={item.id} />}
          <div className="space-y-1.5">
            <label htmlFor="name" className={label}>{t("itemName")}</label>
            <input id="name" name="name" className={input} defaultValue={v.name} maxLength={60} placeholder={t("itemNameHint")} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="price" className={label}>{t("price")}</label>
              <input id="price" name="price" className={input} inputMode="decimal" defaultValue={v.price} required />
              <PriceHelp per="item" target="price" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="unit" className={label}>{t("unit")}</label>
              <input id="unit" name="unit" className={input} defaultValue={v.unit} maxLength={20} placeholder={t("unitHint")} />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className={label}>{t("vegMark")}</legend>
            <div className="flex flex-wrap gap-2">
              {(["veg", "egg"] as const).map((m) => (
                <label key={m} className={chip}>
                  <input type="radio" name="veg" value={m} defaultChecked={v.veg === m} className="size-5 accent-brand" data-testid={`mark-${m}`} />
                  <VegMark veg={m} label={m === "veg" ? t("veg") : t("egg")} />
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className={label}>{t("allergensTitle")}</legend>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => (
                <label key={a} className={chip}>
                  <input type="checkbox" name="allergens" value={a} defaultChecked={has(a)} className="size-5 accent-brand" data-testid={`allergen-${a}`} />
                  {t(`allergen.${a}`)}
                </label>
              ))}
              <label className={chip}>
                <input type="checkbox" name="allergens" value="none" defaultChecked={has("none")} className="size-5 accent-brand" data-testid="allergen-none" />
                {t("allergenNone")}
              </label>
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className={label}>{t("shelfTitle")}</legend>
            <div className="flex flex-wrap gap-2">
              <label className={chip}>
                <input type="radio" name="shelf" value="fresh" defaultChecked={!v.keeps} className="size-5 accent-brand" />
                {t("fresh")}
              </label>
              <label className={chip}>
                <input type="radio" name="shelf" value="keeps" defaultChecked={v.keeps} className="size-5 accent-brand" data-testid="shelf-keeps" />
                {t("keeps")}
              </label>
            </div>
            <input name="shelf_note" aria-label={t("keeps")} className={input} defaultValue={v.shelf} maxLength={60} placeholder={t("shelfHint")} />
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="max" className={label}>{t("maxTitle")}</label>
            <input id="max" name="max" className={input} inputMode="numeric" pattern="[0-9]*" defaultValue={v.max} />
            <p className="text-small text-ink-2">{t("maxHint")}</p>
          </div>

          <Button type="submit" data-testid="save-item">{t("saveItem")}</Button>
        </SafeForm>
        {item && (
          <form action={deleteMenuItem}>
            <input type="hidden" name="item" value={item.id} />
            <Button type="submit" variant="dangerOutline" size="md" className="w-full" data-testid="delete-item">
              {t("deleteItem")}
            </Button>
          </form>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/food/menu/item/page", MenuItemPage);
