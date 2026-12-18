"use client";

import { ChevronRight, UserPlus, Users } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EmptyState } from "@/components/aangan/EmptyState";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { differsFromBatch } from "@/lib/attendance/rules";
import { daysShort, type AgeBand } from "@/lib/roster/batch-name";
import { feeAfterDiscount } from "@/lib/roster/discount";
import { discountText, shortDate } from "@/lib/roster/format";
import { formatINR } from "@/lib/rules/format";
import type { RosterRow } from "@/lib/roster/load";
import { showPhone } from "@/lib/roster/phone";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { archiveBatch } from "../actions";

// Sheets load on first open: the roster screen itself stays small on a ₹12k phone.
// The sheet library (Vaul) loads on first use, so the roster stays under the 170 KB budget.
const ConfirmSheet = dynamic(() => import("@/components/aangan/ConfirmSheet").then((m) => m.ConfirmSheet), { ssr: false });
const StudentSheet = dynamic(() => import("./StudentSheet").then((m) => m.StudentSheet), { ssr: false });

export type RosterBatch = { id: string; name: string; capacity: number; live: number; fee: number; age_band: AgeBand; days: number[] };

/** S10d Part E: `discounts` = Advanced › Discounts (Off: the student sheet has no discount part; saved discounts stay). */
export function RosterView({ batch, rows, locale, discounts = true }: { batch: RosterBatch; rows: RosterRow[]; locale: Locale; discounts?: boolean }) {
  const t = useTranslations("roster");
  const tw = useTranslations("when");
  const words = { days: [1, 2, 3, 4, 5, 6, 7].map((n) => tw(`d${n}` as "d1")), weekdays: tw("weekdays"), weekends: tw("weekends"), everyDay: tw("everyDay") };
  const router = useRouter();
  // Back from WhatsApp (invite sent): show the fresh link state.
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && router.refresh();
    const shown = (e: PageTransitionEvent) => e.persisted && router.refresh();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", shown);
    };
  }, [router]);
  const [openId, setOpenId] = useState<string | null>(null);
  // null = never opened, so the sheet code is not loaded yet.
  const [archiving, setArchiving] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const live = rows.filter((r) => r.status !== "left");
  const left = rows.filter((r) => r.status === "left");
  const open = rows.find((r) => r.enrollment_id === openId) ?? null;
  const reasonText = (r: string) => (r === "sibling" || r === "early_joiner" ? t(`reasons.${r}`) : r);

  const row = (r: RosterRow) => {
    const s = r.student;
    const title = s.child_first_name ?? s.parent_name ?? t("nameMissing");
    const sub = [s.child_first_name ? (s.parent_name ?? t("nameMissing")) : null, showPhone(s.parent_phone)].filter(Boolean).join(" · ");
    const disc = discountText(r, locale, t("offWord"), reasonText);
    return (
      <li key={r.enrollment_id}>
        <button type="button" onClick={() => setOpenId(r.enrollment_id)} className="pressable flex w-full items-center gap-3 rounded-card bg-surface p-4 text-left shadow-card" data-testid="student-row">
          <div className="min-w-0 flex-1">
            <p className={cn("break-words text-body-strong", s.child_first_name || s.parent_name ? "text-ink" : "text-ink-3")}>{title}</p>
            <p className="mt-0.5 break-words text-small text-ink-2">{sub}</p>
            <p className="mt-1 flex flex-wrap gap-1.5 text-small">
              <span className="rounded-chip bg-chip-neutral px-2 py-0.5 font-semibold text-ink-2">{r.status === "left" && r.left_on ? t("leftOn", { date: shortDate(r.left_on, locale) }) : t(`status.${r.status}`)}</span>
              <span className={cn("rounded-chip px-2 py-0.5 font-semibold", s.consent_state === "parent_confirmed" ? "bg-success/10 text-success-ink" : "bg-chip-neutral text-ink-3")} data-testid="consent-chip">
                {t(`consent.${s.consent_state}`)}
              </span>
              {s.consent_state === "host_only" && s.parent_not_them_at && (
                <span className="rounded-chip bg-warn/10 px-2 py-0.5 font-semibold text-warn-ink" data-testid="not-them-chip">
                  {t("notThem")}
                </span>
              )}
              {r.status !== "left" && differsFromBatch(r.days, batch.days) && (
                <span className="rounded-chip bg-brand-tint px-2 py-0.5 font-semibold text-brand" data-testid="days-chip">
                  {t("daysOnly", { days: daysShort(r.days, words) })}
                </span>
              )}
            </p>
            {disc && (
              <p className="mt-1 text-small font-semibold text-ink" data-testid="fee-line">
                {t("feeLineReason", { fee: formatINR(batch.fee, locale), final: formatINR(feeAfterDiscount(batch.fee, r.discount_pct, r.discount_off), locale), reason: disc })}
              </p>
            )}
          </div>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </button>
      </li>
    );
  };

  return (
    <>
      <p className={cn("text-body font-semibold", batch.live >= batch.capacity ? "text-warn-ink" : "text-ink")} data-testid="roster-seats">
        {t("rosterSeats", { live: batch.live, capacity: batch.capacity })}
      </p>
      {live.length === 0 && left.length === 0 ? (
        <EmptyState icon={<Users />} title={t("noStudentsTitle")} tips={[t("noStudentsTip1"), t("noStudentsTip2")]} cta={{ label: t("addStudents"), href: `/host/batches/${batch.id}/add` }} />
      ) : (
        <ul className="space-y-2" data-testid="roster">
          {live.map(row)}
        </ul>
      )}
      {left.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-h2 text-ink">{t("leftTitle")}</h2>
          <ul className="space-y-2">{left.map(row)}</ul>
        </section>
      )}

      {/* S9c E-4: last on the page and quiet; the confirm sheet still says what it does. */}
      <button type="button" onClick={() => setArchiving(true)} className="pressable inline-flex min-h-11 items-center text-small font-semibold text-ink-3 underline underline-offset-4" data-testid="archive">
        {t("archive")}
      </button>

      {/* S7d: sits just above the host bar (Today · Your page · More), never under it. */}
      <div className="above-host-nav fixed inset-x-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm" data-testid="roster-bar">
        <div className="mx-auto max-w-lg pb-3">
          <Button asChild>
            <Link href={`/host/batches/${batch.id}/add`} prefetch={false} data-testid="add-students">
              <UserPlus aria-hidden />
              {t("addStudents")}
            </Link>
          </Button>
        </div>
      </div>

      {open && (
        <StudentSheet
          key={open.enrollment_id}
          open={!!open}
          onOpenChange={(o) => !o && setOpenId(null)}
          row={open}
          batch={batch}
          locale={locale}
          discounts={discounts}
        />
      )}
      {archiving !== null && (
      <ConfirmSheet
        open={archiving}
        onOpenChange={setArchiving}
        title={t("archiveTitle", { name: batch.name })}
        body={t("archiveBody", { n: live.length })}
        confirm={t("archiveYes")}
        cancel={t("cancel")}
        danger
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const r = await archiveBatch(batch.id);
            if (!r.ok) return void notify(t("failed"));
            void notify(t("archived"));
            router.push("/host/batches");
            router.refresh();
          })
        }
      />
      )}
    </>
  );
}
