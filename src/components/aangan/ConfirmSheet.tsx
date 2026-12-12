"use client";

import { Button } from "@/components/ui/button";
import { BottomSheet } from "./BottomSheet";

/** Confirm before something that changes other people's view (archive, over capacity, remove). Vaul sheet. */
export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  body,
  confirm,
  cancel,
  onConfirm,
  pending = false,
  danger = false,
  stayOpen = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  pending?: boolean;
  danger?: boolean;
  /**
   * Stays open until one of its buttons or the dimmed background is tapped: no drag, no Escape, and focus moving
   * to the sheet underneath can't close it (X9: on a slow phone that closed "Discard changes?" by itself).
   */
  stayOpen?: boolean;
}) {
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      dismissible={!stayOpen}
      onBackdropTap={stayOpen ? () => onOpenChange(false) : undefined}
      title={title}
      description={body}
      footer={
        <div className="space-y-2 pb-3">
          <Button type="button" variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={pending} aria-busy={pending} data-testid="confirm-yes">
            {confirm}
          </Button>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            {cancel}
          </Button>
        </div>
      }
    >
      <span />
    </BottomSheet>
  );
}
