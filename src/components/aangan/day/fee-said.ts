/** "I've paid" and "I haven't paid yet" (S7): the parent's word; only the host marks a fee paid. Loaded with the tap. */
import { saidPaid } from "@/app/(resident)/activities/actions";
import { slowGuard, type SlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";

export type SaidWords = { told: string; untold: string; failed: string; undo: string; slow: SlowWords };

/** `after` = what the screen does once the database has said yes. `undo`: the message carries the way back. */
export async function sayPaid(due: string, said: boolean, w: SaidWords, after: () => void, undo: boolean): Promise<boolean> {
  if (!(await slowGuard(saidPaid(due, said), w.slow).catch(() => false))) {
    void notify(w.failed);
    return false;
  }
  void notify(said ? w.told : w.untold, said && undo ? { duration: 5000, action: { label: w.undo, onClick: () => void sayPaid(due, false, w, after, false) } } : {});
  after();
  return true;
}
