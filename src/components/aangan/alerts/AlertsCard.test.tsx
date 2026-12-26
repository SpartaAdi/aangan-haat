import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import hi from "../../../../messages/hi.json";
import { trialAlert } from "@/lib/push/texts";

vi.mock("@/app/alerts/actions", () => ({ alertsOn: vi.fn(), alertsOff: vi.fn(), alertsDeviceOn: vi.fn(async () => false) }));

import { AlertsCard } from "./AlertsCard";

const show = async (locale: "en" | "hi", host: string | null) => {
  render(
    <NextIntlClientProvider locale={locale} messages={locale === "hi" ? hi : en} timeZone="Asia/Kolkata">
      <AlertsCard mode="fake" publicKey={null} who="trial" host={host} example={{ className: "Beginners", when: "Mon 5 PM" }} />
    </NextIntlClientProvider>,
  );
  return screen.findByTestId("alert-example");
};

describe("R3a · after Request sent: the example is the alert the app really sends", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  it.each([
    ["en", "Meera", en],
    ["hi", "Meera", hi],
    ["en", null, en],
  ] as const)("%s, host %s: word for word, marked as an example", async (locale, host, m) => {
    const box = await show(locale, host);
    const real = trialAlert(m.push as never, { trial: "x", kind: "accepted", className: "Beginners", host, when: "Mon 5 PM" });
    expect(box.textContent).toContain(real.body);
    expect(box.textContent).toContain(real.title);
    expect(box.textContent).toContain(m.alerts.example);
  });
});
