"use client";

import { SetupFoot } from "@/components/aangan/onboarding/SetupParts";
import { useNext } from "./Foot";

/** "Next" for a screen that has saved everything already (photos, a flat paper that was sent). */
export function JustNext({ to, need }: { to: string; need: string | null }) {
  const go = useNext(to);
  return <SetupFoot label={go.label} ready={!need} busy={go.busy} problem={go.tried ? need : null} onNext={() => void go.next(need ? "photos" : null, async () => ({ ok: true }))} later={need ? go.later : undefined} />;
}
