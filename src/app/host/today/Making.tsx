import { ChevronRight, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PageLink } from "@/components/aangan/PageLink";
import type { CatalogJob } from "@/lib/catalog/load";
import type { FoodDay, TiffinDay } from "@/lib/food/load";
import { byPickup, toMake } from "@/lib/food/pickup";
import { pageDoor } from "@/lib/host/work";
import type { MyPage } from "@/lib/host/load";
import { JobRow } from "../catalog/JobRow";
import { OrderRow } from "../food/OrderRow";
import { MakeLine } from "../food/RecordRow";
import { Lead, LeadButton, LeadNote, LeadTitle } from "./Lead";

export type FoodPart = { page: MyPage; day: FoodDay; dishes: number; unpaid: number };
export type CatalogPart = { page: MyPage; jobs: CatalogJob[]; items: number; unpaid: number };

/** Lines before "See all": all the room is hers on a food page; beside classes only the first three. */
const ALONE = 6;
const BESIDE = 3;
/** Dishes on the first card before it gets longer than the card should be. */
const DISHES = 7;

const openOrders = (d: FoodDay) => d.orders.filter((o) => o.status !== "collected");
export const hasOpenOrders = (f: FoodPart) => openOrders(f.day).length > 0;

/** "3 × Dal" line by line, the number strong: read from two metres away at the stove. */
function BigList({ items }: { items: { name: string; qty: number }[] }) {
  const more = items.length > DISHES ? `+${items.length - DISHES}` : null;
  return (
    <ul className="space-y-0.5 font-display text-h1 leading-tight" data-testid="lead-make">
      {items.slice(0, DISHES).map((x) => (
        <li key={x.name} className="flex gap-2">
          <span className="num-value shrink-0">{x.qty} ×</span>
          <span className="min-w-0 break-words">{x.name}</span>
        </li>
      ))}
      {more && <li className="text-body text-lead-sub">{more}</li>}
    </ul>
  );
}


/** The first card of a kitchen: what to make for the earliest pickup that is still open, and Add order. */
export async function FoodLead({ food, pages }: { food: FoodPart; pages: MyPage[] }) {
  const t = await getTranslations("queue");
  const tf = await getTranslations("food");
  const next = byPickup(openOrders(food.day))[0];
  const tiffin = food.day.tiffin.filter((x) => x.count > 0).map((x) => ({ name: tf("tiffinPrep", { plan: x.plan }), qty: x.count }));
  const add = (
    <div className="pt-1.5">
      <LeadButton href={pageDoor(pages, food.page, "add")} icon={<Plus aria-hidden />} data-testid="tile-orders">
        {tf("tileOrders")}
      </LeadButton>
    </div>
  );
  if (!next && !tiffin.length)
    return (
      <Lead over={t("today")} title={<LeadTitle>{food.day.orders.length ? t("allCollected") : t("noOrders")}</LeadTitle>} data-testid="food-lead">
        <LeadNote>{t("noOrdersNote")}</LeadNote>
        {add}
      </Lead>
    );
  return (
    <Lead
      over={[t("make"), next?.time].filter(Boolean).join(" · ")}
      side={next ? <span>{t("nOrders", { n: next.orders.length })}</span> : undefined}
      title={<BigList items={next ? next.make : tiffin} />}
      data-testid="food-lead"
    >
      {add}
    </Lead>
  );
}

/** The first card of a service or something made at home: what is to do today, and Add job / Add order. */
export async function CatalogLead({ part, pages, today }: { part: CatalogPart; pages: MyPage[]; today: string }) {
  const kind = part.page.type as "service" | "made";
  const [t, tc] = await Promise.all([getTranslations("queue"), getTranslations("catalog")]);
  const todays = part.jobs.filter((j) => j.on === today);
  const open = todays.filter((j) => j.status === "open");
  const service = kind === "service";
  return (
    <Lead
      over={open.length ? `${t(service ? "do" : "make")} · ${t("today")}` : t("today")}
      side={open.length ? <span>{t(service ? "nJobs" : "nOrders", { n: open.length })}</span> : undefined}
      title={open.length ? <BigList items={toMake(open)} /> : <LeadTitle>{todays.length ? t("allDone") : t(service ? "noJobs" : "noOrders")}</LeadTitle>}
      data-testid="catalog-lead"
    >
      {!open.length && <LeadNote>{t(service ? "noJobsNote" : "noOrdersNote")}</LeadNote>}
      <div className="pt-1.5">
        <LeadButton href={pageDoor(pages, part.page, "add")} icon={<Plus aria-hidden />} data-testid="tile-jobs">
          {tc("tileLog", { kind })}
        </LeadButton>
      </div>
    </Lead>
  );
}

async function Tiffins({ tiffin }: { tiffin: TiffinDay[] }) {
  const t = await getTranslations("food");
  return tiffin.map((x) => (
    <p key={x.plan} className="break-words text-small text-ink-2" data-testid="prep-tiffin" data-n={x.count} data-off={x.off}>
      <b className="text-ink tabular-nums">{x.count}</b> × {t("tiffinPrep", { plan: x.plan })}
      {x.off > 0 && ` · ${t("tiffinOff", { n: x.off })}`}
    </p>
  ));
}

