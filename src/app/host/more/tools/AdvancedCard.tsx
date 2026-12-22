"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { setFeature } from "@/app/host/features/actions";
import { Switch } from "@/components/aangan/Switch";
import type { AdvancedTool, ToolGroup } from "@/lib/host/features";
import { notify } from "@/lib/toast";

type Key = AdvancedTool | ToolGroup;

/**
 * S10d Part E · Advanced features: only tools that exist today, each one line + On/Off.
 * Off hides the tool from menus; it never deletes anything the host saved with it.
 * S-IA build: moved from Profile to More › More tools, same switches and saving; the screen carries the title.
 * S13c: + Scheduling (host_tool), the first new group. S13b: + Levels & badges, only while Aangan's own switch is On
 * (run 2: Families list & campaigns, the same way). S13d1: + Events, the same way.
 */
export function AdvancedCard({ initial, levels, families, events }: { initial: Record<Key, boolean>; levels: boolean; families: boolean; events: boolean }) {
  const t = useTranslations("advanced");
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  const tools: Key[] = ["scheduling", ...(levels ? (["levels_badges"] as const) : []), ...(families ? (["families_campaigns"] as const) : []), ...(events ? (["events"] as const) : []), "discounts", "fee_types", "poster"];
  return (
    <section id="advanced" className="scroll-mt-20 rounded-card bg-surface px-4 py-3 shadow-card" data-testid="advanced-card">
      <ul className="divide-y divide-line">
        {tools.map((k) => (
          <Tool
            key={k}
            k={k}
            title={t(`${k}.title`)}
            body={t(`${k}.body`)}
            on={on[k]}
            onChange={(v) => {
              setOn((cur) => ({ ...cur, [k]: v }));
              start(async () => {
                const r = await setFeature(k, v);
                if (!r.ok) {
                  setOn((cur) => ({ ...cur, [k]: !v }));
                  void notify(t("failed"));
                }
              });
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function Tool({ k, title, body, on, onChange }: { k: string; title: string; body: string; on: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <li className="flex items-start gap-3 py-3" data-testid={`advanced-${k}`} data-on={on}>
      <div className="min-w-0 flex-1">
        <p id={`${id}-t`} className="break-words text-body font-semibold text-ink">{title}</p>
        <p id={`${id}-d`} className="mt-0.5 break-words text-small text-ink-2">{body}</p>
      </div>
      <Switch checked={on} onChange={onChange} labelledBy={`${id}-t`} describedBy={`${id}-d`} />
    </li>
  );
}
