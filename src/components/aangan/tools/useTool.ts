"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { answerTool, setTool, type ToolAnswer } from "@/app/host/features/actions";
import { track } from "@/lib/adapters/analytics/track";
import { COUNTED_TOOLS, type Tool, type ToolFrom } from "@/lib/host/tools";
import { notify } from "@/lib/toast";

/** Turning a tool on or off, the same from every place: saved first, then its first step, with Undo. */
export function useTool(from: ToolFrom) {
  const t = useTranslations("extraTools");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  // Said where it was tapped, not in a toast: without a network the toast's own code may never arrive.
  const [failed, setFailed] = useState(false);
  const save = (tool: Tool, on: boolean) => setTool(tool, on).then((r) => r.ok, () => false);

  /** `now`: shown at once, before it is saved. `asked`: it answers a question. `done`: only once it is saved. */
  const turn = (tool: Tool, on: boolean, { first, asked, now, done }: { first?: string; asked?: boolean; now?: () => void; done?: () => void } = {}) =>
    start(async () => {
      now?.();
      setFailed(false);
      const ok = await save(tool, on);
      if (!ok) return setFailed(true);
      done?.();
      if (asked) track("prompt_shown", { prompt: "tools", answer: "yes" });
      if (on && COUNTED_TOOLS.includes(tool)) track("tool_turned_on", { tool, screen: from });
      void notify(on ? t("isOn", { tool: t(`name.${tool}`) }) : t("isOff"), {
        duration: 6000,
        action: { label: tc("undo"), onClick: () => void save(tool, !on).then((back) => void (back || notify(t("failed")))) },
      });
      // A door chooses a page first: always a full load (PageLink).
      if (!on || !first) return;
      if (first.startsWith("/host/go/")) window.location.assign(first);
      else router.push(first);
    });

  /** The other answers of a question. Nothing waits for them: a lost one only means that it may ask once more. */
  const answer = (tool: Tool, a: ToolAnswer, more: { regular?: boolean; target?: string } = {}) => {
    // Hidden: said once it is saved, like the switch does.
    void answerTool(tool, a, more).then((r) => void (r.ok && a === "hide" && notify(t("isOff"))), () => {});
    if (a !== "hide" && a !== "keep") track("prompt_shown", { prompt: "tools", answer: a });
    if (a === "never") void notify(t("neverDone"));
  };
  return { t, turn, answer, pending, problem: failed && !pending ? t("failed") : null };
}
