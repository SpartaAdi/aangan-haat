import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render";

const setTool = vi.fn();
const notify = vi.fn();
const push = vi.fn();
vi.mock("@/app/host/features/actions", () => ({ setTool, answerTool: vi.fn() }));
vi.mock("@/lib/toast", () => ({ notify }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const { ToolsList } = await import("./ToolsList");

const row = { tool: "poster", on: false, fresh: false, first: "/host/poster", place: "/host/poster" } as const;

describe("Extra tools (R4b)", () => {
  beforeEach(() => {
    setTool.mockReset().mockResolvedValue({ ok: true });
    notify.mockReset();
    push.mockReset();
  });

  it("Off: what it does and Turn on, no switch. On: where it lives and a switch; New until it was opened", () => {
    renderWithIntl(<ToolsList rows={[row, { tool: "waitlist", on: true, fresh: true, place: "/host/students" }, { tool: "discounts", on: true, fresh: false, place: "/host/students" }]} />);
    const poster = within(screen.getByTestId("tool-poster"));
    expect(poster.getByText("Print it for the notice board")).toBeInTheDocument();
    expect(poster.getByRole("button", { name: "Turn on: Poster and QR" })).toBeInTheDocument();
    expect(poster.queryByRole("switch")).toBeNull();
    const wait = within(screen.getByTestId("tool-waitlist"));
    expect(wait.getByRole("switch", { name: "Waitlist" })).toBeChecked();
    expect(wait.getByRole("link")).toHaveAttribute("href", "/host/students");
    expect(wait.getByTestId("tool-new")).toHaveTextContent("New");
    expect(within(screen.getByTestId("tool-discounts")).queryByTestId("tool-new")).toBeNull();
  });

  it("Turn on is one tap: saved, then its first step, with Undo in the note", async () => {
    renderWithIntl(<ToolsList rows={[row]} />);
    fireEvent.click(screen.getByTestId("tool-turn-on"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/host/poster"));
    expect(setTool.mock.calls).toEqual([["poster", true]]);
    expect(notify.mock.calls[0]![0]).toBe("Poster and QR is on");
    notify.mock.calls[0]![1].action.onClick();
    expect(setTool).toHaveBeenLastCalledWith("poster", false);
  });

  it("not saved: it says so, stays as it was and opens nothing", async () => {
    setTool.mockResolvedValue({ ok: false });
    renderWithIntl(<ToolsList rows={[row]} />);
    fireEvent.click(screen.getByTestId("tool-turn-on"));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save. Try again."));
    expect(push).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("tool-turn-on")).toBeInTheDocument());
  });
});
