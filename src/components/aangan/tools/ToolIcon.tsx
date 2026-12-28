import { CalendarDays, CalendarPlus, Clock, Gift, IndianRupee, ListChecks, ListOrdered, QrCode, Soup, Sparkles, Users, type LucideIcon } from "lucide-react";
import type { Tool } from "@/lib/host/tools";

/** The same picture as on the screen where the tool lives. */
const ICON: Record<Tool, LucideIcon> = {
  waitlist: ListOrdered,
  second_class: CalendarPlus,
  pause_fee: Clock,
  discounts: Gift,
  fee_types: IndianRupee,
  levels_badges: ListChecks,
  families_campaigns: Users,
  events: CalendarDays,
  tiffin_list: Soup,
  special_menu: Sparkles,
  poster: QrCode,
};

export function ToolIcon({ tool, className }: { tool: Tool; className?: string }) {
  const Icon = ICON[tool];
  return <Icon aria-hidden className={className} />;
}
