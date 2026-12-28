"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { ToolAnswer } from "@/app/host/features/actions";
import type { Reminder } from "@/lib/host/reminder";
import { askNo } from "../prompts/AskCard";
import { QuickSheet } from "../QuickSheet";
import { ToolIcon } from "./ToolIcon";
import { useTool } from "./useTool";

const ID = "tool-reminder";

/** Why, what it does, and the answers. Closed without an answer: nothing is counted; the next one is 15 days away anyway. */
export function ReminderSheet({ tool, hide, title, body, first }: Reminder) {
  const { t, turn, answer, pending, problem } = useTool("today");
  const tc = useTranslations("common");
  const shown = useRef(false);
  const sheet = () => document.getElementById(ID) as HTMLDialogElement | null;
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    sheet()?.showModal();
    (sheet()?.firstChild as HTMLElement | undefined)?.focus();
    answer(tool, "shown", { regular: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, []);
  const say = (a: ToolAnswer) => {
    sheet()?.close();
    answer(tool, a, { regular: true });
  };
  return (
    <QuickSheet id={ID} close={tc("close")}>
      <div className="space-y-4 overflow-y-auto px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]" data-testid="tool-reminder" data-tool={tool} data-hide={hide || undefined}>
        <span aria-hidden className="grid size-12 place-items-center rounded-pill bg-brand-tint text-brand [&_svg]:size-6">
          <ToolIcon tool={tool} />
        </span>
        <div className="space-y-1.5">
          <h2 id={`${ID}-title`} className="break-words pr-10 font-display text-h1 text-ink">{title}</h2>
          {problem ? <p role="alert" className="text-body font-semibold text-danger">{problem}</p> : <p className="break-words text-body text-ink-2">{body}</p>}
        </div>
        <Button disabled={pending} aria-busy={pending} onClick={() => (hide ? say("hide") : turn(tool, true, { first, asked: true, done: () => sheet()?.close() }))} data-testid={hide ? "reminder-hide" : "reminder-turn-on"}>
          {t(hide ? "hide" : "turnOn")}
        </Button>
        <div className="flex flex-wrap items-center justify-center gap-x-6">
          <button type="button" disabled={pending} onClick={() => say(hide ? "keep" : "not_now")} className={askNo} data-testid={hide ? "reminder-keep" : "reminder-not-now"}>
            {t(hide ? "keep" : "notNow")}
          </button>
          <button type="button" disabled={pending} onClick={() => say("never")} className={askNo} data-testid="reminder-never">
            {t("never")}
          </button>
        </div>
        <p className="border-t border-line pt-1 text-center">
          <a href="/host/more/tools" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand" data-testid="reminder-all">
            {t("all")}
          </a>
        </p>
      </div>
    </QuickSheet>
  );
}
