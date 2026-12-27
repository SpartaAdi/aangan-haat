"use client";

import { useState } from "react";
import { SetupFoot } from "@/components/aangan/onboarding/SetupParts";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { emptyFirst, firstNeeds } from "@/lib/onboarding/setup";
import { First } from "../host/steps/First";
import { saveFirst } from "./actions";
import { useNext } from "./Foot";

/** The first batch or item, for a page that was begun before set-up asked for it. */
export function FirstStep({ page, type, to }: { page: string; type: BusinessType; to: string }) {
  const [v, setV] = useState(emptyFirst);
  const go = useNext(to);
  const need = firstNeeds(type, v);
  return (
    <>
      <First
        type={type}
        value={v}
        tried={go.tried}
        refused={go.refused}
        onChange={(patch) => {
          go.clear();
          setV((x) => ({ ...x, ...patch }));
        }}
      />
      <SetupFoot label={go.label} ready={!need} busy={go.busy} problem={go.problem} onNext={() => void go.next(need, () => saveFirst(page, v), "item")} later={go.later} />
    </>
  );
}
