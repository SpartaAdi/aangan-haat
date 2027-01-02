import { withWords } from "@/i18n/words";
import { ClipboardList, Download, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import { WorkSwitch, workTitle } from "@/components/aangan/WorkSwitch";
import { Button } from "@/components/ui/button";
import { indiaToday } from "@/lib/attendance/rules";
import { loadCatalogJobs, loadCatalogMine } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { JobRow } from "../JobRow";

export const metadata = { title: "Jobs" };
export const dynamic = "force-dynamic";

/**
 * S11b Part 5 · her own job / order log: today, upcoming, and the last 7 days. Requests came in on WhatsApp; Aangan
 * only keeps her notes of them (180 days). Never public.
 */
async function JobsPage({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const { account, supabase, page, kind } = await chosenCatalogPage("/host/catalog/jobs");
  const [t, tf, title, jobs, mine, sp] = await Promise.all([
    getTranslations("catalog"),
    getTranslations("food"),
    workTitle(),
    loadCatalogJobs(supabase, page.id),
    loadCatalogMine(supabase, page.id),
    searchParams,
  ]);
  const today = indiaToday();
  const groups = [
    { key: "today", title: t("groupToday"), rows: jobs.filter((j) => j.on === today) },
    { key: "upcoming", title: t("groupUpcoming"), rows: jobs.filter((j) => j.on > today) },
    { key: "earlier", title: t("groupEarlier"), rows: jobs.filter((j) => j.on < today).reverse() },
  ].filter((g) => g.rows.length);
  return (
    <>
      <TopBar main title={title} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
        <WorkSwitch at={page.id} />
        {sp.added === "1" && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="job-added">
            {t("logged", { kind })}
          </p>
        )}
        {mine.items.length === 0 ? (
          <EmptyState className={kind === "made" ? "empty-cat-made" : "empty-cat-services"} icon={<ClipboardList />} title={t("needItems", { kind })} cta={{ label: t("addItem", { kind }), href: "/host/catalog/item" }} />
        ) : (
          <Button asChild>
            <Link href="/host/catalog/jobs/new" prefetch={false} data-testid="log-job">
              <Plus aria-hidden />
              {t("logOne", { kind })}
            </Link>
          </Button>
        )}
        {groups.length === 0
          ? mine.items.length > 0 && <EmptyState className={kind === "made" ? "empty-cat-made" : "empty-cat-services"} icon={<ClipboardList />} title={t("logEmpty", { kind })} tips={[t("logEmptyTip1", { kind }), t("logEmptyTip2")]} />
          : groups.map((g) => (
              <section key={g.key} aria-labelledby={`g-${g.key}`} data-testid={`jobs-${g.key}`}>
                <h2 id={`g-${g.key}`} className="flex items-baseline justify-between gap-3 font-display text-h2 text-ink">
                  {g.title}
                  <span className="num-value text-body text-ink-2">{g.rows.length}</span>
                </h2>
                <ul className="lines">
                  {g.rows.map((j) => (
                    <JobRow key={j.id} job={j} kind={kind} today={today} />
                  ))}
                </ul>
              </section>
            ))}
        <footer className="space-y-1 border-t border-line pt-3">
          <form method="post" action="/host/catalog/jobs/export">
            <button type="submit" className="pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-brand" data-testid="catalog-export">
              <Download className="size-5 shrink-0" aria-hidden />
              {tf("export")}
            </button>
          </form>
          <p className="text-small text-ink-3">{tf("paidNote")}</p>
          <p className="text-small text-ink-3">{t("keptNote", { kind })}</p>
        </footer>
      </main>
    </>
  );
}

export default withWords("app/host/catalog/jobs/page", JobsPage);
