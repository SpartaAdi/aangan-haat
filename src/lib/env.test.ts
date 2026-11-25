import { describe, expect, it } from "vitest";
import { isDevGalleryEnabled } from "./env";

describe("/dev/ui gallery visibility", () => {
  it("is hidden on production", () => expect(isDevGalleryEnabled("production")).toBe(false));
  it("shows on Vercel previews and locally", () => {
    expect(isDevGalleryEnabled("preview")).toBe(true);
    expect(isDevGalleryEnabled("development")).toBe(true);
    expect(isDevGalleryEnabled(undefined)).toBe(true);
  });
});
