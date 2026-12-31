import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, test } from "vitest";
import en from "@messages/en.json";
import { DayChips } from "./PickChips";

afterEach(cleanup);

const chips = (days: string[], value: string) => (
  <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Kolkata">
    <DayChips label="Which day?" days={days.map((d) => ({ d, label: d }))} value={value} min={days[0]!} max="2027-02-28" onDay={() => {}} />
  </NextIntlClientProvider>
);
const chosen = () => screen.getAllByRole<HTMLInputElement>("radio").filter((r) => r.checked).map((r) => r.value);

// R5b · "No class" left open overnight: the text named the new day, no chip was chosen, and the server got no day.
test("a new day moves the row on: the day the screen offers is chosen, and a day somebody chose stays", () => {
  const { rerender } = render(chips(["2026-12-31", "2027-01-01", "2027-01-02"], "2026-12-31"));
  expect(chosen()).toEqual(["2026-12-31"]);
  rerender(chips(["2027-01-01", "2027-01-02", "2027-01-03"], "2027-01-01"));
  expect(chosen()).toEqual(["2027-01-01"]);
  rerender(chips(["2027-01-02", "2027-01-03", "2027-01-04"], "2027-01-03"));
  expect(chosen()).toEqual(["2027-01-03"]);
});
