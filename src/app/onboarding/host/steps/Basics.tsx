"use client";

import { Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { Chip } from "@/components/aangan/Chip";
import { Ask, boxClass } from "@/components/aangan/onboarding/SetupParts";
import { SoFar } from "./SoFar";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { AUDIENCE, CATEGORIES, nameKind, type AudienceBand, type BusinessType, type Category } from "@/lib/onboarding/catalog";
import type { HostDraft } from "@/lib/onboarding/draft";
import { basicsNeed, type BasicsNeed } from "./basics-need";

/**
 * R4a · screen 2: what it is, its name and where. The kind comes first, because the name is suggested from it: most
 * people tap once and find the name filled in.
 */
export function Basics({ d, type, update, homeTower, first, tried, refuse }: { d: HostDraft; type: BusinessType; update: (patch: Partial<HostDraft>) => void; homeTower?: string; first?: string; tried: boolean; refuse: (text: string) => string | null }) {
  const t = useTranslations("host");
  const ts = useTranslations("setup");
  const tCat = useTranslations("hostCategories");
  const ids = useId();
  const [left, setLeft] = useState<Record<string, boolean>>({});
  const need = basicsNeed(d);
  const say = (n: BasicsNeed) => (tried && need === n ? ts(`need.${n}`) : null);

  /** The suggested name follows the kind until the host writes one. Someone signed in sees it with their own name in it. */
  const withName = (patch: Partial<HostDraft>) => {
    const next = { ...d, ...patch };
    const label = next.category === "other" ? next.categoryOther.trim() : next.category ? tCat(next.category as Category) : "";
    const page = label && t(`basics.suggested.${type}`, { category: label });
    update(d.nameIsSuggested ? { ...patch, name: (page && first ? t("basics.ownedName", { first, page, kind: nameKind(next) }) : page).slice(0, 60) } : patch);
  };
  const otherProblem = refuse(d.categoryOther) ?? ((left.other || (tried && need === "other")) && !d.categoryOther.trim() ? ts("need.other") : null);
  const sign = useRef<HTMLDivElement>(null);
  const nameProblem = refuse(d.name) ?? ((left.name || (tried && need === "name")) && !d.name.trim() ? ts("need.name") : null);

  return (
    <div className="space-y-5">
      <Ask need="kind" label={ts("what")} problem={say("kind")}>
        <div className="flex flex-wrap gap-2">
          {[...CATEGORIES[type], "other"].map((c) => (
            <Chip key={c} selected={d.category === c} onSelectedChange={() => withName({ category: c })} className="px-3">
              {c === "other" ? t("category.other") : tCat(c as Category)}
            </Chip>
          ))}
        </div>
      </Ask>
      {d.category === "other" && (
        <Ask need="other" label={t("category.otherLabel")} htmlFor={`${ids}-other`}>
          <input
            id={`${ids}-other`}
            value={d.categoryOther}
            maxLength={40}
            autoComplete="off"
            enterKeyHint="next"
            placeholder={t("category.otherPlaceholder")}
            aria-invalid={!!otherProblem}
            onChange={(e) => withName({ categoryOther: e.target.value })}
            onBlur={() => setLeft((x) => ({ ...x, other: true }))}
            className={boxClass}
          />
          {otherProblem && (
            <p role="alert" className="mt-1.5 break-words text-small font-semibold text-danger" data-testid="nogo-other">{otherProblem}</p>
          )}
        </Ask>
      )}
      {/* F2: her sign, painting itself while she types: the chips above change its drawing, the box below its name. */}
      <div ref={sign} className="scroll-mt-[calc(4rem+env(safe-area-inset-top))]">
        <SoFar d={d} first={first} bare />
      </div>
      <Ask need="name" label={t("basics.nameLabel")} htmlFor={`${ids}-name`} note={nameProblem ? undefined : ts("nameHint")}>
        <input
          id={`${ids}-name`}
          value={d.name}
          maxLength={60}
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={!!nameProblem}
          onChange={(e) => update({ name: e.target.value, nameIsSuggested: false })}
          // The sign and the box together fit above a phone's keyboard: bring the sign under the top bar, after the
          // phone has finished its own scroll to the box.
          onFocus={() => {
            window.setTimeout(() => sign.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 250);
          }}
          onBlur={() => setLeft((x) => ({ ...x, name: true }))}
          className={boxClass}
        />
        {nameProblem && (
          <p role="alert" className="mt-1.5 break-words text-small font-semibold text-danger" data-testid="nogo-name">{nameProblem}</p>
        )}
      </Ask>
      <Ask need="tower" label={t("basics.whereLabel")} problem={say("tower")}>
        <div className="flex flex-wrap gap-2">
          <Chip selected={d.location === "tower"} onSelectedChange={() => update(homeTower ? { location: "tower", tower: homeTower } : { location: "tower" })}>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4 shrink-0" aria-hidden />
              {homeTower || d.tower ? t("basics.atHome", { tower: homeTower ?? d.tower ?? "" }) : t("basics.myTower")}
            </span>
          </Chip>
          <Chip selected={d.location === "clubhouse"} onSelectedChange={() => update({ location: "clubhouse" })}>
            {t("basics.clubhouse")}
          </Chip>
        </div>
        {d.location === "tower" && !homeTower && (
          <div className="mt-3">
            <TowerPicker open="B" value={d.tower} onChange={(tower) => update({ tower })} />
            <p className="mt-2 text-small text-ink-3" data-testid="tower-match-later">{t("basics.matchLater")}</p>
          </div>
        )}
      </Ask>
      {type === "event" && <Who d={d} update={update} />}
    </div>
  );
}

/** Only an event page still asks who it is for: a class says it with its first batch. */
function Who({ d, update }: { d: HostDraft; update: (patch: Partial<HostDraft>) => void }) {
  const t = useTranslations("host");
  return (
    <Ask need="who" label={t("basics.whoLabel")}>
      <div className="flex flex-wrap gap-2">
        {AUDIENCE.map((b) => (
          <Chip
            key={b}
            multi
            selected={d.audience.includes(b)}
            onSelectedChange={(on) => {
              const rest = d.audience.filter((x): x is Exclude<AudienceBand, "everyone"> => x !== "everyone" && x !== b);
              const next: AudienceBand[] = on ? [...rest, b] : rest;
              update({ audience: next.length ? next : ["everyone"] });
            }}
          >
            {b === "adults" ? t("basics.adults") : t("basics.ages", { band: b.replace("-", "–") })}
          </Chip>
        ))}
        <Chip selected={d.audience.includes("everyone")} onSelectedChange={() => update({ audience: ["everyone"] })}>
          {t("basics.everyone")}
        </Chip>
      </div>
    </Ask>
  );
}
