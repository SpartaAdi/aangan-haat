# Aangan Haat: logo and colours

One page for anyone who prints, posts or builds something with the name on it.
Logo 1, the tile: "आ" standing on a marigold line, the floor of the courtyard. Chosen by Aditya on 24 Dec 2026.

## Which file for what

| You need | Take | Why |
|---|---|---|
| A profile picture, a sticker, a flyer | `mark-tile.svg` | The logo as people know it from their phone |
| The sign on a light page, without the tile | `mark-no-tile.svg` | Violet letter, marigold line |
| The sign on violet, on a dark photo or a T-shirt | `mark-white.svg` | White only |
| A stamp, a black-and-white print, an engraving | `mark-one-colour.svg` | One colour, no shades |
| The name in English | `wordmark-en.svg` | "Aangan Haat" as shapes: no font needed |
| The name in Hindi | `wordmark-hi.svg` | "आंगन हाट" as shapes: no font needed |
| A picture for a link in WhatsApp or LinkedIn | `share-1200x630.png` | The size these apps ask for |
| App icons | `icons/` | 192, 512, 512 for round Android icons, 180 for iPhone, one-colour for Android, browser tab |

SVG files stay sharp at any size. For Word or Canva, use a PNG from `icons/`.

## Colours

| Name | Code | Where |
|---|---|---|
| Violet | `#5B2EE0` | Tile, main buttons, links |
| Deep violet | `#43209F` | The one big card on a screen |
| Marigold | `#FFB020` | The line under the letter; in the app only for "waits for you" |
| Cream | `#FFF9F1` | Page |
| Ink | `#1E1A2B` | Words |

## Do

- Keep free space around the logo: at least the height of the marigold line, twice, on every side.
- Smallest size: tile 24 px on a screen, 8 mm in print.
- Write the name as two words, "Aangan Haat", in Hindi "आंगन हाट".

## Don't

- No other colours, no shadow, no tilt, no outline, no stretching.
- Don't put the violet sign on a photo. Take the white one, or the tile.
- **Not in the app's bars.** The top and bottom bars show where you are, not who we are.
- **Not on the Google sign-in screen for now.** A logo there means Google has to review the app first.
- Never next to words like "verified", "certified" or "trusted".

## Letters and licence

- Headings: **Baloo 2** (EkType). Everything else: **Mukta** (EkType).
- Both are free under the SIL Open Font License 1.1, also for print and business. The licence texts are in
  `node_modules/@fontsource/baloo-2/LICENSE` and `node_modules/@fontsource/mukta/LICENSE`, and at <https://openfontlicense.org>.
- The one rule: you may not sell the font files by themselves.
- The logo and the wordmarks are shapes drawn from Baloo 2. The licence allows this, and nobody needs the font to open them.

## Making the files again

```bash
pip install fonttools brotli uharfbuzz skia-pathops
```

```bash
python3 docs/brand/build.py
```

```bash
pnpm icons
```

The first script writes the SVG files, the second every PNG in `docs/brand/icons/`, `public/icons/` and `src/app/`.
