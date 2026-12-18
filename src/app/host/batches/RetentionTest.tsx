"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/toast";
import { runRetentionTest } from "./actions";

/** Preview-only (VERCEL_ENV=preview + ROSTER_TEST_TOOLS=on, checked again on the server). Aditya's test 11. */
export function RetentionTest() {
  const t = useTranslations("roster");
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  return (
    <section className="rounded-card border-[1.5px] border-dashed border-warn bg-surface p-4" data-testid="retention-test">
      <p className="text-body font-semibold text-warn-ink">{t("testTitle")}</p>
      <p className="mt-1 text-small text-ink-2">{t("testBody")}</p>
      <Button
        type="button"
        variant="secondary"
        size="md"
        className="mt-3"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await runRetentionTest();
            if (!r.ok) return void notify(t("failed"));
            setDone(`${t("testDone", { moved: r.moved, purged: r.purged, att: r.attendance })} · ${t("testNotices", { n: r.notices })} · ${t("testMessages", { n: r.messages })}`);
          })
        }
      >
        {t("testRun")}
      </Button>
      {done && (
        <p className="mt-2 text-small font-semibold text-ink" role="status">
          {done}
        </p>
      )}
    </section>
  );
}
