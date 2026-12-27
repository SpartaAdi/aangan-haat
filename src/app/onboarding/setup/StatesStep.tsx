"use client";

import { useState } from "react";
import { SetupFoot } from "@/components/aangan/onboarding/SetupParts";
import type { HostAnswers } from "@/lib/host/rules";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { stateMissing } from "@/lib/onboarding/setup";
import { States } from "../host/steps/States";
import { saveStates } from "./actions";
import { useNext } from "./Foot";

export function StatesStep({ page, type, saved, to }: { page: string; type: BusinessType; saved: HostAnswers; to: string }) {
  const [v, setV] = useState(saved);
  const go = useNext(to);
  const line = stateMissing(type, v);
  return (
    <>
      <States type={type} value={v} onChange={setV} missing={go.tried ? line : null} />
      <SetupFoot label={go.label} ready={!line} busy={go.busy} problem={go.problem} onNext={() => void go.next(line && `state-${line}`, () => saveStates(page, v))} />
    </>
  );
}
