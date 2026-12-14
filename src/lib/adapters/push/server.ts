import "server-only";
import { createECDH } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PushPayload } from "@/lib/push/texts";
import { pushMode, vapidPublicKey, vapidSubject } from "@/lib/push/config";

/**
 * S8 · Server side of PushAdapter: delivers one alert to one phone. web-push (VAPID) in real mode; the fake writes a
 * line per alert to a file (dev / CI e2e read it). The payload is encrypted by Web Push end to end; the push services
 * (Apple / Google / Mozilla) only see the endpoint.
 */
export type PushTarget = { endpoint: string; p256dh: string; auth: string };
/** ok = delivered to the push service · gone = the phone unsubscribed (404/410: delete the row) · failed = try later */
export type PushOutcome = "ok" | "gone" | "failed";

/**
 * S10c: the outcome plus the push service's HTTP status when it refused (never the endpoint or the payload).
 * Push fix (14 Dec): plus the push service's own reason word (Apple "BadJwtToken", Mozilla "errno109" …), the standard
 * for every push error. A single safe word only: never the body, the endpoint or a key.
 */
export type PushResult = { outcome: PushOutcome; status?: number; reason?: string };

const WORD = /^[A-Za-z][A-Za-z0-9_]{1,39}$/;

/** The push service's reason word from its refusal body, or undefined. Exported for tests. */
export function pushReason(body: unknown): string | undefined {
  if (typeof body !== "string" || !body.trim()) return undefined;
  const text = body.trim().slice(0, 2000);
  try {
    const j = JSON.parse(text) as { reason?: unknown; errno?: unknown; error?: unknown };
    if (typeof j.reason === "string" && WORD.test(j.reason)) return j.reason; // Apple
    if (typeof j.errno === "number" && Number.isInteger(j.errno)) return `errno${j.errno}`; // Mozilla
    if (typeof j.error === "string" && WORD.test(j.error.replace(/\s+/g, ""))) return j.error.replace(/\s+/g, "");
  } catch {
    // not JSON: Google answers in plain words
  }
  if (/does not correspond to the sender|sender id mismatch/i.test(text)) return "SenderMismatch";
  if (/expired|unsubscribed/i.test(text)) return "Expired";
  if (/invalid (jwt|vapid|authorization)|bad ?jwt/i.test(text)) return "BadJwt";
  return undefined;
}

/**
 * Does VAPID_PRIVATE_KEY belong to NEXT_PUBLIC_VAPID_PUBLIC_KEY? Works out the public key from the private one and
 * compares. Answers a word only: never returns, prints or logs either key.
 */
export function vapidKeysMatch(env: NodeJS.ProcessEnv = process.env): "match" | "mismatch" | "unreadable" | "missing" {
  const publicKey = vapidPublicKey(env);
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return "missing";
  try {
    // As strict as web-push itself: Node's decoder would quietly skip stray quotes or spaces that web-push refuses.
    if (!/^[A-Za-z0-9_-]{43}$/.test(privateKey)) return "unreadable";
    const priv = Buffer.from(privateKey, "base64url");
    if (priv.length !== 32) return "unreadable";
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(priv);
    const derived = ecdh.getPublicKey(undefined, "uncompressed");
    return derived.equals(Buffer.from(publicKey, "base64url")) ? "match" : "mismatch";
  } catch {
    return "unreadable";
  }
}

export interface PushSender {
  send(target: PushTarget, payload: PushPayload, profile: string): Promise<PushOutcome>;
  /** S10c: the same send, with the status code (for the test alert and the failure count). */
  sendDetailed(target: PushTarget, payload: PushPayload, profile: string): Promise<PushResult>;
}

export class WebPushSender implements PushSender {
  constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}
  async send(target: PushTarget, payload: PushPayload): Promise<PushOutcome> {
    return (await this.sendDetailed(target, payload)).outcome;
  }
  async sendDetailed(target: PushTarget, payload: PushPayload): Promise<PushResult> {
    const publicKey = vapidPublicKey(this.env);
    const privateKey = this.env.VAPID_PRIVATE_KEY?.trim();
    if (!publicKey || !privateKey) return { outcome: "failed" };
    // Loaded only when an alert goes out: never in a page's server bundle path that doesn't send.
    const webpush = await import("web-push");
    try {
      await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(payload),
        // A class alert is stale after a few hours; "high" wakes a sleeping phone for the arrival alert.
        { TTL: 6 * 3600, urgency: "high", timeout: 10_000, vapidDetails: { subject: vapidSubject(this.env), publicKey, privateKey } },
      );
      return { outcome: "ok" };
    } catch (e) {
      const err = e as { statusCode?: number; body?: unknown };
      const status = typeof err.statusCode === "number" ? err.statusCode : undefined;
      // No status = web-push refused before sending (a malformed key or subject on our side).
      const reason = status === undefined ? "LocalSetup" : pushReason(err.body);
      return { outcome: status === 404 || status === 410 ? "gone" : "failed", status, reason };
    }
  }
}

/** Where the fake writes (one JSON line per alert). Local only. */
export function fakePushLog(env: NodeJS.ProcessEnv = process.env): string {
  return env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
}

export class FakePushSender implements PushSender {
  constructor(private readonly file = fakePushLog()) {}
  async send(target: PushTarget, payload: PushPayload, profile: string): Promise<PushOutcome> {
    return (await this.sendDetailed(target, payload, profile)).outcome;
  }
  async sendDetailed(target: PushTarget, payload: PushPayload, profile: string): Promise<PushResult> {
    // Endpoints ending in /gone behave like an unsubscribed phone (tests the delete path); /refused like a push
    // service that says no (403), for the test-alert screen.
    if (target.endpoint.endsWith("/gone")) return { outcome: "gone", status: 410 };
    if (target.endpoint.endsWith("/refused")) return { outcome: "failed", status: 403, reason: "BadJwtToken" };
    await appendFile(this.file, `${JSON.stringify({ at: new Date().toISOString(), profile, endpoint: target.endpoint, ...payload })}\n`);
    return { outcome: "ok" };
  }
}

export function pushSender(env: NodeJS.ProcessEnv = process.env): PushSender | null {
  const mode = pushMode(env);
  return mode === "real" ? new WebPushSender(env) : mode === "fake" ? new FakePushSender(fakePushLog(env)) : null;
}
