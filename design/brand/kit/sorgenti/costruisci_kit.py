"""Genera il kit del logo MedlyMate (direzione B, "Doppio nastro") in design/brand/kit/.

Uso:  python3 costruisci_kit.py <manrope-600.ttf>
Il .ttf si ottiene da `npm pack @fontsource/manrope` (licenza SIL OFL) convertendo il woff2 con fontTools.
Dipendenze: shapely, fonttools, brotli, uharfbuzz. I PNG si fanno dopo con render_png.py (vedi README del kit).
"""
import os
import sys
from monogramma import simbolo, path_d
from wordmark import wordmark

QUI = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(QUI)

DEEP, EMERALD, MINT, SOFT, WHITE = '#0B1F18', '#0E8F5B', '#34E29C', '#E6FAF1', '#FFFFFF'

# geometria approvata: principale e versione per le piccole dimensioni (≤ 48 px)
PRINCIPALE = dict(w=30, g=9, ang=45)
PICCOLO = dict(w=36, g=16, ang=45)
# in negativo (chiaro su scuro) gli spazi si allargano di 1 unità: la luce "mangia" i bordi scuri
NEGATIVO = dict(w=30, g=10, ang=45)


def svg(vb, corpo, titolo, w=None, h=None):
    dim = f' width="{w}" height="{h}"' if w else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{dim} role="img">'
            f'<title>{titolo}</title>{corpo}</svg>\n')


