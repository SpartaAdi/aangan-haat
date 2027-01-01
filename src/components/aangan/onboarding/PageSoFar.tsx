import type { BusinessType } from "@/lib/onboarding/catalog";
import { Dotted } from "../Dotted";
import { Sign } from "../sign/Sign";

/**
 * "Your page so far": grows on top from screen 2 on. F2: it is her sign, painting itself as she types: the colour and
 * drawing of her kind of work, her page's own frame (its id is known from the first screen), the name, who and where.
 * Under it, word for word, the facts a neighbour will read. Its height is kept from the start (one line for the name,
 * one for the facts), so nothing below it moves while someone types a short name.
 */
export function PageSoFar({ type, category, seed, over, name, empty, by, facts }: { type: BusinessType; category: string | null; seed: string; over: string; name: string; empty: string; by: string; /** Left out on the name screen: the answers stand right there, and the sign and the box must fit above the keyboard. */ facts?: string[] }) {
  return (
    <section data-testid="page-so-far">
      <Sign type={type} category={category} seed={seed} kind={over} name={name || empty} by={by || "\u00a0"} size="small" className={name ? undefined : "sign--ghost"} testId="so-far-sign" />
      {facts && <p className="mt-2 min-h-[1.5em] break-words text-small text-ink-2"><Dotted text={facts.filter((f) => f !== name).join(" · ")} /></p>}
    </section>
  );
}
