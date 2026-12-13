"use client";

import { Mic } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** This phone's last 5 searches. Stored on the device only (never sent anywhere except as the q of a search). */
export const RECENT_KEY = "aangan.recentSearches.v1";

function readRecent(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(q: string) {
  const s = q.trim().slice(0, 80);
  if (!s) return;
  try {
    const next = [s, ...readRecent().filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Private mode: nothing remembered, nothing breaks.
  }
}

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
let snapshot = "";
const getSnapshot = () => {
  const now = JSON.stringify(readRecent());
  if (now !== snapshot) snapshot = now;
  return snapshot;
};

export function RecentSearches({ labels }: { labels: { title: string; clear: string } }) {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => "[]");
  const items = JSON.parse(raw) as string[];
  if (!items.length) return null;
  return (
    <section aria-label={labels.title} data-testid="recent-searches">
      <div className="flex items-center justify-between">
        <h2 className="text-micro uppercase tracking-micro text-ink-3">{labels.title}</h2>
        <button
          type="button"
          className="pressable inline-flex min-h-11 items-center px-2 text-small font-semibold text-brand"
          onClick={() => {
            try {
              localStorage.removeItem(RECENT_KEY);
            } catch {}
            listeners.forEach((l) => l());
          }}
        >
          {labels.clear}
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {items.map((q) => (
          <li key={q}>
            <a href={`/search?q=${encodeURIComponent(q)}`} className="pressable inline-flex min-h-11 max-w-full items-center rounded-pill border border-ink/10 px-3 text-small text-ink-2">
              <span className="truncate">{q}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

type SpeechCtor = new () => { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null };

export function speechCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Bolo: the mic shows only where the browser can listen (never a dead button). Tap → listening → the words fill the
 * box → the search runs (with v=1, so only "voice: yes/no" is counted). The browser's own speech service hears the
 * audio; the app never stores it. The listening code loads only on tap.
 */
const noop = () => () => {};

// S10c: the listening code, loaded when the search box gets focus or the mic is pressed (not with the page).
let speech: typeof import("./speech") | null = null;
const loadSpeech = () => import("./speech").then((m) => (speech = m));

export function MicButton({ lang, labels }: { lang: string; labels: { start: string; listening: string; failed: string; stop: string; listeningLine: string; failedLine: string } }) {
  // Feature-detect after hydration (server: no mic). Never a dead button: hidden where the browser can't listen.
  const ok = useSyncExternalStore(noop, () => !!speechCtor(), () => false);
  const [state, setState] = useState<"idle" | "listening" | "failed">("idle");
  const stopped = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const form = btn.current?.form;
    const load = () => void loadSpeech().catch(() => undefined);
    form?.addEventListener("focusin", load, { once: true });
    return () => form?.removeEventListener("focusin", load);
  }, [ok]);
  if (!ok) return null;
  return (
    <>
      <button
        ref={btn}
        type="button"
        data-testid="mic"
        aria-label={state === "listening" ? labels.stop : labels.start}
        aria-pressed={state === "listening"}
        className={`pressable grid size-11 shrink-0 place-items-center rounded-card ${state === "listening" ? "bg-brand text-white" : "text-brand"}`}
        onPointerDown={() => void loadSpeech().catch(() => undefined)}
        onClick={async (e) => {
          const form = e.currentTarget.form;
          if (!form) return;
          // S10c: tap again = stop.
          if (state === "listening") {
            stopped.current = true;
            speech?.stop();
            return setState("idle");
          }
          stopped.current = false;
          setState("listening");
          // Already loaded (focus / press): the listener starts inside this tap.
          const m = speech ?? (await loadSpeech().catch(() => null));
          const text = m ? await m.listen(lang) : null;
          if (stopped.current) return;
          if (!text) return setState("failed");
          setState("idle");
          const input = form.elements.namedItem("q") as HTMLInputElement | null;
          if (input) input.value = text;
          let v = form.elements.namedItem("v") as HTMLInputElement | null;
          if (!v) {
            v = document.createElement("input");
            v.type = "hidden";
            v.name = "v";
            form.appendChild(v);
          }
          v.value = "1";
          form.requestSubmit();
        }}
      >
        <Mic className="size-5" aria-hidden />
      </button>
      {state !== "idle" && (
        // S10c: visible, under the box (the form wraps), and read out.
        <p role="status" className={`order-last w-full break-words pb-2 pr-3 text-small ${state === "failed" ? "text-danger" : "text-ink-2"}`} data-testid="mic-status">
          {state === "listening" ? labels.listeningLine : labels.failedLine}
        </p>
      )}
    </>
  );
}

/** On /search: remember this search on the phone. */
export function RememberSearch({ q }: { q: string }) {
  useEffect(() => rememberSearch(q), [q]);
  return null;
}
