"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { afterSignInStep, localAnswers } from "@/lib/onboarding/local";
import { finishSignIn } from "../actions";

export function FinishSync({ saving, failed, retry }: { saving: string; failed: string; retry: string }) {
  const router = useRouter();
  const [error, setError] = useState(false);
  const started = useRef(false);

  const run = useCallback(async () => {
    setError(false);
    try {
      const res = await finishSignIn(localAnswers());
      if (!res.ok) return setError(true);
      // The draft now lives in the account; the resident answers stay on the phone too (Home reads them).
      afterSignInStep(res.to);
      router.replace(res.to ?? "/");
    } catch {
      setError(true);
    }
  }, [router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  return error ? (
    <div className="w-full text-center">
      <p role="alert" className="text-body text-danger">
        {failed}
      </p>
      <Button className="mt-4" onClick={() => void run()}>
        {retry}
      </Button>
    </div>
  ) : (
    <p className="text-body text-ink-2" role="status" aria-live="polite">
      {saving}
    </p>
  );
}
