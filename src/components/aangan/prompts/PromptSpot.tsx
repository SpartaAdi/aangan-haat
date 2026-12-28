"use client";

import dynamic from "next/dynamic";
import { type ReactNode, useCallback, useState, useSyncExternalStore } from "react";
import { optional } from "@/lib/optional";
import type { AlertsAsk } from "../alerts/AlertsCard";
import { InstallPrompt } from "../InstallPrompt";

// Each card downloads only when it is its turn to ask.
const AlertsCard = dynamic(() => optional(import("../alerts/AlertsCard").then((m) => m.AlertsCard)), { ssr: false });
const PasskeyOffer = dynamic(() => optional(import("../PasskeyOffer").then((m) => m.PasskeyOffer)), { ssr: false });

/**
 * R1 · The one place where a screen may ask something: the end of the first screen of Today or Home (PLAN.md §12).
 * They stand in line: alerts → Face ID (right after signing in, as today) → home screen → `children` (R4b: Today's
 * reminder of an extra tool, which takes the visit's place by itself). A card that isn't due lets the next one ask; one
 * card per visit, or none. `children` only when the host came back to this screen inside the app, never on opening it.
 */
export function PromptSpot({ alerts, passkey = false, children, className }: { alerts?: AlertsAsk | null; passkey?: boolean; children?: ReactNode; className?: string }) {
  const line = [alerts && alerts.mode !== "off" && "alerts", passkey && "passkey", "install", children && "tools"].filter(Boolean) as string[];
  const [turn, setTurn] = useState(0);
  // False on the page the app opened with (it was drawn on the server), true on a screen reached with a tap.
  const [cameBack] = useState(useSyncExternalStore(still, () => true, () => false));
  const settled = useCallback((shown: boolean) => {
    if (!shown) setTurn((n) => n + 1);
  }, []);
  // A card that let the next one ask stays mounted: Android tells us late that it can install.
  const on = (id: string) => line.includes(id) && line.indexOf(id) <= turn;
  return (
    <>
      {on("alerts") && <AlertsCard {...alerts!} onSettled={settled} className={className} />}
      {on("passkey") && <PasskeyOffer onSettled={settled} />}
      {on("install") && <InstallPrompt onSettled={settled} className={className} />}
      {on("tools") && cameBack && children}
    </>
  );
}

const still = () => () => {};
