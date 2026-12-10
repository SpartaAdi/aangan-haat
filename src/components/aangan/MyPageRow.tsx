import { ChevronRight, Layers, Plus, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/**
 * "Your page" — one tap back to the host's page from Profile and Home, whatever view she is in
 * (Aditya, 2 Dec: going to Profile must never lose the way back).
 * No page yet + `startIfNone` (signed in): "Set up your page" goes straight to the host steps — no welcome
 * screens again (Aditya, 4 Dec).
 */
export async function MyPageRow({ className, testId, startIfNone = false, withPages = false }: { className?: string; testId?: string; startIfNone?: boolean; /** S6c: Profile also shows "Your pages" (switch / make another) */ withPages?: boolean }) {
  const page = await loadMyPage(await createSupabaseServer()).catch(() => null);
  const t = await getTranslations("page");
  if (!page) {
    if (!startIfNone) return null;
    return (
      <Link
        href="/onboarding/host?s=1"
        prefetch={false}
        data-testid="start-page"
        className={cn("pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card", className)}
      >
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-marigold/20 text-ink">
          <Plus className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-ink">{t("startTitle")}</span>
          <span className="block break-words text-small text-ink-2">{t("startBody")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden />
      </Link>
    );
  }
  const status = page.status === "live" ? t("rowLive") : page.status === "paused" ? t("rowPaused") : t("rowDraft");
  const row = (
    <Link
      href="/host"
      prefetch={false}
      data-testid={testId ?? "my-page-row"}
      className={cn("pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card", className)}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
        <Store className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink">{t("rowTitle")}</span>
        <span className="block break-words text-small text-ink-2">{page.name}</span>
        <span className={cn("block text-small font-semibold", page.status === "live" ? "text-success" : page.status === "paused" ? "text-warn" : "text-ink-3")}>{status}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden />
    </Link>
  );
  if (!withPages) return row;
  const tm = await getTranslations("myPages");
  return (
    <>
      {row}
      <Link href="/host/pages" prefetch={false} data-testid="profile-my-pages" className="pressable flex min-h-14 items-center gap-3 rounded-card bg-surface p-4 shadow-card">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-marigold/20 text-ink">
          <Layers className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-ink">{tm("profileRow")}</span>
          <span className="block break-words text-small text-ink-2">{tm("profileRowBody")}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden />
      </Link>
    </>
  );
}
