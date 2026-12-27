/** Next was tapped too early: show the first thing that is missing, and put the finger's next tap there. */
export function showNeed(need: string) {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-need="${need}"]`);
    el?.scrollIntoView({ block: "center" });
    el?.querySelector<HTMLElement>("input:not([type=file]), textarea, button")?.focus({ preventScroll: true });
  });
}
