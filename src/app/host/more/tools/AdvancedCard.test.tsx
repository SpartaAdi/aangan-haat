import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render";

vi.mock("@/app/host/features/actions", () => ({ setFeature: vi.fn() }));
const { AdvancedCard } = await import("./AdvancedCard");

const off = { discounts: false, fee_types: false, poster: false, scheduling: false, levels_badges: false, families_campaigns: false, events: false };

describe("More tools (S13b run 2)", () => {
  it("4 switches while all of Aangan's own switches are Off; each adds its own row only", () => {
    const a = renderWithIntl(<AdvancedCard initial={off} levels={false} families={false} events={false} />);
    expect(screen.getAllByRole("switch")).toHaveLength(4);
    a.unmount();
    const b = renderWithIntl(<AdvancedCard initial={off} levels={false} families events={false} />);
    expect(screen.getAllByRole("switch")).toHaveLength(5);
    expect(screen.getByTestId("advanced-families_campaigns")).toHaveTextContent("Families list & campaigns");
    expect(screen.queryByTestId("advanced-levels_badges")).toBeNull();
    b.unmount();
    renderWithIntl(<AdvancedCard initial={off} levels families events />);
    expect(screen.getAllByRole("switch")).toHaveLength(7);
    expect(screen.getByTestId("advanced-events")).toHaveTextContent("Events");
  });
});
