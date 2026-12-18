import { ChevronRight, Layers, Plus, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { loadMyPageOnce } from "@/lib/host/load";
import { cn } from "@/lib/utils";

/**
 * "Your page" — one tap back to the host's page from Profile and Home, whatever view she is in
 * (Aditya, 2 Dec: going to Profile must never lose the way back). S9c: Home no longer shows it (H-3).
 * No page yet + `startIfNone` (signed in): "Set up your page" goes straight to the host steps — no welcome
 * screens again (Aditya, 4 Dec).
 */
export async function MyPageRow({ className, testId, startIfNone = false, withPages = false }: { className?: string; testId?: string; startIfNone?: boolean; /** S6c: Profile also shows "Your pages" (switch / make another) */ withPages?: boolean }) {
  const page = await loadMyPageOnce();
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
        <span className={cn("block text-small font-semibold", page.status === "live" ? "text-success-ink" : page.status === "paused" ? "text-warn-ink" : "text-ink-3")}>{status}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden />
    </Link>
  );
  if (!withPages) return row;
  // S9c V-6/P-1: "Your page" and "Your pages" are one card: the switcher sits inside it, at the top.
  const tm = await getTranslations("myPages");
  return (
    <section className={cn("rounded-card bg-surface shadow-card", className)} data-testid="page-card">
      <Link href="/host/pages" prefetch={false} data-testid="profile-my-pages" className="pressable flex min-h-11 items-center gap-2 border-b border-line px-4 py-2 text-small font-semibold text-brand">
        <Layers className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 break-words">{tm("cardLink")}</span>
        <ChevronRight className="size-4 shrink-0" aria-hidden />
      </Link>
      <Link href="/host" prefetch={false} data-testid={testId ?? "my-page-row"} className="pressable flex min-h-16 items-center gap-3 p-4">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand">
          <Store className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-ink">{t("rowTitle")}</span>
          <span className="block break-words text-small text-ink-2">{page.name}</span>
          <span className={cn("block text-small font-semibold", page.status === "live" ? "text-success-ink" : page.status === "paused" ? "text-warn-ink" : "text-ink-3")}>{status}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden />
      </Link>
    </section>
  );
}
