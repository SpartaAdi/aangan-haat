/** Set / remove query keys on a same-site path ("/?c=learn" + {ask: "x"} → "/?c=learn&ask=x"). Pure. */
export function withQuery(path: string, set: Record<string, string | null>, hash = ""): string {
  const [p = "/", q = ""] = path.split("#")[0]!.split("?");
  const sp = new URLSearchParams(q);
  for (const [k, v] of Object.entries(set)) {
    if (v === null) sp.delete(k);
    else sp.set(k, v);
  }
  const s = sp.toString();
  return `${p}${s ? `?${s}` : ""}${hash}`;
}

/** One-off markers that never belong in a link back to a screen. */
export const ONE_OFF = { ask: null, asked: null, sv: null, fu: null, v: null, add: null } as const;
