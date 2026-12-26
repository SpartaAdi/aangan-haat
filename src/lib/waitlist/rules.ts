/**
 * S13c run 2 · Waitlist (4.16). Types and pure helpers. The database decides everything that matters: who may join,
 * what the host sees (never a flat; the number only after Offer seat). No position or count reaches a parent.
 */
import type { DayTimes } from "@/lib/roster/format";
import type { AgeBand } from "@/lib/trials/rules";

/** The waitlist's own consent wording (messages › consentChild.boxWaitlist). Trials stay on child-1, classes on child-5 (lib/consent/child-versions). */
export const WAITLIST_CONSENT_VERSION = "child-2";

export type WaitlistInfo = {
  code: string;
  page: string;
  batch: string;
  age_band: AgeBand;
  age_band_to: AgeBand | null;
  days: number[];
  start: string;
  end: string;
  day_times: DayTimes | null;
  /** R2b: the Monday these times start on, while they wait. */
  new_from?: string | null;
  host: string | null;
  own: boolean;
  state: "open" | "seat" | "off";
};

export type MyWait = { id: string; batch: string; page: string; code: string; for_self: boolean; child: string | null; age_band: AgeBand; asked: string; offered: string | null; host: string | null };
export type HostWait = { id: string; for_self: boolean; child: string | null; age_band: AgeBand; parent: string | null; asked: string; offered: string | null; phone: string | null };
export type WaitlistState = { full: boolean; on: boolean; waiting: number; offer: boolean };

export const JOIN_PROBLEMS = ["gone", "off", "seat", "own", "already", "enrolled", "daily"] as const;
export type JoinProblem = (typeof JOIN_PROBLEMS)[number] | "child" | "band" | "consent" | "no_phone" | "signed_out" | "failed";

/** public_page's batches carry no id: name + start finds the full class's own link. */
export const openKey = (b: { name: string; start: string }) => `${b.start} ${b.name}`;

export const waitlistPath = (batch: string) => `/waitlist/${batch}`;
export const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
