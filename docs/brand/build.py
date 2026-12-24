"""Draws the logo files of Aangan Haat as clean outlines: no font is needed to open them.

    pip install fonttools brotli uharfbuzz skia-pathops
    python3 docs/brand/build.py      # writes docs/brand/*.svg
    pnpm icons                       # then the PNG icons, from these SVG files

The letters come from Baloo 2 (SIL Open Font License, see BRAND.md). The tile is logo 1, chosen by Aditya on 24 Dec 2026.
"""
from pathlib import Path
import pathops
import uharfbuzz as hb
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).parent
FILES = HERE.parents[1] / "node_modules/@fontsource/baloo-2/files"
VIOLET, MARIGOLD, INK, WHITE = "#5B2EE0", "#FFB020", "#1E1A2B", "#FFFFFF"


def outline(text: str, script: str, weight: int) -> pathops.Path:
    """The word, shaped as a phone would shape it (matras and all), as one shape without overlaps. y points down."""
    font = TTFont(FILES / f"baloo-2-{script}-{weight}-normal.woff2")
    font.flavor = None
    plain = HERE / ".tmp.ttf"
    font.save(plain)
    face = hb.Font(hb.Face(hb.Blob.from_file_path(str(plain))))
    plain.unlink()
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(face, buf, {"kern": True})
    glyphs, order, x, shape = font.getGlyphSet(), font.getGlyphOrder(), 0, pathops.Path()
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        assert info.codepoint, f"no letter for part of {text!r}"
        rec = DecomposingRecordingPen(glyphs)
        glyphs[order[info.codepoint]].draw(rec)
        rec.replay(TransformPen(shape.getPen(glyphSet=glyphs), (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)))
        x += pos.x_advance
    shape.simplify(fix_winding=True)
    return shape


def moved(shape: pathops.Path, sx: float, dx: float, dy: float) -> pathops.Path:
    out = pathops.Path()
    shape.draw(TransformPen(out.getPen(), (sx, 0, 0, sx, dx, dy)))
    return out


def d(shape: pathops.Path) -> str:
    pen = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    shape.draw(pen)
    return pen.getCommands()


def rounded(x, y, w, h, r) -> pathops.Path:
    p, k = pathops.Path(), 0.5523 * r
    pen = p.getPen()
    pen.moveTo((x + r, y)); pen.lineTo((x + w - r, y)); pen.curveTo((x + w - r + k, y), (x + w, y + r - k), (x + w, y + r))
    pen.lineTo((x + w, y + h - r)); pen.curveTo((x + w, y + h - r + k), (x + w - r + k, y + h), (x + w - r, y + h))
    pen.lineTo((x + r, y + h)); pen.curveTo((x + r - k, y + h), (x, y + h - r + k), (x, y + h - r))
    pen.lineTo((x, y + r)); pen.curveTo((x, y + r - k), (x + r - k, y), (x + r, y)); pen.closePath()
    return p


def svg(name: str, box: str, body: str, title: str) -> None:
    (HERE / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img"><title>{title}</title>{body}</svg>\n')


letter = moved(outline("आ", "devanagari", 800), 0.0768, 7.11, 69.16)
floor = rounded(22, 76, 56, 7, 3.5)  # the marigold line: the floor of the courtyard
tile = rounded(0, 0, 100, 100, 24)
path = lambda shape, fill: f'<path fill="{fill}" d="{d(shape)}"/>'

svg("mark-tile.svg", "0 0 100 100", path(tile, VIOLET) + path(letter, WHITE) + path(floor, MARIGOLD), "Aangan Haat")
svg("mark-no-tile.svg", "6 18 88 68", path(letter, VIOLET) + path(floor, MARIGOLD), "Aangan Haat")
svg("mark-white.svg", "6 18 88 68", path(letter, WHITE) + path(floor, WHITE), "Aangan Haat")
one = pathops.Path()
pathops.difference([tile], [letter, floor], one.getPen())
svg("mark-one-colour.svg", "0 0 100 100", path(one, INK), "Aangan Haat")

for name, text, script, weight in (("wordmark-en", "Aangan Haat", "latin", 700), ("wordmark-hi", "आंगन हाट", "devanagari", 700)):
    word = outline(text, script, weight)
    x0, y0, x1, y1 = word.bounds
    k = 0.1
    svg(f"{name}.svg", f"0 0 {(x1 - x0) * k:.1f} {(y1 - y0) * k:.1f}", path(moved(word, k, -x0 * k, -y0 * k), INK), text)
print("wrote", ", ".join(sorted(p.name for p in HERE.glob("*.svg"))))
