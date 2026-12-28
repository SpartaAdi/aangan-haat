import "server-only";
import { levelsPath } from "@/lib/levels/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { MyPage } from "./load";
import type { Tool } from "./tools";

type Page = Pick<MyPage, "id" | "type" | "status" | "closed_at">;
/** `first`: her first batch. `full`: a full one, where a waitlist starts; else the same as `first`. */
export type FirstBatches = { first: string | null; full: string | null };

export async function loadFirstBatches(pages: Page[]): Promise<FirstBatches> {
  const ids = pages.filter((p) => p.type === "class" && !p.closed_at).map((p) => p.id);
  if (!ids.length) return { first: null, full: null };
  const supabase = await createSupabaseServer();
  const [batch, full] = await Promise.all([
    supabase.from("batch").select("id").in("business_id", ids).eq("active", true).order("start_time").order("name").limit(1),
    supabase.rpc("host_extra_offer", { p_tool: "waitlist" }),
  ]);
  const first = (batch.data?.[0]?.id as string | undefined) ?? null;
  return { first, full: (full.data as { target?: string } | null)?.target ?? first };
}

/**
 * Where a tool lives (`place`), and what "Turn on" opens (`first`). No `first`: the tool waits on a student's card or in a
 * form, so the list itself says where. With several pages of the kind, the door chooses the page (go/page/[id]).
 */
export function toolDoors(tool: Tool, pages: Page[], { first, full }: FirstBatches): { first?: string; place: string } {
  const open = pages.filter((p) => !p.closed_at);
  const same = (place: string) => ({ first: place, place });
  const door = (ok: Page[], to: string, path: string) => (ok.length && open.length > 1 ? `/host/go/page/${ok[0]!.id}?to=${to}` : path);
  switch (tool) {
    case "waitlist":
      return { first: full ? `/host/batches/${full}/waitlist` : undefined, place: "/host/students" };
    case "levels_badges":
      return { first: first ? levelsPath(first) : undefined, place: "/host/students" };
    case "second_class":
      return same("/host/today/extra");
    case "pause_fee":
    case "discounts":
      return { place: "/host/students" };
    case "fee_types":
      return { place: first ? `/host/batches/${first}/edit` : "/host/batches/new" };
    case "families_campaigns":
      return same("/host/families");
    case "events":
      return same("/host/events");
    case "tiffin_list":
      return same(door(open.filter((p) => p.type === "food"), "tiffin", "/host/food/tiffin"));
    case "special_menu":
      return same(door(open.filter((p) => p.type === "food"), "menu", "/host/food/drop"));
    case "poster":
      return same(door([...open].sort((a, b) => Number(b.status === "live") - Number(a.status === "live")), "poster", "/host/poster"));
  }
}
