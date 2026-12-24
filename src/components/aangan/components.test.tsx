import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render";
import { Chip } from "./Chip";
import { EmptyState } from "./EmptyState";
import { FactChip } from "./FactChip";
import { ListingCard, displayRating, type ListingCardData } from "./ListingCard";
import { OTPInput } from "./OTPInput";
import { ProgressSteps } from "./ProgressSteps";
import { StatTile } from "./StatTile";
import { StickyCTA } from "./StickyCTA";
import { TowerPicker } from "./TowerPicker";
import { Button } from "@/components/ui/button";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const setLocale = vi.fn(async (_locale: string) => {});
vi.mock("@/i18n/actions", () => ({ setLocale: (l: string) => setLocale(l) }));
const setTextSize = vi.fn(async (_size: string) => {});
vi.mock("@/app/onboarding/actions", () => ({ setTextSize: (s: string) => setTextSize(s) }));

const base: ListingCardData = {
  title: "Kathak for beginners",
  hostName: "Priya S.",
  category: "learn",
  place: { kind: "tower", code: "B2" },
};

describe("Button", () => {
  it("is a real button with press feedback and type=button by default", () => {
    renderWithIntl(<Button>Continue</Button>);
    const b = screen.getByRole("button", { name: "Continue" });
    expect(b).toHaveAttribute("type", "button");
    expect(b.className).toContain("pressable");
  });
});

describe("Chip", () => {
  it("toggles aria-pressed", async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return (
        <Chip multi selected={on} onSelectedChange={setOn}>
          Food
        </Chip>
      );
    }
    renderWithIntl(<Harness />);
    const chip = screen.getByRole("button", { name: "Food" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
  });
});

describe("ListingCard", () => {
  it("shows the tower, never a flat number", () => {
    renderWithIntl(<ListingCard {...base} />);
    expect(screen.getByText("Tower B2")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/B2-\d+/);
  });

  it("hides the average until there are 5 ratings", () => {
    const { rerender } = renderWithIntl(<ListingCard {...base} rating={{ average: 5, count: 4 }} />);
    expect(screen.queryByText(/★/)).toBeNull();
    rerender(<ListingCard {...base} rating={{ average: 4.8, count: 11 }} />);
    expect(screen.getByText("4.8 ★ from 11 parents")).toBeInTheDocument();
    rerender(<ListingCard {...base} rating={{ average: 4.6, count: 12, learners: true }} />);
    expect(screen.getByText("4.6 ★ from 12 students and parents")).toBeInTheDocument();
  });

  it("rounds the average down, never up", () => {
    expect(displayRating(4.95)).toBe("4.9");
    expect(displayRating(4.8)).toBe("4.8");
    expect(displayRating(5)).toBe("5.0");
    // S13e: the database already sends one decimal; showing it must not change it (4.1 * 10 is not 41 in floating point).
    for (let i = 10; i <= 50; i++) expect(displayRating(i / 10)).toBe(`${Math.floor(i / 10)}.${i % 10}`);
  });

  it("only shows numbers it was given", () => {
    renderWithIntl(<ListingCard {...base} />);
    expect(screen.queryByText(/seats? left/)).toBeNull();
    expect(screen.queryByText(/interested/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/\d{2,}\+/);
  });

  it("renders computed counts, seats and Free", () => {
    renderWithIntl(<ListingCard {...base} price="free" seatsLeft={1} counts={{ interested: 14, going: 9, paid: 7 }} towerKids={3} />);
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText("1 seat left")).toBeInTheDocument();
    expect(screen.getByText("14 interested · 9 going · 7 paid")).toBeInTheDocument();
    expect(screen.getByText("3 children from your tower")).toBeInTheDocument();
  });

  it("save button is labelled and toggles", async () => {
    const onSave = vi.fn();
    renderWithIntl(<ListingCard {...base} onSaveChange={onSave} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(true);
  });

  it("works in Hindi", () => {
    renderWithIntl(<ListingCard {...base} seatsLeft={4} />, { locale: "hi" });
    expect(screen.getByText("4 सीटें बचीं")).toBeInTheDocument();
  });
});

describe("FactChip", () => {
  it("renders factual text", () => {
    renderWithIntl(<FactChip text="FSSAI reg. no. on file" />);
    expect(screen.getByText("FSSAI reg. no. on file")).toBeInTheDocument();
  });
  it("refuses banned words", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderWithIntl(<FactChip text="Verified host" />)).toThrow(/verified/);
  });
});

