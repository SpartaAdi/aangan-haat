import "server-only";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { Family, OfferPeople } from "./rules";

type Asked<T> = { ok: true; data: T | null } | { ok: false };
async function ask<T>(fn: string, args?: Record<string, unknown>): Promise<Asked<T>> {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc(fn, args);
    return error ? { ok: false } : { ok: true, data: (data ?? null) as T | null };
  } catch {
    return { ok: false };
  }
}

/** data null = a switch is Off (back to More). ok false = couldn't load (the app's error screen, never "nobody yet"). */
export const loadFamilies = () => ask<Family[]>("host_families");
export const loadOfferPeople = () => ask<OfferPeople>("host_offer_people");

/** O4 on Message: any doubt = no offer. */
export async function loadFamiliesOffer(page: string): Promise<boolean> {
  const r = await ask<boolean>("host_families_offer", { p_business: page });
  return r.ok && r.data === true;
}
/** The admin switch (null = couldn't load). */
export async function loadAdminFamilies(): Promise<boolean | null> {
  const r = await ask<boolean>("admin_families");
  return r.ok ? r.data : null;
}
