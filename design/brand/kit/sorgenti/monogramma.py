"""Geometria del monogramma MM di MedlyMate (direzione B, "Doppio nastro").

Costruzione (unità su una tela 256 × 256):
- due gambe verticali larghe `w`, terminale in basso arrotondato (raggio w/2), in alto taglio orizzontale;
- una V esterna con le braccia a `ang` gradi esatti, taglio orizzontale in alto, allineata ai bordi esterni delle gambe;
- una V interna identica, spostata in basso in modo che tra le due V ci sia uno spazio `g` (misurato perpendicolarmente);
- intreccio: la V esterna passa sopra le gambe, le gambe passano sopra la V interna. Gli spazi sono tagli veri
  nella forma (niente maschere), larghi `g`.
Tutte le misure derivano da w, g e ang: nessun numero a occhio.
"""
import math
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union
from shapely import affinity

TOP, BOT, MARGINE = 50, 206, 46
FLAT = dict(cap_style='flat', join_style='mitre', mitre_limit=10)


def _v(cx0, w, ang):
    """V con l'asse che passa per (cx0, TOP) e scende a `ang` gradi fino al centro; tagliata in alto a y=TOP."""
    t = math.tan(math.radians(ang))
    vy = TOP + (128 - cx0) * t
    k = 80
    linea = LineString([(cx0 - k, TOP - k * t), (128, vy), (256 - cx0 + k, TOP - k * t)])
    return linea.buffer(w / 2, **FLAT).intersection(box(0, TOP, 256, 512))


def simbolo(w=28, g=8, ang=45, quad=16):
    # posizione della V esterna: il suo bordo esterno in alto coincide con il bordo esterno della gamba (x = MARGINE)
    lo, hi = 0.0, 128.0
    for _ in range(80):
        m = (lo + hi) / 2
        if _v(m, w, ang).bounds[0] < MARGINE:
            lo = m
        else:
            hi = m
    esterna = _v(lo, w, ang)
    # V interna: stessa forma, distanza perpendicolare tra i bordi = g
    dy = (w + g) / math.cos(math.radians(ang))
    interna = affinity.translate(esterna, 0, dy)

    gamba = (Point(MARGINE + w / 2, BOT - w / 2).buffer(w / 2, quad_segs=quad)
             .union(box(MARGINE, TOP, MARGINE + w, BOT - w / 2)))
    gambe = unary_union([gamba, affinity.scale(gamba, -1, 1, origin=(128, 0))])

    M = dict(join_style='mitre', mitre_limit=10)
    interna = interna.difference(gambe.buffer(g, **M)).difference(esterna.buffer(g, **M))
    gambe = gambe.difference(esterna.buffer(g, **M))
    forma = unary_union([esterna, interna, gambe])
    # centratura: verticale al centro della tela, 2 unità più in alto (centro ottico)
    b = forma.bounds
    dy = (256 - (b[3] - b[1])) / 2 - b[1] - 2
    forma = affinity.translate(forma, 0, dy)
    # centri dei terminali arrotondati, per scriverli come archi veri nell'SVG
    cy = BOT - w / 2 + dy
    archi = [(MARGINE + w / 2, cy, w / 2), (256 - MARGINE - w / 2, cy, w / 2)]
    return forma, archi


def _sul_cerchio(pt, archi, eps=0.05):
    for (cx, cy, r) in archi:
        if abs(math.hypot(pt[0] - cx, pt[1] - cy) - r) < eps and pt[1] >= cy - eps:
            return (cx, cy, r)
    return None


def path_d(g, archi=(), nd=2):
    """Contorni in SVG: segmenti dritti, e i terminali arrotondati come archi (A) invece di tanti segmenti."""
    f = lambda v: f'{v:.{nd}f}'.rstrip('0').rstrip('.')
    polys = g.geoms if hasattr(g, 'geoms') else [g]
    out = []
    for p in polys:
        for ring in [p.exterior, *p.interiors]:
            c = list(ring.coords)[:-1]
            # parti da un punto che non sta su un arco
            k = next((i for i, q in enumerate(c) if not _sul_cerchio(q, archi)), 0)
            c = c[k:] + c[:k]
            d = [f'M{f(c[0][0])} {f(c[0][1])}']
            i = 1
            while i < len(c):
                a = _sul_cerchio(c[i], archi)
                if a:
                    j = i
                    while j + 1 < len(c) and _sul_cerchio(c[j + 1], archi) == a:
                        j += 1
                    # il tratto c[i-1] -> c[j] (+ il punto dopo, se anch'esso sull'arco) è un arco di raggio r
                    x0, y0 = c[i - 1]; x1, y1 = c[j]
                    if _sul_cerchio((x0, y0), [a]):
                        cx, cy, r = a
                        sweep = 1 if ((x0 - cx) * (y1 - cy) - (y0 - cy) * (x1 - cx)) > 0 else 0
                        d.append(f'A{f(r)} {f(r)} 0 0 {sweep} {f(x1)} {f(y1)}')
                    else:
                        d.append(f'L{f(c[i][0])} {f(c[i][1])}')
                        cx, cy, r = a
                        x0, y0 = c[i]
                        sweep = 1 if ((x0 - cx) * (y1 - cy) - (y0 - cy) * (x1 - cx)) > 0 else 0
                        if j > i:
                            d.append(f'A{f(r)} {f(r)} 0 0 {sweep} {f(x1)} {f(y1)}')
                    i = j + 1
                else:
                    d.append(f'L{f(c[i][0])} {f(c[i][1])}')
                    i += 1
            out.append(''.join(d) + 'Z')
    return ''.join(out)
