import "server-only";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { HostLevels, MyProgress, ProgressRowData, Template } from "./rules";

/** Every loader answers null when the database can't or won't: the row, offer or screen just doesn't show. */
async function ask<T>(fn: string, args?: Record<string, unknown>): Promise<T | null> {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc(fn, args);
    return error ? null : ((data ?? null) as T | null);
  } catch {
    return null;
  }
}

/** The row on a parent's class page: null unless both switches are On and this adult is linked. */
export const loadProgressRow = (enrollment: string) => ask<ProgressRowData>("progress_row", { p_enrollment: enrollment });
export const loadMyProgress = (enrollment: string) => ask<MyProgress>("my_progress", { p_enrollment: enrollment });
export const loadLevelsState = (batch: string) => ask<{ on: boolean; offer: boolean }>("host_levels_state", { p_batch: batch });
export const loadHostLevels = (batch: string) => ask<HostLevels>("host_levels", { p_batch: batch });
/** The admin switch (null = couldn't load). */
export const loadAdminLevels = () => ask<boolean>("admin_levels");

/** The ready-made lists live in their own files, so they never ship with other screens' words. */
export async function loadTemplates(locale: string): Promise<Record<Template, { name: string; meaning: string }[]>> {
  return (locale === "hi" ? await import("@messages/levels.hi.json") : await import("@messages/levels.en.json")).default;
}
