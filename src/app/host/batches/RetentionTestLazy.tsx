"use client";

import dynamic from "next/dynamic";

/** Preview-only tool: its code never loads with the Students screen itself. */
export const RetentionTest = dynamic(() => import("./RetentionTest").then((m) => m.RetentionTest));
