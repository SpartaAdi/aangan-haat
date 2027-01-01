#!/usr/bin/env python3
"""Builds ../prototype.html: one file, fonts and pictures inside. Run: python3 build.py"""
import base64, pathlib, sys
here = pathlib.Path(__file__).resolve().parent
root = here.parents[3]
fonts = root / "node_modules" / "@fontsource"
def b64(p): return base64.b64encode(pathlib.Path(p).read_bytes()).decode()
faces = []
DEV = "U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF"
for fam, pkg, weights in (("Baloo 2", "baloo-2", (700, 800)), ("Mukta", "mukta", (400, 600, 700))):
    for w in weights:
        for sub, rng in (("latin", ""), ("devanagari", DEV)):
            f = fonts / pkg / "files" / f"{pkg}-{sub}-{w}-normal.woff2"
            if not f.exists(): sys.exit(f"missing font {f} (run pnpm install)")
            faces.append(f'@font-face{{font-family:"{fam}";font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b64(f)}) format("woff2");{"unicode-range:"+rng+";" if rng else ""}}}')
shots = {k: f"data:image/jpeg;base64,{b64(here / 'today' / (k + '.jpg'))}" for k in ("today", "attend", "fees", "home", "page")}
js = "\n".join((here / n).read_text() for n in ("5-hi.js", "1-core.js", "2-host.js", "3-resident.js", "4-setup.js"))
shot_js = "const TODAY_SHOTS=" + repr(shots).replace("'", '"') + ";"
html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Aangan Haat · F1 prototype (sample data)</title>
<meta name="claude:search" content="A clickable phone prototype of a proposed design for Aangan Haat, a free app for the home businesses of one housing society. You choose a role (class host, food host, parent, neighbour, new host, or a WhatsApp link) and tap through jobs such as marking attendance, fees, a message, a free trial and set-up. Violet and cream with coloured signboards, in English and Hindi. Sample data only; a design mock-up, not the real app.">
<style>{''.join(faces)}
{(here / 'proto.css').read_text()}</style></head>
<body><div id="shell"><aside id="panel"></aside><main id="phone"><div id="app"></div></main><aside id="old" hidden></aside></div>
<script>{shot_js}
{js}</script></body></html>"""
out = here.parent / "prototype.html"
out.write_text(html)
print(out, round(len(html) / 1024), "KB")
