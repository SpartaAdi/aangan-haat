import { ClipboardList, Download, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { indiaToday } from "@/lib/attendance/rules";
import { loadCatalogJobs, loadCatalogMine } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { Back } from "../../food/ui";
import { JobRow } from "../JobRow";

export const metadata = { title: "Jobs" };
export const dynamic = "force-dynamic";

/**
 * S11b Part 5 · her own job / order log: today, upcoming, and the last 7 days. Requests came in on WhatsApp; Aangan
 * only keeps her notes of them (180 days). Never public.
 */
export default async function JobsPage({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const { supabase, page, kind } = await chosenCatalogPage("/host/catalog/jobs");
  const [t, tf, jobs, mine, sp] = await Promise.all([getTranslations("catalog"), getTranslations("food"), loadCatalogJobs(supabase, page.id), loadCatalogMine(supabase, page.id), searchParams]);
  const today = indiaToday();
  const groups = [
    { key: "today", title: t("groupToday"), rows: jobs.filter((j) => j.on === today) },
    { key: "upcoming", title: t("groupUpcoming"), rows: jobs.filter((j) => j.on > today) },
    { key: "earlier", title: t("groupEarlier"), rows: jobs.filter((j) => j.on < today).reverse() },
  ].filter((g) => g.rows.length);
  const title = t("logTitle", { kind });
  return (
    <>
      <TopBar title={title} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{title}</h1>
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
              <section key={g.key} className="space-y-2" aria-labelledby={`g-${g.key}`} data-testid={`jobs-${g.key}`}>
                <h2 id={`g-${g.key}`} className="font-display text-h2 text-ink">{g.title}</h2>
                <ul className="space-y-2">
                  {g.rows.map((j) => (
                    <JobRow key={j.id} job={j} kind={kind} />
                  ))}
                </ul>
              </section>
            ))}
        <p className="text-small text-ink-3">{tf("paidNote")}</p>
        <form method="post" action="/host/catalog/jobs/export">
          <Button type="submit" variant="secondary" data-testid="catalog-export">
            <Download aria-hidden />
            {tf("export")}
          </Button>
        </form>
        <p className="text-small text-ink-3">{t("keptNote", { kind })}</p>
      </main>
    </>
  );
}