def scrivi(rel, testo):
    p = os.path.join(KIT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w').write(testo)


def geometria(kw):
    forma, archi = simbolo(**kw)
    return path_d(forma, archi), forma.bounds


def main(font):
    d_pr, b_pr = geometria(PRINCIPALE)
    d_neg, _ = geometria(NEGATIVO)
    d_pic, b_pic = geometria(PICCOLO)

    # ---------- simbolo (tela 256, area di rispetto compresa)
    T = 'MedlyMate, monogramma'
    for nome, col, d in [('emerald', EMERALD, d_pr), ('deep-green', DEEP, d_pr), ('nero', '#000000', d_pr),
                         ('mint', MINT, d_neg), ('bianco', WHITE, d_neg)]:
        scrivi(f'simbolo/monogramma-{nome}.svg', svg('0 0 256 256', f'<path fill="{col}" d="{d}"/>', T))
    for nome, col in [('emerald', EMERALD), ('deep-green', DEEP), ('mint', MINT), ('bianco', WHITE), ('nero', '#000000')]:
        scrivi(f'simbolo/monogramma-piccolo-{nome}.svg', svg('0 0 256 256', f'<path fill="{col}" d="{d_pic}"/>',
                                                             T + ' (versione per le piccole dimensioni)'))

    # ---------- wordmark (Manrope SemiBold, lettere in tracciati)
    (medly, mate), wb, upem = wordmark(font, tracking=0.06)
    wl, wt, wr, wbot = wb       # y verso il basso: wt è negativo (altezza delle maiuscole)
    cap = -wt
    # misure del logo in unità del simbolo: altezza simbolo H, altezza maiuscole = 0.40 H, spazio = 1.5 × gamba
    sx0, sy0, sx1, sy1 = b_pr
    H = sy1 - sy0
    gamba = PRINCIPALE['w']
    capH = 0.40 * H
    s = capH / cap
    larg_w = (wr - wl) * s

    def parole(c1, c2, x, y_base, f=1.0):
        return (f'<g transform="translate({x:.2f} {y_base:.2f}) scale({s * f:.5f}) translate({-wl:.1f} 0)">'
                f'<path fill="{c1}" d="{medly}"/><path fill="{c2}" d="{mate}"/></g>')

    def simb(col, d, x, y):
        return f'<path transform="translate({x - sx0:.2f} {y - sy0:.2f})" fill="{col}" d="{d}"/>'

    m = gamba  # margine attorno al logo nei file (l'area di rispetto vera è nelle linee guida)
    # orizzontale
    spazio = 1.5 * gamba
    W = (sx1 - sx0) + spazio + larg_w + 2 * m
    Hh = H + 2 * m
    yb = m + H / 2 + capH / 2
    for nome, cs, c1, c2, d in [('chiaro', EMERALD, DEEP, EMERALD, d_pr), ('scuro', MINT, WHITE, EMERALD, d_neg),
                                ('deep-green', DEEP, DEEP, DEEP, d_pr), ('nero', '#000', '#000', '#000', d_pr),
                                ('bianco', WHITE, WHITE, WHITE, d_neg)]:
        corpo = simb(cs, d, m, m) + parole(c1, c2, m + (sx1 - sx0) + spazio, yb)
        scrivi(f'logo/orizzontale-{nome}.svg', svg(f'0 0 {W:.2f} {Hh:.2f}', corpo, 'MedlyMate'))
    # verticale (logo principale): simbolo sopra, scritta sotto, centrati; maiuscole = 0.26 H
    fv = 0.26 / 0.40
    sp_v = 1.2 * gamba
    Wv = max(sx1 - sx0, larg_w * fv) + 2 * m
    Hv = H + sp_v + capH * fv + 2 * m
    for nome, cs, c1, c2, d in [('chiaro', EMERALD, DEEP, EMERALD, d_pr), ('scuro', MINT, WHITE, EMERALD, d_neg),
                                ('deep-green', DEEP, DEEP, DEEP, d_pr), ('nero', '#000', '#000', '#000', d_pr),
                                ('bianco', WHITE, WHITE, WHITE, d_neg)]:
        corpo = simb(cs, d, (Wv - (sx1 - sx0)) / 2, m) + parole(c1, c2, (Wv - larg_w * fv) / 2, m + H + sp_v + capH * fv, fv)
        scrivi(f'logo/verticale-{nome}.svg', svg(f'0 0 {Wv:.2f} {Hv:.2f}', corpo, 'MedlyMate'))
    # solo scritta
    Ww, Hw = larg_w + 2 * m, capH + 2 * m
    for nome, c1, c2 in [('chiaro', DEEP, EMERALD), ('scuro', WHITE, EMERALD), ('nero', '#000', '#000'), ('bianco', WHITE, WHITE)]:
        scrivi(f'logo/wordmark-{nome}.svg', svg(f'0 0 {Ww:.2f} {Hw:.2f}', parole(c1, c2, m, m + capH), 'MedlyMate'))

    # ---------- icone: fondo Deep Green, simbolo Green Mint (contrasto 10,2:1)
    def icona(d, b, quota, fondo=DEEP, col=MINT, raggio=0):
        """Simbolo centrato su un quadrato 1024; `quota` = larghezza del simbolo rispetto al lato."""
        x0, y0, x1, y1 = b
        sc = 1024 * quota / (x1 - x0)
        tx = 512 - (x0 + x1) / 2 * sc
        ty = 512 - (y0 + y1) / 2 * sc - 1024 * 0.01   # 1 % sopra il centro (centro ottico)
        r = f' rx="{raggio}"' if raggio else ''
        return (f'<rect width="1024" height="1024"{r} fill="{fondo}"/>'
                f'<path transform="translate({tx:.2f} {ty:.2f}) scale({sc:.4f})" fill="{col}" d="{d}"/>')
    TI = 'MedlyMate, icona'
    scrivi('icone/sorgenti/app-icon.svg', svg('0 0 1024 1024', icona(d_neg, b_pr, 0.58), TI))
    # maskable: il simbolo sta nel cerchio di sicurezza (80 % del lato) con margine
    scrivi('icone/sorgenti/app-icon-maskable.svg', svg('0 0 1024 1024', icona(d_neg, b_pr, 0.48), TI))
    # favicon SVG per i browser: angoli arrotondati, versione piccola
    scrivi('icone/favicon.svg', svg('0 0 1024 1024', icona(d_pic, b_pic, 0.74, raggio=180), 'MedlyMate'))

    print('kit scritto in', KIT, '| larghezza scritta', round(larg_w, 1), '| altezza simbolo', round(H, 1))


if __name__ == '__main__':
    main(sys.argv[1])
