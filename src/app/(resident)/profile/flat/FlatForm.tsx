"use client";

import { FileText, ImageIcon, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Chip } from "@/components/aangan/Chip";
import { SetupFoot } from "@/components/aangan/onboarding/SetupFoot";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { Button } from "@/components/ui/button";
import { checkPicked, flatNo, METHODS, type Method } from "@/lib/verification/rules";
import { flatCheckStart, flatCheckSubmit } from "./actions";

type Problem = "tooBig" | "type" | "badFlat" | "noTower" | "noMethod" | "noFile" | "image" | "failed" | "busy" | "already";
type Phase = "idle" | "preparing" | "sending";

const sizeText = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * Confirm your flat — tower (pre-filled), flat number, what it is, one file → "Send for checking".
 * Photos are shrunk + stripped of EXIF in the browser (code loaded on send). The file goes straight
 * to private storage through a one-time link; our server only reserves the path and confirms it.
 */
export function FlatForm({ initialTower, to }: { initialTower: string | null; /** R4a: a step of set-up. The button at the bottom edge says Next and leads there; "Later" goes on without. */ to?: string }) {
  const t = useTranslations("flat");
  const ts = useTranslations("setup");
  const router = useRouter();
  const ids = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const flatInput = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [tower, setTower] = useState<string | null>(initialTower);
  const [number, setNumber] = useState("");
  const [method, setMethod] = useState<Method | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = phase !== "idle";
  // The flat box is uncontrolled: digits typed before the page finished loading (slow phones,
  // WebKit) must survive hydration. Pick up anything already typed once the page is live.
  useEffect(() => {
    const typed = flatInput.current?.value ?? "";
    if (typed) setNumber(typed.replace(/\D/g, "").slice(0, 4));
  }, []);
  const preview = tower ? flatNo(tower, number) : null;
  const prefix = tower ? `${tower}-` : "";
  // R4a: what is missing stands at its own box; only "couldn't send" stands by the button.
  const at = { noTower: "tower", badFlat: "flat", noMethod: "method", noFile: "file", tooBig: "file", type: "file", image: "file" }[problem as "noTower"] as string | undefined;
  const missing = (box: string) =>
    at === box && (
      <p role="alert" className="mt-2 text-small font-semibold text-danger" data-testid={`flat-need-${box}`}>
        {t(`error.${problem!}`)}
      </p>
    );
  const label = phase === "preparing" ? t("preparing") : phase === "sending" ? t("sending") : to ? ts("next") : t("send");
  const fileMeta = file ? `${sizeText(file.size)} · ${t("pickAnother")}` : "";

  // The box that needs something comes into view, and its message goes as soon as it is answered.
  useEffect(() => {
    if (at) document.querySelector(`[data-testid="flat-need-${at}"]`)?.scrollIntoView({ block: "center" });
  }, [at]);
  const clear = (...these: Problem[]) => setProblem((p) => (p && these.includes(p) ? null : p));

  const pick = (f: File | null) => {
    setProblem(null);
    if (!f) return setFile(null);
    const check = checkPicked(f);
    if (!check.ok) {
      setFile(null);
      setProblem(check.problem === "too_big" ? "tooBig" : "type");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile(f);
  };

  const send = async (el: HTMLFormElement) => {
    setProblem(null);
    // Read the boxes on submit (WebKit: typing before hydration must still count).
    const typed = String(new FormData(el).get("flat") ?? number).replace(/\D/g, "");
    if (!tower) return setProblem("noTower");
    if (!flatNo(tower, typed)) return setProblem("badFlat");
    if (!method) return setProblem("noMethod");
    const chosen = file ?? fileInput.current?.files?.[0] ?? null;
    if (!chosen) return setProblem("noFile");
    const check = checkPicked(chosen);
    if (!check.ok) return setProblem(check.problem === "too_big" ? "tooBig" : "type");

    let body: Blob;
    try {
      setPhase("preparing");
      const lib = await import(/* webpackChunkName: "photo" */ "@/lib/verification/shrink-photo");
      if (check.kind === "pdf") {
        if (!(await lib.looksLikePdf(chosen))) throw new Error("not pdf");
        body = chosen;
      } else {
        body = await lib.shrinkPhoto(chosen);
      }
    } catch {
      setPhase("idle");
      return setProblem(check.kind === "pdf" ? "type" : "image");
    }

    try {
      setPhase("sending");
      const start = await flatCheckStart({ tower, number: typed, method, kind: check.kind });
      if (!start.ok) {
        setPhase("idle");
        return setProblem(start.problem === "busy" ? "busy" : start.problem === "already" ? "already" : start.problem === "bad_flat" ? "badFlat" : "failed");
      }
      const put = await fetch(start.uploadUrl, {
        method: "PUT",
        body,
        headers: { "content-type": check.kind === "pdf" ? "application/pdf" : "image/jpeg", "x-upsert": "false" },
      });
      if (!put.ok) throw new Error(`upload ${put.status}`);
      const done = await flatCheckSubmit(start.requestId);
      if (!done.ok) throw new Error("submit");
      if (to) router.push(to);
      else router.refresh();
    } catch {
      setPhase("idle");
      setProblem("failed");
    }
  };

  return (
    <form
      ref={form}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void send(e.currentTarget);
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-body font-semibold text-ink">{t("tower")}</legend>
        <TowerPicker value={tower} onChange={(v) => {
          setTower(v);
          clear("noTower");
        }} />
        {missing("tower")}
      </fieldset>

      <div className="space-y-2">
        <label htmlFor={`${ids}-flat`} className="block text-body font-semibold text-ink">
          {t("flatLabel")}
        </label>
        <div className="flex items-stretch overflow-hidden rounded-chip border-[1.5px] border-field bg-surface focus-within:border-brand">
          {tower && (
            <span aria-hidden className="grid place-items-center bg-brand-tint px-3 font-display text-h2 text-brand">
              {prefix}
            </span>
          )}
          <input
            ref={flatInput}
            id={`${ids}-flat`}
            name="flat"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            defaultValue=""
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
              if (digits !== e.target.value) e.target.value = digits;
              setNumber(digits);
              clear("badFlat");
            }}
            onBlur={(e) => {
              if (e.target.value && !/^\d{2,4}$/.test(e.target.value)) setProblem("badFlat");
            }}
            aria-describedby={`${ids}-flathint`}
            className="min-h-[52px] min-w-0 flex-1 bg-transparent px-3 text-h2 text-ink outline-none"
          />
        </div>
        <p id={`${ids}-flathint`} className="text-small text-ink-3">
          {preview ? t("flatPreview", { flat: preview }) : t("flatHint")}
        </p>
        {missing("flat")}
      </div>

      <fieldset>
        <legend className="mb-2 text-body font-semibold text-ink">{t("methodLabel")}</legend>
        <div role="radiogroup" aria-label={t("methodLabel")} className="flex flex-wrap gap-2">
          {METHODS.map((m) => (
            <Chip key={m} selected={method === m} onSelectedChange={() => {
                setMethod(m);
                clear("noMethod");
                // R4a, in set-up: naming the paper opens the phone's picker for it, one tap less. The box below stays.
                if (to && !file) fileInput.current?.click();
              }}>
              {t(`method.${m}`)}
            </Chip>
          ))}
        </div>
        {missing("method")}
      </fieldset>

      <div>
        <p className="mb-2 text-body font-semibold text-ink">{t("fileLabel")}</p>
        <label
          htmlFor={`${ids}-file`}
          className="pressable flex min-h-[72px] cursor-pointer items-center gap-3 rounded-card border-[1.5px] border-dashed border-brand/50 bg-brand-tint/50 p-4"
        >
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-surface text-brand">
            {file ? file.type === "application/pdf" ? <FileText className="size-5" /> : <ImageIcon className="size-5" /> : <Upload className="size-5" />}
          </span>
          <span className="min-w-0">
            <span className="block break-words text-body font-semibold text-brand">{file ? file.name : t("pick")}</span>
            {file && <span className="block text-small text-ink-3">{fileMeta}</span>}
          </span>
        </label>
        <input
          ref={fileInput}
          id={`${ids}-file`}
          name="file"
          type="file"
          accept="image/*,application/pdf"
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
        {missing("file")}
        <p className="mt-2 text-small text-ink-3">{t("fileHint")}</p>
      </div>

      {problem && !at && !to && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {t(`error.${problem}`)}
        </p>
      )}

      {to ? (
        <SetupFoot
          label={label}
          ready={!!preview && !!method && !!file}
          busy={busy}
          problem={problem && !at ? t(`error.${problem}`) : null}
          onNext={() => !busy && form.current?.requestSubmit()}
          later={busy || (preview && method && file) ? undefined : { label: ts("later"), onClick: () => router.push(to) }}
        />
      ) : (
        <Button type="submit" disabled={busy} aria-busy={busy}>
          {label}
        </Button>
      )}
    </form>
  );
}
