"use client";

/** Opens the browser's own print window (Save as PDF is a choice there). Nothing is uploaded or kept. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="pressable inline-flex min-h-12 items-center rounded-pill bg-brand px-6 text-body font-semibold text-white print:hidden"
      data-testid="rwa-print"
    >
      {label}
    </button>
  );
}
