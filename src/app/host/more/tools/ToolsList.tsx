"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, useOptimistic, useRef } from "react";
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
  /** Its first step, opened by "Turn on". Without one the row itself says where the tool lives now. */
  first?: string;
  /** Where it lives, opened by a tap on the row while it is On. */
  place: string;
};

/**
 * R4b · one line per tool (PLAN.md §12). Off: what it does, and "Turn on". On: where it lives, and a switch. The switch
 * moves at once; when it can't be saved it goes back and says so.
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
  const li = useRef<HTMLLIElement>(null);
  const name = t(`name.${tool}`);
  const go = (next: boolean) => {
    if (pending) return;
    turn(tool, next, { first, now: () => setOn(next) });
    // The button and the switch take each other's place: a keyboard stays where it was.
    requestAnimationFrame(() => li.current?.querySelector<HTMLElement>("[data-turn], [role=switch]")?.focus({ preventScroll: true }));
  };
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
    <li ref={li} className="flex items-center gap-3" data-testid={`tool-${tool}`} data-on={on} data-saved={!pending}>
      {on ? (
        <Link href={place} prefetch={false} className={cn("pressable", box)} data-testid="tool-place">
          {words}
        </Link>
      ) : (
        <div className={box}>{words}</div>
      )}
      {on ? (
        <Switch checked onChange={() => go(false)} labelledBy={`${id}-t`} describedBy={`${id}-d`} />
      ) : (
        <button
          type="button"
          data-turn
          onClick={() => go(true)}
          aria-label={t("turnOnTool", { tool: name })}
          className="pressable inline-flex min-h-11 shrink-0 items-center rounded-pill bg-brand-tint px-4 text-body font-semibold text-lead-ink"
          data-testid="tool-turn-on"
        >
          {t("turnOn")}
        </button>
      )}
    </li>
  );
}
