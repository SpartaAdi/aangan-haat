/**
 * PushAdapter (phone side, S8) — Web Push with VAPID. iOS shows web push only for a Home Screen app (16.4+).
 * The real adapter subscribes through the service worker's PushManager; the fake (dev / CI, server mode "fake")
 * makes a stable pretend subscription in localStorage so the whole flow can be tested without a push service.
 * The server side is ./server.ts.
 */
export type PushSub = { endpoint: string; p256dh: string; auth: string };
export type PushPermission = "default" | "granted" | "denied" | "unsupported";

export interface PushAdapter {
  isSupported(): boolean;
  permission(): PushPermission;
  /** Asks the phone (shows the system prompt the first time) and subscribes. null = not allowed / failed. */
  subscribe(): Promise<PushSub | null>;
  /** This phone's current subscription, without asking. */
  current(): Promise<PushSub | null>;
  unsubscribe(): Promise<void>;
  /**
   * Push fix (14 Dec): this phone's subscription was made with a different public key than the server's now (keys
   * were changed since). The push service refuses every alert for it (Apple: 403), so it must be renewed.
   */
  stale(): Promise<boolean>;
}

function b64url(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (key.length % 4)) % 4);
  const raw = atob((key + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return true; // the browser doesn't say: assume current
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

function toSub(s: PushSubscription | null): PushSub | null {
  if (!s) return null;
  const p256dh = b64url(s.getKey("p256dh"));
  const auth = b64url(s.getKey("auth"));
  return p256dh && auth ? { endpoint: s.endpoint, p256dh, auth } : null;
}

export class BrowserPushAdapter implements PushAdapter {
  constructor(private readonly publicKey: string) {}
  isSupported() {
    return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  }
  permission(): PushPermission {
    return this.isSupported() ? (Notification.permission as PushPermission) : "unsupported";
  }
  private async registration(): Promise<ServiceWorkerRegistration | null> {
    if (!this.isSupported()) return null;
    const ready = navigator.serviceWorker.ready;
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), 8000));
    return Promise.race([ready, timeout]);
  }
  async subscribe() {
    if (!this.isSupported()) return null;
    const asked = await Notification.requestPermission();
    if (asked !== "granted") return null;
    const reg = await this.registration();
    if (!reg) return null;
    const key = keyBytes(this.publicKey);
    let existing = await reg.pushManager.getSubscription();
    // Made with an older key: the push service would refuse it. Drop it and sign up again with today's key.
    if (existing && !sameKey(existing.options?.applicationServerKey, key)) {
      await existing.unsubscribe().catch(() => undefined);
      existing = null;
    }
    const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    return toSub(sub);
  }
  async current() {
    const reg = await this.registration();
    return reg ? toSub(await reg.pushManager.getSubscription()) : null;
  }
  async unsubscribe() {
    const reg = await this.registration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    await sub?.unsubscribe();
  }
  async stale() {
    const reg = await this.registration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return !!sub && !sameKey(sub.options?.applicationServerKey, keyBytes(this.publicKey));
  }
}

const FAKE_KEY = "aangan.fakePush";

/** Dev / CI only (server mode "fake"): no system prompt, no push service. */
export class FakePushAdapter implements PushAdapter {
  isSupported() {
    return true;
  }
  permission(): PushPermission {
    return typeof localStorage !== "undefined" && localStorage.getItem(FAKE_KEY) ? "granted" : "default";
  }
  async subscribe() {
    let endpoint = localStorage.getItem(FAKE_KEY);
    if (!endpoint) {
      endpoint = `https://push.example.invalid/fake/${crypto.randomUUID()}`;
      localStorage.setItem(FAKE_KEY, endpoint);
    }
    return { endpoint, p256dh: "BFakeFakeFakeFakeFakeFakeFakeFakeFake", auth: "FakeFakeAuth" };
  }
  async current() {
    const endpoint = typeof localStorage !== "undefined" ? localStorage.getItem(FAKE_KEY) : null;
    return endpoint ? { endpoint, p256dh: "BFakeFakeFakeFakeFakeFakeFakeFakeFake", auth: "FakeFakeAuth" } : null;
  }
  async unsubscribe() {
    localStorage.removeItem(FAKE_KEY);
  }
  async stale() {
    return false;
  }
}

export function pushAdapterFor(mode: "real" | "fake" | "off", publicKey: string | null): PushAdapter | null {
  if (mode === "fake") return new FakePushAdapter();
  if (mode === "real" && publicKey) return new BrowserPushAdapter(publicKey);
  return null;
}

/** iPhone / iPad in the browser (not the Home Screen app): web push isn't possible until it's added. */
export function iosNeedsInstall(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}
