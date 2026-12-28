import "server-only";
import { getTranslations } from "next-intl/server";
import { indiaToday } from "@/lib/attendance/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { comingFestival, type Festival } from "./festivals";
import type { MyPage } from "./load";
import { isTool, type Tool } from "./tools";

/** What the database found, only from the host's own records (host_extra_reminder). */
type Found = { tool: string; target?: string; batch?: string; n?: number; seats?: number; child?: string; other?: string; days?: number; page?: string; customer?: string };
export type Reminder = { tool: Tool; hide: boolean; title: string; body: string; first?: string };

/** One question at most: the first tool with a reason, else the offer to hide one that isn't used. */
export function pickReminder(data: unknown, festival: Festival | null): { tool: Tool; hide: boolean; found: Found } | null {
  if (!data || typeof data !== "object") return null;
  const d = data as { tools?: Found[]; hide?: string | null };
  const found = (Array.isArray(d.tools) ? d.tools : []).find((x) => isTool(x?.tool) && (x.tool !== "special_menu" || festival));
  if (found) return { tool: found.tool as Tool, hide: false, found };
  return isTool(d.hide) ? { tool: d.hide, hide: true, found: { tool: d.hide } } : null;
}

/** Where "Turn on" leads. A page that isn't the only one of its kind is chosen first (the door), so the tool opens for it. */
export function firstStep(tool: Tool, f: Found, pages: Pick<MyPage, "id" | "type" | "closed_at">[], month: string): string | undefined {
  const open = pages.filter((p) => !p.closed_at);
  const kitchens = open.filter((p) => p.type === "food").length;
  switch (tool) {
    case "waitlist":
      return `/host/batches/${f.target}/waitlist`;
    case "pause_fee":
      return `/host/fees/pause?e=${f.target}&m=${month}`;
    case "discounts":
      return `/host/students?s=${f.target}`;
    case "tiffin_list":
      return kitchens > 1 ? `/host/go/page/${f.target}?to=tiffin` : "/host/food/tiffin";
    case "special_menu":
      return kitchens > 1 ? `/host/go/page/${f.target}?to=menu` : "/host/food/drop";
    case "poster":
      return open.length > 1 ? `/host/go/page/${f.target}?to=poster` : "/host/poster";
    default:
      return undefined;
  }
}

/** Today's reminder, or null (almost always). The database keeps the 14 days, the 5 days of work and every rest. */
export async function loadReminder(pages: MyPage[]): Promise<Reminder | null> {
  if (!pages.some((p) => (p.type === "class" || p.type === "food") && !p.closed_at && p.published_at)) return null;
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("host_extra_reminder");
    if (error || !data) return null;
    const today = indiaToday();
    const festival = comingFestival(today);
    const pick = pickReminder(data, festival);
    if (!pick) return null;
    const t = await getTranslations("extraTools");
    const { tool, hide, found: f } = pick;
    if (hide) return { tool, hide, title: t("hideTitle", { tool: t(`name.${tool}`) }), body: t("hideBody") };
    const first = firstStep(tool, f, pages, today.slice(0, 7));
    const say = (title: string, body: string): Reminder => ({ tool, hide, title, body, first });
    switch (tool) {
      case "waitlist":
        return say(t("remind.waitlist.title", { batch: f.batch ?? "", n: f.n ?? 0, seats: f.seats ?? 0 }), t("remind.waitlist.body"));
      case "pause_fee":
        return say(t("remind.pause_fee.title", { child: f.child ?? "", n: f.days ?? 0 }), t("remind.pause_fee.body"));
      case "discounts":
        return say(t("ask.discounts.title", { child: f.child ?? "", other: f.other ?? "" }), t("remind.discounts.body"));
      case "tiffin_list":
        return say(t("ask.tiffin_list.title", { name: f.customer ?? "", n: f.days ?? 5 }), t("remind.tiffin_list.body"));
      case "special_menu":
        return say(t("ask.special_menu.title", { festival: t(`festival.${festival!}`) }), t("remind.special_menu.body"));
      case "poster":
        return say(t("remind.poster.title"), t("remind.poster.body", { page: f.page ?? "", n: f.n ?? 0 }));
      default:
        return null;
    }
  } catch {
    return null;
  }
}
