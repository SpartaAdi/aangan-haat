/**
 * One-page PDF around one JPEG (S4b poster). Pure, no library: the phone draws the poster on a canvas,
 * makes a JPEG, and this wraps it in a PDF whose page is exactly the paper size (A5 = 419.53 × 595.28 pt).
 * A real file avoids the phone's print screen (iPhone ignores @page size, adds address / date lines and
 * may block window.print() with "This website has been blocked from automatically printing").
 */
export const A5_PT = { w: 419.53, h: 595.28 } as const;

/** PDF string literal: only ASCII, with ( ) \ escaped (titles are ours, never user free text beyond a page code). */
function pdfText(s: string): string {
  return `(${s.replace(/[^\x20-\x7e]/g, "").replace(/([()\\])/g, "\\$1")})`;
}

export function jpegToPdf(jpeg: Uint8Array, px: { w: number; h: number }, page: { w: number; h: number } = A5_PT, title = "Aangan Haat poster"): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? enc.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const obj = (n: number, body: string) => {
    offsets[n] = length;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };
  const W = page.w.toFixed(2);
  const H = page.h.toFixed(2);
  const draw = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;

  push("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = length;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push("\nendstream\nendobj\n");
  obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  obj(6, `<< /Title ${pdfText(title)} /Producer (Aangan Haat) >>`);

  const xref = length;
  push(`xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`);
  push(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
