"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { saveTower, setTextSize } from "@/app/onboarding/actions";
import { Switch } from "@/components/aangan/Switch";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { loadResident, saveResident } from "@/lib/onboarding/resident";

/** Bigger text: switches instantly on this screen, then saves (cookie + account). */
export function TextSizeSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations("profile");
  const id = useId();
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  return (
    <Row id={id} title={t("biggerText")} body={t("biggerTextBody")}>
      <Switch
        checked={on}
        labelledBy={`${id}-t`}
        describedBy={`${id}-d`}
        onChange={(v) => {
          setOn(v);
          if (v) document.documentElement.dataset.text = "large";
          else delete document.documentElement.dataset.text;
          start(() => setTextSize(v ? "large" : "normal"));
        }}
      />
    </Row>
  );
}

/** S9c V-5: one line ("Tower B2 · Change"); the picker opens only when asked. */
export function TowerEdit({ initial, signedIn }: { initial: string | null; signedIn: boolean }) {
  const t = useTranslations("profile");
  const id = useId();
  const [tower, setTower] = useState<string | null>(initial);
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  return (
    <div className="py-1" data-testid="tower-row">
      <div className="flex min-h-12 items-center gap-3">
        <p className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{tower ? t("towerLineN", { code: tower }) : t("towerUnset")}</p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={`${id}-p`}
          className="pressable min-h-11 shrink-0 px-2 text-body font-semibold text-brand underline underline-offset-4"
          data-testid="tower-change"
        >
          {tower ? t("towerChange") : t("towerSet")}
        </button>
      </div>
      {open && (
        <div id={`${id}-p`} className="pb-3">
          <p className="mb-2 text-small text-ink-2">{t("tower")}</p>
          {/* Opens at the A / B step; picking a number saves and closes. */}
          <TowerPicker
            value={null}
            onChange={(code) => {
              if (!code) return;
              setTower(code);
              setOpen(false);
              // In the account, or (before there is one) on this phone: never both, or the next person to sign in here gets it.
              if (signedIn) start(async () => void (await saveTower(code)));
              else saveResident({ ...loadResident(), tower: code });
            }}
          />
        </div>
      )}
    </div>
  );
}

function Row({ id, title, body, children }: { id: string; title: string; body?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p id={`${id}-t`} className="text-body font-semibold text-ink">
          {title}
        </p>
        {body && (
          <p id={`${id}-d`} className="mt-0.5 text-small text-ink-2">
            {body}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
