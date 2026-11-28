import type { SmsAdapter, SmsSendResult, SmsVerifyResult } from "./types";

/**
 * Message Central VerifyNow (https://cpaas.messagecentral.com). Indian provider on its own
 * pre-registered DLT route. Docs: messagecentral.com/product/verify-now/api-india
 *   GET  /auth/v1/authentication/token?customerId&key&scope=NEW&country=91 → { token }
 *   POST /verification/v3/send?countryCode=91&customerId&flowType=SMS&mobileNumber&otpLength=6 → data.verificationId
 *   GET  /verification/v3/validateOtp?countryCode=91&customerId&mobileNumber&verificationId&code → data.verificationStatus
 * Note: their token call carries the key in the URL (their design). It's server-to-server over TLS,
 * and we never log URLs, numbers or codes.
 */
const BASE = "https://cpaas.messagecentral.com";
const TOKEN_TTL_MS = 20 * 60 * 1000;

type Fetch = typeof fetch;
type Json = Record<string, unknown>;

export class VerifyNowSmsAdapter implements SmsAdapter {
  readonly name = "verifynow" as const;
  private token: { value: string; at: number } | null = null;

  constructor(
    private readonly customerId: string,
    /** Base64 of the account password, as Message Central's docs require. */
    private readonly key: string,
    private readonly http: Fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  private async authToken(force = false): Promise<string> {
    if (!force && this.token && this.now() - this.token.at < TOKEN_TTL_MS) return this.token.value;
    const q = new URLSearchParams({ customerId: this.customerId, key: this.key, scope: "NEW", country: "91" });
    const res = await this.http(`${BASE}/auth/v1/authentication/token?${q}`, { headers: { accept: "*/*" }, cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as Json;
    if (!res.ok || typeof body.token !== "string") throw new Error(`VerifyNow token failed (${res.status})`);
    this.token = { value: body.token, at: this.now() };
    return body.token;
  }

  private async call(method: "GET" | "POST", path: string, q: URLSearchParams): Promise<{ status: number; body: Json }> {
    for (const force of [false, true]) {
      const res = await this.http(`${BASE}${path}?${q}`, { method, headers: { authToken: await this.authToken(force) }, cache: "no-store" });
      const body = (await res.json().catch(() => ({}))) as Json;
      if (res.status === 401 && !force) continue; // token expired → fetch a fresh one once
      return { status: res.status, body };
    }
    return { status: 401, body: {} };
  }

  async send(phone: string): Promise<SmsSendResult> {
    try {
      const q = new URLSearchParams({ countryCode: "91", customerId: this.customerId, flowType: "SMS", mobileNumber: phone.slice(2), otpLength: "6" });
      const { status, body } = await this.call("POST", "/verification/v3/send", q);
      const data = (body.data ?? {}) as Json;
      const code = Number(body.responseCode ?? data.responseCode ?? status);
      if (code === 800 || status === 429) return { ok: false, reason: "rate_limited" };
      if (status === 200 && data.verificationId != null) return { ok: true, ref: String(data.verificationId) };
      // 506 REQUEST_ALREADY_EXISTS: a code is still live for this number; the existing id comes back.
      if (code === 506 && data.verificationId != null) return { ok: true, ref: String(data.verificationId) };
      return { ok: false, reason: "error" };
    } catch {
      return { ok: false, reason: "error" };
    }
  }

  async verify(phone: string, ref: string, code: string): Promise<SmsVerifyResult> {
    try {
      const q = new URLSearchParams({ countryCode: "91", customerId: this.customerId, mobileNumber: phone.slice(2), verificationId: ref, code });
      const { status, body } = await this.call("GET", "/verification/v3/validateOtp", q);
      const data = (body.data ?? {}) as Json;
      const rc = Number(data.responseCode ?? body.responseCode ?? status);
      if (status === 200 && rc === 200 && data.verificationStatus === "VERIFICATION_COMPLETED") return "ok";
      if (rc === 702) return "wrong_code";
      if (rc === 705 || rc === 703 || rc === 505) return "expired";
      if (rc === 800) return "too_many";
      return "error";
    } catch {
      return "error";
    }
  }
}
