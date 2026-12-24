#!/usr/bin/env python3
"""Builds ../prototype.html (one self-contained file) from the files in this folder.
Run from the repository root after `pnpm install`:  python3 docs/plans/redesign/source/build.py
Needs: pip install fonttools brotli. Consent, "Host states" and agreement lines are read from messages/*.json, word for word."""
import base64, json, re, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

here = pathlib.Path(__file__).resolve().parent
root = here.parents[3]
fs = root / "node_modules/@fontsource"
DEV, LAT = "U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+25CC", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+20B9,U+2122"
faces = []
for fam, pkg, weights in (("Mukta", "mukta", (400, 600, 700)), ("Baloo 2", "baloo-2", (700,))):
    for w in weights:
        for sub, rng in (("devanagari", DEV), ("latin", LAT)):
            data = base64.b64encode((fs / pkg / "files" / f"{pkg}-{sub}-{w}-normal.woff2").read_bytes()).decode()
            faces.append(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{data}) format('woff2');unicode-range:{rng}}}")

f = TTFont(fs / "baloo-2/files/baloo-2-devanagari-700-normal.woff2"); gs = f.getGlyphSet(); g = f.getBestCmap()[0x0906]
p = SVGPathPen(gs, ntos=lambda v: str(round(v))); gs[g].draw(p); bp = BoundsPen(gs); gs[g].draw(bp); x0, y0, x1, y1 = bp.bounds
def place(cx, top, h):
    s = h / (y1 - y0); return f"translate({cx - s * (x0 + x1) / 2:.2f} {top + s * y1:.2f}) scale({s:.4f} {-s:.4f})"
glyph = {"d": p.getCommands(), "t1": place(50, 21, 49), "t3": place(50, 42, 34)}

js = "".join((here / n).read_text() + "\n" for n in ("1-core.js", "2-host.js", "3-resident.js", "4-setup.js"))
used = set(re.findall(r'"([a-z0-9]+(?:-[a-z0-9]+)*)"', js))
icons = {}
for m in (root / "node_modules/lucide-react/dist/esm/icons").glob("*.mjs"):
    if m.stem not in used: continue
    src = m.read_text(); node = re.search(r"node:\s*(\[.*\])\s*,?\s*\};", src, re.S)
    if not node: continue
    out = []
    for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]', node.group(1), re.S):
        a = dict(re.findall(r'(\w+):\s*"([^"]*)"', attrs)); a.pop("key", None)
        out.append(f"<{tag} " + " ".join(f'{k}="{v}"' for k, v in a.items()) + "/>")
    icons[m.stem] = "".join(out)

msg = {}
for l in ("en", "hi"):
    m = json.loads((root / f"messages/{l}.json").read_text())
    msg[l] = {k: m[k] for k in ("consentChild", "hostAgreement", "states")} | {"consent": {k: m["consent"][k] for k in ("launch-1", "cta", "optional", "logged", "termsRequired", "adultRequired")}, "publish": {"free": m["publish"]["free"]},
        "trust": {k: m["trust"][k] for k in ("since", "classes")}, "legalDoc": {k: m["legalDoc"][k] for k in ("footerLabel", "footerTerms", "footerPrivacy", "footerContact")}}
D = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = f"""<!DOCTYPE html>
<html lang="en" data-look="a"><head><meta charset="utf-8"><title>Aangan Haat redesign: try it (sample data)</title>
<meta name="claude:search" content="Clickable prototype of a redesigned neighbourhood app for home businesses. Choose a role (class host, food host, parent, a neighbour with a WhatsApp link, a host with two pages) and tap through attendance, fees, messages, orders and a free trial. Sample data, English and Hindi, three looks.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"><meta name="robots" content="noindex">
<meta name="theme-color" content="#1E1A2B"><style>{''.join(faces)}{(here / 'proto.css').read_text()}</style></head>
<body><div id="app"><div class="demo" id="demo"></div><div id="mid"><header id="top"></header><main id="scr"></main><div id="foot"></div><nav id="bar"></nav></div>
<div id="scrim" data-a="close"></div><div id="sheet" role="dialog" aria-modal="true" aria-hidden="true"></div><div id="toast" role="status" aria-live="polite"></div></div>
<script>(()=>{{
const MSG={D(msg)};const ICON={D(icons)};const GLYPH={D(glyph)};
{js}}})()</script></body></html>"""
(here.parent / "prototype.html").write_text(html)
missing = [n for n in set(re.findall(r'ic\("([a-z0-9-]+)"', js)) if n not in icons]
print(f"prototype.html {len(html) / 1024:.0f} KB, {len(icons)} icons, missing: {missing}")
