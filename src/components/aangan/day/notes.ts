/** Client helpers for a parent's notes. Loaded on the first tap, so no screen pays for them up front. */
import { cancelNotice, sendNotice, setAbsenceReason, type SendResult } from "@/app/(resident)/activities/actions";
import type { Notice } from "@/lib/attendance/notices";
import type { Reason } from "@/lib/attendance/rules";
import { slowGuard, type SlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";

/** Send, or send again with another reason: the database keeps one note per child, kind and first day. */
export const tell = (enrollment: string, n: { kind: Notice["kind"]; from: string; to: string | null; reason: Reason | null }, code: string | null, slow: SlowWords): Promise<SendResult> =>
  slowGuard(sendNotice(enrollment, n.kind, n.from, n.kind === "leave" ? n.to : null, n.reason, code), slow).catch(() => ({ ok: false as const }));

export type TakeBackWords = { failed: string; cancelled: string; undo: string; slow: SlowWords };

/** "I'm coming after all" / "Cancel leave", with Undo. `after` = what the screen does once the database has said yes. */
export async function takeBack(enrollment: string, n: Notice, today: string, w: TakeBackWords, after: () => void): Promise<boolean> {
  if (!(await slowGuard(cancelNotice(n.id), w.slow).catch(() => false))) {
    void notify(w.failed);
    after(); // It may be gone already (the class is over, or taken back on another phone): show what is true.
    return false;
  }
  void notify(w.cancelled, {
    duration: 5000,
    action: {
      label: w.undo,
      onClick: () => void tell(enrollment, { ...n, from: n.from < today ? today : n.from }, null, w.slow).then((r) => (r.ok ? after() : void notify(w.failed))),
    },
  });
  after();
  return true;
}

/** Why, for a note the parent sent, or for a day the host marked absent (30 days, never over the host's own reason). It says how it went. */
export async function tellWhy(on: { enrollment: string; note: Notice } | { attendance: string }, reason: Reason | null, w: { saved: string; cleared: string; failed: string; slow: SlowWords }): Promise<boolean> {
  const ok = "note" in on ? (await tell(on.enrollment, { ...on.note, reason }, null, w.slow)).ok : await slowGuard(setAbsenceReason(on.attendance, reason), w.slow).catch(() => false);
  void notify(ok ? (reason ? w.saved : w.cleared) : w.failed, { duration: ok ? 2000 : 4000 });
  return ok;
}
