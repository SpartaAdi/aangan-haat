import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";

const update = vi.hoisted(() => vi.fn(async (..._: unknown[]) => ({ ok: true })));
vi.mock("../concierge-actions", () => ({ adminGrievanceUpdate: update }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
import { GrievanceActions } from "./GrievanceActions";

const strings = { reply: "Reply note", acknowledge: "Acknowledge", saveReply: "Save reply", resolve: "Mark resolved", failed: "Failed" };
const form = <GrievanceActions id="g1" status="open" reply="" strings={strings} />;
afterEach(() => {
  cleanup();
  update.mockClear();
  document.body.innerHTML = "";
});

it("a reply typed before the page's code has started is sent, not an empty one (R1)", async () => {
  const at = document.createElement("div");
  document.body.append(at);
  at.innerHTML = renderToString(form);
  at.querySelector("textarea")!.value = "Thanks, fixing it today."; // typed while the page was still starting
  const root = await act(async () => hydrateRoot(at, form));
  await act(async () => at.querySelector<HTMLButtonElement>("[data-testid=acknowledge]")!.click());
  expect(update).toHaveBeenCalledWith("g1", "acknowledged", "Thanks, fixing it today.");
  await act(async () => root.unmount());
});

it("no reply stays no reply", async () => {
  render(form);
  await act(async () => screen.getByTestId("acknowledge").click());
  await waitFor(() => expect(update).toHaveBeenCalledWith("g1", "acknowledged", ""));
});
