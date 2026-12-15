"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { setFeature } from "@/app/host/features/actions";
import { Switch } from "@/components/aangan/Switch";
import type { AdvancedTool } from "@/lib/host/features";
import { notify } from "@/lib/toast";

/**
 * S10d Part E · Profile › Advanced features: only tools that exist today, each one line + On/Off.
 * Off hides the tool from menus; it never deletes anything the host saved with it.
 */
export function AdvancedCard({ initial }: { initial: Record<AdvancedTool, boolean> }) {
  const t = useTranslations("advanced");
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  const tools: AdvancedTool[] = ["discounts", "fee_types", "poster"];
  return (
    <section id="advanced" className="scroll-mt-20 rounded-card bg-surface px-4 py-3 shadow-card" data-testid="advanced-card">
      <h2 className="text-body-strong text-ink">{t("title")}</h2>
      <p className="mt-0.5 text-small text-ink-2">{t("body")}</p>
      <ul className="mt-1 divide-y divide-line">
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
