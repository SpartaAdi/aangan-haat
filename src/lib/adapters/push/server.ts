import "server-only";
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

export interface PushSender {
  send(target: PushTarget, payload: PushPayload, profile: string): Promise<PushOutcome>;
}

export class WebPushSender implements PushSender {
  constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}
  async send(target: PushTarget, payload: PushPayload): Promise<PushOutcome> {
    const publicKey = vapidPublicKey(this.env);
    const privateKey = this.env.VAPID_PRIVATE_KEY?.trim();
    if (!publicKey || !privateKey) return "failed";
    // Loaded only when an alert goes out: never in a page's server bundle path that doesn't send.
    const webpush = await import("web-push");
    try {
      await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(payload),
        // A class alert is stale after a few hours; "high" wakes a sleeping phone for the arrival alert.
        { TTL: 6 * 3600, urgency: "high", timeout: 10_000, vapidDetails: { subject: vapidSubject(this.env), publicKey, privateKey } },
      );
      return "ok";
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      return status === 404 || status === 410 ? "gone" : "failed";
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
    // Endpoints ending in /gone behave like an unsubscribed phone (tests the delete path).
    if (target.endpoint.endsWith("/gone")) return "gone";
    await appendFile(this.file, `${JSON.stringify({ at: new Date().toISOString(), profile, endpoint: target.endpoint, ...payload })}\n`);
    return "ok";
  }
}

export function pushSender(env: NodeJS.ProcessEnv = process.env): PushSender | null {
  const mode = pushMode(env);
  return mode === "real" ? new WebPushSender(env) : mode === "fake" ? new FakePushSender(fakePushLog(env)) : null;
}
