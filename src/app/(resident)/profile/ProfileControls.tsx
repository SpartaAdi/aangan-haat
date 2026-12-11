"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { saveTower, setTextSize } from "@/app/onboarding/actions";
import { updateChoice } from "@/app/signin/actions";
import { CONSENT_VERSION } from "@/lib/consent";
import { Switch } from "@/components/aangan/Switch";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { loadResident, saveResident } from "@/lib/onboarding/local";
import { notify } from "@/lib/toast";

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

/** Profile → Your choices: each flip is logged as a new consent decision. */
export function AlertsSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations("profile");
  const w = useTranslations(`consent.${CONSENT_VERSION}`);
  const id = useId();
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  const flip = (granted: boolean) => {
    setOn(granted);
    start(async () => {
      const res = await updateChoice({ purpose: "alerts", granted });
      if (!res.ok) {
        setOn(!granted);
        void notify(t("choiceFailed"));
      } else void notify(granted ? t("choiceOn") : t("choiceOff"));
    });
  };
  return (
    <Row id={id} title={w("alertsTitle")} body={w("alertsBody")}>
      <Switch checked={on} onChange={flip} labelledBy={`${id}-t`} describedBy={`${id}-d`} />
    </Row>
  );
}

export function TowerEdit({ initial, signedIn }: { initial: string | null; signedIn: boolean }) {
  const t = useTranslations("profile");
  const [tower, setTower] = useState<string | null>(initial);
  const [, start] = useTransition();
  return (
    <div className="py-3">
      <p className="mb-2 text-body font-semibold text-ink">{t("tower")}</p>
      <TowerPicker
        value={tower}
        onChange={(code) => {
          setTower(code);
          saveResident({ ...loadResident(), tower: code });
          if (signedIn && code) start(async () => void (await saveTower(code)));
        }}
      />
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
