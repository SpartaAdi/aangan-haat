import { act, fireEvent, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@messages/en.json";
import { ErrorScreen, isOldCopy, mayLoadAfresh } from "./ErrorScreen";

const show = (error: unknown) =>
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Kolkata">
      <ErrorScreen error={error} />
    </NextIntlClientProvider>,
  );

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  delete document.documentElement.dataset.screen;
  vi.restoreAllMocks();
});

describe("The problem screen", () => {
  it("says what happened and what to do, never the error's own words", () => {
    show(new Error("row 7 of student Riya, flat B2-102"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(en.problemScreen.title);
    expect(screen.getByTestId("error-retry")).toHaveTextContent(en.problemScreen.retry);
    expect(document.body.textContent).not.toMatch(/Riya|B2-102|row 7/);
  });

  it("“I'm stuck” opens WhatsApp with the screen's fixed name only", () => {
    document.documentElement.dataset.screen = "host-fees";
    show(new Error("Riya"));
    const link = screen.getByTestId("error-stuck") as HTMLAnchorElement;
    act(() => void fireEvent.click(link));
    const url = new URL(link.href);
    expect(url.host).toBe("wa.me");
    expect(url.searchParams.get("text")).toContain("host-fees");
    expect(url.searchParams.get("text")).not.toContain("Riya");
  });

  it("an older copy: only when the server says the file is gone, or no longer knows the button", async () => {
    const lost = (request?: string) => Object.assign(new Error("Loading chunk 12 failed."), { name: "ChunkLoadError", request });
    const server = vi.spyOn(globalThis, "fetch");
    server.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await isOldCopy(lost("/_next/static/chunks/12.a.js"))).toBe(true);
    // Leaving the page or a weak network: the file is still there, or nobody answers. No reload.
    server.mockResolvedValueOnce(new Response(null, { status: 200 }));
    expect(await isOldCopy(lost("/_next/static/chunks/12.a.js"))).toBe(false);
    server.mockRejectedValueOnce(new TypeError("Load failed"));
    expect(await isOldCopy(lost("/_next/static/chunks/12.a.js"))).toBe(false);
    expect(server).toHaveBeenCalledTimes(3);
    expect(await isOldCopy(lost())).toBe(false);
    expect(await isOldCopy(new Error("Something else"))).toBe(false);
    expect(await isOldCopy(Object.assign(new Error("x"), { name: "UnrecognizedActionError" }))).toBe(true);
    expect(server).toHaveBeenCalledTimes(3);
  });

  it("loads afresh once a minute at most", () => {
    expect(mayLoadAfresh(1_000_000)).toBe(true);
    expect(mayLoadAfresh(1_030_000)).toBe(false);
    expect(mayLoadAfresh(1_100_000)).toBe(true);
  });
});
