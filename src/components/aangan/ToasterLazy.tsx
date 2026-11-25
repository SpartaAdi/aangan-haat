"use client";

import dynamic from "next/dynamic";

/**
 * Sonner (~20 KB) is kept out of first-load JS: the toast host loads right after the page is
 * interactive. Use `notify()` from "@/lib/toast" to show a toast without importing Sonner eagerly.
 */
export const ToasterLazy = dynamic(() => import("./Toaster").then((m) => m.Toaster), { ssr: false });
