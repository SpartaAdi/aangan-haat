import { describe, expect, it, vi } from "vitest";

const cookie = { value: "en" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => cookie }) }));
vi.mock("next-intl/server", () => ({ getRequestConfig: (f: unknown) => f }));

type Config = (p: { locale?: string }) => Promise<{ locale: string; messages: { clubhouse: { tpl: { hello: string } } } }>;

describe("which language a text comes in", () => {
  it("the phone's own language, unless a text asks for one (the clubhouse message, Invite parent › Message language)", async () => {
    const config = (await import("./request")).default as unknown as Config;
    expect((await config({})).locale).toBe("en");
    const hi = await config({ locale: "hi" });
    expect(hi.locale).toBe("hi");
    expect(hi.messages.clubhouse.tpl.hello).toMatch(/^नमस्ते/);
    cookie.value = "hi";
    expect((await config({})).locale).toBe("hi");
    expect((await config({ locale: "en" })).messages.clubhouse.tpl.hello).toMatch(/^Hello/);
    expect((await config({ locale: "fr" })).locale).toBe("hi"); // unknown: the phone's own
  });
});
