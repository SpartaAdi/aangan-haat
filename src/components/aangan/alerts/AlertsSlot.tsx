"use client";

import dynamic from "next/dynamic";
import { optional } from "@/lib/optional";
import type { AlertsAsk } from "./AlertsCard";

// The card (and everything it needs) downloads only when a screen decides to ask.
const AlertsCard = dynamic(() => optional(import(/* webpackChunkName: "alerts" */ "./AlertsCard").then((m) => m.AlertsCard)), { ssr: false });

/** S8 · A spot for the "Get a phone alert…?" card. Renders nothing (and loads nothing) while alerts are off here. */
export function AlertsSlot(props: AlertsAsk & { className?: string }) {
  if (props.mode === "off") return null;
  return <AlertsCard {...props} />;
}
