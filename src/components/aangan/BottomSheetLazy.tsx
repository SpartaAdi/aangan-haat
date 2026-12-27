"use client";

import dynamic from "next/dynamic";

/** Loaded in one place, so that it is one file on the wire. (Each `import()` of its own makes another one, and the list of them travels with every page.) */
export const BottomSheet = dynamic(() => import("./BottomSheet").then((m) => m.BottomSheet), { ssr: false });
