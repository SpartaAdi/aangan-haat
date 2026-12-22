import "server-only";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { hostTitle, type AdminRatings, type HostTrust, type MyRating, type MyTrust, type Switches } from "./rules";

/** Every loader answers null when the database can't: the row, button or stars just don't show. */
async function ask<T>(fn: string, args?: Record<string, unknown>): Promise<T | null> {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc(fn, args);
    return error ? null : ((data ?? null) as T | null);
  } catch {
    return null;
  }
}

export const loadMyRating = (code: string) => ask<MyRating>("my_rating", { p_code: code });
/** The row on a parent's class page: null until they may rate. */
export const loadRatingRow = (enrollment: string) => ask<{ code: string; rated: boolean }>("my_rating_row", { p_enrollment: enrollment });
export const loadMyTrust = cache(() => ask<MyTrust>("my_trust"));
/** null = no Recommend button for this person. */
export const loadRecommend = (business: string) => ask<boolean>("recommend_state", { p_business: business });
export const loadHostTrust = (business: string) => ask<HostTrust>("host_trust", { p_business: business });
export const loadAdminRatings = () => ask<AdminRatings>("admin_ratings");

/** The name of a host's Ratings and milestones row, or null for no row (page not live, or nothing on that screen). */
export async function loadHostTitle(page: { type: string; status: string } | null) {
  if (!page || page.status !== "live") return null;
  return hostTitle(page.type, (await ask<Switches>("trust_switches")) ?? { ratings: false, recommendations: false });
}
