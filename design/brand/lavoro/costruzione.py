import sys
from shapely.geometry import LineString, Point, box, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
OUT = sys.argv[1]; V = sys.argv[2] if len(sys.argv) > 2 else 'v2'

def svgpath(g):
    polys = g.geoms if hasattr(g, 'geoms') else [g]
    d = []
    for p in polys:
        for ring in [p.exterior, *p.interiors]:
            c = list(ring.coords)[:-1]
            d.append('M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in c) + ' Z')
    return ' '.join(d)

def write(name, g):
    b = g.bounds; dy = (256 - (b[3] - b[1])) / 2 - b[1] - 2   # centrato, 2 px sopra (centro ottico)
    g = affinity.translate(g, 0, dy)
    open(f'{OUT}/{name}-{V}.svg', 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path fill="#111" fill-rule="evenodd" d="{svgpath(g)}"/></svg>\n')

R = dict(cap_style='round', join_style='round', quad_segs=8)
F = dict(cap_style='flat', join_style='mitre', mitre_limit=10)

# ---- A: nastro piegato
import os
w, top, bot, g = int(os.environ.get("WA","32")), 50, 206, int(os.environ.get("G","8"))
VYA = int(os.environ.get("VYA","172"))
def chevron(cx0, vy):
    cl = LineString([(cx0 - 40, top - 70*(vy-top)/(128-cx0)*0 - 0), (128, vy), (256-cx0+40, top)])
    return cl
def chev(cx0, vy):
    # centerline through (cx0, top) and (128, vy), extended above, cut at y=top
    dx, dy = 128 - cx0, vy - top
    k = 60 / dy
    cl = LineString([(cx0 - dx*k, top - dy*k), (128, vy), (256 - cx0 + dx*k, top - dy*k)])
    return cl.buffer(w/2, **F).intersection(box(0, top, 256, 256))
import math
ANG = float(os.environ.get('ANG', '60'))   # angolo esatto delle diagonali
vyOf = lambda cx0: top + (128 - cx0) * math.tan(math.radians(ANG))
lo, hi = 30, 100
for _ in range(80):
    m = (lo+hi)/2
    if chev(m, vyOf(m)).bounds[0] < 46: lo = m
    else: hi = m
VYA = vyOf(lo)
C = chev(lo, VYA)
xl = C.bounds[0]
legL = LineString([(xl + w/2, bot), (xl + w/2, top + w/2)]).buffer(w/2, cap_style='round').union(box(xl, top, xl + w, bot))
legL = legL.difference(C.buffer(g))
legR = affinity.scale(legL, -1, 1, origin=(128, 0))
A = unary_union([C, legL, legR])
write('a', A)

# ---- B: due M intrecciate (stessa M, spostata)
wb, gb = 22, 6
def M(x0, x1, y0=58, y1=202, vy=168):
    xm = (x0 + x1) / 2
    return LineString([(x0, y1), (x0, y0), (xm, vy), (x1, y0), (x1, y1)])
import os
DX=int(os.environ.get('DX','62')); W0=40
m1, m2 = M(W0, 216-DX), M(W0+DX, 216, vy=int(os.environ.get('VY','168')))
m1 = M(W0, 216-DX, vy=int(os.environ.get('VY','168')))
P1, P2 = m1.buffer(wb/2, **R), m2.buffer(wb/2, **R)
X = m1.intersection(m2)
pts = sorted(list(X.geoms) if hasattr(X, 'geoms') else [X], key=lambda p: m1.project(p))
for i, p in enumerate(pts):
    disc = p.buffer(wb*0.9)
    if i % 2 == 0: P2 = P2.difference((P1 & disc).buffer(gb))
    else: P1 = P1.difference((P2 & disc).buffer(gb))
write('b', unary_union([P1, P2]))
print('incroci B', [(round(p.x), round(p.y)) for p in pts])

# ---- C: linea continua, gamba centrale condivisa
wc = 26
c = LineString([(42, 204), (42, 58), (85, 150), (128, 58), (171, 150), (214, 58), (214, 204)])
mid = LineString([(128, 58), (128, 204)])
Cc = unary_union([c.buffer(wc/2, **R), mid.buffer(wc/2, **R)])
write('c', Cc)

# ---- B2: nastro con la seconda M interna (come il riferimento): banda parallela alla diagonale sinistra
import math, os
off = float(os.environ.get('OFF', '58'))
cx = (xl + w/2)  # asse gamba sinistra
# diagonale sinistra: da (lo, top) a (128, 172); direzione
dx, dy = 128 - lo, VYA - top
L = math.hypot(dx, dy); nx, ny = -dy/L, dx/L   # normale (verso basso-sinistra)
# banda interna: parallela, spostata in basso di `off`
p0 = (lo - nx*off, top - ny*off); p1 = (128 - nx*off, 172 - ny*off)
k = 3
inner = LineString([(p0[0] - dx*0.5, p0[1] - dy*0.5), (p0[0] + dx*k, p0[1] + dy*k)]).buffer(w/2, **F)
inner = inner.intersection(box(xl, 0, 256, 256))           # parte dalla gamba sinistra
Cr = C.intersection(box(128, 0, 256, 256))                  # diagonale destra
Cl = C.intersection(box(0, 0, 128, 256))
inner = inner.intersection(Cr.buffer(w*0.9).union(box(0, 0, 128, 256)).union(Cr))  # finisce sotto la destra
inner = inner.difference(Cr.buffer(g))
# la diagonale sinistra non deve toccare la banda interna
inner = inner.difference(Cl.buffer(g))
# deve restare l'unica parte connessa alla gamba
B2 = unary_union([C, legL, legR, inner])
write('b2', B2)

# ---- B3: banda interna dentro la V, parte con taglio orizzontale, finisce sotto la diagonale destra
start = float(os.environ.get('START', '96'))
q0 = (lo + nx*(-off), top + ny*(-off))   # spostata in alto a destra (dentro la V)
band = LineString([(q0[0] - dx, q0[1] - dy), (q0[0] + dx*2, q0[1] + dy*2)]).buffer(w/2, **F)
band = band.intersection(box(0, start, 256, 256))
ux, uy = (256 - lo) - 128, top - 172
far = Polygon([(128 - ux*3, 172 - uy*3), (128 + ux*3, 172 + uy*3), (128 + ux*3 + 400, 172 + uy*3 + 400), (128 - ux*3 + 400, 172 - uy*3 + 400)])
if not far.contains(Point(230, 200)):
    far = affinity.rotate(far, 180, origin=(128, 172))
band = band.difference(far.difference(Cr)).difference(Cr.buffer(g))
band = max(band.geoms, key=lambda p: p.area) if hasattr(band, 'geoms') else band
write('b3', unary_union([C, legL, legR, band]))

# ---- B4: due chevron annidati; le gambe passano sotto il primo e sopra il secondo (intreccio)
t = float(os.environ.get('T', '52'))
legs0 = unary_union([
    LineString([(xl + w/2, bot), (xl + w/2, top + w/2)]).buffer(w/2, cap_style='round').union(box(xl, top, xl + w, bot)),
])
legs0 = unary_union([legs0, affinity.scale(legs0, -1, 1, origin=(128, 0))])
C2 = affinity.translate(C, 0, t).intersection(box(0, 0, 256, bot))
C2 = C2.difference(legs0.buffer(g)).difference(C.buffer(g))
legs = legs0.difference(C.buffer(g))
write('b4', unary_union([C, C2, legs]))
