import { Bell } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/**
 * S8 · The updates corner's bell (top bar of Home and My activities). Server-rendered link + count: no client code.
 * Only for signed-in people with a linked child or a "Yes, that's us" card (count = null → nothing).
 */
export async function UpdatesBell({ count }: { count: number | null }) {
  if (count === null) return null;
  const t = await getTranslations("updates");
  const label = count > 0 ? t("bellNew", { n: count }) : t("bell");
  return (
    <Link
      href="/updates"
      prefetch={false}
      aria-label={label}
      className="pressable relative grid size-11 shrink-0 place-items-center rounded-pill text-ink"
      data-testid="updates-bell"
      data-unread={count}
    >
      <Bell className="size-6" aria-hidden />
      {count > 0 && <span aria-hidden className="absolute top-2 right-2 size-2.5 rounded-pill bg-marigold ring-2 ring-bg" data-testid="updates-dot" />}
    </Link>
  );
}
