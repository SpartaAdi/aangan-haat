import { ArrowLeft } from "lucide-react";
import Link from "next/link";

/** Back arrow for TopBar `start` (44 px target). Profile sub-pages had no way back but the tab bar (S7b audit). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} prefetch={false} aria-label={label} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink" data-testid="back">
      <ArrowLeft className="size-6" aria-hidden />
    </Link>
  );
}
