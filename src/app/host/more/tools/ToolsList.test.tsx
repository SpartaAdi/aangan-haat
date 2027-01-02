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

  it("always a switch (F4, A15). Off: what it does. On: where it lives; New until it was opened", () => {
    renderWithIntl(<ToolsList rows={[row, { tool: "waitlist", on: true, fresh: true, place: "/host/students" }, { tool: "discounts", on: true, fresh: false, place: "/host/students" }]} />);
    const poster = within(screen.getByTestId("tool-poster"));
    expect(poster.getByText("Print it for the notice board")).toBeInTheDocument();
    expect(poster.getByRole("switch", { name: "Poster and QR" })).not.toBeChecked();
    expect(poster.queryByRole("link")).toBeNull();
    expect(poster.queryByTestId("tool-first")).toBeNull();
    const wait = within(screen.getByTestId("tool-waitlist"));
    expect(wait.getByRole("switch", { name: "Waitlist" })).toBeChecked();
    expect(wait.getByRole("link")).toHaveAttribute("href", "/host/students");
    expect(wait.getByTestId("tool-new")).toHaveTextContent("New");
    // On before this visit: no "Open it now" under it.
    expect(wait.queryByTestId("tool-first")).toBeNull();
    expect(within(screen.getByTestId("tool-discounts")).queryByTestId("tool-new")).toBeNull();
  });

  it("the switch is one tap and jumps nowhere: saved, she stays on the list, the first step stands under it, Undo in the note", async () => {
    renderWithIntl(<ToolsList rows={[row]} />);
    fireEvent.click(screen.getByTestId("tool-turn-on"));
    await waitFor(() => expect(screen.getByTestId("tool-first")).toHaveAttribute("href", "/host/poster"));
    expect(screen.getByTestId("tool-first")).toHaveTextContent("Open it now");
    expect(push, "a switch never opens another screen").not.toHaveBeenCalled();
    expect(setTool.mock.calls).toEqual([["poster", true]]);
    expect(screen.getByTestId("tool-note")).toHaveTextContent("On My page");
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
    await waitFor(() => expect(screen.getByTestId("tool-turn-on")).not.toBeChecked());
    expect(screen.queryByTestId("tool-first")).toBeNull();
  });
});
