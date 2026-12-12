import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { weekdayName } from "@/lib/attendance/format";
import { indiaToday, weekday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { timeRange } from "@/lib/host/timings";
import { loadBatches } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Add a class today" };
export const dynamic = "force-dynamic";

/**
 * S9c V-9: Today → "Add a class today" → this list → Edit batch with today's weekday ticked (the host taps Save).
 * A one-off class on a day the batch doesn't run needs a data change: later (S10 / V1.1).
 */
export default async function AddTodayPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/today/add");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  const today = indiaToday();
  const [t, tc, locale, batches] = await Promise.all([getTranslations("today"), getTranslations("common"), getLocale() as Promise<Locale>, loadBatches(supabase, page.id)]);
  if (!batches.length) redirect("/host/batches/new");
  const day = weekday(today);
  return (
    <>
      <TopBar title={t("addToday")} start={<BackLink href="/host/today" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("addTodayTitle")}</h1>
        <p className="text-body text-ink-2">{t("addTodayBody", { day: weekdayName(today, locale) })}</p>
        <ul className="space-y-2" data-testid="add-today-batches">
          {batches.map((b) => (
            <li key={b.id}>
              <Link href={`/host/batches/${b.id}/edit?day=${day}`} prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="add-today-batch">
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-body-strong text-ink">{b.name}</span>
                  <span className="block break-words text-small text-ink-2">{timeRange(b.start_time, b.end_time)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
