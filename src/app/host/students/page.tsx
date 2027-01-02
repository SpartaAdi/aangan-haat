import { withWords } from "@/i18n/words";
import { Download, Plus, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import { WorkSwitch, workTitle } from "@/components/aangan/WorkSwitch";
import type { Locale } from "@/i18n/config";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeeStates } from "@/lib/fees/open";
import { loadClassesAndChanges } from "@/lib/host/classes-load";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPagesOnce } from "@/lib/host/load";
import { workTab } from "@/lib/host/work";
import { testToolsOn } from "@/lib/roster/invite";
import { loadPageRoster, loadStudentCount } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadWaitlistState } from "@/lib/waitlist/load";
import { RetentionTest } from "../batches/RetentionTestLazy";
import { BatchCard } from "./BatchCard";
import { StudentFacts } from "./StudentFacts";
import type { RosterBatch, StudentItem } from "./StudentRow";
import { StudentsList } from "./StudentsList";

export const metadata = { title: "Students" };
export const dynamic = "force-dynamic";

const quiet = "pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-brand";

/**
 * R2a · Students, the second tab: everyone of all her class pages in one list, one chip per batch, and the batch's own
 * facts and actions above its names. A host without a class page has Orders or Jobs here instead.
 */
async function StudentsPage({ searchParams }: { searchParams: Promise<{ b?: string; s?: string }> }) {
  const { b, s } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/students");
  const all = await loadMyPagesOnce();
  if (!all.length) redirect("/onboarding/host");
  const pages = all.filter((p) => p.type === "class" && !p.closed_at);
  if (!pages.length) redirect(workTab(all)?.href ?? "/host");
  const supabase = await createSupabaseServer();
  const today = indiaToday();
  const ids = pages.map((p) => p.id);
  const [t, ts, td, locale, title, rosters, plan, fees, features, counts, removed] = await Promise.all([
    getTranslations("roster"),
    getTranslations("students"),
    getTranslations("myData"),
    getLocale() as Promise<Locale>,
    workTitle(),
    Promise.all(pages.map((p) => loadPageRoster(supabase, p.id))),
    loadClassesAndChanges(supabase, ids, today),
    loadFeeStates(supabase, ids, today),
    loadFeatures(),
    // Students of an archived batch are in the file, so the button counts them too.
    Promise.all(ids.map((id) => loadStudentCount(supabase, id))),
    // S12a (Q3): a parent took back a child's details in the last 30 days: a count, never a name.
    supabase.rpc("host_children_removed").then((r) => (r.error ? 0 : Number(r.data ?? 0))),
  ]);
  const several = pages.length > 1;
  const batches = rosters.flatMap((r, i) => r.batches.map((x) => ({ ...x, page: pages[i]!.name }))).sort((x, y) => x.start_time.localeCompare(y.start_time) || x.name.localeCompare(y.name));
  // The waitlist row shows once the tool is on or somebody waits; asked only for the batches it can be about.
  const waits = await Promise.all(batches.map((x) => (features.on.waitlist || x.live >= x.capacity ? loadWaitlistState(supabase, x.id) : null)));
  const strips: Record<string, ReactNode> = {};
  batches.forEach((x, i) => {
    const w = waits[i];
    strips[x.id] = (
      <BatchCard
        key={x.id}
        batch={x}
        page={several ? x.page : null}
        next={plan.classes.find((c) => c.id === x.id)?.next ?? null}
        coming={plan.coming.get(x.id) ?? []}
        waiting={w && (w.on || w.waiting > 0) ? w.waiting : null}
        fresh={features.tools}
        today={today}
        locale={locale}
      />
    );
  });
  const list: RosterBatch[] = batches.map((x) => ({ id: x.id, name: x.name, capacity: x.capacity, live: x.live, fee: x.fee_amount, age_band: x.age_band, days: x.days }));
  const rows = new Map(rosters.flatMap((r) => [...r.rows]));
  // A child who moved: the old batch's line says where they are now.
  const nowIn = new Map(list.flatMap((x) => (rows.get(x.id) ?? []).filter((r) => r.status !== "left").map((r) => [r.student.id, x.name] as const)));
  const items: StudentItem[] = list.flatMap((batch) =>
    (rows.get(batch.id) ?? []).map((row) => ({ row, batch, facts: <StudentFacts key={row.enrollment_id} joinSaid row={row} batch={batch} fee={fees.states.get(row.enrollment_id) ?? null} locale={locale} now={row.status === "left" ? (nowIn.get(row.student.id) ?? null) : null} /> })),
  );

  return (
    <>
      <TopBar main title={title} action={<ModePill account={account} />} />
      <main className="people tab-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <WorkSwitch at={null} />
        {removed > 0 && (
          <p className="rounded-card bg-sand p-3 text-small text-ink-2" data-testid="children-removed">
            {td("hostRemoved", { count: removed })}
          </p>
        )}
        {batches.length === 0 ? (
          <EmptyState icon={<Users />} title={ts("emptyTitle")} tips={[ts("emptyBody"), t("tip3")]} cta={{ label: t("addBatch"), href: "/host/batches/new" }} />
        ) : (
          <StudentsList batches={list} items={items} strips={strips} start={list.some((x) => x.id === b) ? b! : null} card={items.some((i) => i.row.enrollment_id === s) ? s : null} />
        )}
        {/* R4b: on a wide screen the tapped student stands beside the list (./Beside); until then this says so. */}
        {items.length > 0 && <p className="beside-hint" data-testid="beside-hint">{ts("beside")}</p>}
        {(batches.length > 0 || counts.some((n) => n > 0)) && (
          <footer className="space-y-1 border-t border-line pt-3">
            {batches.length > 0 &&
              // A new batch belongs to one page: with several class pages, one line for each.
              pages.map((p) => (
                <p key={p.id}>
                  <a href={several ? `/host/go/page/${p.id}?to=batch` : "/host/batches/new"} className={quiet} data-testid="add-batch">
                    <Plus className="size-5 shrink-0" aria-hidden />
                    <span className="min-w-0 break-words">{several ? ts("onPage", { page: p.name }) : t("addBatch")}</span>
                  </a>
                </p>
              ))}
            {counts.some((n) => n > 0) && (
              // POST only (never prefetched or opened by a link preview); the route sends Cache-Control: no-store.
              <form method="post" action="/host/batches/export">
                <button type="submit" className={quiet} data-testid="export">
                  <Download className="size-5 shrink-0" aria-hidden />
                  {ts("excel")}
                </button>
                <p className="text-small text-ink-3">{t("exportNote")}</p>
              </form>
            )}
            {batches.length > 0 && <p className="text-small text-ink-3">{ts("seatsOnly")}</p>}
          </footer>
        )}
        {testToolsOn() && <RetentionTest />}
      </main>
    </>
  );
}

export default withWords("app/host/students/page", StudentsPage);
