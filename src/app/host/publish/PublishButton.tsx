"use client";

import { PartyPopper } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ShareButtons } from "@/components/aangan/ShareButtons";
import { Button } from "@/components/ui/button";
import { publishPage } from "../actions";

/** One button → "You're live!" with Share right there (the moment she most wants to tell people). */
export function PublishButton({ url, name }: { url: string; name: string }) {
  const t = useTranslations("publish");
  const tp = useTranslations("page");
  const tx = useTranslations("content");
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (done) {
    return (
      <section className="space-y-3" aria-live="polite" data-testid="publish-done">
        <p className="pop-in flex items-center gap-2 font-display text-h1 text-success-ink">
          <PartyPopper className="size-7 shrink-0" aria-hidden />
          {t("doneTitle")}
        </p>
        <p className="text-body text-ink-2">{t("doneBody")}</p>
        <ShareButtons url={url} name={name} source="wa" />
        <Link href="/host" className="pressable inline-flex min-h-11 w-full items-center justify-center text-body font-semibold text-brand underline underline-offset-4">
          {tp("back")}
        </Link>
      </section>
    );
  }
  return (
    <>
      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {problem}
        </p>
      )}
      <Button
        type="button"
        disabled={pending}
        aria-busy={pending}
        data-testid="publish-go"
        onClick={() =>
          start(async () => {
            setProblem(null);
            const r = await publishPage();
            if (r.ok) setDone(true);
            else if (r.problem === "agreement") router.push("/host/agreement?next=/host/publish");
            else if (r.problem === "content") setProblem(tx(r.content.kind, { word: r.content.word }));
            else setProblem(r.problem === "paused" || r.problem === "stopped" || r.problem === "leaving" ? t(r.problem) : tp("failed"));
          })
        }
      >
        {pending ? t("going") : t("go")}
      </Button>
    </>
  );
}
