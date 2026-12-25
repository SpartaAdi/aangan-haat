"use client";

import { HandCoins, Store, UsersRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { skipOnboarding } from "@/app/onboarding/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Card = { title: string; body: string; tone: "learn" | "food" | "services" };
const ICON = { learn: UsersRound, food: Store, services: HandCoins } as const;
const TINT = {
  learn: "bg-cat-learn-tint text-cat-learn-ink",
  food: "bg-cat-food-tint text-cat-food-ink",
  services: "bg-cat-services-tint text-cat-services-ink",
} as const;

/**
 * Native horizontal scroll with snap points: the swipe is the browser's own (60 fps, no JS
 * gesture code). Dots follow the visible card via IntersectionObserver and are tappable.
 */
export function WelcomeCards({ cards, cta, skip, signIn, dotsLabel, cardLabel }: { cards: Card[]; cta: string; skip: string; signIn: string; dotsLabel: string; cardLabel: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("[data-index]").forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);

  const goTo = (i: number) => {
    const el = row.current?.querySelector<HTMLElement>(`[data-index="${i}"]`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "start", block: "nearest" });
  };

  return (
    <div className="flex flex-1 flex-col">
      {/* scroll-px-4: cards snap 16 px from the edge, not flush against it (S7b audit). tabIndex: the row scrolls by keyboard too. */}
      <div ref={row} tabIndex={0} aria-label={dotsLabel} className="snap-row flex flex-1 scroll-px-4 gap-3 overflow-x-auto px-4 pt-4" aria-roledescription="carousel">
        {cards.map((c, i) => {
          const Icon = ICON[c.tone];
          return (
            <section
              key={c.title}
              data-index={i}
              aria-roledescription="slide"
              aria-label={cardLabel.replace("{n}", String(i + 1)).replace("{total}", String(cards.length))}
              className="flex w-[calc(100%-1.5rem)] shrink-0 snap-start flex-col items-center justify-center rounded-card bg-surface px-6 py-8 text-center shadow-card"
            >
              <span aria-hidden className={cn("grid size-24 place-items-center rounded-sheet [&_svg]:size-11", TINT[c.tone])}>
                <Icon />
              </span>
              <h1 className="mt-7 text-balance font-display text-display text-ink">{c.title}</h1>
              <p className="mt-3 max-w-xs text-pretty text-body text-ink-2">{c.body}</p>
            </section>
          );
        })}
      </div>
      <div role="group" aria-label={dotsLabel} className="mt-4 flex justify-center gap-1">
        {cards.map((c, i) => (
          <button
            key={c.title}
            type="button"
            aria-label={cardLabel.replace("{n}", String(i + 1)).replace("{total}", String(cards.length))}
            aria-current={active === i ? "true" : undefined}
            onClick={() => goTo(i)}
            className="grid size-11 place-items-center"
          >
            <span data-active={active === i} className={cn("dot-grow block size-2 rounded-pill", active === i ? "bg-brand" : "bg-ink-3/40")} />
          </button>
        ))}
      </div>
      <div className="px-4 pt-2 pb-4">
        <Button asChild>
          <Link href="/onboarding">{cta}</Link>
        </Button>
        {/* Returning people (and hosts, admin) go straight to sign-in; newcomers still look around first. */}
        <p className="mt-2 text-center">
          <Link href="/signin" className="pressable inline-flex min-h-11 items-center px-3 text-body font-semibold text-brand underline underline-offset-4" data-testid="welcome-signin">
            {signIn}
          </Link>
        </p>
        <form action={skipOnboarding} className="text-center">
          <button type="submit" className="pressable min-h-11 px-3 text-body font-semibold text-brand underline-offset-4 hover:underline">
            {skip}
          </button>
        </form>
      </div>
    </div>
  );
}
