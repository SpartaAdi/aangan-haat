import { Megaphone, UtensilsCrossed } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { loadFollowCount, loadMenu, loadMyDrop } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { contentProblem } from "@/lib/host/content";
import { endDrop, publishDrop, saveDrop } from "../extras-actions";
import { Back, Problem, card, input, label } from "../ui";
import { TellFollowers } from "./TellFollowers";

export const metadata = { title: "Festive or weekly menu" };
export const dynamic = "force-dynamic";

const ERRORS = ["name", "dates", "order", "items", "save", "notlive"] as const;
type Err = (typeof ERRORS)[number];

/** India date (YYYY-MM-DD) and time (HH:MM) of an instant, for the form's date/time inputs. */
function indiaParts(iso: string): { date: string; time: string } {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
}

/**
 * S11a Part F · a festive or weekly menu ("drop", Q3): a name, an order-by time and an end date on items of her own
 * menu, not a second menu. Save keeps the items off; Publish switches them on and sends one follow alert (≤ 1 a day per
 * follower, decided on the server). After "order by" residents see "Orders closed"; after the end date the nightly job
 * switches the items off. Forms only, no client JS.
 */
export default async function DropPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; saved?: string; live?: string; ended?: string; told?: string; n?: string; od?: string; ot?: string; e2?: string }>;
}) {
  const { supabase, page } = await chosenFoodPage("/host/food/drop");
  const [t, tx, locale, items, drop, followers, sp] = await Promise.all([
    getTranslations("food"),
    getTranslations("content"),
    getLocale(),
    loadMenu(supabase, page.id),
    loadMyDrop(supabase, page.id),
    loadFollowCount(supabase, page.id),
    searchParams,
  ]);
  const bad = sp.e === "content" ? contentProblem("food", sp.n) : null;
  const err = sp.e === "content" ? "save" : ERRORS.includes(sp.e as Err) ? (sp.e as Err) : null;
  const fmt = (iso: string, time: boolean) =>
    new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata", ...(time ? { hour: "numeric", minute: "2-digit" } : {}) }).format(new Date(iso));
  const at = drop ? indiaParts(drop.order_by) : null;
  const v = {
    name: sp.n ?? drop?.name ?? "",
    od: sp.od ?? at?.date ?? "",
    ot: sp.ot ?? at?.time ?? "18:00",
    ends: sp.e2 ?? drop?.ends_on ?? "",
  };
  const status = sp.saved === "1" ? t("dropSaved") : sp.live === "1" ? t("dropLive") : sp.ended === "1" ? t("dropEnded") : sp.told === "1" ? t("told") : null;

  return (
    <>
      <TopBar title={t("dropTitle")} start={<Back href="/host" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("dropTitle")}</h1>
        <p className="text-body text-ink-2">{t("dropIntro")}</p>
        {status && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="drop-status">
            {status}
          </p>
        )}
        <Problem text={bad ? tx(bad.kind, { word: bad.word }) : err ? t(`dropErr.${err}`) : null} />

        {drop && (
          <p className={`${card} text-body font-semibold text-ink`} data-testid="drop-state" data-state={drop.published ? (drop.closed ? "closed" : "live") : "draft"}>
            {drop.name}
            <span className="block text-small font-normal text-ink-2">
              {drop.published ? (drop.closed ? t("dropOver", { date: fmt(drop.ends_on, false) }) : t("dropOn", { date: fmt(drop.order_by, true) })) : t("dropDraft")}
            </span>
          </p>
        )}

        {items.length === 0 ? (
          <EmptyState className="empty-cat-food" icon={<UtensilsCrossed />} title={t("dropNeedItems")} cta={{ label: t("addItem"), href: "/host/food/menu/item" }} />
        ) : (
          <form action={saveDrop} className="space-y-4" data-testid="drop-form">
            <input type="hidden" name="page" value={page.id} />
            <label className="block space-y-1">
              <span className={label}>{t("dropName")}</span>
              <input name="name" required maxLength={40} defaultValue={v.name} className={input} data-testid="drop-name" />
            </label>
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
              <label className="block space-y-1">
                <span className={label}>{t("dropOrderDate")}</span>
                <input type="date" name="order_date" required defaultValue={v.od} className={input} data-testid="drop-order-date" />
              </label>
              <label className="block space-y-1">
                <span className={label}>{t("dropOrderTime")}</span>
                <input type="time" name="order_time" required defaultValue={v.ot} className={input} data-testid="drop-order-time" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className={label}>{t("dropEnds")}</span>
              <input type="date" name="ends_on" required defaultValue={v.ends} className={input} data-testid="drop-ends" />
            </label>
            <fieldset className="space-y-2">
              <legend className={label}>{t("dropItems")}</legend>
              <p className="text-small text-ink-2">{t("dropItemsNote")}</p>
              <ul className="space-y-2">
                {items.map((m) => (
                  <li key={m.id}>
                    <label className={`${card} pressable flex min-h-[52px] items-center gap-3`}>
                      <input type="checkbox" name="item" value={m.id} defaultChecked={!!drop && m.drop === drop.id} className="size-6 shrink-0 accent-brand" data-testid="drop-item" />
                      <span className="min-w-0 flex-1 break-words text-body text-ink">{m.name}</span>
                      <span className="shrink-0 num-value text-h2 text-ink">{rupees(m.price)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <Button type="submit" variant={drop && !drop.published ? "secondary" : "primary"} className="w-full" data-testid="drop-save">
              {t("dropSave")}
            </Button>
          </form>
        )}

        {drop && !drop.published && (
          <form action={publishDrop}>
            <input type="hidden" name="page" value={page.id} />
            <Button type="submit" className="w-full" data-testid="drop-publish">
              <Megaphone aria-hidden />
              {t("dropPublish")}
            </Button>
          </form>
        )}
        {drop?.published && (
          <form action={endDrop}>
            <input type="hidden" name="page" value={page.id} />
            <Button type="submit" variant="secondary" className="w-full" data-testid="drop-end">
              {t("dropEnd")}
            </Button>
          </form>
        )}

        <TellFollowers page={page.id} from="drop" count={followers} />
      </main>
    </>
  );
}
