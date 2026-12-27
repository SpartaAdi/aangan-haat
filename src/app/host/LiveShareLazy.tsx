"use client";

import dynamic from "next/dynamic";

/** A page goes live once: its Share buttons come only with that screen. */
export const LiveShare = dynamic(() => import("./LiveShare").then((m) => m.LiveShare));
