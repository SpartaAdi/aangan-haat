"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition, type Dispatch, type SetStateAction } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/adapters/analytics/track";
import type { OtherRow } from "@/lib/attendance/load";
import { makeupOver } from "@/lib/attendance/host-notices";
import { notify } from "@/lib/toast";
import { addMakeup, removeMakeup } from "../../actions";
import type { Row } from "./MarkSheet";

const BOTTOM = { position: "bottom-center" } as const;

/** What the make-up code needs from Mark attendance. */
export type MakeupCtx = {
  batchId: string;
  date: string;
  t: ReturnType<typeof useTranslations<"attendance">>;
  nameOf: (r: Pick<Row, "child" | "parent" | "tail">) => string;
  setRows: (f: (cur: Row[]) => Row[]) => void;
  setOthers: Dispatch<SetStateAction<OtherRow[]>>;
};

const byName = (a: Row, b: Row) => (a.child ?? a.parent ?? "~").toLowerCase().localeCompare((b.child ?? b.parent ?? "~").toLowerCase());

/** Put a make-up on the list (Present, "Make-up" label) and take the child out of the picker. */
function putMakeup(c: MakeupCtx, o: OtherRow, id: string): Row {
  const row: Row = { ...o, trial: false, status: "present", reason: null, reason_by: null, makeup: true, a: id, notice: null };
  c.setRows((cur) => [...cur, row].sort(byName));
  c.setOthers((cur) => cur.filter((x) => x.e !== o.e));
  return row;
}

/** Added from the sheet: on the list, with Undo (= remove it) for 5 s. */
function onMakeupAdded(c: MakeupCtx, o: OtherRow, id: string) {
  const row = putMakeup(c, o, id);
  track("makeup_added");
  void notify(c.t("toastMakeup", { name: c.nameOf(row) }), {
    ...BOTTOM,
    duration: 5000,
    action: { label: c.t("undo"), onClick: () => void dropMakeup(c, row, false) },
  });
}

/** Remove make-up (only that row). offerUndo: Undo adds it back (the host already said yes to the seats). */
export async function dropMakeup(c: MakeupCtx, r: Row, offerUndo: boolean) {
  if (!r.a || !(await removeMakeup(r.a).catch(() => false))) return void notify(c.t("notSaved"), BOTTOM);
  c.setRows((cur) => cur.filter((x) => x.e !== r.e));
  c.setOthers((cur) => [...cur, { e: r.e, child: r.child, parent: r.parent, tail: r.tail, age_band: r.age_band }]);
  void notify(c.t(offerUndo ? "toastMakeupRemoved" : "undone"), {
    ...BOTTOM,
    duration: offerUndo ? 5000 : 2000,
    ...(offerUndo
      ? {
          action: {
            label: c.t("undo"),
            onClick: () =>
              void addMakeup(c.batchId, r.e, c.date, true).then((res) => {
                if (!res.ok) return void notify(c.t("notSaved"), BOTTOM);
                putMakeup(c, r, res.id);
                void notify(c.t("undone"), { ...BOTTOM, duration: 2000 });
              }),
          },
        }
      : {}),
  });
}

/**
 * S6b · "+ Add a make-up" (loads on first open). Children of this batch who aren't on this date's list (same batch
 * only — Aditya, 10 Dec, Q2 a). Picking one adds them as Present. If the day would go over the seats, ask first:
 * "Kathak is full on Mon, 14 Dec (10 of 10). Add anyway?" — no monthly cap; public seats never change.
 */
export function MakeupSheet({
  open,
  onOpenChange,
  others,
  batchId,
  batchName,
  date,
  dateText,
  listed,
  capacity,
  nameOf,
  band,
  ctx,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  others: OtherRow[];
  batchId: string;
  batchName: string;
  date: string;
  dateText: string;
  listed: number;
  capacity: number;
  nameOf: (r: OtherRow) => string;
  band: (b: string) => string;
  ctx: MakeupCtx;
}) {
  const t = useTranslations("attendance");
  const [pending, start] = useTransition();
  const [over, setOver] = useState<{ o: OtherRow; taken: number; capacity: number } | null>(null);
  // S9c M-1: a toast never sits on top of this sheet. An earlier one (e.g. "Ravi · absent · Undo") goes when it opens;
  // a failure here is a line inside the sheet, not a toast.
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (open) void import("sonner").then((m) => m.toast.dismiss()).catch(() => undefined);
  }, [open]);

  const add = (o: OtherRow, confirm: boolean) =>
    start(async () => {
      setFailed(false);
      const r = await addMakeup(batchId, o.e, date, confirm);
      if (r.ok) {
        setOver(null);
        onOpenChange(false);
        onMakeupAdded(ctx, o, r.id);
        return;
      }
      if (r.problem === "over") return void setOver({ o, taken: r.taken, capacity: r.capacity });
      setFailed(true);
    });

  // Ask first without a round trip when the screen already knows the day is full (the database checks again).
  const pick = (o: OtherRow) => (makeupOver(listed, capacity) ? setOver({ o, taken: listed, capacity }) : add(o, false));

  if (over) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(o) => {
          if (!o) setOver(null);
          onOpenChange(o);
        }}
        title={t("makeupFull", { batch: batchName, day: dateText, taken: over.taken, capacity: over.capacity })}
        description={t("makeupFullBody")}
        footer={
          <div className="space-y-2 pb-3">
            <Button type="button" onClick={() => add(over.o, true)} disabled={pending} aria-busy={pending} data-testid="makeup-anyway">
              {t("addAnyway")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOver(null)} disabled={pending} data-testid="makeup-cancel">
              {t("cancel")}
            </Button>
          </div>
        }
      >
        {failed ? (
          <p role="alert" className="text-body font-semibold text-danger">
            {t("makeupFailed")}
          </p>
        ) : (
          <span />
        )}
      </BottomSheet>
    );
  }

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={t("makeupTitle")} description={others.length ? t("makeupHint") : t("makeupNone")}>
      {failed && (
        <p role="alert" className="pb-3 text-body font-semibold text-danger">
          {t("makeupFailed")}
        </p>
      )}
      <ul className="space-y-2 pb-4" data-testid="makeup-list">
        {others.map((o) => (
          <li key={o.e}>
            <button
              type="button"
              disabled={pending}
              onClick={() => pick(o)}
              className="pressable flex min-h-14 w-full items-center gap-3 rounded-card border-[1.5px] border-line bg-surface p-3 text-left"
              data-testid="makeup-pick"
            >
              <UserPlus className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-body-strong text-ink">{nameOf(o)}</span>
                <span className="block text-small text-ink-2">{band(o.age_band)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
