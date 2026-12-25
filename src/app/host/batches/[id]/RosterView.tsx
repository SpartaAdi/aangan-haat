"use client";

import { UserPlus, Users } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EmptyState } from "@/components/aangan/EmptyState";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { notify } from "@/lib/toast";
import { StudentRow, useFreshList, type RosterBatch, type StudentItem } from "../../students/StudentRow";
import { archiveBatch } from "../actions";

export type { RosterBatch };

// Sheets load on first open: the roster screen itself stays small on a ₹12k phone.
// The sheet library (Vaul) loads on first use, so the roster stays under the 170 KB budget.
const ConfirmSheet = dynamic(() => import("@/components/aangan/ConfirmSheet").then((m) => m.ConfirmSheet), { ssr: false });
const StudentSheet = dynamic(() => import("./StudentSheet").then((m) => m.StudentSheet), { ssr: false });

/** S10d Part E: `discounts` = Advanced › Discounts (Off: the student sheet has no discount part; saved discounts stay). */
export function RosterView({ batch, rows, locale, discounts = true }: { batch: RosterBatch; rows: Omit<StudentItem, "batch">[]; locale: Locale; discounts?: boolean }) {
  const t = useTranslations("roster");
  const ts = useTranslations("students");
  const router = useRouter();
  useFreshList();
  const [openId, setOpenId] = useState<string | null>(null);
  // null = never opened, so the sheet code is not loaded yet.
  const [archiving, setArchiving] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const live = rows.filter((r) => r.row.status !== "left");
  const left = rows.filter((r) => r.row.status === "left");
  const open = rows.find((r) => r.row.enrollment_id === openId)?.row ?? null;
  const row = (r: Omit<StudentItem, "batch">) => (
    <li key={r.row.enrollment_id}>
      <StudentRow item={{ ...r, batch }} locale={locale} onOpen={() => setOpenId(r.row.enrollment_id)} />
    </li>
  );

  return (
    <>
      {live.length === 0 && left.length === 0 ? (
        <EmptyState icon={<Users />} title={t("noStudentsTitle")} tips={[t("noStudentsTip1"), t("noStudentsTip2")]} cta={{ label: t("addStudents"), href: `/host/batches/${batch.id}/add` }} />
      ) : (
        <section>
          <h2 className="text-body-strong text-ink">{ts("count", { n: live.length })}</h2>
          <ul className="lines" data-testid="roster">
            {live.map(row)}
          </ul>
        </section>
      )}
      {left.length > 0 && (
        <section>
          <h2 className="text-body-strong text-ink">{t("leftTitle")}</h2>
          <ul className="lines">{left.map(row)}</ul>
        </section>
      )}

      {/* S9c E-4: last on the page and quiet; the confirm sheet still says what it does. */}
      <button type="button" onClick={() => setArchiving(true)} className="pressable inline-flex min-h-11 items-center text-small font-semibold text-ink-3 underline underline-offset-4" data-testid="archive">
        {t("archive")}
      </button>

      {/* S7d: sits just above the host bar, never under it. */}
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
              router.push("/host/students");
              router.refresh();
            })
          }
        />
      )}
    </>
  );
}
