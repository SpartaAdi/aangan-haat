# Fonts for the share picture

- `baloo-2-latin-800-normal.woff`, `baloo-2-latin-ext-800-normal.woff`, `mukta-latin-600-normal.woff`: read by the picture's renderer (`next/og`).
- `baloo-2-800-deva.ttf` (F2): Baloo 2 at weight 800 with Latin and Devanagari, for the page's name. It is read by HarfBuzz
  (`src/lib/sign/letters.ts`), which joins the letters and hands back outlines, because the renderer can't shape Devanagari.
  Made from Google Fonts' `ofl/baloo2/Baloo2[wght].ttf` with fonttools: `varLib.instancer wght=800`, then `subset` to
  U+0020–007E, U+00A0–00FF, U+0900–097F, ZWJ/ZWNJ, curly quotes, dashes, "…", "₹", U+25CC, keeping all layout features.

Baloo 2 and Mukta are under the SIL Open Font License 1.1 (Ek Type). HarfBuzz (`harfbuzzjs`) is MIT.
