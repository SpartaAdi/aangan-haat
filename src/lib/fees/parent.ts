/** What a parent sees of one month's fee, ready to draw (S7; R3b: shared by the class page and the Pay sheet). Pure. */
import type { Locale } from "@/i18n/config";
import { dateRange } from "@/lib/attendance/format";
import { formatINR } from "@/lib/rules/format";
import { isValidVpa, upiLink } from "@/lib/rules/links";
import { dueLine, monthName, owed, upiNote, type DueStatus, type PaidMethod, type ParentFees } from "./format";

export type FeeItem = { id: string; period: string; month: string; line: string; amount: string; status: DueStatus; method: PaidMethod | null; said: boolean; pay: string | null; upi: string | null };

/** next-intl's translators; only these few keys are read. */
type T = (key: never, values?: never) => string;
type Words = { fees: unknown; roster: unknown; pause: unknown };

export function feeItems(fees: ParentFees, of: { batch: string; page: string; child: string | null }, locale: Locale, words: Words): FeeItem[] {
  const say = (t: unknown, key: string, values?: Record<string, string | number>) => (t as T)(key as never, values as never);
  const w = {
    off: say(words.roster, "offWord"),
    reason: (r: string) => (r === "sibling" || r === "early_joiner" ? say(words.roster, `reasons.${r}`) : r),
    sessions: (n: number, fee: string) => say(words.fees, "sessions", { n, fee }),
    paused: (from: string, to: string) => say(words.pause, "paused", { dates: dateRange(from, to, locale) }),
  };
  return fees.rows.map((r) => {
    // The UPI ID shows only where the Pay button does (an unpaid due > 0 of her own linked child).
    const upi = fees.upi && r.status === "due" && r.amount > 0 && isValidVpa(fees.upi) ? fees.upi : null;
    return {
      id: r.id,
      period: r.period,
      month: monthName(r.period, locale),
      line: dueLine(r, locale, w),
      // "No fee this month" shows ₹0; the small line keeps the usual fee (as on the host's Fees screen).
      amount: formatINR(owed(r), locale),
      status: r.status,
      method: r.method,
      said: r.parent_said_at !== null,
      pay: upi ? upiLink({ vpa: upi, name: fees.host_first_name ?? of.page, amount: r.amount, note: upiNote(of.batch, r.period, of.child) }) : null,
      upi,
    };
  });
}
