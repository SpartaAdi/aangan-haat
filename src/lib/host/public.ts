import type { DayTimes } from "@/lib/roster/format";
import "server-only";
import { cache } from "react";
import type { AudienceBand, BusinessType } from "@/lib/onboarding/catalog";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { EventRow } from "@/lib/events/rules";
import type { PublicTrust } from "@/lib/trust/rules";
import { isPageCode, type HostStateKey } from "./rules";
import type { Timings } from "./timings";

export type PublicBatch = {
  name: string;
  days: number[];
  start: string;
  end: string;
  /** S6d: a different time on some weekdays. */
  day_times?: DayTimes | null;
  /** R2b: the Monday these times start on, while they wait. Until then the classes run at the old ones. */
  new_from?: string | null;
  age_band: string;
  /** S10d Part F: upper end of the age range, or null/absent. */
  age_band_to?: string | null;
  fee: number;
  cycle: "monthly" | "per_session" | "one_time";
  seats_left: number;
  full: boolean;
};

export type PublicPage =
  | { state: "gone" }
  | { state: "paused"; name: string; code: string }
  | {
      state: "live";
      id: string;
      code: string;
      name: string;
      type: BusinessType;
      category: string;
      category_other: string | null;
      location_kind: "tower" | "clubhouse";
      tower: string | null;
      bio: string | null;
      when: string | null;
      timings: Timings | null;
      audience: AudienceBand[];
      host_answers: Array<{ key: HostStateKey; yes: boolean }>;
      host_first_name: string | null;
      photos: Array<{ id: string; w: number | null; h: number | null }>;
      /** S5: active batches. seats_left is the only roster-derived number (never below 0). */
      batches?: PublicBatch[];
      updated_at: string;
      /** S13e: facts anyone may see. A key is there only when it may be shown. */
      trust?: PublicTrust;
      /** S13d1: what's coming up. The key is there only while events are On for this page. */
      events?: EventRow[];
    };

/**
 * The public page, through public_page(code): no flat number, phone or surname can come back.
 * Works logged out (publishable key). Once per request (metadata + page share it).
 */
export const loadPublicPage = cache(async (code: string): Promise<PublicPage> => {
  if (!isPageCode(code)) return { state: "gone" };
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("public_page", { p_code: code });
    if (error || !data) return { state: "gone" };
    return data as PublicPage;
  } catch {
    return { state: "gone" };
  }
});
