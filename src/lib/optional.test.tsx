import { render, screen } from "@testing-library/react";
import { Suspense, lazy } from "react";
import { describe, expect, it } from "vitest";
import { optional } from "./optional";

const page = (part: Promise<React.ComponentType>) => {
  const Extra = lazy(() => optional(part).then((m) => ({ default: m })));
  return render(
    <main>
      <p>Mark attendance</p>
      <Suspense>
        <Extra />
      </Suspense>
    </main>,
  );
};

describe("a background part nobody is waiting for (R1)", () => {
  it("shows when it loads", async () => {
    page(Promise.resolve(() => <p>Reminder</p>));
    expect(await screen.findByText("Reminder")).toBeInTheDocument();
  });
  it("its file is lost: the screen stays, only the part is missing", async () => {
    const lost = Promise.reject(Object.assign(new Error("Loading chunk 12 failed."), { name: "ChunkLoadError" }));
    page(lost);
    await lost.catch(() => undefined);
    expect(await screen.findByText("Mark attendance")).toBeVisible();
    expect(screen.queryByText("Reminder")).toBeNull();
  });
});
