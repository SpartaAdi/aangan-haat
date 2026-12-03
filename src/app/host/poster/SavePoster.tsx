"use client";

import { FileDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { A5_PT, jpegToPdf } from "@/lib/host/pdf";
import { drawPoster, loadPosterFonts, POSTER_PX, type PosterSpec } from "@/lib/host/poster-draw";

type Labels = { save: string; preparing: string; failed: string; retry: string };
type State = { kind: "preparing" } | { kind: "ready"; file: File; fits: boolean } | { kind: "failed" };

/**
 * "Save or share poster": the phone draws the poster and makes a real A5 PDF as soon as the screen
 * opens, so the tap can open the share sheet at once (iPhone: Save to Files · Print · WhatsApp;
 * Android: the same, or a download). No window.print(): Safari can block it with "This website has been
 * blocked from automatically printing", and its print screen ignores A5 and adds address / date lines.
 */
export function SavePoster({ spec, fileName, title, labels }: { spec: PosterSpec; fileName: string; title: string; labels: Labels }) {
  const [state, setState] = useState<State>({ kind: "preparing" });
  const [attempt, setAttempt] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await loadPosterFonts(spec);
        const canvas = canvasRef.current ?? document.createElement("canvas");
        canvasRef.current = canvas;
        const fits = drawPoster(canvas, spec);
        const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/jpeg", 0.92));
        const pdf = jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), POSTER_PX, A5_PT, title);
        // Free the 4-megapixel canvas on low-memory phones.
        canvas.width = 1;
        canvas.height = 1;
        if (alive) setState({ kind: "ready", file: new File([pdf as BlobPart], fileName, { type: "application/pdf" }), fits });
      } catch {
        if (alive) setState({ kind: "failed" });
      }
    })();
    return () => {
      alive = false;
    };
  }, [spec, fileName, title, attempt]);

  const download = (file: File) => {
    const href = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = href;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
  };

  const save = async () => {
    if (state.kind !== "ready") return;
    const { file } = state;
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return; // closed the share sheet
      }
    }
    download(file);
  };

  if (state.kind === "failed") {
    return (
      <div className="space-y-2" aria-live="polite">
        <p className="text-small text-danger">{labels.failed}</p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setState({ kind: "preparing" });
            setAttempt((n) => n + 1);
          }}
        >
          {labels.retry}
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      onClick={() => void save()}
      disabled={state.kind !== "ready"}
      aria-busy={state.kind === "preparing"}
      data-testid="poster-save"
      data-fits={state.kind === "ready" ? String(state.fits) : undefined}
    >
      <FileDown aria-hidden />
      {state.kind === "ready" ? labels.save : labels.preparing}
    </Button>
  );
}
