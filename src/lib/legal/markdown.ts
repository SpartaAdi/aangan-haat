/**
 * S7c · A deliberately small Markdown reader for the legal pages (content/legal/<version>/*.en.md).
 * Only what those files use: "## " / "### " headings, paragraphs, "- " and "1. " lists, "> " notes, pipe tables,
 * **bold** and [links](href). It returns plain data; LegalMarkdown renders it as React on the server, so no HTML
 * string is ever injected and nothing here reaches a browser bundle (only server components import it).
 * No dependency: a full Markdown library would be ~30 KB for five constructs.
 */

export type Inline = { t: "text"; v: string } | { t: "b"; v: string } | { t: "a"; v: string; href: string };
export type Block =
  | { t: "h"; level: 2 | 3; id: string; text: Inline[] }
  | { t: "p"; text: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "note"; text: Inline[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

/** **bold** and [text](href). Anything else is text. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const m of src.matchAll(re)) {
    if (m.index > last) out.push({ t: "text", v: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: "b", v: m[1] });
    else out.push({ t: "a", v: m[2]!, href: m[3]! });
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push({ t: "text", v: src.slice(last) });
  return out;
}

/** Heading text → a stable anchor id ("4. Who sees what" → "who-sees-what"). */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/^\d+[.)]\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => parseInline(c.trim()));

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  const plain = (l: string) => l.trim() !== "" && !/^(#{2,3} |- |\d+\. |> |\|)/.test(l.trim());
  while (i < lines.length) {
    const line = lines[i]!.trim();
    if (line === "" || line.startsWith("<!--")) {
      i++;
      continue;
    }
    const h = /^(#{2,3}) (.+)$/.exec(line);
    if (h) {
      blocks.push({ t: "h", level: h[1]!.length as 2 | 3, id: slug(h[2]!), text: parseInline(h[2]!) });
      i++;
      continue;
    }
    if (line.startsWith("|")) {
      const head = cells(line);
      i++;
      if (i < lines.length && /^\|?\s*:?-{3,}/.test(lines[i]!.trim())) i++;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) rows.push(cells(lines[i++]!));
      blocks.push({ t: "table", head, rows });
      continue;
    }
    const list = /^(- |\d+\. )/.exec(line);
    if (list) {
      const ordered = list[1] !== "- ";
      const items: Inline[][] = [];
      const marker = ordered ? /^\d+\. / : /^- /;
      while (i < lines.length && marker.test(lines[i]!.trim())) {
        let text = lines[i++]!.trim().replace(marker, "");
        // A wrapped item continues on indented lines.
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]!) && !marker.test(lines[i]!.trim())) text += " " + lines[i++]!.trim();
        items.push(parseInline(text));
      }
      blocks.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    if (line.startsWith("> ")) {
      let text = "";
      while (i < lines.length && lines[i]!.trim().startsWith(">")) text += (text ? " " : "") + lines[i++]!.trim().replace(/^>\s?/, "");
      blocks.push({ t: "note", text: parseInline(text) });
      continue;
    }
    let text = line;
    i++;
    while (i < lines.length && plain(lines[i]!)) text += " " + lines[i++]!.trim();
    blocks.push({ t: "p", text: parseInline(text) });
  }
  return blocks;
}

/** Replaces {{TOKEN}} with values from the shared config. An unknown token is an error, never shipped silently. */
export function fillTokens(src: string, values: Record<string, string>): string {
  return src.replace(/\{\{([A-Z_]+)\}\}/g, (_, k: string) => {
    if (!(k in values)) throw new Error(`Unknown legal token {{${k}}}`);
    return values[k]!;
  });
}

/** Drops <!-- comments --> (never shown, and never token-filled). */
export function stripComments(src: string): string {
  return src.replace(/<!--[\s\S]*?-->/g, "");
}
