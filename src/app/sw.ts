/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";
import { alertWay } from "@/lib/push/open";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/**
 * R1 · An installed copy updates cleanly and never mixes old and new files. A release gives every script and style file
 * a new name, so a file is only right for the version that named it:
 * 1. a screen that is still open from the old version finds its own old files (kept here for one release);
 * 2. saved pages of the old version go away with it: after an update nobody sees an old screen with new files.
 */
const FILES = self.__SW_MANIFEST;
const OLD_FILES = "aangan-old-files";
const SAVED_PAGES = ["pages", "pages-rsc", "pages-rsc-prefetch", "others"];
const isAppFile = (path: string) => /^\/_next\/static\/.+\.(js|css)$/.test(path);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      // Runs before the new version takes over, while the old files are still here.
      const now = new Set((FILES ?? []).map((f) => new URL(typeof f === "string" ? f : f.url, self.location.origin).pathname));
      await caches.delete(OLD_FILES);
      const keep = await caches.open(OLD_FILES);
      for (const name of await caches.keys()) {
        if (!name.includes("precache")) continue;
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          const path = new URL(req.url).pathname;
          const res = isAppFile(path) && !now.has(path) ? await cache.match(req) : undefined;
          if (res) await keep.put(req, res);
        }
      }
    })().catch(() => undefined), // no room on the phone: a fresh load brings the new version instead
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all(SAVED_PAGES.map((name) => caches.delete(name))));
});

const serwist = new Serwist({
  precacheEntries: FILES,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // The current files come from the install itself; whatever else is asked for belongs to the version before.
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && isAppFile(url.pathname),
      handler: async ({ request }) => (await caches.match(request.url, { cacheName: OLD_FILES, ignoreSearch: true })) ?? fetch(request),
    },
    ...defaultCache,
  ],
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
      await self.registration.showNotification(title, { body, tag, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { url } });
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
  // R5b: an alert for the other view (host or parent) turns the view first.
  const target = new URL(alertWay(raw), self.location.origin).href;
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
