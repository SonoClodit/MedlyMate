"""Wordmark MEDLYMATE in tracciati, da un carattere con licenza SIL OFL (Sora o Manrope, pacchetti @fontsource).

Il testo viene composto con HarfBuzz (crenatura del carattere), poi ogni lettera è convertita in tracciato:
nei file finali non resta nessun <text> e nessun font da installare.
"""
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen


def wordmark(font_path, testo='MEDLYMATE', tracking=0.06, divisione=5):
    """Restituisce (parti, bounds, upem): bounds = (xmin, ymin, xmax, ymax) del disegno in unità del font, con y verso il basso e base a y=0.
    parti = [(d_path, indice_primo_carattere)], tracking in frazione dell'em, `divisione` = quante lettere vanno
    nel primo gruppo (MEDLY) e quante nel secondo (MATE)."""
    tt = TTFont(font_path)
    upem = tt['head'].unitsPerEm
    gs = tt.getGlyphSet()
    blob = hb.Blob.from_file_path(font_path)
    face = hb.Face(blob)
    font = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(testo)
    buf.guess_segment_properties()
    hb.shape(font, buf, {'kern': True, 'liga': False})
    order = tt.getGlyphOrder()
    x = 0
    gruppi = [[], []]
    tutto = BoundsPen(gs)
    for i, (info, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)))
        gruppi[0 if info.cluster < divisione else 1].append(pen.getCommands())
        gs[name].draw(TransformPen(tutto, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)))
        x += pos.x_advance + (tracking * upem if i < len(testo) - 1 else 0)
    return [' '.join(g) for g in gruppi], tutto.bounds, upem
