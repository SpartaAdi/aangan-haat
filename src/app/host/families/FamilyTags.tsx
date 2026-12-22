"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { FAMILY_TAGS, type FamilyTag, type RecordKind } from "@/lib/families/rules";
import { notify } from "@/lib/toast";
import { setTag } from "./actions";

const pill = "pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 py-1 text-left text-body disabled:opacity-60";

/** S13b run 2 · a family's tags. Shown as plain words; "Add a tag" opens the four, tap to set, tap again to remove. `children` = the Message button, beside it. */
export function FamilyTags({ kind, id, name, tags, children }: { kind: RecordKind; id: string; name: string; tags: FamilyTag[]; children?: ReactNode }) {
  const t = useTranslations("families");
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(tags);
  // Fresh tags from the server win over what was tapped here.
  const [seen, setSeen] = useState(tags.join());
  if (seen !== tags.join()) {
    setSeen(tags.join());
    setNow(tags);
  }
  const [pending, start] = useTransition();

  const tap = (tag: FamilyTag) => {
    const was = now;
    const on = !was.includes(tag);
    setNow(on ? [...was, tag] : was.filter((x) => x !== tag));
    start(async () => {
      const r = await setTag(kind, id, tag, on).catch(() => ({ ok: false as const, gone: false }));
      setNow(r.ok ? r.tags : was);
      if (!r.ok) void notify(t(r.gone ? "gone" : "failed"));
    });
  };

  return (
    <div className="space-y-2">
      {!open && now.length > 0 && (
        <ul className="flex flex-wrap gap-2" data-testid="family-tags">
          {FAMILY_TAGS.filter((x) => now.includes(x)).map((x) => (
            <li key={x} className="rounded-chip bg-chip-neutral px-2 py-1 text-small font-semibold text-ink-2">{t(`tag.${x}`)}</li>
          ))}
        </ul>
      )}
      {open && (
        <div role="group" aria-label={t("tagsFor", { name })} className="flex flex-wrap gap-2">
          {FAMILY_TAGS.map((x) => {
            const on = now.includes(x);
            return (
              <button key={x} type="button" aria-pressed={on} disabled={pending} onClick={() => tap(x)} className={`${pill} ${on ? "border-brand bg-brand-tint font-semibold text-brand" : "border-ink-3/40 bg-surface text-ink"}`} data-testid={`tag-${x}`}>
                {t(`tag.${x}`)}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {children}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="tags-open">
          {t(open ? "closeTags" : now.length > 0 ? "editTag" : "addTag")}
          {!open && <span className="sr-only"> · {name}</span>}
        </button>
      </div>
    </div>
  );
}
