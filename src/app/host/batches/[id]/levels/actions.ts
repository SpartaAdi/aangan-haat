"use server";

import { revalidatePath } from "next/cache";
import { isBadge, levelsPath, LEVEL_PROBLEMS, listProblem, type LevelProblem, type Was } from "@/lib/levels/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";

/** S13b · every rule (own class, tool On, the parent's yes, reached levels) is checked in the database; these pass it on. */
type Row = { id?: string; name: string; meaning: string };

export async function saveLevels(batch: string, list: Row[]): Promise<{ ok: true } | { ok: false; problem: LevelProblem }> {
  if (!isUuid(batch) || !Array.isArray(list)) return { ok: false, problem: "failed" };
  const rows = list.map((l) => ({ ...(isUuid(l?.id) ? { id: l.id } : {}), name: String(l?.name ?? ""), meaning: String(l?.meaning ?? "") }));
  const problem = listProblem(rows);
  if (problem) return { ok: false, problem };
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("host_levels_save", { p_batch: batch, p_levels: rows });
    const r = data as { ok?: boolean; problem?: string } | null;
    if (error || !r) return { ok: false, problem: "failed" };
    if (r.ok) {
      revalidatePath(levelsPath(batch));
      return { ok: true };
    }
    return { ok: false, problem: (LEVEL_PROBLEMS as readonly string[]).includes(r.problem ?? "") ? (r.problem as LevelProblem) : "failed" };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

type Marked = { ok: true; was: Was } | { ok: false; stale: boolean };
async function mark(fn: string, args: Record<string, unknown>): Promise<Marked> {
  try {
    const { data, error } = await (await createSupabaseServer()).rpc(fn, args);
    // 55000 / P0002 / 42501: the parent stopped, the switch went Off or the level is gone. The screen loads again.
    if (error) return { ok: false, stale: ["55000", "P0002", "42501"].includes(error.code) };
    return { ok: true, was: data as Was };
  } catch {
    return { ok: false, stale: false };
  }
}

export async function setLevel(enrollment: string, level: string | null): Promise<Marked> {
  if (!isUuid(enrollment) || (level !== null && !isUuid(level))) return { ok: false, stale: false };
  return mark("student_level_set", { p_enrollment: enrollment, p_level: level });
}

export async function setBadge(enrollment: string, badge: string, on: boolean): Promise<Marked> {
  if (!isUuid(enrollment) || !isBadge(badge) || typeof on !== "boolean") return { ok: false, stale: false };
  return mark("student_badge_set", { p_enrollment: enrollment, p_badge: badge, p_on: on });
}

/** Puts back exactly what the last tap answered (levels, badges and their dates). */
export async function undoMark(enrollment: string, was: Was): Promise<{ ok: boolean }> {
  if (!isUuid(enrollment) || !was || !Array.isArray(was.levels) || !Array.isArray(was.badges)) return { ok: false };
  try {
    const { error } = await (await createSupabaseServer()).rpc("student_progress_undo", { p_enrollment: enrollment, p_was: { levels: was.levels, badges: was.badges } });
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}
