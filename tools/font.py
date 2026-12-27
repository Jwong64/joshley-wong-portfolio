# Turns Overpass 800 into outlines three.js can extrude: src/font.json
# uv run --python 3.11 --with fonttools --with brotli --with skia-pathops tools/font.py
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.pens.basePen import BasePen
f = TTFont('node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2')
f = instancer.instantiateVariableFont(f, {'wght': 800})
gs = f.getGlyphSet(); cmap = f.getBestCmap()
chars = [c for c in map(chr, range(32, 127)) if ord(c) in cmap] + [c for c in '–’“”' if ord(c) in cmap]
removeOverlaps(f, [cmap[ord(c)] for c in chars])
gs = f.getGlyphSet()
class P(BasePen):
    def __init__(s, g): super().__init__(g); s.o = []
    def _moveTo(s, p): s.o += ['m', *p]
    def _lineTo(s, p): s.o += ['l', *p]
    def _qCurveToOne(s, c, p): s.o += ['q', *p, *c]
    def _curveToOne(s, a, b, p): s.o += ['b', *p, *a, *b]
    def _closePath(s): pass
out = {}
for c in chars:
    n = cmap[ord(c)]; p = P(gs); gs[n].draw(p)
    out[c] = {'ha': gs[n].width, 'o': ' '.join(str(round(v)) if not isinstance(v, str) else v for v in p.o)}
h = f['hhea']; json.dump({'glyphs': out, 'familyName': 'Overpass', 'resolution': f['head'].unitsPerEm, 'ascender': h.ascent, 'descender': h.descent, 'underlineThickness': 50, 'boundingBox': {'yMin': h.descent, 'yMax': h.ascent, 'xMin': 0, 'xMax': 1000}}, open('src/font.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), f['head'].unitsPerEm)
