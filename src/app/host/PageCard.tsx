import { getLocale, getTranslations } from "next-intl/server";
import { SeeMore } from "@/components/aangan/SeeMore";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import type { Locale } from "@/i18n/config";
import type { MyPage } from "@/lib/host/load";
import { cardViews, pct, withPaymentsUnpaid } from "@/lib/insights/cards";
import { insightWords, loadInsights, loadPaymentsUnpaid } from "@/lib/insights/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { choosePage } from "./pages/actions";
import { Lead, LeadButton, LeadNote, LeadTitle } from "./today/Lead";

/** R2a · My page: which of her pages this is, and one tap to another one. The word says why a page isn't live. */
export async function PageChips({ pages, at }: { pages: MyPage[]; at: string }) {
  const [t, tm] = await Promise.all([getTranslations("page"), getTranslations("myPages")]);
  return (
    <ul className="flex flex-wrap gap-2" aria-label={tm("working", { n: pages.length })} data-testid="page-switch">
      {pages.map((p) => {
        const on = p.id === at;
        const state = p.closed_at ? "closed" : p.status === "live" ? null : p.status === "paused" ? "paused" : "draft";
        return (
          <li key={p.id} className="max-w-full">
            <form action={choosePage.bind(null, p.id, "/host")}>
              <button
                type="submit"
                disabled={on}
                aria-current={on ? "page" : undefined}
                className={cn("pressable flex min-h-11 max-w-full items-center rounded-pill border-[1.5px] px-4 py-1 text-left text-body font-semibold", on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
                data-testid={on ? undefined : "page-chip"}
              >
                <span className="min-w-0 break-words">
                  <span data-testid={on ? "page-switch-name" : undefined}>{p.name}</span>
                  {state && ["", t(`state.${state}`)].join(" · ")}
                </span>
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}

/** The first card of a live page: it is live, how often it was opened, and sharing it. */
export async function LiveCard({ page, url, see, opens, away }: { page: MyPage; url: string; see: string; opens: number | null; away: string | null }) {
  const t = await getTranslations("page");
  return (
    // F2: her sign stands right above this card with the name on it, so the card doesn't say it again.
    <Lead data-testid="page-live" title={<LeadTitle>{t("liveTitle")}</LeadTitle>}>
      {away && <LeadNote>{away}</LeadNote>}
      <LeadNote>{opens ? t("opened", { n: opens }) : t("liveBody")}</LeadNote>
      <div className="pt-1.5" data-testid="share-row">
        <ShareButtons url={url} name={page.name} source="wa" onLead>
          <LeadButton quiet href={see} data-testid="view-page">
            {t("see")}
          </LeadButton>
        </ShareButtons>
      </div>
    </Lead>
  );
}

/**
 * "This month" on My page: the first three numbers of that screen, counted from her own records, and the way to the rest.
 * Same rules as there (src/lib/insights): no percentage under five, unpaid = what Payments lists.
 */
export async function MonthPart({ page, children }: { page: MyPage; children?: React.ReactNode }) {
  const supabase = await createSupabaseServer();
  const [t, tp, locale, month, unpaid] = await Promise.all([getTranslations("insights"), getTranslations("page"), getLocale() as Promise<Locale>, loadInsights(supabase, page.id), loadPaymentsUnpaid(supabase, page)]);
  const now = month && withPaymentsUnpaid(month, unpaid);
  const w = insightWords((k, v) => t(k as never, v as never), locale);
  const views = now && !now.empty ? cardViews(now, w, true).filter((v) => v.key !== "top").slice(0, 3) : [];
  const small = (key: string) => {
    const c = now!.cards.find((x) => x.key === key)!;
    return key === "attendance" && pct(c.value, c.base ?? 0) !== null ? t("attendanceOf", { n: c.value, base: c.base ?? 0 }) : tp(`month.${key as "students"}`);
  };
  return (
    <section data-testid="month-part">
      <h2 className="font-display text-h2 text-ink">{t("title")}</h2>
      {views.length ? (
        <>
          {/* Thirds, and wider where an amount needs it: "₹15,600" must never run into the "1" beside it. */}
          <dl className="mt-1.5 grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-3">
            {views.map((v) => (
              <div key={v.key} className="flex flex-col-reverse justify-end">
                <dt className="text-small leading-snug break-words text-ink-2">{small(v.key)}</dt>
                <dd className="font-display text-h1 leading-tight tabular-nums text-ink" data-testid={`month-${v.key}`}>
                  {v.number}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-small text-ink-3">{tp("monthNote")}</p>
        </>
      ) : (
        <>
          <p className="mt-1 text-body text-ink">{t("empty")}</p>
          <p className="text-small text-ink-2">{t("emptyTip")}</p>
        </>
      )}
      {children}
    </section>
  );
}

/** How often the page was opened: the total in the line, the two sources under it. Only she sees it. */
export async function OpensPart({ qr, wa }: { qr: number; wa: number }) {
  const t = await getTranslations("page");
  const n = (x: number) => x.toLocaleString("en-IN");
  return (
    <SeeMore label={[t("opensTitle"), n(qr + wa)].join(": ")} testId="page-opens">
      <ul className="text-body text-ink">
        {([["opensQr", qr], ["opensWa", wa]] as const).map(([k, x]) => (
          <li key={k}>
            <b className="tabular-nums">{n(x)}</b> {t(k)}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-small text-ink-3">{t("opensNote")}</p>
    </SeeMore>
  );
}
