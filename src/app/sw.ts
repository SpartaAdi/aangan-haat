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

// S8 · Phone alerts. The server sends { title, body, tag, url }; the same tag replaces an earlier alert (no stacks).
// Only same-origin paths are opened.
type AlertPayload = { title?: string; body?: string; tag?: string; url?: string };
self.addEventListener("push", (event) => {
  let p: AlertPayload = {};
  try {
    p = (event.data?.json() ?? {}) as AlertPayload;
  } catch {
    p = { body: event.data?.text() };
  }
  const url = typeof p.url === "string" && p.url.startsWith("/") && !p.url.startsWith("//") ? p.url : "/";
  const title = p.title || "Aangan";
  const body = (p.body ?? "").slice(0, 160);
  const tag = p.tag?.slice(0, 120);
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, { body, tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: { url } });
      // Push fix (14 Dec): an open app may not show the banner (iPhone hides it while the app is in front), so tell
      // open windows too. Only the tag goes: the page decides what to show.
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of open) c.postMessage({ type: "aangan-push", tag });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const raw = (event.notification.data as { url?: string } | null)?.url ?? "/";
  const target = new URL(raw.startsWith("/") && !raw.startsWith("//") ? raw : "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // An open Aangan tab: bring it to the front and move it to the screen.
      const tab = open.find((c) => new URL(c.url).origin === self.location.origin) as WindowClient | undefined;
      if (tab) {
        await tab.focus();
        if (tab.url !== target) await tab.navigate(target).catch(() => undefined);
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});

serwist.addEventListeners();
