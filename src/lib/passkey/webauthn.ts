/**
 * The browser half of a passkey ceremony, with no library and no Supabase code (~1 KB gz).
 * Loaded with `import()` only when a passkey action is about to run.
 * Options arrive from our server as JSON (base64url); the result goes back to our server as JSON.
 */
import { passkeyFailureFromBrowser, type PasskeyFailure } from "@/lib/auth/passkey";

type Json = Record<string, unknown>;
export type CeremonyResult = { ok: true; credential: Json } | { ok: false; reason: PasskeyFailure; detail?: string };

const fromB64u = (s: string): ArrayBuffer => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
};
const toB64u = (b: ArrayBuffer): string => {
  const bytes = new Uint8Array(b);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const listIds = (l: unknown) => (Array.isArray(l) ? l.map((c: Json) => ({ ...c, id: fromB64u(String(c.id)) })) : undefined);

/** Never wait forever: the server's challenge lasts 5 minutes; we give up after 2. */
function deadline(options: Json): AbortSignal {
  const ms = typeof options.timeout === "number" ? Math.min(options.timeout, 120_000) : 120_000;
  return AbortSignal.timeout(ms + 5_000);
}

function supported(): boolean {
  return typeof window !== "undefined" && !!window.PublicKeyCredential && !!navigator.credentials;
}

function failure(e: unknown): CeremonyResult {
  const name = e instanceof Error ? e.name : undefined;
  return { ok: false, reason: e instanceof Error && name === "TimeoutError" ? "cancelled" : passkeyFailureFromBrowser(name), detail: name };
}

export async function createPasskey(options: Json): Promise<CeremonyResult> {
  if (!supported()) return { ok: false, reason: "unsupported" };
  try {
    const user = (options.user ?? {}) as Json;
    const publicKey = {
      ...options,
      challenge: fromB64u(String(options.challenge)),
      user: { ...user, id: fromB64u(String(user.id)) },
      excludeCredentials: listIds(options.excludeCredentials) ?? [],
    } as unknown as PublicKeyCredentialCreationOptions;
    const c = (await navigator.credentials.create({ publicKey, signal: deadline(options) })) as PublicKeyCredential | null;
    if (!c) return { ok: false, reason: "cancelled" };
    const r = c.response as AuthenticatorAttestationResponse;
    return {
      ok: true,
      credential: {
        id: c.id,
        rawId: toB64u(c.rawId),
        type: c.type,
        authenticatorAttachment: c.authenticatorAttachment ?? undefined,
        clientExtensionResults: c.getClientExtensionResults(),
        response: {
          clientDataJSON: toB64u(r.clientDataJSON),
          attestationObject: toB64u(r.attestationObject),
          transports: typeof r.getTransports === "function" ? r.getTransports() : [],
        },
      },
    };
  } catch (e) {
    return failure(e);
  }
}

export async function getPasskey(options: Json): Promise<CeremonyResult> {
  if (!supported()) return { ok: false, reason: "unsupported" };
  try {
    const publicKey = {
      ...options,
      challenge: fromB64u(String(options.challenge)),
      allowCredentials: listIds(options.allowCredentials) ?? [],
    } as unknown as PublicKeyCredentialRequestOptions;
    const c = (await navigator.credentials.get({ publicKey, signal: deadline(options) })) as PublicKeyCredential | null;
    if (!c) return { ok: false, reason: "cancelled" };
    const r = c.response as AuthenticatorAssertionResponse;
    return {
      ok: true,
      credential: {
        id: c.id,
        rawId: toB64u(c.rawId),
        type: c.type,
        authenticatorAttachment: c.authenticatorAttachment ?? undefined,
        clientExtensionResults: c.getClientExtensionResults(),
        response: {
          clientDataJSON: toB64u(r.clientDataJSON),
          authenticatorData: toB64u(r.authenticatorData),
          signature: toB64u(r.signature),
          userHandle: r.userHandle ? toB64u(r.userHandle) : undefined,
        },
      },
    };
  } catch (e) {
    return failure(e);
  }
}
