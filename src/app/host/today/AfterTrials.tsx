"use client";

import dynamic from "next/dynamic";

/**
 * "After the class: add to the class / not this time" on Today. R2a: the split sits on this side of the line because
 * next/dynamic in a server screen puts the rows' code into the screen's own first load (2.8 KB on every visit).
 */
export const AfterTrials = dynamic(() => import("../trials/TrialRequests").then((m) => m.TrialRequests));
