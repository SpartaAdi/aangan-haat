import type { Locale } from "@/i18n/config";
import type { Notice } from "@/lib/attendance/notices";

/** What the "Can't come?" sheet needs: one child in one class. The host's number is never in it. */
export type Ask = {
  enrollment: string;
  /** "Riya, today 5–6 PM" */
  title: string;
  child: string | null;
  host: string | null;
  parent: string | null;
  batch: string;
  /** The host's live page: WhatsApp after sending. */
  code: string | null;
  days: number[];
  today: string;
  /** Today's own class, with today's time. */
  start: string;
  end: string;
  expected: boolean;
  /** Another class today after that one: "today's class is over" would be wrong. */
  later: boolean;
  notices: Notice[];
  locale: Locale;
};
