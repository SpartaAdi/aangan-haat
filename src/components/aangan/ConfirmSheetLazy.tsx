"use client";

import dynamic from "next/dynamic";

/** Loaded in one place, so that it is one file on the wire. (Each `import()` of its own makes another one, and the list of them travels with every page.) */
export const ConfirmSheet = dynamic(() => import(/* webpackChunkName: "sure" */ "./ConfirmSheet").then((m) => m.ConfirmSheet), { ssr: false });
