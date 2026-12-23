"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { CERTIFICATE_PX, drawCertificate, loadCertificateFonts, type CertificateSpec } from "@/lib/events/certificate-draw";
import { canvasJpeg, shareOrDownload } from "@/lib/host/save-file";

type State = "preparing" | "failed" | { file: File; fits: boolean };

/** S13d2 · Save certificate: the phone draws the picture when the screen opens, so the tap opens the share sheet at once. */
export function SaveCertificate({ spec, labels }: { spec: CertificateSpec; labels: { save: string; preparing: string; failed: string } }) {
  const [state, setState] = useState<State>("preparing");
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await loadCertificateFonts(spec);
        const canvas = document.createElement("canvas");
        const fits = drawCertificate(canvas, spec);
        // No child's name in the file's name: it shows in Downloads and in a chat.
        const file = new File([await canvasJpeg(canvas)], "aangan-certificate.jpg", { type: "image/jpeg" });
        canvas.width = 1;
        canvas.height = 1;
        if (alive) setState({ file, fits });
      } catch {
        if (alive) setState("failed");
      }
    })();
    return () => {
      alive = false;
    };
  }, [spec]);
  if (state === "failed") return <p role="alert" className="break-words text-body font-semibold text-ink" data-testid="certificate-failed">{labels.failed}</p>;
  const ready = typeof state === "object";
  return (
    <button
      type="button"
      disabled={!ready}
      aria-busy={!ready}
      onClick={() => ready && void shareOrDownload(state.file, spec.title)}
      className="pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white shadow-card disabled:opacity-60"
      data-testid="certificate-save"
      data-fits={ready ? String(state.fits) : undefined}
      data-size={`${CERTIFICATE_PX.w}x${CERTIFICATE_PX.h}`}
    >
      <Download className="size-5 shrink-0" aria-hidden />
      {ready ? labels.save : labels.preparing}
    </button>
  );
}
