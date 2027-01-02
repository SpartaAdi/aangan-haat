"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, useOptimistic, useState } from "react";
import { NewTag } from "@/components/aangan/NewTag";
import { Switch } from "@/components/aangan/Switch";
import { ToolIcon } from "@/components/aangan/tools/ToolIcon";
import { useTool } from "@/components/aangan/tools/useTool";
import type { Tool } from "@/lib/host/tools";
import { cn } from "@/lib/utils";

export type ToolRow = {
  tool: Tool;
  on: boolean;
  fresh: boolean;
  /** Its first step: one tap away once she has switched it on here. Without one the row itself says where the tool lives now. */
  first?: string;
  /** Where it lives, opened by a tap on the row while it is On. */
  place: string;
};

/**
 * R4b · one line per tool (PLAN.md §12). Off: what it does. On: where it lives. The switch moves at once; when it can't
 * be saved it goes back and says so.
 * F4 (A15) · always a switch, and a switch never jumps to another screen: she stays on this list, the row says where the
 * tool is now, and its first step stands under it, one tap away, until she leaves.
 */
export function ToolsList({ rows }: { rows: ToolRow[] }) {
  return (
    <ul className="lines" data-testid="tools-list">
      {rows.map((r) => (
        <Row key={r.tool} {...r} />
      ))}
    </ul>
  );
}

function Row({ tool, on: saved, fresh, first, place }: ToolRow) {
  const { t, turn, pending, problem } = useTool("tools");
  const [on, setOn] = useOptimistic(saved);
  const id = useId();
  /** Switched on in this visit, and saved. */
  const [started, setStarted] = useState(false);
  const name = t(`name.${tool}`);
  const go = (next: boolean) => {
    if (pending) return;
    turn(tool, next, { now: () => setOn(next), done: () => setStarted(next) });
  };
  const step = "pressable mb-3 ml-13 inline-flex min-h-11 items-center gap-1 rounded-pill bg-brand-tint px-4 text-body font-semibold text-lead-ink";
  const words = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-5" aria-hidden>
        <ToolIcon tool={tool} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span id={`${id}-t`} className="min-w-0 break-words text-body-strong text-ink">{name}</span>
          {on && fresh && <NewTag>{t("new")}</NewTag>}
        </span>
        <span id={`${id}-d`} className={cn("flex items-center gap-0.5 text-small", problem ? "font-semibold text-danger" : on ? "font-semibold text-brand" : "text-ink-2")} data-testid="tool-note">
          <span key={problem ? "problem" : "note"} className="min-w-0 break-words" role={problem ? "alert" : undefined}>{problem ?? t(on ? `place.${tool}` : `line.${tool}`)}</span>
          {on && <ChevronRight className="size-4 shrink-0" aria-hidden />}
        </span>
      </span>
    </>
  );
  const box = "flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3";
  return (
    <li className="flex flex-wrap items-center gap-x-3" data-testid={`tool-${tool}`} data-on={on} data-saved={!pending}>
      {on ? (
        <Link href={place} prefetch={false} className={cn("pressable", box)} data-testid="tool-place">
          {words}
        </Link>
      ) : (
        <div className={box}>{words}</div>
      )}
      <Switch checked={on} onChange={go} labelledBy={`${id}-t`} describedBy={`${id}-d`} testId={on ? "tool-switch" : "tool-turn-on"} />
      {on && started && first && (
        <span className="basis-full">
          {/* A door chooses a page first: always a full load (PageLink). */}
          {first.startsWith("/host/go/") ? (
            <a href={first} className={step} data-testid="tool-first">
              {t("openNow")}
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </a>
          ) : (
            <Link href={first} prefetch={false} className={step} data-testid="tool-first">
              {t("openNow")}
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          )}
        </span>
      )}
    </li>
  );
}
