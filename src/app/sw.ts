/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: defaultCache,
  // No network and the page isn't cached → the friendly offline page.
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

// Sign-in and server endpoints never go through the service worker: no caching, no preload, no
// retries — a Google one-time code must reach the server exactly once. Registered before Serwist's
// listener so it can stop it; the browser then fetches these natively.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && (url.pathname.startsWith("/auth/") || url.pathname.startsWith("/api/"))) {
    event.stopImmediatePropagation();
  }
});

serwist.addEventListeners();
