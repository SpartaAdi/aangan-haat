import { describe, expect, it, vi } from "vitest";
import * as webpush from "web-push";
import { validVapidSubject, vapidSubject, vapidSubjectStatus } from "./config";
import { pushRefusalLine } from "./send";
import { pushReason, vapidKeysMatch } from "@/lib/adapters/push/server";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => void) => fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdmin: () => ({}) }));

const env = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;

describe("Push fix (14 Dec) · the server checks its own keys, never shows one", () => {
  const a = webpush.generateVAPIDKeys();
  const b = webpush.generateVAPIDKeys();
  it("a private key matches its own public key", () => {
    expect(vapidKeysMatch(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: a.publicKey, VAPID_PRIVATE_KEY: a.privateKey }))).toBe("match");
  });
  it("a private key from another pair is caught", () => {
    expect(vapidKeysMatch(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: a.publicKey, VAPID_PRIVATE_KEY: b.privateKey }))).toBe("mismatch");
  });
  it("missing or malformed keys say so", () => {
    expect(vapidKeysMatch(env({}))).toBe("missing");
    expect(vapidKeysMatch(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: a.publicKey, VAPID_PRIVATE_KEY: '"' + a.privateKey + '"' }))).toBe("unreadable");
    expect(vapidKeysMatch(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: a.publicKey, VAPID_PRIVATE_KEY: "short" }))).toBe("unreadable");
  });
  it("answers one word only, and writes nothing to the console", () => {
    const spies = (["log", "warn", "error", "info", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
    const out = vapidKeysMatch(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: a.publicKey, VAPID_PRIVATE_KEY: b.privateKey }));
    expect(["match", "mismatch", "unreadable", "missing"]).toContain(out);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    spies.forEach((s) => s.mockRestore());
  });
});

describe("Push fix · the push service's reason word, standard for every push error", () => {
  it("reads Apple, Mozilla and Google refusals", () => {
    expect(pushReason('{"reason":"BadJwtToken"}')).toBe("BadJwtToken");
    expect(pushReason('{"code":401,"errno":109,"error":"Unauthorized","message":"x"}')).toBe("errno109");
    expect(pushReason("the key in the authorization header does not correspond to the sender used to subscribe")).toBe("SenderMismatch");
  });
  it("never passes on anything that isn't a single safe word", () => {
    expect(pushReason('{"reason":"https://web.push.apple.com/abc secret"}')).toBeUndefined();
    expect(pushReason("<html>long page with an endpoint https://fcm.googleapis.com/x</html>")).toBeUndefined();
    expect(pushReason(undefined)).toBeUndefined();
    expect(pushReason("")).toBeUndefined();
  });
  it("one standard line: status, reason, host — no endpoint", () => {
    expect(pushRefusalLine({ status: 403, reason: "BadJwtToken", host: "web.push.apple.com" })).toBe("push refused: 403 BadJwtToken by web.push.apple.com");
    expect(pushRefusalLine({ host: "x" })).toBe("push refused: no status no reason by x");
  });
});

describe("Push fix · sender address (VAPID subject) Apple accepts", () => {
  it.each(["mailto:aanganhaat.app@gmail.com", "https://aangan-haat.vercel.app"])("accepts %s", (s) => expect(validVapidSubject(s)).toBe(true));
  it.each([
    "mailto: aanganhaat.app@gmail.com",
    "mailto:<aanganhaat.app@gmail.com>",
    "mailto:nobody",
    "https://localhost",
    "https://localhost:3000",
    "http://aangan-haat.vercel.app",
    "aanganhaat.app@gmail.com",
    "https://intranet",
  ])("refuses %s", (s) => expect(validVapidSubject(s)).toBe(false));
  it("a malformed subject falls back to the support email, and says it did", () => {
    const e = env({ VAPID_SUBJECT: "mailto: aanganhaat.app@gmail.com" });
    expect(vapidSubject(e)).toBe("mailto:aanganhaat.app@gmail.com");
    expect(vapidSubjectStatus(e)).toBe("replaced");
    expect(vapidSubjectStatus(env({}))).toBe("default");
    expect(vapidSubjectStatus(env({ VAPID_SUBJECT: "https://aangan-haat.vercel.app" }))).toBe("set");
  });
});
