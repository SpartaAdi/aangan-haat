"use client";

import { useEffect } from "react";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import { holdVisit } from "@/lib/prompts/queue";

/** The one next step after "Go live". While it stands here no other card asks anything in this visit (PLAN.md §12). */
export function LiveShare({ url, name, onLead }: { url: string; name: string; onLead: boolean }) {
  useEffect(() => holdVisit(), []);
  return <ShareButtons url={url} name={name} source="wa" onLead={onLead} />;
}
