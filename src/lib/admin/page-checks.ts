import "server-only";
import { cache } from "react";
import type { DayTimes } from "@/lib/roster/format";
import type { HostAnswers } from "@/lib/host/state-keys";
import type { BusinessType } from "@/lib/onboarding/catalog";
import type { SetupState } from "@/lib/onboarding/save";
import { createSupabaseServer } from "@/lib/supabase/server";

/** R4a · a page its host sent, not live yet: the words neighbours will read, and what still waits. Never a flat or a number. */
export type PageCheck = {
  id: string;
  name: string;
  type: BusinessType;
  category: string;
  category_other: string | null;
  host: string | null;
  has_phone: boolean;
  tower: string | null;
  location: "tower" | "clubhouse";
  bio: string | null;
  when: string | null;
  answers: HostAnswers | null;
  sent_at: string;
  page_ok_at: string | null;
  state: SetupState;
  batches: { name: string; days: number[]; start: string; end: string; day_times?: DayTimes | null; age_band: string; age_band_to: string | null; fee: number; cycle: string; places: number }[];
  items: { name: string; price: number; unit: string | null; note: string | null; veg: "veg" | "egg" | null; allergens: string[] | null }[];
  /** When the "your page is ready" message was last opened. */
  told_at: string | null;
};

/** null = the list couldn't be read (never shown as "nothing waits"). */
export const loadPageChecks = cache(async (): Promise<PageCheck[] | null> => {
  const { data, error } = await (await createSupabaseServer()).rpc("admin_page_checks");
  return error || !Array.isArray(data) ? null : (data as PageCheck[]);
});
