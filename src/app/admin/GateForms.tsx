"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { adminCodeVerify, adminEmailStart, adminEmailVerify, adminEnrolStart, adminEnrolVerify } from "./actions";

type Problem = "wrong" | "busy" | "failed";

function CodeBox({ label, name, disabled, hint }: { label: string; name: string; disabled?: boolean; /** S10 X-1 */ hint?: string }) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-body font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        disabled={disabled}
        className="min-h-[52px] w-48 rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 font-display text-h2 tracking-[0.3em] text-ink outline-none focus:border-brand"
      />
      {hint && <p className="text-small text-ink-3" data-testid="admin-code-hint">{hint}</p>}
    </div>
  );
}

const codeOf = (form: HTMLFormElement) => String(new FormData(form).get("code") ?? "").replace(/\D/g, "");

/** First visit: QR code → scan → type a code → aal2. */
export function SetupForm({ strings: s }: { strings: Record<"title" | "body" | "start" | "starting" | "scan" | "manual" | "enter" | "label" | "hint" | "confirm" | "checking" | "failed" | "wrong" | "busy", string> }) {
  const router = useRouter();
  const [factor, setFactor] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  return (
    <section className="max-w-xl space-y-5">
      <h1 className="font-display text-h1 text-ink">{s.title}</h1>
      <p className="text-body text-ink-2">{s.body}</p>
      {!factor ? (
        <Button
          size="md"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setProblem(null);
            const res = await adminEnrolStart().catch(() => ({ ok: false as const }));
            setBusy(false);
            if (res.ok) setFactor(res);
            else setProblem("failed");
          }}
        >
          {busy ? s.starting : s.start}
        </Button>
      ) : (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setProblem(null);
            const res = await adminEnrolVerify(factor.factorId, codeOf(e.currentTarget)).catch(() => ({ ok: false as const, problem: "failed" as const }));
            setBusy(false);
            if (res.ok) router.refresh();
            else setProblem(res.problem);
          }}
        >
          <p className="text-body text-ink">{s.scan}</p>
          {/* Supabase returns the QR as an SVG data URI; it holds the secret, so it's never stored. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={factor.qr} alt={s.scan} width={200} height={200} className="rounded-card bg-white p-3 shadow-card" />
          <p className="text-small text-ink-2">
            {s.manual} <code className="break-all rounded-chip bg-chip-neutral px-2 py-1 text-ink">{factor.secret}</code>
          </p>
          <p className="text-body text-ink">{s.enter}</p>
          <CodeBox label={s.label} hint={s.hint} name="code" disabled={busy} />
          <Button type="submit" size="md" disabled={busy}>
            {busy ? s.checking : s.confirm}
          </Button>
        </form>
      )}
      {problem && (
        <p role="alert" className="text-body text-danger">
          {problem === "wrong" ? s.wrong : problem === "busy" ? s.busy : s.failed}
        </p>
      )}
    </section>
  );
}

/** Returning admin (aal1, or code older than 12 h): one code → aal2. */
export function CodeForm({ strings: s }: { strings: Record<"title" | "body" | "label" | "hint" | "submit" | "checking" | "wrong" | "busy" | "failed", string> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  return (
    <section className="max-w-xl space-y-5">
      <h1 className="font-display text-h1 text-ink">{s.title}</h1>
      <p className="text-body text-ink-2">{s.body}</p>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setProblem(null);
          const res = await adminCodeVerify(codeOf(e.currentTarget)).catch(() => ({ ok: false as const, problem: "failed" as const }));
          setBusy(false);
          if (res.ok) router.refresh();
          else setProblem(res.problem);
        }}
      >
        <CodeBox label={s.label} hint={s.hint} name="code" disabled={busy} />
        <Button type="submit" size="md" disabled={busy}>
          {busy ? s.checking : s.submit}
        </Button>
      </form>
      {problem && (
        <p role="alert" className="text-body text-danger">
          {problem === "wrong" ? s.wrong : problem === "busy" ? s.busy : s.failed}
        </p>
      )}
    </section>
  );
}

type EmailKeys = "title" | "body" | "label" | "send" | "sending" | "sent" | "codeLabel" | "confirm" | "checking" | "invalid" | "taken" | "wrong" | "busy" | "failed";

/** Before TOTP: a phone-only admin account adds (and proves) an email. `sent` holds "{email}". */
export function EmailForm({ strings: s }: { strings: Record<EmailKeys, string> }) {
  const router = useRouter();
  const id = useId();
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<"invalid" | "taken" | "wrong" | "busy" | "failed" | null>(null);

  return (
    <section className="max-w-xl space-y-5">
      <h1 className="font-display text-h1 text-ink">{s.title}</h1>
      <p className="text-body text-ink-2">{s.body}</p>
      {!email ? (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const typed = String(new FormData(e.currentTarget).get("email") ?? "").trim();
            setBusy(true);
            setProblem(null);
            const res = await adminEmailStart(typed).catch(() => ({ ok: false as const, problem: "failed" as const }));
            setBusy(false);
            if (res.ok) setEmail(typed);
            else setProblem(res.problem);
          }}
        >
          <label htmlFor={id} className="block text-body font-semibold text-ink">
            {s.label}
          </label>
          <input
            id={id}
            name="email"
            type="email"
            autoComplete="email"
            required
            className="min-h-[52px] w-full max-w-md rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand"
          />
          <Button type="submit" size="md" disabled={busy}>
            {busy ? s.sending : s.send}
          </Button>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setProblem(null);
            const res = await adminEmailVerify(email, codeOf(e.currentTarget)).catch(() => ({ ok: false as const, problem: "failed" as const }));
            setBusy(false);
            if (res.ok) router.refresh();
            else setProblem(res.problem);
          }}
        >
          <p className="break-words text-body text-ink">{s.sent.replace("{email}", email)}</p>
          <CodeBox label={s.codeLabel} name="code" disabled={busy} />
          <Button type="submit" size="md" disabled={busy}>
            {busy ? s.checking : s.confirm}
          </Button>
        </form>
      )}
      {problem && (
        <p role="alert" className="text-body text-danger">
          {s[problem]}
        </p>
      )}
    </section>
  );
}
