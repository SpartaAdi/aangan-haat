import "server-only";
import { cache } from "react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import type { LiveCard } from "./feed";
import { isDemandTerm, type DemandTerm } from "./synonyms";

/**
 * S9 · server loaders. Every call goes through a security-definer function that returns live pages and public facts
 * only (feed_live / search_live), counts only (tower_kids ≥ 3, demand_terms ≥ 2 people) or the caller's own rows.
 * A failure shows the honest empty state, never sample data.
 */
const db = () => (supabaseConfig() ? createSupabaseServer() : null);

const asCards = (data: unknown): LiveCard[] => (Array.isArray(data) ? (data as LiveCard[]) : []);

export const loadFeed = cache(async (): Promise<LiveCard[]> => {
  const s = await db();
  if (!s) return [];
  const { data, error } = await s.rpc("feed_live");
  return error ? [] : asCards(data);
});

export async function loadSearch(words: string[], categories: string[]): Promise<LiveCard[]> {
  const s = await db();
  if (!s || (!words.length && !categories.length)) return [];
  const { data, error } = await s.rpc("search_live", { p_words: words, p_categories: categories });
  return error ? [] : asCards(data);
}

/**
 * F3 (A23) · kitchens that have a dish with one of these words on their menu. Each row is the feed's own card plus the
 * name of ONE dish that is switched on (the public page shows it to everybody). Live, checked kitchens only.
 */
export async function loadDishes(words: string[]): Promise<Array<{ card: LiveCard; dish: string }>> {
  const s = await db();
  if (!s || !words.length) return [];
  const { data, error } = await s.rpc("search_dishes", { p_words: words });
  if (error || !Array.isArray(data)) return [];
  return (data as Array<{ card?: LiveCard | null; dish?: unknown }>).flatMap((r) => (r.card && typeof r.dish === "string" && r.dish ? [{ card: r.card, dish: r.dish }] : []));
}

/** page id → children from the viewer's own tower (only counts ≥ 3 ever come back). Guests: none. */
export async function loadTowerKids(signedIn: boolean): Promise<Record<string, number>> {
  if (!signedIn) return {};
  const s = await db();
  if (!s) return {};
  const { data, error } = await s.rpc("tower_kids");
  return error || !data || typeof data !== "object" ? {} : (data as Record<string, number>);
}

export async function loadSavedIds(signedIn: boolean): Promise<Set<string>> {
  if (!signedIn) return new Set();
  const s = await db();
  if (!s) return new Set();
  const { data, error } = await s.rpc("my_saved_ids");
  return new Set(error || !Array.isArray(data) ? [] : (data as string[]));
}

export type Asking = { term: DemandTerm; n: number; tower: string | null };

/** "What neighbours are asking for": known terms asked by ≥ 2 different people (90 days). S13f: signed-in people may also
 * get the one tower where ≥ 3 different people asked (the database leaves it out for guests). */
export async function loadDemandTerms(): Promise<Asking[]> {
  const s = await db();
  if (!s) return [];
  const { data, error } = await s.rpc("demand_terms");
  if (error || !Array.isArray(data)) return [];
  return (data as Array<{ term: unknown; n: unknown; tower?: unknown }>).flatMap((r) =>
    isDemandTerm(r.term) && typeof r.n === "number" && r.n >= 2 ? [{ term: r.term, n: r.n, tower: typeof r.tower === "string" ? r.tower : null }] : [],
  );
}

export type SavedRow = (LiveCard & { live: true }) | { id: string; code: string; name: string; type: LiveCard["type"]; live: false };

export async function loadMySaved(): Promise<SavedRow[]> {
  const s = await db();
  if (!s) return [];
  const { data, error } = await s.rpc("my_saved");
  return error || !Array.isArray(data) ? [] : (data as SavedRow[]);
}
