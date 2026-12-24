import { act, fireEvent, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@messages/en.json";
import { ErrorScreen, isOldFile, mayLoadAfresh } from "./ErrorScreen";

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

  it("knows a file of an older version, and loads afresh once a minute at most", () => {
    expect(isOldFile(Object.assign(new Error("x"), { name: "ChunkLoadError" }))).toBe(true);
    expect(isOldFile(new Error("Importing a module script failed."))).toBe(true);
    expect(isOldFile(new Error("Something else"))).toBe(false);
    expect(mayLoadAfresh(1_000_000)).toBe(true);
    expect(mayLoadAfresh(1_030_000)).toBe(false);
    expect(mayLoadAfresh(1_100_000)).toBe(true);
  });
});
