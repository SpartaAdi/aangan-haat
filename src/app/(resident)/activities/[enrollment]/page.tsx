import { ArrowLeft } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import type { Notice, ParentRow } from "@/lib/attendance/notices";
import { indiaMinutes } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { dayText, labelsFrom, timeRange } from "@/lib/host/timings";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ParentClass } from "./ParentClass";

export const metadata = { title: "Class" };
export const dynamic = "force-dynamic";

type Raw = {
  batch: { name: string; days: number[]; start: string; end: string };
  business: string;
  page_code: string | null;
  host_first_name: string | null;
  parent_first_name: string | null;
  child: string | null;
  days: number[];
  joined_on: string;
  today: string;
  notices: Notice[];
  rows: ParentRow[];
};

/**
 * S6b · A parent's class screen (/activities/<enrolment>): one-tap notices to the host, and their own child's
 * attendance for the last 90 days. Only the confirmed parent of a trial / active enrolment gets anything; everyone
 * else gets "not found" — nothing about the child or the class.
 */
export default async function ParentClassPage({ params }: { params: Promise<{ enrollment: string }> }) {
  const { enrollment } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(enrollment)) notFound();
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?next=/activities/${enrollment}`);
  const supabase = await createSupabaseServer();
  const [{ data, error }, t, tw, locale] = await Promise.all([
    supabase.rpc("my_attendance", { p_enrollment: enrollment }),
    getTranslations("parentClass"),
    getTranslations("when"),
    getLocale() as Promise<Locale>,
  ]);
  if (error || !data) notFound();
  const d = data as Raw;
  const L = labelsFrom((k, v) => tw(k as never, v as never));

  return (
    <>
      <TopBar
        title={t("title")}
        start={
          <Link href="/activities" prefetch={false} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink" data-testid="back">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        }
      />
      <ParentClass
        enrollment={enrollment}
        batch={d.batch.name}
        business={d.business}
        when={timeRange(d.batch.start, d.batch.end)}
        start={d.batch.start}
        end={d.batch.end}
        daysText={dayText(d.days, L)}
        days={d.days}
        joinedOn={d.joined_on}
        host={d.host_first_name}
        parent={d.parent_first_name}
        child={d.child}
        pageCode={d.page_code}
        today={d.today}
        nowMin={indiaMinutes()}
        notices={d.notices}
        rows={d.rows}
        locale={locale}
      />
    </>
  );
}
