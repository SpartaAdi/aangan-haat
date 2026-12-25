"use client";

import dynamic from "next/dynamic";

/** R2b · the paid buttons of "Neha says paid". Split here, like AfterTrials: Today loads them only when somebody says so. */
export const Said = dynamic(() => import("./SaidRows").then((m) => m.SaidRows));
