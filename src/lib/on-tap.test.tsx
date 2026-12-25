// @vitest-environment jsdom
import { act, Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { onTap } from "./on-tap";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Hello = ({ name }: { name: string }) => <p>Hello {name}</p>;
class Catch extends Component<{ children: ReactNode }, { lost: boolean }> {
  override state = { lost: false };
  static getDerivedStateFromError = () => ({ lost: true });
  override render = () => (this.state.lost ? <p>didn&apos;t open</p> : this.props.children);
}
const draw = async (ui: ReactNode) => {
  const box = document.createElement("div");
  await act(async () => createRoot(box).render(ui));
  return box;
};
afterEach(() => vi.restoreAllMocks());

it("nothing is loaded before the tap; then the part is there, with its words", async () => {
  const load = vi.fn(async () => Hello);
  const Part = onTap(load);
  expect(load).not.toHaveBeenCalled();
  expect((await draw(<Part name="Neha" />)).textContent).toBe("Hello Neha");
});

it("warmed when the finger comes down: on the screen in the first drawing", async () => {
  const Part = onTap(async () => Hello);
  await act(async () => Part.warm());
  const box = document.createElement("div");
  act(() => createRoot(box).render(<Part name="Ritu" />));
  expect(box.textContent).toBe("Hello Ritu");
});

it("a file that can't be fetched: the screen for that, not silence; the next tap tries again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  let net = false;
  const Part = onTap(async () => {
    if (!net) throw new Error("Loading chunk failed");
    return Hello;
  });
  expect((await draw(<Catch><Part name="x" /></Catch>)).textContent).toBe("didn't open");
  net = true;
  expect((await draw(<Catch><Part name="Asha" /></Catch>)).textContent).toBe("Hello Asha");
});
