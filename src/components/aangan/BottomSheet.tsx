"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Drawer } from "vaul";
import { cn } from "@/lib/utils";

export type BottomSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Sticky footer, e.g. "Show 12 classes". */
  footer?: ReactNode;
  /** false = only the sheet's own buttons close it (no drag, no tap outside). */
  dismissible?: boolean;
  /** Called when the dimmed background is tapped (use with dismissible=false to keep that one way out). */
  onBackdropTap?: () => void;
  /** F3 (A6): a sheet with a consent tick at its end may use almost the whole screen, so the tick is in view. */
  tall?: boolean;
};

/**
 * BottomSheet — Vaul drawer, 24px top corners, drag-to-dismiss.
 * Timing is overridden in globals.css to 300ms in / 220ms out (DESIGN.md §2).
 * R4b: on a wide screen a window in the middle (src/app/wide.css), with a ✕ for the mouse in place of the grip.
 */
export function BottomSheet({ open, onOpenChange, title, description, children, footer, dismissible = true, onBackdropTap, tall = false }: BottomSheetProps) {
  const t = useTranslations("common");
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} dismissible={dismissible}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-ink/50" onClick={onBackdropTap} data-testid={onBackdropTap ? "sheet-backdrop" : undefined} />
        <Drawer.Content
          // R2b: a tap on a note above the sheet (Undo, ✕) is not a tap outside: the sheet stays.
          onPointerDownOutside={(e) => (e.detail.originalEvent.target as Element | null)?.closest?.("[data-sonner-toaster]") && e.preventDefault()}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-lg flex-col rounded-t-sheet bg-bg shadow-sheet outline-none",
            tall ? "max-h-[calc(100dvh-1.25rem)]" : "max-h-[88dvh]",
          )}
        >
          <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-pill bg-ink/15" />
          <div className="px-4 pt-3">
            <Drawer.Title className="break-words font-display text-h1 text-ink">{title}</Drawer.Title>
            {description ? (
              <Drawer.Description className="mt-1 text-body text-ink-2">{description}</Drawer.Description>
            ) : (
              <Drawer.Description className="sr-only">{title}</Drawer.Description>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">{children}</div>
          {footer && <div className="pb-safe border-t border-line px-4 pt-3">{footer}</div>}
          {dismissible && (
            <Drawer.Close aria-label={t("close")} className="sheet-x pressable absolute top-2 right-2 hidden size-11 place-items-center rounded-pill text-ink-2" data-testid="sheet-x">
              <X className="size-5" aria-hidden />
            </Drawer.Close>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
