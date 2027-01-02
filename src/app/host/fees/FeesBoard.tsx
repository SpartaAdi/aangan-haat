"use client";

import { ChevronDown, Download, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { onTap } from "@/lib/on-tap";
import type { PayItem } from "@/lib/fees/pay";
import type { SameUpi } from "@/lib/host/upi";
import { formatINR } from "@/lib/rules/format";
import { cn } from "@/lib/utils";
import { PaidBar, PayButtons, usePay, type Pay } from "./usePay";

// What opens on a tap loads on the first tap.
const StudentCard = onTap(() => import("../students/StudentCard").then((m) => m.StudentCard));
const PaySheet = onTap(() => import("./sheets").then((m) => m.PaySheet));
const RemindSheet = onTap(() => import("./sheets").then((m) => m.RemindSheet));
const UpiSheet = onTap(() => import("./sheets").then((m) => m.UpiSheet));

export type BoardPage = {
  id: string;
  name: string;
  kind: "class" | "food" | "service" | "made";
  closed: boolean;
  upi: string | null;
  same: SameUpi | null;
  items: PayItem[];
  /** Earlier months not paid yet (classes, this month's screen only). */
  earlier: PayItem[];
  /** In rupees: a class page's month, or another page's last 30 days. */
  received: number;
  toCome: number;
};

const link = "pressable inline-flex min-h-11 max-w-full items-center gap-2 text-body font-semibold text-brand underline underline-offset-4";
/** The chosen page's chip is always in sight, also when an old Payments link chose the last one. */
const inSight = (chip: HTMLElement | null) => {
  const row = chip?.closest("ul");
  if (row && chip) row.scrollLeft += chip.getBoundingClientRect().left - row.getBoundingClientRect().left - 48;
};
const tag = "inline-flex shrink-0 items-center rounded-chip px-2.5 py-1 text-small font-semibold";

/**
 * R2b · Fees and payments of all her pages in one list, a chip per page. Who says they paid stands first, then who
 * hasn't, page by page, then earlier months, no fee, and everyone who has paid, folded. A tap on the name opens the
 * child's card; "Mark paid" turns into UPI and Cash where it stands. Each page keeps its own UPI ID, Excel and rules.
 */
export function FeesBoard({ pages, start, month, monthName, thisMonth, months, offer, heads }: { pages: BoardPage[]; start: string | null; month: string; monthName: string; thisMonth: boolean; /** The month with its arrows. */ months: ReactNode; offer: ReactNode; /** R4b: what stands in which column, on a wide screen only. */ heads: ReactNode }) {
  const t = useTranslations("pay");
  const tf = useTranslations("fees");
  const tfood = useTranslations("food");
  const tc = useTranslations("catalog");
  const locale = useLocale() as Locale;
  const pay = usePay("fees");
  const [only, setOnly] = useState(start);
  const [openId, setOpenId] = useState<string | null>(null);
  const [remind, setRemind] = useState<PayItem[] | null>(null);
  const [upiOf, setUpiOf] = useState<string | null>(null);

  const several = pages.length > 1;
  // An earlier month is about class fees; "the last 30 days" of a kitchen don't belong under it.
  const here = pages.filter((p) => (only ? p.id === only : thisMonth || p.kind === "class"));
  const classes = here.filter((p) => p.kind === "class");
  const sales = here.filter((p) => p.kind !== "class");
  const items = here.flatMap((p) => p.items);
  const said = [...items, ...here.flatMap((p) => p.earlier)].filter((i) => i.state === "said");
  const earlier = here.flatMap((p) => p.earlier).filter((i) => i.state === "due");
  const none = items.filter((i) => i.state === "waived");
  const paid = items.filter((i) => i.state === "paid");
  const unpaid = items.filter((i) => i.state === "due" || i.state === "said").length;
  const top = classes.length ? classes : sales;
  const received = top.reduce((n, p) => n + p.received, 0);
  const toCome = top.reduce((n, p) => n + p.toCome, 0);
  const all = pages.flatMap((p) => [...p.items, ...p.earlier]);
  const open = all.find((i) => i.id === openId) ?? null;
  const upiPage = pages.find((p) => p.id === upiOf) ?? null;
  // R5a: a fee being marked paid this moment still stands in the list; that parent is not asked for it again.
  const remindAll = (ask: PayItem[]) => {
    const open = ask.filter((i) => i.id !== pay.chosen?.id);
    if (open.length) setRemind(open);
  };
  const nameOf = (p: BoardPage) => (p.closed ? t("closed", { page: p.name }) : p.name);

  const pick = (id: string | null) => {
    setOnly(id);
    pay.ask(null);
    const q = new URLSearchParams(window.location.search);
    if (id) q.set("p", id);
    else q.delete("p");
    window.history.replaceState(null, "", q.size ? `?${q}` : window.location.pathname);
  };
  const chip = (id: string | null, name: string) => (
    <li key={id ?? "all"} className="shrink-0">
      <a
        ref={only === id ? inSight : undefined}
        href={id ? `?p=${id}` : "/host/fees"}
        aria-current={only === id ? "true" : undefined}
        onClick={(e) => {
          e.preventDefault();
          pick(id);
        }}
        className={cn("pressable inline-flex min-h-11 max-w-64 items-center rounded-pill border-[1.5px] px-4 py-1 text-body font-semibold", only === id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
        data-testid="page-chip"
      >
        <span className="min-w-0 break-words">{name}</span>
      </a>
    </li>
  );
  const lines = (of: PayItem[], testId?: string, inBatch = false) => (
    <ul className="fee-table lines" data-testid={testId}>
      {heads}
      {of.map((i) => <PayRow key={i.id} item={i} pay={pay} inBatch={inBatch} onOpen={() => setOpenId(i.id)} />)}
    </ul>
  );
  const money = (r: number, o: number, className?: string) => (
    <p className={cn("flex flex-wrap justify-between gap-x-4 text-body text-ink-2", className)}>
      <span>{t.rich("received", { amount: formatINR(r, locale), b: (c) => <b className="num-value text-ink" data-testid="fees-received">{c}</b> })}</span>
      <span>{t.rich("toCome", { amount: formatINR(o, locale), b: (c) => <b className={cn("num-value", o > 0 ? "text-warn-ink" : "text-ink")} data-testid="fees-to-come">{c}</b> })}</span>
    </p>
  );

  return (
    <>
      {/* Its height stays, so the chips don't move when a page with nothing open is chosen. */}
      {several && <p className="mb-2 min-h-6 text-body font-semibold text-ink-2" data-testid="fees-open">{unpaid > 0 && t("open", { n: unpaid })}</p>}
      {several && (
        <ul className="snap-row -mx-4 flex gap-2 overflow-x-auto px-4" aria-label={t("pages")} data-testid="page-chips">
          {chip(null, t("all"))}
          {pages.map((p) => chip(p.id, nameOf(p)))}
        </ul>
      )}

      <section className="space-y-2" aria-label={classes.length ? tf("summary") : t("last30")} data-testid="fees-summary">
        {classes.length > 0 && sales.length > 0 && <p className="text-center text-small text-ink-2">{t("classFees")}</p>}
        {classes.length ? months : <h2 className="text-center font-display text-h2 text-ink">{t("last30")}</h2>}
        <span className="block h-2.5 overflow-hidden rounded-pill bg-brand-tint" aria-hidden>
          <span className="progress-fill block h-full origin-left rounded-pill bg-success" style={{ ["--fill" as string]: received / (received + toCome || 1) }} />
        </span>
        {money(received, toCome)}
      </section>

      {classes.length > 0 && offer}

      {said.length > 0 && (
        <section className="space-y-2" aria-labelledby="said-h" data-testid="fees-said">
          <Title id="said-h" n={said.length}>{t("said")}</Title>
          <p className="text-small text-ink-2">{t("check")}</p>
          <ul className="fee-table space-y-2">
            {said.map((i) => (
              <PayRow key={i.id} item={i} pay={pay} said onOpen={() => setOpenId(i.id)} />
            ))}
          </ul>
        </section>
      )}

      {classes.map((p) => {
        const due = p.items.filter((i) => i.state === "due");
        const ask = due.filter((i) => i.ask);
        const batches = [...new Set(due.map((i) => i.batch))];
        if (!due.length) return null;
        return (
          <section key={p.id} className="space-y-1" aria-labelledby={`due-${p.id}`} data-testid="fees-due" data-page={p.id}>
            <Title id={`due-${p.id}`} n={due.length}>{here.length > 1 ? t("notPaidOn", { page: nameOf(p) }) : t("notPaid")}</Title>
            {ask.length > 0 && (
              <button type="button" onPointerDown={RemindSheet.warm} onClick={() => remindAll(ask)} className={link} data-testid="remind-all">
                <MessageCircle className="size-5 shrink-0" aria-hidden />
                {ask.length === 1 ? t("remind") : t("remindAll", { n: ask.length })}
              </button>
            )}
            {/* F4 (A10): a page with several batches says each batch once, with how many haven't paid; the lines under
                it don't repeat its name. One batch: no heading, as before. */}
            {batches.length < 2
              ? lines(due)
              : batches.map((b) => {
                  const of = due.filter((i) => i.batch === b);
                  const askB = of.filter((i) => i.ask);
                  return (
                    <div key={b} className="pt-2" role="group" aria-label={b} data-testid="fees-batch">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <h3 className="min-w-0 break-words text-body-strong text-ink">{t("batchOpen", { batch: b ?? "", n: of.length })}</h3>
                        {askB.length > 1 && askB.length < ask.length && (
                          <button type="button" onPointerDown={RemindSheet.warm} onClick={() => remindAll(askB)} className={cn(link, "min-h-11 text-small")} data-testid="remind-batch">
                            {t("remindN", { n: askB.length })}
                          </button>
                        )}
                      </div>
                      {lines(of, undefined, true)}
                    </div>
                  );
                })}
          </section>
        );
      })}

      {classes.length > 0 && !classes.some((p) => p.items.some((i) => i.state === "said" || i.state === "due")) && (
        <section className="rounded-card bg-surface p-5 shadow-card" data-testid="fees-empty">
          {classes.some((p) => p.items.length) ? (
            <p className="font-display text-h2 text-ink">{t("everybody")}</p>
          ) : (
            <>
              <p className="font-display text-h2 text-ink">{tf("emptyTitle")}</p>
              <p className="mt-1 text-body text-ink-2">{t("emptyTip")}</p>
              <Link href="/host/students" prefetch={false} className={link}>{t("toStudents")}</Link>
            </>
          )}
        </section>
      )}

      {earlier.length > 0 && (
        <section className="space-y-1" aria-labelledby="earlier-h" data-testid="fees-earlier">
          <Title id="earlier-h" n={earlier.length}>{t("earlier")}</Title>
          {lines(earlier)}
        </section>
      )}

      {sales.map((p) => {
        const due = p.items.filter((i) => i.state === "due" && i.kind !== "tiffin");
        const tiffin = p.items.filter((i) => i.state === "due" && i.kind === "tiffin");
        const kind = p.kind === "service" ? "service" : "made";
        return (
          <section key={p.id} className="space-y-3" aria-labelledby={`due-${p.id}`} data-testid="sales-due" data-page={p.id}>
            <div className="space-y-1">
              <Title id={`due-${p.id}`} n={due.length + tiffin.length}>{here.length > 1 ? t("notPaidOn", { page: nameOf(p) }) : t("notPaid")}</Title>
              {top !== sales && (
                <>
                  <p className="text-small text-ink-2">{t("last30")}</p>
                  {money(p.received, p.toCome)}
                </>
              )}
            </div>
            {due.length > 0 && lines(due, "unpaid-list")}
            {tiffin.length > 0 && (
              <div data-testid="dues">
                <h3 className="text-body-strong text-ink">{t("tiffin")}</h3>
                <p className="text-small text-ink-2">{tfood("duesNote")}</p>
                {lines(tiffin)}
              </div>
            )}
            {!due.length && !tiffin.length && (
              <div className="rounded-card bg-surface p-5 shadow-card" data-testid="sales-empty">
                <p className="font-display text-h2 text-ink">{tfood("payEmpty")}</p>
                <p className="mt-1 text-body text-ink-2">{p.kind === "food" ? tfood("payEmptyTip") : tc("payEmptyTip", { kind })}</p>
                {!p.closed && (
                  <a href={`/host/go/page/${p.id}?to=work`} className={link}>
                    {p.kind === "food" ? tfood("ordersTitle") : tc("logTitle", { kind })}
                  </a>
                )}
              </div>
            )}
          </section>
        );
      })}

      {none.length > 0 && (
        <section className="space-y-1" aria-labelledby="none-h" data-testid="fees-waived">
          <Title id="none-h" n={none.length}>{tf("group.waived")}</Title>
          {lines(none)}
        </section>
      )}

      {paid.length > 0 && (
        <details className="group" data-testid="fees-paid">
          <summary className="pressable flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 font-display text-h2 text-ink [&::-webkit-details-marker]:hidden">
            {t("paidN", { n: paid.length })}
            <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 ease-out group-open:rotate-180" aria-hidden />
          </summary>
          {lines(paid)}
        </details>
      )}

      <footer className="space-y-3 border-t border-line pt-4">
        {here
          .filter((p) => !p.closed)
          .map((p) =>
            p.upi ? (
              <div key={p.id} data-testid="upi-line">
                <p className="break-words text-body text-ink-2">
                  {several ? tf("upiFor", { page: p.name }) : tf("upiTitle")}: <b className="inline-block max-w-full break-words text-ink" data-testid="upi-id">{p.upi}</b>
                </p>
                <button type="button" onPointerDown={UpiSheet.warm} onClick={() => setUpiOf(p.id)} aria-label={t("upiMoreLabel", { id: p.upi })} className={link} data-testid="upi-open">
                  {t("upiMore")}
                </button>
              </div>
            ) : (
              <div key={p.id} className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="upi-line">
                <div>
                  <p className="break-words text-body-strong text-ink">{several ? t("upiAddFor", { page: p.name }) : t("upiAdd")}</p>
                  <p className="mt-1 text-small text-ink-2">{t("upiAddNote")}</p>
                </div>
                <button type="button" onPointerDown={UpiSheet.warm} onClick={() => setUpiOf(p.id)} className="pressable min-h-12 w-full rounded-card bg-brand-tint px-4 text-body font-bold text-lead-ink" data-testid="upi-open">
                  {t("upiAdd")}
                </button>
              </div>
            ),
          )}
        {classes.some((p) => p.items.length > 0) && (
          <form method="post" action="/host/fees/export">
            <input type="hidden" name="m" value={month} />
            <button type="submit" className={link} data-testid="fees-export">
              <Download className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words text-left">{here.length > classes.length ? t("excelFees", { month: monthName }) : tf("export")}</span>
            </button>
            <p className="text-small text-ink-3">{tf("exportNote")}</p>
          </form>
        )}
        {sales.map((p) => (
          <form key={p.id} method="post" action={p.kind === "food" ? "/host/food/orders/export" : "/host/catalog/jobs/export"}>
            <input type="hidden" name="p" value={p.id} />
            <button type="submit" className={link} data-testid="sales-export">
              <Download className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words text-left">{here.length > 1 ? t("excelPage", { page: p.name }) : t("excel")}</span>
            </button>
            <p className="text-small text-ink-3">{tfood("exportWarning")}</p>
          </form>
        ))}
        <p className="text-small text-ink-3">{tfood("paidNote")}</p>
      </footer>

      {open &&
        (open.student ? (
          <StudentCard key={open.student} enrollment={open.student} name={open.name} fee={open} onClose={() => setOpenId(null)} />
        ) : (
          <PaySheet item={open} pay={pay} onClose={() => setOpenId(null)} />
        ))}
      {pay.last && <PaidBar pay={pay} />}
      {remind && <RemindSheet items={remind} onClose={() => setRemind(null)} />}
      {upiPage && <UpiSheet pageId={upiPage.id} page={several ? upiPage.name : undefined} upi={upiPage.upi} same={upiPage.same} onClose={() => setUpiOf(null)} />}
    </>
  );
}

const Title = ({ id, n, children }: { id: string; n: number; children: ReactNode }) => (
  <h2 id={id} className="break-words font-display text-h2 text-ink">
    {children} {n > 0 && <span className="text-ink-2 tabular-nums">{n}</span>}
  </h2>
);

/** One line: the name and the facts open the details; how it was paid stands beside, or below when a long name needs the width. */
function PayRow({ item, pay, said = false, inBatch = false, onOpen }: { item: PayItem; pay: Pay; said?: boolean; /** Under its batch's heading: the line doesn't say the batch again. */ inBatch?: boolean; onOpen: () => void }) {
  const tf = useTranslations("fees");
  const done = item.state === "paid" || item.state === "waived";
  // Amount and dot in parts of their own: on a wide screen the amount is a column (src/app/wide.css).
  const [before, sum, dot, ...rest] = (inBatch ? item.facts.replace(`\u00a0· ${item.batch}`, "") : item.facts).split(/(₹[\d,.]+)(\u00a0· )?/);
  return (
    <li
      className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2", said && "rounded-card bg-wait px-4 py-3", pay.chosen?.id === item.id && "opacity-60 transition-opacity duration-200")}
      data-testid="fee-row"
      data-status={item.state}
      data-kind={item.kind}
    >
      <button type="button" onPointerDown={item.student ? StudentCard.warm : PaySheet.warm} onClick={onOpen} className="pressable min-h-13 w-min min-w-30 max-w-full flex-auto text-left" data-testid="fee-open">
        <span className="block break-words text-body-strong text-ink">{item.name}</span>
        <span className="block break-words text-small text-ink-2">
          {/* The amount is the one dark word of the line. */}
          <span>{before}<span className="num-value text-ink">{sum}</span></span>
          <span>{dot}</span>
          <span>{rest}</span>
        </span>
        {item.why && <span className="block break-words text-small text-ink-3">{item.why}</span>}
      </button>
      {done ? (
        <span className={cn(tag, item.state === "paid" ? "bg-success-tint text-success-ink" : "bg-chip-neutral text-ink-2")} data-testid="fee-status">
          {item.how ? tf(`paidBy.${item.how}`) : tf("chip.waived")}
        </span>
      ) : (
        <PayButtons item={item} pay={pay} yes={said} className="min-w-37 flex-none" />
      )}
    </li>
  );
}
