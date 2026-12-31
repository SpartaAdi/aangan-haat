import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { DateField } from "./DateField";

const show = (ui: React.ReactElement, locale: "en" | "hi" = "en") =>
  render(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : hi} timeZone="Asia/Kolkata">
      {ui}
    </NextIntlClientProvider>,
  );
const box = () => screen.getByTestId("date-box");
const days = () => screen.queryAllByTestId("date-day").map((d) => d.textContent);

describe("the date box (R1 · G.5)", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-24T10:00:00+05:30"), toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("says the day in letters, never in numbers with slashes", () => {
    show(<DateField label="From" name="from" defaultValue="2026-12-24" required />);
    expect(box()).toHaveTextContent("Thu, 24 Dec");
    expect(document.body.textContent).not.toMatch(/\d+\/\d+/);
  });

  it("in Hindi too", () => {
    show(<DateField label="कब से" defaultValue="2026-12-24" required />, "hi");
    expect(box().textContent).toMatch(/गुरु.*24 दिस/);
    fireEvent.click(box());
    expect(days().slice(0, 2)).toEqual(["आज", "कल"]);
  });

  it("two taps for a day this week; the form gets the plain date", () => {
    const heard = vi.fn();
    const { container } = show(
      <form onInput={heard}>
        <DateField label="From" name="from" defaultValue="2026-12-24" required />
      </form>,
    );
    fireEvent.click(box());
    expect(days()).toEqual(["Today", "Tomorrow", "Sat, 26 Dec", "Sun, 27 Dec", "Mon, 28 Dec", "Tue, 29 Dec", "Wed, 30 Dec"]);
    fireEvent.click(screen.getByText("Sat, 26 Dec"));
    expect(new FormData(container.querySelector("form")!).get("from")).toBe("2026-12-26");
    expect(box()).toHaveTextContent("Sat, 26 Dec");
    expect(days()).toEqual([]);
    expect(heard).toHaveBeenCalled(); // screens that listen to the form hear it
  });

  it("the phone's own calendar still works, and a screen that holds the value is told", () => {
    function Holder() {
      const [v, setV] = useState("");
      return <DateField label="To" value={v} onValue={setV} data-testid="to" />;
    }
    show(<Holder />);
    expect(box()).toHaveTextContent("Choose a day");
    fireEvent.change(screen.getByTestId("to"), { target: { value: "2027-01-15" } });
    expect(box()).toHaveTextContent("Fri, 15 Jan");
    fireEvent.click(box());
    fireEvent.click(screen.getByTestId("date-none"));
    expect(box()).toHaveTextContent("Choose a day");
  });

  it("only allowed days; joined on = today and backwards", () => {
    show(<DateField label="Joined" defaultValue="2026-12-24" min="2026-12-22" max="2026-12-24" required />);
    fireEvent.click(box());
    expect(days()).toEqual(["Today", "Yesterday", "Tue, 22 Dec"]);
    expect(screen.queryByTestId("date-none")).toBeNull();
  });

  it("the label belongs to the real box, for screen readers and keyboards", () => {
    show(<DateField label="From" defaultValue="2026-12-24" required />);
    expect(screen.getByLabelText("From")).toHaveAttribute("type", "date");
  });

  it("a day that may not change can't be opened", () => {
    show(<DateField label="Date" defaultValue="2026-12-24" readOnly required />);
    fireEvent.click(box());
    expect(days()).toEqual([]);
  });

  // R5b: a form left open overnight. The screen asks for itself again in the morning and comes with the new day.
  it("moves on with the day the screen offers, but never away from a day somebody chose", () => {
    const form = (day: string) => (
      <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Kolkata">
        <DateField label="From" name="from" defaultValue={day} required />
      </NextIntlClientProvider>
    );
    const { container, rerender } = render(form("2026-12-24"));
    const value = () => container.querySelector<HTMLInputElement>('input[type="date"]')!.value;
    rerender(form("2026-12-25"));
    expect(value()).toBe("2026-12-25");
    expect(box()).toHaveTextContent("Fri, 25 Dec");
    fireEvent.click(box());
    fireEvent.click(screen.getAllByTestId("date-day")[3]!);
    expect(value()).toBe("2026-12-27");
    rerender(form("2026-12-26"));
    expect(value()).toBe("2026-12-27");
  });
});
