"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { afterSignInStep, localAnswers } from "@/lib/onboarding/local";
import { notify } from "@/lib/toast";
import { saveName, updateName } from "../actions";

const field =
  "mt-2 min-h-13 w-full rounded-chip border-[1.5px] border-ink-3/30 bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger";

/**
 * First + last name. `edit` = Profile → Edit name: saves and goes back to Profile with a toast.
 * Otherwise the sign-up step: saves and continues the sign-in flow.
 */
export function NameForm({ first: f0, last: l0, edit }: { first: string; last: string; edit?: { cta: string; saved: string } }) {
  const t = useTranslations("name");
  const router = useRouter();
  const id = useId();
  const [first, setFirst] = useState(f0);
  const [last, setLast] = useState(l0);
  const [error, setError] = useState<"needFirst" | "number" | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        // Read the boxes themselves (text typed before the page finished loading isn't in state).
        const form = new FormData(e.currentTarget);
        const f = String(form.get("first") ?? first);
        const l = String(form.get("last") ?? last);
        if (!f.trim()) return setError("needFirst");
        start(async () => {
          if (edit) {
            const done: Awaited<ReturnType<typeof updateName>> = await updateName({ first: f, last: l }).catch(() => ({ ok: false }));
            if (!done.ok) return setError(done.number ? "number" : "needFirst");
            router.replace("/profile");
            void notify(edit.saved);
            return;
          }
          const res = await saveName({ first: f, last: l, local: localAnswers() });
          if (res.ok) {
            afterSignInStep(res.to);
            router.replace(res.to ?? "/");
          }
          else setError(res.reason === "number" ? "number" : "needFirst");
        });
      }}
    >
      <div>
        <label htmlFor={`${id}-f`} className="block text-body font-semibold text-ink">
          {t("first")}
        </label>
        <input id={`${id}-f`} name="first" value={first} onChange={(e) => { setFirst(e.target.value); setError(null); }} maxLength={40} autoComplete="given-name" autoCapitalize="words" aria-invalid={!!error || undefined} className={field} />
      </div>
      <div>
        <label htmlFor={`${id}-l`} className="block text-body font-semibold text-ink">
          {t("last")}
        </label>
        <input id={`${id}-l`} name="last" value={last} onChange={(e) => { setLast(e.target.value); setError(null); }} maxLength={40} autoComplete="family-name" autoCapitalize="words" className={field} />
      </div>
      {error && (
        <p role="alert" className="text-small text-danger">
          {t(error)}
        </p>
      )}
      <p className="text-small text-ink-3">{t("privacy")}</p>
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {edit ? edit.cta : t("cta")}
      </Button>
    </form>
  );
}
