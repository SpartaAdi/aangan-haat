import { withWords } from "@/i18n/words";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeeStates } from "@/lib/fees/open";
import { loadClassesAndChanges } from "@/lib/host/classes-load";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPagesOnce, loadPageOfBatch } from "@/lib/host/load";
import { loadLevelsState } from "@/lib/levels/load";
import { levelsPath } from "@/lib/levels/rules";
import { loadBatch, loadRoster } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadWaitlistState } from "@/lib/waitlist/load";
import { BatchCard } from "../../students/BatchCard";
import { BackToBatches } from "../BackToBatches";
import { StudentFacts } from "../../students/StudentFacts";
import { RosterView, type RosterBatch } from "./RosterView";

export const metadata = { title: "Batch" };
export const dynamic = "force-dynamic";

/**
 * One batch in one place (R2a): its time, seats, fee, next class and coming changes with one row of actions, then who's
 * in it. Reached from the Students tab and from a class on Today. Host only.
 */
async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}`);
  const supabase = await createSupabaseServer();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const page = await loadPageOfBatch(supabase, id);
  if (!page) redirect("/host");
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const today = indiaToday();
  const [t, to, tx, features, locale, rows, wait, lv, plan, fees, mine] = await Promise.all([
    getTranslations("students"),
    getTranslations("offer"),
    getTranslations("extraTools"),
    loadFeatures(),
    getLocale() as Promise<Locale>,
    loadRoster(supabase, page.id, batch.id, batch.days),
    loadWaitlistState(supabase, batch.id),
    loadLevelsState(batch.id),
    loadClassesAndChanges(supabase, [page.id], today),
    loadFeeStates(supabase, [page.id], today),
    loadMyPagesOnce(),
  ]);

  const card: RosterBatch = { id: batch.id, name: batch.name, capacity: batch.capacity, live: batch.live, fee: batch.fee_amount, age_band: batch.age_band, days: batch.days };

  return (
    <>
      <TopBar title={t("batch")} start={<BackToBatches href={`/host/students?b=${batch.id}`} />} />
      {/* S7d: pb-28 = room for the pinned "Add students" bar; the host layout adds room for the host bar below it. */}
      <main className="step-fade mx-auto max-w-lg space-y-4 px-4 pt-2 pb-28">
        <BatchCard
          full
          batch={batch}
          page={mine.filter((p) => p.type === "class" && !p.closed_at).length > 1 ? page.name : null}
          next={plan.classes.find((c) => c.id === batch.id)?.next ?? null}
          coming={plan.coming.get(batch.id) ?? []}
          today={today}
          locale={locale}
          // S13c run 2: the waitlist, while that tool is On (Off: only while someone is still on it).
          waiting={wait && (wait.on || wait.waiting > 0) ? wait.waiting : null}
          // S13b: levels, only with both switches On.
          levels={!!lv?.on}
          fresh={features.tools}
        />
        {/* One question on this screen, and only if nothing else asked in this visit. A full batch goes first. */}
        {wait?.offer ? (
          <ToolOffer tool="waitlist" from="batch" title={to("waitlist", { batch: batch.name })} body={tx("ask.waitlist.body")} first={`/host/batches/${batch.id}/waitlist`} target={batch.id} />
        ) : (
          lv?.offer && <ToolOffer tool="levels_badges" from="batch" title={to("levels")} body={tx("ask.levels_badges.body")} first={levelsPath(batch.id)} target={batch.id} />
        )}
        <RosterView
          batch={card}
          rows={rows.map((row) => ({ row, facts: <StudentFacts key={row.enrollment_id} row={row} batch={card} fee={fees.states.get(row.enrollment_id) ?? null} locale={locale} /> }))}
        />
      </main>
    </>
  );
}

export default withWords("app/host/batches/[id]/page", BatchPage);
