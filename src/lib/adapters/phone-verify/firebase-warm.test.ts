import { createLocalJWKSet, type JWTVerifyGetKey } from "jose";
import { describe, expect, it, vi } from "vitest";
import { FirebaseTokenVerifier } from "./firebase";

/** warm(): only starts a key download on a cold server; it never checks or accepts a token. */
type RemoteLike = JWTVerifyGetKey & { fresh: boolean; reloading: boolean; reload: () => Promise<void> };

function remote(state: { fresh: boolean; reloading: boolean }, reload: () => Promise<void>): RemoteLike {
  const getKey = vi.fn() as unknown as JWTVerifyGetKey;
  return Object.assign(getKey, { ...state, reload }) as RemoteLike;
}

describe("FirebaseTokenVerifier.warm", () => {
  it("starts one key download when the keys are not cached yet", () => {
    const reload = vi.fn(async () => undefined);
    new FirebaseTokenVerifier("aangan-haat", remote({ fresh: false, reloading: false }, reload)).warm();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the keys are fresh or already downloading", () => {
    const reload = vi.fn(async () => undefined);
    new FirebaseTokenVerifier("aangan-haat", remote({ fresh: true, reloading: false }, reload)).warm();
    new FirebaseTokenVerifier("aangan-haat", remote({ fresh: false, reloading: true }, reload)).warm();
    expect(reload).not.toHaveBeenCalled();
  });

  it("never throws, even when the download fails or the key set has no reload (local keys)", async () => {
    const failing = vi.fn(() => Promise.reject(new Error("network")));
    expect(() => new FirebaseTokenVerifier("aangan-haat", remote({ fresh: false, reloading: false }, failing)).warm()).not.toThrow();
    expect(() => new FirebaseTokenVerifier("aangan-haat", createLocalJWKSet({ keys: [] })).warm()).not.toThrow();
    await Promise.resolve();
    expect(failing).toHaveBeenCalledTimes(1);
  });
});
