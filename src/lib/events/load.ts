import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPagesOnce, type MyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { Certificate, EventInfo, HostEvent, HostEvents, MyEvent } from "./rules";

/** The public event screen. Null = Off, gone, or not for this person (the database decides). Once per request. */
export const loadEvent = cache(async (id: string): Promise<EventInfo | null> => {
  const { data } = await (await createSupabaseServer()).rpc("event_info", { p_event: id });
  return (data ?? null) as EventInfo | null;
});

export async function loadMyEvents(s: SupabaseClient): Promise<MyEvent[]> {
  const { data } = await s.rpc("my_events");
  return (data ?? []) as MyEvent[];
}

/** Her open pages that can hold events now: event pages, and class pages with the Events tool On. */
export async function eventPages(): Promise<MyPage[]> {
  const [pages, f] = await Promise.all([loadMyPagesOnce(), loadFeatures()]);
  if (!f.eventsAvailable) return [];
  return pages.filter((p) => !p.closed_at && (p.type === "event" || (p.type === "class" && f.tools.events)));
}

/** `null` = Events are Off for this page; `undefined` = couldn't load. */
export async function loadHostEvents(page: string): Promise<HostEvents | null | undefined> {
  const { data, error } = await (await createSupabaseServer()).rpc("host_events", { p_business: page });
  return error ? undefined : ((data ?? null) as HostEvents | null);
}

export async function loadHostEvent(id: string): Promise<HostEvent | null> {
  const { data, error } = await (await createSupabaseServer()).rpc("host_event", { p_event: id });
  return error ? null : ((data ?? null) as HostEvent | null);
}

/** S13d2 · one certificate. Null for everyone but the parent who entered the child, and while either switch is Off. */
export async function loadCertificate(entry: string): Promise<Certificate | null> {
  const { data } = await (await createSupabaseServer()).rpc("event_certificate", { p_entry: entry });
  return (data ?? null) as Certificate | null;
}

/** S13d2 · first names this person already saved on Aangan, to tap instead of type. */
export async function loadChildNames(): Promise<string[]> {
  const { data } = await (await createSupabaseServer()).rpc("my_children");
  return ((data ?? []) as { name: string | null }[]).flatMap((c) => (c.name ? [c.name] : []));
}

export type AdminEvents = { on: boolean; competitions?: boolean; events: { id: string; page: string; name: string; date: string; status: "on" | "cancelled"; people: number | null; interested: number | null }[] };
/** Null = couldn't load. Counts only, never a name. */
export async function loadAdminEvents(): Promise<AdminEvents | null> {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("admin_events");
    return error ? null : ((data ?? null) as AdminEvents | null);
  } catch {
    return null;
  }
}
