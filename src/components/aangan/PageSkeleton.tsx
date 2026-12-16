/**
 * Shown the instant a tap navigates (Next.js loading.tsx), until the page arrives: grey blocks in the page's shape, no spinner (aangan-ui §6). Decorative only, so hidden from screen
 * readers. S9b: one shape per tab screen, so nothing jumps when the real screen replaces it.
 */
import { getTranslations } from "next-intl/server";

export type SkeletonShape = "feed" | "list" | "profile" | "today" | "page";

const bar = "rounded-chip bg-chip-neutral";
const card = "rounded-card bg-surface shadow-card";

export async function PageSkeleton({ shape = "list", blocks = 3 }: { shape?: SkeletonShape; blocks?: number }) {
  return (
    <>
      <Skeleton shape={shape} blocks={blocks} />
      <SlowLine />
    </>
  );
}

/**
 * S10e Part C1 · No screen waits forever. If the page still hasn't arrived after 8 s, one line + "Try again" appear
 * (CSS reveals them: no JavaScript, so no screen's first load grows). "Try again" is a plain link to /again, which
 * sends the phone back to the page it was opening (read from the Referer header): a fresh, full load. Offline, the
 * offline helper answers that load with the usual offline screen, never "Try again".
 */
async function SlowLine() {
  const t = await getTranslations("common");
  return (
    <div role="status" className="slow-line fixed inset-x-4 top-[calc(env(safe-area-inset-top)+4.5rem)] z-30 mx-auto flex max-w-md flex-wrap items-center gap-x-3 rounded-card bg-surface px-4 py-2 shadow-card" data-testid="slow-line">
      <p className="min-w-0 flex-1 break-words text-body text-ink">{t("slow")}</p>
      <a href="/again" className="pressable inline-flex min-h-11 shrink-0 items-center px-1 text-body font-semibold text-brand underline underline-offset-4" data-testid="slow-retry">
        {t("tryAgain")}
      </a>
    </div>
  );
}

function Skeleton({ shape, blocks }: { shape: SkeletonShape; blocks: number }) {
  return (
    <div aria-hidden data-skeleton={shape} className="skeleton mx-auto max-w-lg px-4 pt-safe pb-32">
      {/* The top bar: title on the left, the language switch on the right (TopBar is min-h-14). */}
      <div className="flex min-h-14 items-center gap-2">
        <div className={`h-5 w-28 ${bar}`} />
        <div className="ml-auto h-11 w-24 rounded-pill bg-chip-neutral" />
      </div>
      {shape === "feed" && (
        <>
          <div className="mt-2 h-12 rounded-pill bg-surface shadow-card" />
          <div className={`mt-3 h-20 ${card}`} />
          <div className="mt-4 flex gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 flex-1 rounded-pill bg-chip-neutral" />
            ))}
          </div>
          <div className="mt-4 space-y-3">
            {Array.from({ length: blocks }, (_, i) => (
              <div key={i} className={`h-32 ${card}`} />
            ))}
          </div>
        </>
      )}
      {shape === "list" && (
        <div className="mt-2 space-y-3">
          {Array.from({ length: blocks }, (_, i) => (
            <div key={i} className={`h-28 ${card}`} />
          ))}
        </div>
      )}
      {shape === "profile" && (
        <div className="mt-2 space-y-4">
          <div className={`flex items-start gap-3 p-4 ${card}`}>
            <div className="size-12 shrink-0 rounded-pill bg-chip-neutral" />
            <div className="flex-1 space-y-2 pt-1">
              <div className={`h-6 w-2/3 ${bar}`} />
              <div className={`h-4 w-1/3 ${bar}`} />
            </div>
          </div>
          <div className={`h-16 ${card}`} />
          <div className={`h-28 ${card}`} />
          <div className={`h-28 ${card}`} />
        </div>
      )}
      {shape === "today" && (
        <>
          <div className={`mt-2 h-8 w-1/2 ${bar}`} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="col-span-2 h-24 rounded-card bg-chip-neutral" />
            <div className="h-24 rounded-card bg-chip-neutral" />
            <div className="h-24 rounded-card bg-chip-neutral" />
          </div>
          <div className="mt-6 space-y-3">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className={`h-20 ${card}`} />
            ))}
          </div>
        </>
      )}
      {shape === "page" && (
        <>
          <div className={`mt-2 h-8 w-2/3 ${bar}`} />
          <div className={`mt-3 h-4 w-5/6 ${bar}`} />
          <div className="mt-6 space-y-3">
            {Array.from({ length: blocks }, (_, i) => (
              <div key={i} className={`h-24 ${card}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
