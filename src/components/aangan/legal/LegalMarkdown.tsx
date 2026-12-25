import "server-only";
import type { ReactNode } from "react";
import type { Block, Inline } from "@/lib/legal/markdown";

// py-2.5: a taller place to tap; an inline link's padding moves nothing around it.
const linkClass = "py-2.5 font-semibold text-brand underline underline-offset-4 break-words";

function plain(inl: Inline[]): string {
  return inl.map((x) => x.v).join("");
}

export function Inlines({ items }: { items: Inline[] }): ReactNode {
  return items.map((x, i) => {
    if (x.t === "b") return <strong key={i} className="font-semibold text-ink">{x.v}</strong>;
    if (x.t === "a") {
      const external = /^https?:\/\//.test(x.href);
      return (
        <a key={i} href={x.href} className={linkClass} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {x.v}
        </a>
      );
    }
    return x.v;
  });
}

/**
 * Renders the legal Markdown blocks (S7c) on the server: plain HTML, no client JS. Headings carry anchor ids;
 * tables become one card per row on narrow phones (`.legal-table`, the S7b admin-table pattern).
 */
export function LegalMarkdown({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3 text-body text-ink-2">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h":
            return b.level === 2 ? (
              <h2 key={i} id={b.id} className="scroll-mt-20 pt-4 font-display text-h2 text-ink">
                <Inlines items={b.text} />
              </h2>
            ) : (
              <h3 key={i} id={b.id} className="scroll-mt-20 pt-2 text-body font-semibold text-ink">
                <Inlines items={b.text} />
              </h3>
            );
          case "p":
            return (
              <p key={i} className="break-words">
                <Inlines items={b.text} />
              </p>
            );
          case "note":
            return (
              <p key={i} className="rounded-card bg-brand-tint p-4 break-words text-ink">
                <Inlines items={b.text} />
              </p>
            );
          case "ul":
          case "ol": {
            const List = b.t === "ul" ? "ul" : "ol";
            return (
              <List key={i} className={b.t === "ul" ? "space-y-2" : "list-decimal space-y-2 pl-6"}>
                {b.items.map((item, j) =>
                  b.t === "ul" ? (
                    <li key={j} className="flex gap-2.5">
                      <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-pill bg-marigold" />
                      <span className="min-w-0 break-words">
                        <Inlines items={item} />
                      </span>
                    </li>
                  ) : (
                    <li key={j} className="break-words pl-1">
                      <Inlines items={item} />
                    </li>
                  ),
                )}
              </List>
            );
          }
          case "table": {
            const labels = b.head.map(plain);
            return (
              <div key={i} className="rounded-card bg-surface px-4 py-1 shadow-card">
                <table className="legal-table w-full border-collapse text-left text-small">
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j} scope="col" className="py-2 pr-3 align-bottom text-small font-semibold text-ink-3">
                          <Inlines items={c} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r} className="border-t border-line">
                        {row.map((c, j) => (
                          <td key={j} data-label={labels[j]} className={`py-2 pr-3 align-top break-words ${j === 0 ? "font-semibold text-ink" : "text-ink-2"}`}>
                            <Inlines items={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
        }
      })}
    </div>
  );
}
