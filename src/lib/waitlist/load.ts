import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { openKey, type HostWait, type MyWait, type WaitlistInfo, type WaitlistState } from "./rules";

/** Which classes of a live page show "Join the waitlist" (anon-safe: ids only, never a count). */
export async function loadWaitlistOpen(s: SupabaseClient, code: string): Promise<Map<string, string>> {
  const { data } = await s.rpc("waitlist_open", { p_code: code });
  return new Map(((data ?? []) as { id: string; name: string; start: string }[]).map((x) => [openKey(x), x.id]));
}

export async function loadWaitlistInfo(s: SupabaseClient, batch: string): Promise<WaitlistInfo | null> {
  const { data } = await s.rpc("waitlist_info", { p_batch: batch });
  return (data ?? null) as WaitlistInfo | null;
}

export async function loadMyWaitlist(s: SupabaseClient): Promise<MyWait[]> {
  const { data } = await s.rpc("my_waitlist");
  return (data ?? []) as MyWait[];
}

export async function loadHostWaitlist(s: SupabaseClient, batch: string): Promise<HostWait[]> {
  const { data } = await s.rpc("host_waitlist", { p_batch: batch });
  return (data ?? []) as HostWait[];
}

/** Null when the database can't answer: the row and the offer just don't show. */
export async function loadWaitlistState(s: SupabaseClient, batch: string): Promise<WaitlistState | null> {
  const { data } = await s.rpc("host_waitlist_state", { p_batch: batch });
  return (data ?? null) as WaitlistState | null;
}
