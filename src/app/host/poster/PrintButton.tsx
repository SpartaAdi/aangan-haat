"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the phone's print screen (iPhone: Save to Files; Android: Save as PDF). */
export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" onClick={() => window.print()} data-testid="poster-print">
      <Printer aria-hidden />
      {label}
    </Button>
  );
}
