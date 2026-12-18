import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import type { Insights, Words } from "./cards";
import { loadCatalogUnpaid } from "@/lib/catalog/load";
import { loadFoodUnpaid, loadTiffinDues } from "@/lib/food/load";

/** host_insights for one of her pages (the function checks she owns it). null on any error: the screen says so. */
export async function loadInsights(supabase: SupabaseClient, pageId: string, month?: string): Promise<Insights | null> {
  const { data, error } = await supabase.rpc("host_insights", month ? { p_business: pageId, p_month: month } : { p_business: pageId });
  return error || !data ? null : (data as Insights);
}

export type Tip = { slug: string; title: string; body: string };
type TipRow = { slug: string; title_en: string; body_en: string; title_hi: string; body_hi: string; sort: number };

/** Published tips only (RLS: drafts are invisible to everyone but an admin's own functions). */
export async function loadTips(supabase: SupabaseClient, locale: Locale): Promise<Tip[]> {
  const { data } = await supabase.from("growth_tip").select("slug, title_en, body_en, title_hi, body_hi, sort").eq("status", "published").order("sort").order("slug");
  return ((data ?? []) as TipRow[]).map((r) => ({ slug: r.slug, title: locale === "hi" ? r.title_hi : r.title_en, body: locale === "hi" ? r.body_hi : r.body_en }));
}

/** One tip for the insights screen, changing day by day (no randomness, so a reload shows the same one). */
export function tipOfDay<T>(tips: T[], todayIso: string): T | null {
  if (!tips.length) return null;
  const day = Math.floor(Date.parse(`${todayIso}T00:00:00Z`) / 86_400_000);
  return tips[day % tips.length] ?? null;
}

export function insightWords(t: (key: string, vars?: Record<string, string | number>) => string, locale: Locale): Words {
  const fmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "long", timeZone: "UTC" });
  return {
    t,
    inr: (r) => `₹${r.toLocaleString("en-IN")}`,
    month: (iso) => fmt.format(new Date(`${iso}T00:00:00Z`)),
  };
}

/**
 * V2b (Q1): the amounts (paise) the Payments screen lists for this page right now: unpaid orders / jobs of the last
 * 30 days, plus unpaid tiffin dues for food. Same reads as Payments and the Today tile, so all three agree.
 */
export async function loadPaymentsUnpaid(supabase: SupabaseClient, page: { id: string; type: string }): Promise<number[]> {
  if (page.type === "food") {
    const [rows, dues] = await Promise.all([loadFoodUnpaid(supabase, page.id), loadTiffinDues(supabase, page.id)]);
    return [...rows.map((r) => r.total), ...dues.map((d) => d.amount)];
  }
  if (page.type === "service" || page.type === "made") return (await loadCatalogUnpaid(supabase, page.id)).map((r) => r.total);
  return [];
}
