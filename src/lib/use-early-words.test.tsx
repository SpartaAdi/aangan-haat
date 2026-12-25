// @vitest-environment jsdom
import { act, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it } from "vitest";
import { useEarlyWords } from "./use-early-words";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => document.body.replaceChildren());

let saved = "";
function Form({ early }: { early: boolean }) {
  const [name, setName] = useState("");
  const [, again] = useState(0);
  const box = useEarlyWords<HTMLDivElement>((typed) => early && setName(typed("name") ?? ""));
  return (
    <div ref={box}>
      <input name="name" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" onClick={() => { saved = name; again((n) => n + 1); }}>Save</button>
    </div>
  );
}

async function typeThenStart(early: boolean) {
  const at = document.createElement("div");
  document.body.append(at);
  at.innerHTML = renderToString(<Form early={early} />);
  at.querySelector("input")!.value = "Kathak"; // typed while the phone was still loading
  await act(async () => void hydrateRoot(at, <Form early={early} />));
  await act(async () => at.querySelector("button")!.click());
  return at.querySelector("input")!.value;
}

it("letters typed before the code started are saved and stay in the box", async () => {
  expect(await typeThenStart(true)).toBe("Kathak");
  expect(saved).toBe("Kathak");
});

it("without the hook they are not saved (why it exists)", async () => {
  await typeThenStart(false);
  expect(saved).toBe("");
});
