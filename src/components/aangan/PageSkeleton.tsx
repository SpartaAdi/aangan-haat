/**
 * Shown the instant a tap navigates (Next.js loading.tsx), until the page arrives: grey blocks in the
 * page's shape, no spinner (aangan-ui §6). Decorative only, so hidden from screen readers.
 */
export function PageSkeleton({ blocks = 3 }: { blocks?: number }) {
  return (
    <div aria-hidden className="skeleton mx-auto max-w-lg px-4 pt-safe pb-32">
      <div className="flex min-h-14 items-center justify-end">
        <div className="h-11 w-28 rounded-pill bg-chip-neutral" />
      </div>
      <div className="mt-4 h-8 w-2/3 rounded-chip bg-chip-neutral" />
      <div className="mt-3 h-4 w-5/6 rounded-chip bg-chip-neutral" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: blocks }, (_, i) => (
          <div key={i} className="h-24 rounded-card bg-surface shadow-card" />
        ))}
      </div>
    </div>
  );
}
