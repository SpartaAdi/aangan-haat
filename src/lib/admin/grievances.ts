import "server-only";
import type { createSupabaseServer } from "@/lib/supabase/server";

/** S13g2 · /admin/grievances: the filter lives in the page address, the database applies it (and says what is late). */
export const VIEWS = ["todo", "overdue", "resolved", "all"] as const;
export type View = (typeof VIEWS)[number];
export const KINDS = ["listing", "payment", "safety", "privacy", "app", "other", "none"] as const;
export type Kind = (typeof KINDS)[number];

export type Note = { id: string; body: string; at: string };
export type Grievance = {
  id: string;
  ref: number;
  category: Exclude<Kind, "none"> | null;
  body: string;
  status: "open" | "acknowledged" | "resolved";
  created_at: string;
  /** Acknowledge by, then resolve by. */
  due: string;
  late: boolean;
  resolved_at: string | null;
  reply_note: string | null;
  person_name: string | null;
  has_phone: boolean;
  notes: Note[];
};
export type GrievanceList = { counts: Record<View, number>; rows: Grievance[] };

export const asView = (v: string | undefined): View => VIEWS.find((x) => x === v) ?? "todo";
export const asKind = (v: string | undefined): Kind | null => KINDS.find((x) => x === v) ?? null;
export const refText = (n: number) => `G-${String(n).padStart(4, "0")}`;

/** null = it didn't load (never an empty list instead). */
export async function loadGrievances(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, view: View, kind: Kind | null = null): Promise<GrievanceList | null> {
  const { data, error } = await supabase.rpc("admin_grievances", { p_view: view, p_category: kind });
  return error || !data ? null : (data as GrievanceList);
}
