import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import type { Insights, Words } from "./cards";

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
