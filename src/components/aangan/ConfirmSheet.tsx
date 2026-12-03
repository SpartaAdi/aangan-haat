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
}) {
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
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
