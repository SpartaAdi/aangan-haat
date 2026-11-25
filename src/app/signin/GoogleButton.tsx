"use client";

import { useState, useTransition } from "react";
import { GoogleIcon } from "@/components/aangan/signin/GoogleIcon";
import { Button } from "@/components/ui/button";
import { continueWithGoogle } from "./actions";

export function GoogleButton({ as, next, label, notReady, failed }: { as: string; next: string; label: string; notReady: string; failed: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Button
        variant="secondary"
        disabled={pending}
        aria-busy={pending}
        className="border-ink-3/30 text-ink"
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await continueWithGoogle({ as, next });
            // On success the action redirects to Google; we only get here on failure.
            if (res && !res.ok) setError(res.reason === "not_configured" ? notReady : failed);
          })
        }
      >
        <GoogleIcon />
        {label}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
