"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { AlertsSwitch as Switch } from "./AlertsSwitch";

// The switch (and the push code behind it) loads after the screen, only where it's shown.
const AlertsSwitch = dynamic(() => import("./AlertsSwitch").then((m) => m.AlertsSwitch), {
  ssr: false,
  loading: () => <div className="h-[88px] rounded-card bg-surface shadow-card" aria-hidden />,
});

export function AlertsPanel(props: ComponentProps<typeof Switch>) {
  return <AlertsSwitch {...props} />;
}
