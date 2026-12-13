"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Save extra class: disabled while the form posts, so a double tap can't send it twice. */
export function SaveButton({ label, busy, disabled }: { label: string; busy: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={disabled || pending} aria-busy={pending} data-testid="extra-save">
      {pending ? busy : label}
    </Button>
  );
}