/** Heading with its number, and below the list the way to all of it (and Add, when the first card is about classes). */
function Part({ id, title, count, all, add, testId, kind, children }: { id: string; title: string; count: string; all: { href: string; label: string } | null; add: { href: string; label: string; testId: string } | null; testId: string; kind?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-testid={testId} data-kind={kind}>
      <h2 id={id} className="flex flex-wrap items-baseline justify-between gap-x-3 font-display text-h2 text-ink">
        <span className="min-w-0 break-words">{title}</span>
        <span className="text-small font-semibold text-ink-2">{count}</span>
      </h2>
      {children}
      {(all || add) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {add && (
            <PageLink href={add.href} className="pressable inline-flex min-h-12 flex-auto items-center justify-center gap-2 rounded-card bg-brand-tint px-4 text-body font-bold text-lead-ink" data-testid={add.testId}>
              <Plus className="size-5 shrink-0" aria-hidden />
              {add.label}
            </PageLink>
          )}
          {all && (
            <PageLink href={all.href} className="pressable inline-flex min-h-12 flex-auto items-center justify-center gap-1 px-3 text-body font-semibold text-brand" data-testid={`${testId}-all`}>
              {all.label}
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </PageLink>
          )}
        </div>
      )}
    </section>
  );
}

/** Today's orders: the ones still open first by time, each with its Collected. `lead` = the first card is this kitchen's. */
export async function FoodList({ food, pages, lead, named }: { food: FoodPart; pages: MyPage[]; lead: boolean; named: boolean }) {
  const [t, tf] = await Promise.all([getTranslations("queue"), getTranslations("food")]);
  const all = byPickup(food.day.orders).flatMap((g) => g.orders);
  const orders = [...all.filter((o) => o.status !== "collected"), ...all.filter((o) => o.status === "collected")];
  const most = lead ? ALONE : BESIDE;
  const work = pageDoor(pages, food.page, "work");
  if (lead && !orders.length && !food.day.tiffin.length) return null;
  return (
    <Part
      id={`food-${food.page.id}`}
      testId="food-today"
      title={named ? food.page.name : t("ordersToday")}
      count={t("nOrders", { n: orders.length })}
      all={orders.length > 0 ? { href: work, label: t("all", { n: orders.length }) } : null}
      add={lead ? null : { href: pageDoor(pages, food.page, "add"), label: tf("tileOrders"), testId: "add-order" }}
    >
      {(food.day.prep.length > 0 || food.day.tiffin.length > 0) && (
        <div className="pt-1" data-testid="today-prep">
          {food.day.prep.length > 0 && (
            <p className="text-small font-semibold text-ink-2">
              {tf("todayPrep")}
            </p>
          )}
          <MakeLine items={food.day.prep} />
          <Tiffins tiffin={food.day.tiffin} />
        </div>
      )}
      {orders.length === 0 ? (
        <p className="py-2 text-body text-ink-2">{tf("todayNone")}</p>
      ) : (
        <ul className="lines">
          {orders.slice(0, most).map((o) => (
            <OrderRow key={o.id} order={o} />
          ))}
        </ul>
      )}
    </Part>
  );
}

/** Today's and the coming jobs or orders of a service / made-at-home page. */
export async function CatalogList({ part, pages, lead, named, today }: { part: CatalogPart; pages: MyPage[]; lead: boolean; named: boolean; today: string }) {
  const kind = part.page.type as "service" | "made";
  const [t, tc] = await Promise.all([getTranslations("queue"), getTranslations("catalog")]);
  const todays = part.jobs.filter((j) => j.on === today).sort((a, b) => Number(a.status === "done") - Number(b.status === "done"));
  const coming = part.jobs.filter((j) => j.on > today && j.status === "open").slice(0, 5);
  const rows = [...todays, ...coming];
  const shown = lead ? rows : rows.slice(0, BESIDE);
  const work = pageDoor(pages, part.page, "work");
  return (
    <Part
      id={`cat-${part.page.id}`}
      testId="catalog-today"
      kind={kind}
      title={named ? part.page.name : t("ordersSoon")}
      count={t(kind === "service" ? "nJobs" : "nOrders", { n: rows.length })}
      all={{ href: work, label: tc("openLog", { kind }) }}
      add={lead ? null : { href: pageDoor(pages, part.page, "add"), label: tc("tileLog", { kind }), testId: "add-job" }}
    >
      {rows.length === 0 ? (
        <p className="py-2 text-body text-ink-2">{tc("todayNone", { kind })}</p>
      ) : (
        <ul className="lines" data-testid="today-jobs">
          {shown.map((j) => (
            <JobRow key={j.id} job={j} kind={kind} today={today} />
          ))}
        </ul>
      )}
    </Part>
  );
}
