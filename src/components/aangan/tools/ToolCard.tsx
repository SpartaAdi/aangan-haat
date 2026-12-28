"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/adapters/analytics/track";
import { AskCard, askNo, askYes } from "../prompts/AskCard";
import { ToolIcon } from "./ToolIcon";
import type { Offer } from "./ToolOffer";
import { useTool } from "./useTool";

/** The card of ToolOffer: Turn on · Not now · Don't remind me. */
export function ToolCard({ tool, title, body, from, first, target, className, onOn }: Offer & { className?: string; onOn?: () => void }) {
  const { t, turn, answer, pending, problem } = useTool(from);
  const [gone, setGone] = useState(false);
  const told = useRef(false);
  useEffect(() => {
    // Counted once. Nothing is stored for it: only an answer is remembered.
    if (!told.current) track("prompt_shown", { prompt: "tools", answer: "shown" });
    told.current = true;
  }, []);
  if (gone) return null;
  const no = (a: "not_now" | "never") => {
    setGone(true);
    answer(tool, a, { target });
  };
  return (
    <AskCard icon={<ToolIcon tool={tool} />} title={title} note={problem ? <span role="alert" className="font-semibold text-danger">{problem}</span> : body} className={className} data-testid={`offer-${tool}`}>
      {/* Three answers: the row starts under the icon, so they stay side by side on a phone. */}
      <div className="-ml-13 flex w-[calc(100%+3.25rem)] shrink-0 flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" disabled={pending} aria-busy={pending} onClick={() => turn(tool, true, { first, asked: true, done: onOn })} className={askYes} data-testid="offer-turn-on">
          {t("turnOn")}
        </button>
        <button type="button" disabled={pending} onClick={() => no("not_now")} className={askNo} data-testid="offer-not-now">
          {t("notNow")}
        </button>
        <button type="button" disabled={pending} onClick={() => no("never")} className={askNo} data-testid="offer-never">
          {t("never")}
        </button>
      </div>
    </AskCard>
  );
}
