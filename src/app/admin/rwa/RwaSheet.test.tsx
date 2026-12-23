import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RwaSheet } from "./RwaSheet";

vi.mock("server-only", () => ({}));

const head = { month: "2026-12", day: "2027-01-01" };
const text = (id: string) => screen.getByTestId(id).textContent ?? "";

describe("S13g2 · the monthly page for the RWA", () => {
  it("fewer than 5 hosts: the sentence, the month and the footer, and no number of any kind", () => {
    render(<RwaSheet report={{ ...head, enough: false }} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Aangan Haat · December 2026");
    expect(text("rwa-none")).toBe("Not enough hosts yet for a report that keeps everyone private.");
    for (const id of ["rwa-pages", "rwa-times", "rwa-held"]) expect(screen.queryByTestId(id)).toBeNull();
    // The only digits: the society's sector, the month and the day it was made.
    expect(text("rwa-sheet").replace("Sector 69", "").replace("December 2026", "").replace(/1 Jan 2027/g, "")).not.toMatch(/\d/);
    expect(text("rwa-footer")).toMatch(/^Totals only\. Counted by Aangan on .*1 Jan 2027\. This is not a check, an approval or a permission\.$/);
  });

  it("a number that was left out says 'Too few to show', never 0; small types share one line; no total under the times", () => {
    render(
      <RwaSheet
        report={{
          ...head,
          enough: true,
          types: [{ type: "class", pages: 12 }],
          other: 7,
          times: { before_12: null, from_12: null, from_4: 1200, from_8: 6 },
          held: null,
        }}
      />,
    );
    const lines = (id: string) => within(screen.getByTestId(id)).getAllByRole("definition").map((d) => `${d.previousElementSibling?.textContent}: ${d.textContent}`);
    expect(lines("rwa-pages")).toEqual(["Classes: 12", "Other types: 7"]);
    expect(text("rwa-pages")).toContain("Live pages on");
    expect(text("rwa-pages")).toContain("Small types are counted together");
    expect(lines("rwa-times")).toEqual(["Before 12 noon: Too few to show", "12 to 4 pm: Too few to show", "4 to 8 pm: 1,200", "After 8 pm: 6"]);
    expect(lines("rwa-held")).toEqual(["In December 2026: Too few to show"]);
    expect(text("rwa-held")).toContain("where the host marked attendance");
  });

  it("every type counted together is called that, and a page with no small types has no 'Other types' line", () => {
    const some = { ...head, enough: true as const, times: { before_12: 5, from_12: 5, from_4: 5, from_8: 5 }, held: 40 };
    const { unmount } = render(<RwaSheet report={{ ...some, types: [], other: 5 }} />);
    expect(text("rwa-pages")).toContain("All types together");
    unmount();
    render(<RwaSheet report={{ ...some, types: [{ type: "class", pages: 5 }], other: null }} />);
    expect(text("rwa-pages")).not.toMatch(/Other types|together/);
  });
});
