"use client";

import { useFormStatus } from "react-dom";

/** A form's button: disabled while it posts, so a double tap can't send it twice. */
export function SubmitButton({ label, busy, className, testId }: { label: string; busy?: string; className: string; testId: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className} data-testid={testId}>
      {pending && busy ? busy : label}
    </button>
  );
}
