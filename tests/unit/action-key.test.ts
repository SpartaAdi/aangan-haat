import { afterEach, expect, it, vi } from "vitest";

/** R5a · an open copy of the app can save after a new release only while the key of the save buttons stays the same. */
const keyWith = async (secret: string | undefined, given?: string) => {
  vi.resetModules();
  vi.stubEnv("SUPABASE_SECRET_KEY", secret);
  vi.stubEnv("NEXT_SERVER_ACTIONS_ENCRYPTION_KEY", given);
  await import("../../next.config");
  return process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY;
};
afterEach(() => vi.unstubAllEnvs());

it("the same secret gives the same key in every build, as 32 bytes; it never shows the secret", async () => {
  const one = await keyWith("a-made-up-secret");
  expect(await keyWith("a-made-up-secret")).toBe(one);
  expect(Buffer.from(one!, "base64")).toHaveLength(32);
  expect(one).not.toContain("a-made-up-secret");
  expect(await keyWith("another-made-up-secret")).not.toBe(one);
});

it("a key set by hand wins; without a secret Next.js makes its own", async () => {
  expect(await keyWith("a-made-up-secret", "mine")).toBe("mine");
  expect(await keyWith(undefined)).toBeUndefined();
});
