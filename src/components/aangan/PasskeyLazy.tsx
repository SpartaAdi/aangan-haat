"use client";

import dynamic from "next/dynamic";

/**
 * Passkey pieces download only when the server decides to render them (PASSKEYS flag + allowlist):
 * with the flag off they cost 0 KB, and with it on they arrive just after the screen.
 */
export const PasskeySignInLazy = dynamic(() => import("./signin/PasskeySignIn").then((m) => m.PasskeySignIn), { ssr: false });
export const PasskeyOfferLazy = dynamic(() => import("./PasskeyOffer").then((m) => m.PasskeyOffer), { ssr: false });
export const PasskeyManagerLazy = dynamic(() => import("@/app/(resident)/profile/PasskeyManager").then((m) => m.PasskeyManager));
