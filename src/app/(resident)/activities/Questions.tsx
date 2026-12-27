"use client";

import { useState } from "react";
import { ConsentCards, type ConsentCard } from "@/components/aangan/trials/ConsentCards";
import { MatchCards } from "@/components/aangan/updates/MatchCards";
import type { MatchCard } from "@/lib/updates/load";

/** R3b · what waits for a parent's yes or no stands first on My classes: "Is that you?", then "Please confirm…", one at a time. */
export function Questions({ matches, consents, locale }: { matches: MatchCard[]; consents: ConsentCard[]; locale: "en" | "hi" }) {
  const [before] = useState(matches.length);
  return <MatchCards cards={matches} more={consents.length} after={<ConsentCards cards={consents} locale={locale} before={before} />} />;
}
