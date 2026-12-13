import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { HostTrial, MyTrial, SavedChild, TrialSlots } from "./rules";

/** Anon-safe: a live class page's open trial slots (dates and times only). */
export async function loadTrialSlots(s: SupabaseClient, code: string): Promise<TrialSlots> {
  const { data, error } = await s.rpc("trial_slots", { p_code: code });
  if (error || !data) return { offers: false, batches: [] };
  return data as TrialSlots;
}

export async function loadMyChildren(s: SupabaseClient): Promise<SavedChild[]> {
  const { data } = await s.rpc("my_children");
  return (data ?? []) as SavedChild[];
}

export async function loadMyTrials(s: SupabaseClient): Promise<MyTrial[]> {
  const { data } = await s.rpc("my_trials");
  return (data ?? []) as MyTrial[];
}

export async function loadHostTrials(s: SupabaseClient): Promise<HostTrial[]> {
  const { data } = await s.rpc("host_trial_requests");
  return (data ?? []) as HostTrial[];
}

export async function loadHostTrialWaiting(s: SupabaseClient): Promise<number> {
  const { data } = await s.rpc("host_trial_waiting");
  return typeof data === "number" ? data : 0;
}
