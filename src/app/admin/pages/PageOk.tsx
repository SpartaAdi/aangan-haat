"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { adminPageOk } from "../page-actions";

/** R4a · Aditya's yes to the page itself. Photos, flat and FSSAI have their own screens. */
export function PageOk({ id, strings: s }: { id: string; strings: { ok: string; working: string; failed: string } }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <Button
        size="md"
        disabled={pending}
        aria-busy={pending}
        data-testid="page-ok"
        onClick={() =>
          start(async () => {
            const r = await adminPageOk(id).catch(() => null);
            setFailed(!r?.ok);
            router.refresh();
          })
        }
      >
        {pending ? s.working : s.ok}
      </Button>
      {failed && <p role="alert" className="text-small text-danger">{s.failed}</p>}
    </div>
  );
}