describe("OTPInput", () => {
  it("is one input with one-time-code autofill and fires onComplete at 6 digits", () => {
    const onComplete = vi.fn();
    function Harness() {
      const [v, setV] = useState("");
      return <OTPInput value={v} onChange={setV} onComplete={onComplete} />;
    }
    renderWithIntl(<Harness />);
    const input = screen.getByLabelText("Enter the 6-digit code");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
    expect(input).toHaveAttribute("inputmode", "numeric");
    fireEvent.change(input, { target: { value: "12a3 456 7" } });
    expect(input).toHaveValue("123456");
    expect(onComplete).toHaveBeenCalledWith("123456");
  });
});

describe("TowerPicker", () => {
  it("picks a tower in two taps and can change it", async () => {
    function Harness() {
      const [v, setV] = useState<string | null>(null);
      return <TowerPicker value={v} onChange={setV} />;
    }
    renderWithIntl(<Harness />);
    await userEvent.click(screen.getByRole("radio", { name: "Block B" }));
    const grid = screen.getByRole("radiogroup", { name: "Tower number in block B" });
    expect(within(grid).getAllByRole("radio")).toHaveLength(24);
    await userEvent.click(within(grid).getByRole("radio", { name: "B2" }));
    expect(screen.getByText("B2")).toBeInTheDocument();
    expect(screen.getByText(/You picked/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByRole("radio", { name: "Block A" })).toBeInTheDocument();
  });

  it("block A has 6 towers", async () => {
    renderWithIntl(<TowerPicker value={null} onChange={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "Block A" }));
    expect(within(screen.getByRole("radiogroup", { name: "Tower number in block A" })).getAllByRole("radio")).toHaveLength(6);
  });
});

describe("ProgressSteps", () => {
  it("summarises done steps", () => {
    renderWithIntl(
      <ProgressSteps
        steps={[
          { label: "Page created", done: true },
          { label: "Signed in", done: true },
          { label: "Publish", done: false },
        ]}
      />,
    );
    expect(screen.getAllByText("2 of 3 done")[0]).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  });
});

describe("EmptyState", () => {
  it("always offers a next step", async () => {
    const onClick = vi.fn();
    renderWithIntl(<EmptyState icon={null} title="Nobody offers this here yet" tips={["What it is for", "Good to know"]} cta={{ label: "Tell us what you need", onClick }} />);
    expect(screen.getByText("What it is for")).toBeInTheDocument();
    expect(screen.getByText("Good to know")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tell us what you need" }));
    expect(onClick).toHaveBeenCalled();
  });
});

describe("StatTile and StickyCTA", () => {
  it("StatTile shows value then label", () => {
    renderWithIntl(<StatTile value="₹10,500" label="Collected" />);
    expect(screen.getByText("₹10,500")).toBeInTheDocument();
  });
  it("StickyCTA shows the action and the reassurance line", () => {
    renderWithIntl(<StickyCTA floating={false} price={{ value: "₹1,500", unit: "per month" }} action={<Button>Pay ₹1,500 to Priya by UPI</Button>} reassurance="Money goes directly to the host" />);
    expect(screen.getByRole("button", { name: "Pay ₹1,500 to Priya by UPI" })).toBeInTheDocument();
    expect(screen.getByText("Money goes directly to the host")).toBeInTheDocument();
  });
});

describe("Language and text size", () => {
  it("the small button names the other language and says what it is for", async () => {
    const { LangToggle } = await import("./LangToggle");
    renderWithIntl(<LangToggle />);
    expect(screen.getByRole("button", { name: "हिं A+ · Language and text size" })).toHaveAttribute("aria-haspopup", "dialog");
  });
  it("switches language through the cookie action and refreshes", async () => {
    const { LangSheet } = await import("./LangSheet");
    renderWithIntl(<LangSheet open onOpenChange={() => undefined} />);
    const hi = screen.getByRole("button", { name: "हिंदी" });
    expect(hi).toHaveAttribute("aria-pressed", "false");
    await act(async () => {
      await userEvent.click(hi);
    });
    expect(setLocale).toHaveBeenCalledWith("hi");
    expect(refresh).toHaveBeenCalled();
    // Until the page re-renders in Hindi the choice stays on हिंदी: it never flicks back to English (Aditya, 4 Dec).
    expect(hi).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "false");
  });
  it("changes the letters at once and saves the size", async () => {
    const { LangSheet } = await import("./LangSheet");
    renderWithIntl(<LangSheet open onOpenChange={() => undefined} />);
    await act(async () => {
      await userEvent.click(screen.getByRole("button", { name: "Bigger" }));
    });
    expect(document.documentElement.dataset.text).toBe("large");
    expect(setTextSize).toHaveBeenCalledWith("large");
    delete document.documentElement.dataset.text;
  });
});
