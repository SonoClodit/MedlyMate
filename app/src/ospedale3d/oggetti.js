// Gli oggetti sul tetto dei reparti: per ognuno la cosa che lo fa riconoscere a colpo d'occhio, costruita in
// codice con più dettaglio delle prime forme (segni.js, l'idea di partenza venuta da ChatGPT): lo stetoscopio,
// la poltrona del dentista, il microscopio, il letto di terapia intensiva… Colori veri per l'oggetto, il colore
// del reparto negli accenti. Ogni oggetto si fonde in pochi pezzi (uno per materiale) per non pesare sul telefono.
// Davanti = +z, appoggiato a y = 0; reparti.js lo adatta all'ingombro 1,2 × 1,0 × 1,2.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const G = Math.PI / 180;

// ── Materiali condivisi ──────────────────────────────────────────────────────
const materiali = new Map();
function m(colore, { metallo = 0, ruvido = 0.55, luce = 0, opaco = 1, lato } = {}) {
  const k = `${new THREE.Color(colore).getHexString()}|${metallo}|${ruvido}|${luce}|${opaco}|${lato ?? ''}`;
  if (!materiali.has(k)) {
    materiali.set(k, new THREE.MeshStandardMaterial({
      color: colore, metalness: metallo, roughness: ruvido,
      emissive: luce ? colore : '#000000', emissiveIntensity: luce,
      transparent: opaco < 1, opacity: opaco, depthWrite: opaco >= 1, side: lato ?? THREE.FrontSide,
    }));
  }
  return materiali.get(k);
}
const BIANCO = '#F4F7F6', ACCIAIO = '#B8C6C4', SCURO = '#1E2B2B', VETRO = '#CFEFF5';
const metallo = () => m(ACCIAIO, { metallo: 0.7, ruvido: 0.3 });
const vetro = () => m(VETRO, { ruvido: 0.05, opaco: 0.45 });
const schermo = (c = '#36D995') => m(c, { luce: 0.9, ruvido: 0.3 });

// ── Geometrie ────────────────────────────────────────────────────────────────
const box = (l, a, p, r = 0) => (r > 0 ? new RoundedBoxGeometry(l, a, p, 2, Math.min(r, l / 2, a / 2, p / 2)) : new THREE.BoxGeometry(l, a, p));
const cil = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sfera = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const toro = (r, s, arco = Math.PI * 2, seg = 40) => new THREE.TorusGeometry(r, s, 10, seg, arco);
const tubo = (punti, r, seg = 48, chiuso = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punti.map((p) => V(...p)), chiuso), seg, r, 10, chiuso);
const tornio = (profilo, seg = 28) => new THREE.LatheGeometry(profilo.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function estrudi(punti, prof, smusso = 0.02) {
  const s = new THREE.Shape(punti.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: smusso > 0, bevelSize: smusso, bevelThickness: smusso, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -prof / 2);
  return g;
}
function forma(disegna, prof, smusso = 0.02) {
  const s = new THREE.Shape();
  disegna(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: smusso > 0, bevelSize: smusso, bevelThickness: smusso, bevelSegments: 3, curveSegments: 20 });
  g.translate(0, 0, -prof / 2);
  return g;
}

// Pannello con testo o disegno (cartelli, schermi, tavola optometrica): texture su canvas, una per chiave.
const tavole = new Map();
function tavola(chiave, w, h, disegna) {
  if (!tavole.has(chiave)) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = Math.round(256 * (h / w));
    disegna(c.getContext('2d'), c.width, c.height);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    tavole.set(chiave, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25 }));
  }
  return { geo: new THREE.PlaneGeometry(w, h), mat: tavole.get(chiave) };
}

// Costruttore: aggiunge pezzi a un gruppo con posizione, rotazione (gradi) e scala.
function pezzi() {
  const g = new THREE.Group();
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], sc) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(rot[0] * G, rot[1] * G, rot[2] * G);
    if (sc) mesh.scale.set(...(Array.isArray(sc) ? sc : [sc, sc, sc]));
    g.add(mesh);
    return mesh;
  };
  return { g, add };
}

// Fonde i pezzi con lo stesso materiale: da decine di mesh a poche.
export function compatta(gruppo) {
  gruppo.updateMatrixWorld(true);
  const perMat = new Map();
  gruppo.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.applyMatrix4(o.matrixWorld);
    geo.clearGroups();
    if (!perMat.has(o.material)) perMat.set(o.material, []);
    perMat.get(o.material).push(geo);
  });
  const out = new THREE.Group();
  for (const [mat, geos] of perMat) {
    // riunisce i vertici identici (posizione, normale, uv): stesso disegno, ma un terzo dei vertici da elaborare e da tenere in memoria
    const unita = new THREE.Mesh(mergeVertices(mergeGeometries(geos, false), 1e-4), mat);
    unita.castShadow = !mat.transparent;
    unita.receiveShadow = true;
    out.add(unita);
  }
  return out;
}

// ── Pezzi ricorrenti ─────────────────────────────────────────────────────────
function monitor(add, { x = 0, y = 0, z = 0, w = 0.5, h = 0.34, ry = 0, traccia = 'ecg', colore = '#36D995' } = {}) {
  add(box(w, h, 0.06, 0.02), m(SCURO, { ruvido: 0.4 }), [x, y + h / 2, z], [0, ry, 0]);
  const t = tavola(`schermo-${traccia}-${colore}`, w - 0.06, h - 0.06, (c, W, H) => {
    c.fillStyle = '#062019'; c.fillRect(0, 0, W, H);
    c.strokeStyle = colore; c.lineWidth = 5; c.lineJoin = 'round';
    c.beginPath();
    if (traccia === 'ecg') {
      const pts = [[0, .6], [.18, .6], [.24, .5], [.3, .6], [.38, .6], [.42, .7], [.47, .1], [.52, .85], [.56, .6], [.7, .6], [.76, .48], [.82, .6], [1, .6]];
      pts.forEach(([px, py], i) => (i ? c.lineTo(px * W, py * H) : c.moveTo(px * W, py * H)));
    } else {
      for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * W, H * (0.5 + 0.28 * Math.sin(i / 3)));
    }
    c.stroke();
    c.fillStyle = colore; c.font = `bold ${H * 0.22}px sans-serif`; c.fillText(traccia === 'ecg' ? '72' : '98%', W * 0.06, H * 0.28);
  });
  const sch = add(t.geo, t.mat, [x, y + h / 2, z], [0, ry, 0]);
  sch.translateZ(0.032);
}

function dente(add, x, y, z, { s = 1, radici = 2, colore = BIANCO } = {}) {
  const smalto = m(colore, { ruvido: 0.25 });
  add(box(0.34 * s, 0.3 * s, 0.3 * s, 0.11 * s), smalto, [x, y + 0.42 * s, z]);
  add(sfera(0.08 * s, 10, 8), smalto, [x - 0.08 * s, y + 0.57 * s, z]);
  add(sfera(0.08 * s, 10, 8), smalto, [x + 0.08 * s, y + 0.57 * s, z]);
  const xs = radici === 1 ? [0] : [-0.08, 0.08];
  xs.forEach((dx) => add(cil(0.075 * s, 0.03 * s, 0.32 * s, 10), smalto, [x + dx * s, y + 0.15 * s, z], [0, 0, dx * -60]));
}

// ── Gli oggetti dei reparti ──────────────────────────────────────────────────
const OGGETTI = {
  // Portaprovette con quattro provette tappate e una beuta
  laboratorio(c) {
    const { g, add } = pezzi();
    const legno = m('#F4F7F6', { ruvido: 0.6 });
    add(box(0.95, 0.06, 0.34, 0.02), legno, [-0.1, 0.03, 0]);
    add(box(0.95, 0.05, 0.34, 0.02), legno, [-0.1, 0.3, 0]);
    [-0.52, 0.32].forEach((x) => add(box(0.05, 0.3, 0.3), legno, [x, 0.17, 0]));
    const liquidi = [c, '#E5484D', '#F2B33D', '#4C8DF6'];
    [-0.43, -0.23, -0.03, 0.17].forEach((x, i) => {
      add(cil(0.065, 0.065, 0.62, 16), vetro(), [x, 0.38, 0]);
      add(sfera(0.065, 16, 8), vetro(), [x, 0.07, 0]);
      add(cil(0.058, 0.058, 0.28 - i * 0.03, 16), m(liquidi[i], { luce: 0.35 }), [x, 0.22 - i * 0.015, 0]);
      add(cil(0.075, 0.075, 0.08, 16), m(liquidi[i], { ruvido: 0.4 }), [x, 0.72, 0]);
    });
    add(tornio([[0, 0], [0.2, 0], [0.22, 0.03], [0.2, 0.08], [0.07, 0.36], [0.07, 0.5], [0.09, 0.52], [0, 0.52]]), vetro(), [0.5, 0, 0.12]);
    add(tornio([[0, 0.01], [0.19, 0.01], [0.2, 0.06], [0.13, 0.2], [0, 0.2]]), m(c, { luce: 0.4 }), [0.5, 0, 0.12]);
    return g;
  },

  // Stetoscopio appoggiato su un leggio inclinato verso chi guarda: archetto a Y con le olive, tubo, campana
  'medicina-generale'(c) {
    const { g, add } = pezzi();
    const gomma = m(c, { ruvido: 0.45 });
    add(box(1.0, 0.05, 0.85, 0.03), m(BIANCO, { ruvido: 0.6 }), [0, 0.0, 0]);
    // tutto su un piano (x, z) appena sopra il leggio
    const y = 0.06;
    add(tubo([[-0.28, y, -0.38], [-0.22, y, -0.2], [-0.08, y, -0.06], [0, y, 0.02]], 0.025, 20), metallo());
    add(tubo([[0.28, y, -0.38], [0.22, y, -0.2], [0.08, y, -0.06], [0, y, 0.02]], 0.025, 20), metallo());
    add(sfera(0.045, 12, 8), m(SCURO), [-0.29, y, -0.41]);
    add(sfera(0.045, 12, 8), m(SCURO), [0.29, y, -0.41]);
    add(box(0.18, 0.03, 0.04, 0.01), metallo(), [0, y, -0.12]);
    add(tubo([[0, y, 0.02], [0.0, y, 0.18], [-0.18, y, 0.3], [-0.38, y, 0.18], [-0.36, y, -0.02], [-0.18, y, 0.0], [0.1, y, 0.12], [0.3, y, 0.26]], 0.035, 64), gomma);
    add(cil(0.15, 0.15, 0.06, 28), metallo(), [0.34, y, 0.3]);
    add(cil(0.12, 0.12, 0.02, 28), m(BIANCO, { ruvido: 0.3 }), [0.34, y + 0.035, 0.3]);
    g.rotation.x = 38 * G; // leggio inclinato: si legge dall'alto
    const fuori = new THREE.Group();
    fuori.add(g);
    const piede = new THREE.Mesh(box(0.6, 0.06, 0.4, 0.02), m(SCURO));
    piede.position.set(0, 0.03, -0.1);
    g.position.set(0, 0.35, 0.05);
    fuori.add(piede);
    const asta = new THREE.Mesh(cil(0.03, 0.03, 0.4, 10), metallo());
    asta.position.set(0, 0.2, -0.12);
    fuori.add(asta);
    return fuori;
  },

  // Cerotto con le estremità tonde, tampone e fori, sopra una lente d'ingrandimento
  dermatologia(c) {
    const { g, add } = pezzi();
    const cerotto = forma((s) => { s.absarc(-0.36, 0, 0.17, Math.PI / 2, Math.PI * 1.5, false); s.lineTo(0.36, -0.17); s.absarc(0.36, 0, 0.17, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-0.36, 0.17); }, 0.04);
    add(cerotto, m('#E8B48C', { ruvido: 0.7 }), [0, 0.06, 0.05], [-90, 0, 18]);
    add(box(0.3, 0.05, 0.26, 0.02), m(BIANCO, { ruvido: 0.8 }), [0, 0.1, 0.05], [0, -18, 0]);
    for (const [x, z] of [[-0.4, 0.02], [-0.33, 0.1], [0.38, -0.02], [0.31, -0.11]]) add(cil(0.018, 0.018, 0.012, 8), m('#B98764'), [x, 0.1, z + 0.05]);
    add(toro(0.2, 0.035, Math.PI * 2, 36), m(c, { ruvido: 0.35 }), [0.05, 0.55, -0.15], [0, 0, 0]);
    add(cil(0.19, 0.19, 0.02, 32), vetro(), [0.05, 0.55, -0.15], [90, 0, 0]);
    add(box(0.07, 0.36, 0.07, 0.03), m(SCURO), [0.05, 0.2, -0.15]);
    return g;
  },

  // Occhiali sopra la tavola optometrica con le E
  oculistica(c) {
    const { g, add } = pezzi();
    const t = tavola('ottotipo', 0.62, 0.8, (x, W, H) => {
      x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#102624'; x.textAlign = 'center';
      [[0.16, 'E'], [0.33, 'F P'], [0.48, 'T O Z'], [0.62, 'L P E D'], [0.75, 'P E C F D'], [0.86, 'E D F C Z P']].forEach(([y, s], i) => {
        x.font = `bold ${H * (0.16 - i * 0.025)}px sans-serif`; x.fillText(s, W / 2, H * y);
      });
    });
    add(box(0.7, 0.88, 0.06, 0.02), m(c, { ruvido: 0.5 }), [0, 0.44, -0.2]);
    const p = add(t.geo, t.mat, [0, 0.44, -0.2]); p.translateZ(0.032);
    const montatura = m(SCURO, { ruvido: 0.35 });
    [-0.17, 0.17].forEach((x) => {
      add(toro(0.13, 0.025, Math.PI * 2, 32), montatura, [x, 0.3, 0.3]);
      add(cil(0.12, 0.12, 0.01, 28), vetro(), [x, 0.3, 0.3], [90, 0, 0]);
      add(tubo([[x * 1.75, 0.32, 0.3], [x * 1.95, 0.32, 0.1], [x * 1.95, 0.25, -0.1]], 0.018, 16), montatura);
    });
    add(tubo([[-0.05, 0.33, 0.3], [0, 0.37, 0.3], [0.05, 0.33, 0.3]], 0.02, 12), montatura);
    return g;
  },

  // Bicchiere con lo spazzolino (setole bianche e azzurre) e il tubetto di dentifricio
  'igiene-orale'(c) {
    const { g, add } = pezzi();
    add(tornio([[0, 0], [0.16, 0], [0.19, 0.42], [0.175, 0.42], [0.145, 0.02], [0, 0.02]]), m(c, { ruvido: 0.3 }), [-0.2, 0, 0]);
    const spazzolino = new THREE.Group();
    const manico = new THREE.Mesh(box(0.08, 0.95, 0.06, 0.03), m(BIANCO, { ruvido: 0.35 }));
    manico.position.y = 0.47;
    const presa = new THREE.Mesh(box(0.085, 0.3, 0.065, 0.03), m('#4C8DF6', { ruvido: 0.5 }));
    presa.position.y = 0.35;
    const testa = new THREE.Mesh(box(0.1, 0.24, 0.06, 0.03), m(BIANCO, { ruvido: 0.35 }));
    testa.position.set(0, 0.85, 0.0);
    spazzolino.add(manico, presa, testa);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const setola = new THREE.Mesh(cil(0.016, 0.016, 0.12, 6), m(j ? '#FFFFFF' : '#5AC8D8', { ruvido: 0.7 }));
      setola.rotation.x = 90 * G;
      setola.position.set((j - 0.5) * 0.045, 0.75 + i * 0.038, 0.09);
      spazzolino.add(setola);
    }
    spazzolino.position.set(-0.22, 0.05, 0);
    spazzolino.rotation.set(0, 0, -14 * G);
    g.add(spazzolino);
    add(tornio([[0, 0], [0.12, 0], [0.13, 0.05], [0.13, 0.5], [0.05, 0.58], [0, 0.58]]), m(BIANCO, { ruvido: 0.4 }), [0.32, 0.07, 0.12], [0, 0, 90], [1, 1, 0.55]);
    add(box(0.32, 0.12, 0.08, 0.01), m('#4C8DF6', { ruvido: 0.5 }), [0.3, 0.07, 0.12]);
    add(cil(0.05, 0.05, 0.1, 16), m(SCURO), [0.0, 0.07, 0.12], [0, 0, 90]);
    add(tubo([[-0.05, 0.08, 0.12], [-0.08, 0.1, 0.14], [-0.1, 0.07, 0.17]], 0.03, 12), m('#E6F7FB', { ruvido: 0.3 }));
    return g;
  },

  // TAC: anello con il foro scuro, lettino con il materassino, basamento
  radiologia(c) {
    const { g, add } = pezzi();
    const anello = forma((s) => { s.absarc(0, 0, 0.46, 0, Math.PI * 2, false); s.holes.push(new THREE.Path().absarc(0, 0, 0.22, 0, Math.PI * 2, true)); }, 0.3, 0.04);
    add(anello, m(BIANCO, { ruvido: 0.3 }), [0, 0.52, -0.15]);
    add(cil(0.22, 0.22, 0.31, 32), m('#3A4A49', { ruvido: 0.6, lato: THREE.BackSide }), [0, 0.52, -0.15], [90, 0, 0]);
    add(toro(0.46, 0.03, Math.PI * 2, 48), m(c, { luce: 0.5 }), [0, 0.52, 0.02]);
    add(box(0.6, 0.16, 0.34, 0.04), m(BIANCO), [0, 0.08, -0.15]);
    add(box(0.26, 0.28, 0.75, 0.04), m('#DCE6E4'), [0, 0.14, 0.4]);
    add(box(0.24, 0.06, 1.1, 0.03), m(c, { ruvido: 0.4 }), [0, 0.43, 0.25]);
    add(box(0.2, 0.05, 0.18, 0.02), m(BIANCO), [0, 0.48, 0.7]);
    return g;
  },

  // Poltrona del dentista con la lampada orientabile e il servomobile
  odontoiatria(c) {
    const { g, add } = pezzi();
    const pelle = m(c, { ruvido: 0.45 });
    add(cil(0.22, 0.26, 0.06, 24), m(BIANCO), [0, 0.03, 0]);
    add(cil(0.07, 0.09, 0.28, 16), metallo(), [0, 0.2, 0]);
    add(box(0.42, 0.1, 0.46, 0.05), pelle, [0, 0.38, 0.05]);
    add(box(0.42, 0.09, 0.5, 0.05), pelle, [0, 0.55, -0.32], [-52, 0, 0]);
    add(box(0.22, 0.08, 0.16, 0.04), pelle, [0, 0.78, -0.5], [-30, 0, 0]);
    add(box(0.38, 0.08, 0.4, 0.04), pelle, [0, 0.3, 0.42], [30, 0, 0]);
    [-0.25, 0.25].forEach((x) => add(box(0.06, 0.05, 0.32, 0.02), m(SCURO), [x, 0.5, 0.0]));
    add(cil(0.025, 0.025, 0.8, 10), metallo(), [0.42, 0.4, -0.25]);
    add(tubo([[0.42, 0.8, -0.25], [0.3, 0.92, -0.1], [0.12, 0.92, 0.05]], 0.022, 16), metallo());
    add(box(0.26, 0.08, 0.14, 0.03), m(BIANCO), [0.08, 0.9, 0.1], [0, 20, 0]);
    add(box(0.2, 0.02, 0.09, 0.01), m('#FFF6D6', { luce: 1 }), [0.08, 0.86, 0.1], [0, 20, 0]);
    add(box(0.28, 0.04, 0.2, 0.02), m(BIANCO), [-0.4, 0.52, 0.15]);
    add(cil(0.02, 0.02, 0.5, 8), metallo(), [-0.4, 0.27, 0.15]);
    return g;
  },

  // Libreria con libri di altezze e colori diversi, uno aperto sopra
  biblioteca(c) {
    const { g, add } = pezzi();
    const legno = m('#8A5A3C', { ruvido: 0.8 });
    add(box(1.0, 0.05, 0.3), legno, [0, 0.025, 0]);
    add(box(1.0, 0.04, 0.3), legno, [0, 0.42, 0]);
    add(box(1.0, 0.04, 0.3), legno, [0, 0.82, 0]);
    [-0.48, 0.48].forEach((x) => add(box(0.04, 0.84, 0.3), legno, [x, 0.42, 0]));
    add(box(1.0, 0.84, 0.02), m('#6B4430', { ruvido: 0.9 }), [0, 0.42, -0.14]);
    const colori = ['#B9694A', c, '#2BA392', '#4C8DF6', '#F2B33D', '#7369D3', '#E5484D', '#6B8F71'];
    [[0.05, 0], [0.44, 1]].forEach(([y, fila]) => {
      let x = -0.44;
      for (let i = 0; i < 11; i++) {
        const w = 0.055 + ((i * 7 + fila * 3) % 4) * 0.012, h = 0.26 + ((i * 5 + fila) % 3) * 0.04;
        if (x + w > 0.44) break;
        const inclinato = fila === 1 && i === 8;
        add(box(w, h, 0.22, 0.008), m(colori[(i + fila * 3) % colori.length], { ruvido: 0.6 }), [x + w / 2 + (inclinato ? 0.04 : 0), y + h / 2, 0.01], [0, 0, inclinato ? -14 : 0]);
        x += w + 0.008;
      }
    });
    add(box(0.18, 0.02, 0.26, 0.01), m(c), [-0.12, 0.85, 0], [0, 0, 8]);
    add(box(0.18, 0.02, 0.26, 0.01), m(c), [0.12, 0.85, 0], [0, 0, -8]);
    add(box(0.16, 0.025, 0.24, 0.01), m('#FFFDF5'), [-0.11, 0.87, 0], [0, 0, 8]);
    add(box(0.16, 0.025, 0.24, 0.01), m('#FFFDF5'), [0.11, 0.87, 0], [0, 0, -8]);
    return g;
  },

  // Microscopio: base, braccio curvo, tavolino con il vetrino, revolver con gli obiettivi, oculare
  'laboratorio-microbiologia'(c) {
    const { g, add } = pezzi();
    const corpo = m(BIANCO, { ruvido: 0.35 });
    const accento = m(c, { ruvido: 0.4 });
    add(box(0.5, 0.08, 0.6, 0.04), corpo, [0, 0.04, 0]);
    add(cil(0.07, 0.07, 0.04, 20), m('#FFF6D6', { luce: 1 }), [0, 0.1, 0.12]);
    add(tubo([[0, 0.08, -0.22], [0, 0.4, -0.25], [0, 0.66, -0.12], [0, 0.78, 0.02]], 0.07, 24), accento);
    add(box(0.38, 0.04, 0.32, 0.02), m(SCURO), [0, 0.36, 0.12]);
    add(box(0.22, 0.012, 0.08), vetro(), [0, 0.385, 0.12]);
    add(cil(0.04, 0.04, 0.012, 16), m('#C790DF', { luce: 0.5 }), [0, 0.394, 0.12]);
    [-1, 1].forEach((s) => add(cil(0.06, 0.06, 0.05, 16), m(SCURO), [s * 0.12, 0.25, -0.2], [0, 0, 90]));
    add(cil(0.09, 0.09, 0.06, 20), metallo(), [0, 0.62, 0.12]);
    [[-0.05, 0.03], [0.05, 0.03], [0, -0.05]].forEach(([x, z], i) => add(cil(0.025, 0.02, 0.14 + i * 0.03, 12), metallo(), [x, 0.52, 0.12 + z]));
    add(cil(0.06, 0.07, 0.3, 16), corpo, [0, 0.8, 0.08], [-25, 0, 0]);
    add(cil(0.045, 0.05, 0.12, 16), m(SCURO), [0, 0.98, 0.0], [-25, 0, 0]);
    add(cil(0.14, 0.14, 0.02, 24), vetro(), [0.42, 0.01, 0.25]);
    add(cil(0.12, 0.12, 0.012, 24), m('#F2E6A8', { ruvido: 0.7 }), [0.42, 0.02, 0.25]);
    [[0.38, 0.22], [0.46, 0.28], [0.44, 0.2]].forEach(([x, z]) => add(sfera(0.025, 8, 6), m(c, { luce: 0.4 }), [x, 0.03, z]));
    return g;
  },

  // Flacone di farmaci con l'etichetta, capsule bicolore e croce verde della farmacia
  'farmacia-ospedaliera'(c) {
    const { g, add } = pezzi();
    add(tornio([[0, 0], [0.2, 0], [0.21, 0.03], [0.21, 0.5], [0.17, 0.55], [0.13, 0.57], [0, 0.57]]), m('#C9772E', { ruvido: 0.15, opaco: 0.85 }), [-0.15, 0, 0]);
    add(cil(0.212, 0.212, 0.24, 28), m(BIANCO, { ruvido: 0.7 }), [-0.15, 0.27, 0]);
    add(cil(0.214, 0.214, 0.05, 28), m(c), [-0.15, 0.3, 0]);
    add(cil(0.16, 0.16, 0.12, 28), m(BIANCO, { ruvido: 0.4 }), [-0.15, 0.63, 0]);
    const capsula = (x, z, ry) => {
      add(new THREE.CapsuleGeometry(0.05, 0.1, 6, 12), m(c, { ruvido: 0.3 }), [x, 0.05, z], [90, ry, 90]);
      add(new THREE.CapsuleGeometry(0.051, 0.0, 6, 12), m(BIANCO, { ruvido: 0.3 }), [x + Math.cos(ry * G) * 0.05, 0.05, z - Math.sin(ry * G) * 0.05], [90, ry, 90]);
    };
    capsula(0.28, 0.25, 20); capsula(0.15, 0.38, -50); capsula(0.4, 0.05, 70);
    add(cil(0.07, 0.07, 0.03, 20), m(BIANCO), [0.3, 0.015, -0.2]);
    const verde = m('#1FA35C', { luce: 0.6 });
    add(box(0.34, 0.11, 0.08, 0.02), verde, [0.3, 0.72, -0.25]);
    add(box(0.11, 0.34, 0.08, 0.02), verde, [0.3, 0.72, -0.25]);
    add(cil(0.02, 0.02, 0.55, 8), metallo(), [0.3, 0.3, -0.3]);
    return g;
  },

  // Tre denti con gli attacchini e il filo dell'apparecchio
  ortodonzia(c) {
    const { g, add } = pezzi();
    [-0.36, 0, 0.36].forEach((x) => dente(add, x, 0.02, 0, { s: 1.1, radici: 1 }));
    add(box(1.1, 0.12, 0.38, 0.05), m('#F2A3A8', { ruvido: 0.6 }), [0, 0.12, 0]);
    [-0.36, 0, 0.36].forEach((x) => add(box(0.12, 0.1, 0.05, 0.015), metallo(), [x, 0.5, 0.19]));
    add(tubo([[-0.5, 0.5, 0.2], [-0.18, 0.5, 0.235], [0.18, 0.5, 0.235], [0.5, 0.5, 0.2]], 0.014, 24), m(ACCIAIO, { metallo: 0.9, ruvido: 0.2 }));
    [-0.36, 0, 0.36].forEach((x) => add(toro(0.045, 0.012, Math.PI * 2, 16), m(c, { luce: 0.3 }), [x, 0.5, 0.22]));
    return g;
  },

  // Dente con la carie aperta e la lima endodontica nel canale
  endodonzia(c) {
    const { g, add } = pezzi();
    dente(add, 0, 0, 0, { s: 1.6, radici: 2 });
    add(cil(0.1, 0.1, 0.06, 16), m('#E5484D', { luce: 0.3 }), [0, 0.97, 0]);
    add(cil(0.012, 0.004, 0.55, 8), m(ACCIAIO, { metallo: 0.9, ruvido: 0.2 }), [0.02, 1.05, 0], [0, 0, -8]);
    add(cil(0.05, 0.05, 0.16, 12), m(c), [0.05, 1.36, 0], [0, 0, -8]);
    add(cil(0.045, 0.045, 0.02, 12), m(BIANCO), [0.055, 1.44, 0], [0, 0, -8]);
    return g;
  },

  // Specchio frontale sulla fascia e otoscopio
  otorinolaringoiatria(c) {
    const { g, add } = pezzi();
    add(toro(0.3, 0.035, Math.PI * 2, 40), m(SCURO, { ruvido: 0.6 }), [-0.15, 0.45, 0], [90, 0, 0], [1, 1, 0.8]);
    add(cil(0.17, 0.17, 0.03, 28), metallo(), [-0.15, 0.45, 0.3], [90, 0, 0]);
    add(cil(0.04, 0.04, 0.035, 12), m(SCURO), [-0.15, 0.45, 0.31], [90, 0, 0]);
    add(cil(0.05, 0.05, 0.08, 12), m(SCURO), [-0.15, 0.45, 0.25], [90, 0, 0]);
    add(cil(0.065, 0.065, 0.48, 16), m(c, { ruvido: 0.4 }), [0.38, 0.24, 0.1]);
    for (let i = 0; i < 4; i++) add(toro(0.066, 0.008, Math.PI * 2, 16), m(SCURO), [0.38, 0.1 + i * 0.07, 0.1], [90, 0, 0]);
    add(box(0.16, 0.14, 0.16, 0.04), m(SCURO), [0.38, 0.55, 0.1]);
    add(cil(0.035, 0.065, 0.2, 16), m(BIANCO, { ruvido: 0.3 }), [0.38, 0.55, 0.26], [90, 0, 0]);
    add(cil(0.045, 0.045, 0.02, 16), vetro(), [0.38, 0.55, 0.0], [90, 0, 0]);
    return g;
  },

  // Doppia scialitica sui bracci, sopra il tavolo operatorio
  'sala-operatoria'(c) {
    const { g, add } = pezzi();
    add(box(0.26, 0.06, 0.8, 0.03), m(c, { ruvido: 0.45 }), [0, 0.32, 0.1]);
    add(box(0.22, 0.04, 0.78, 0.02), m(SCURO), [0, 0.27, 0.1]);
    add(cil(0.07, 0.1, 0.24, 16), metallo(), [0, 0.13, 0.1]);
    add(box(0.32, 0.03, 0.3, 0.02), metallo(), [0, 0.015, 0.1]);
    add(cil(0.03, 0.03, 0.95, 10), metallo(), [-0.45, 0.48, -0.35]);
    const testa = (x, z) => {
      add(tubo([[-0.45, 0.93, -0.35], [(x - 0.45) / 2, 0.98, (z - 0.35) / 2], [x, 0.9, z]], 0.022, 16), metallo());
      add(cil(0.26, 0.2, 0.08, 28), m(BIANCO, { ruvido: 0.3 }), [x, 0.82, z]);
      add(cil(0.19, 0.19, 0.01, 28), m('#FFF8E0', { luce: 1.2 }), [x, 0.775, z]);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(cil(0.04, 0.04, 0.012, 12), m('#FFFFFF', { luce: 1.6 }), [x + Math.cos(a) * 0.12, 0.768, z + Math.sin(a) * 0.12]); }
      add(cil(0.025, 0.025, 0.08, 8), metallo(), [x, 0.75, z]);
    };
    testa(0.05, 0.05); testa(0.3, -0.25);
    return g;
  },

  // Orsacchiotto con il cerotto accanto alle costruzioni colorate
  pediatria(c) {
    const { g, add } = pezzi();
    const pelo = m('#C98B55', { ruvido: 0.9 }), muso = m('#EBC9A0', { ruvido: 0.9 });
    add(sfera(0.24), pelo, [-0.15, 0.27, 0], [0, 0, 0], [1, 1.1, 0.9]);
    add(sfera(0.14), muso, [-0.15, 0.25, 0.17], [0, 0, 0], [1, 1.1, 0.5]);
    add(sfera(0.19), pelo, [-0.15, 0.65, 0.02]);
    add(sfera(0.08), muso, [-0.15, 0.62, 0.18], [0, 0, 0], [1, 0.8, 0.7]);
    add(sfera(0.025, 8, 6), m(SCURO), [-0.15, 0.65, 0.235]);
    [-0.07, 0.07].forEach((dx) => { add(sfera(0.022, 8, 6), m(SCURO), [-0.15 + dx, 0.71, 0.17]); add(sfera(0.07), pelo, [-0.15 + dx * 2, 0.82, 0]); add(sfera(0.04), muso, [-0.15 + dx * 2, 0.82, 0.04]); });
    [-1, 1].forEach((s) => { add(sfera(0.08), pelo, [-0.15 + s * 0.24, 0.35, 0.05], [0, 0, 0], [1, 1.4, 1]); add(sfera(0.09), pelo, [-0.15 + s * 0.13, 0.07, 0.15], [0, 0, 0], [1, 0.8, 1.3]); });
    add(box(0.12, 0.03, 0.05, 0.01), m('#F2E6C8'), [-0.08, 0.38, 0.24], [0, 0, 30]);
    const blocco = (x, y, z, col, ry) => add(box(0.2, 0.2, 0.2, 0.03), m(col, { ruvido: 0.5 }), [x, y, z], [0, ry, 0]);
    blocco(0.3, 0.1, 0.1, c, 10); blocco(0.5, 0.1, -0.12, '#4C8DF6', -15); blocco(0.38, 0.3, -0.01, '#F2B33D', 25);
    add(sfera(0.1), m('#E5484D', { ruvido: 0.35 }), [0.25, 0.1, 0.38]);
    return g;
  },

  // Barattolo con il campione, vetrini colorati e un bisturi
  'anatomia-patologica'(c) {
    const { g, add } = pezzi();
    add(tornio([[0, 0], [0.22, 0], [0.24, 0.03], [0.24, 0.52], [0.2, 0.56], [0, 0.56]]), vetro(), [-0.2, 0, 0]);
    add(cil(0.225, 0.225, 0.4, 28), m('#F4E9B0', { ruvido: 0.1, opaco: 0.55 }), [-0.2, 0.22, 0]);
    add(sfera(0.13, 16, 12), m('#C8616A', { ruvido: 0.7 }), [-0.2, 0.22, 0], [0, 0, 20], [1.2, 0.8, 0.9]);
    add(cil(0.25, 0.25, 0.08, 28), m(c, { ruvido: 0.4 }), [-0.2, 0.6, 0]);
    add(box(0.3, 0.06, 0.3, 0.02), m(BIANCO), [0.3, 0.03, 0.05], [0, 12, 0]);
    [0, 1, 2].forEach((i) => {
      add(box(0.34, 0.012, 0.1), vetro(), [0.3, 0.07 + i * 0.014, 0.05 + (i - 1) * 0.04], [0, 12 + i * 8, 0]);
      add(box(0.08, 0.014, 0.08), m(i === 1 ? c : '#9B6CF0', { luce: 0.3 }), [0.38, 0.072 + i * 0.014, 0.05 + (i - 1) * 0.04], [0, 12 + i * 8, 0]);
    });
    add(box(0.3, 0.03, 0.05, 0.01), m(ACCIAIO, { metallo: 0.8, ruvido: 0.25 }), [0.2, 0.02, 0.38], [0, -25, 0]);
    add(box(0.15, 0.02, 0.05), m(ACCIAIO, { metallo: 0.9, ruvido: 0.15 }), [0.42, 0.02, 0.28], [0, -25, 0]);
    return g;
  },

  // Il simbolo ♀ a rilievo su un piedistallo
  ginecologia(c) {
    const { g, add } = pezzi();
    const simbolo = m(c, { ruvido: 0.35, luce: 0.25 });
    add(forma((s) => { s.absarc(0, 0, 0.27, 0, Math.PI * 2, false); s.holes.push(new THREE.Path().absarc(0, 0, 0.17, 0, Math.PI * 2, true)); }, 0.12, 0.03), simbolo, [0, 0.72, 0]);
    add(box(0.11, 0.38, 0.14, 0.03), simbolo, [0, 0.3, 0]);
    add(box(0.36, 0.1, 0.14, 0.03), simbolo, [0, 0.27, 0]);
    add(cil(0.3, 0.34, 0.08, 32), m(BIANCO), [0, 0.04, 0]);
    add(cil(0.06, 0.06, 0.04, 12), m(BIANCO), [0, 0.1, 0]);
    return g;
  },

  // Polmoni con trachea e bronchi
  pneumologia(c) {
    const { g, add } = pezzi();
    const tessuto = m('#F08C9A', { ruvido: 0.7 });
    [-1, 1].forEach((s) => {
      add(sfera(0.22, 20, 16), tessuto, [s * 0.24, 0.38, 0], [0, 0, s * -8], [1, 1.6, 0.85]);
      add(sfera(0.15, 16, 12), tessuto, [s * 0.3, 0.2, 0.04], [0, 0, 0], [1.1, 0.9, 0.8]);
    });
    const via = m(c, { ruvido: 0.4 });
    add(cil(0.055, 0.055, 0.34, 16), via, [0, 0.82, 0]);
    for (let i = 0; i < 4; i++) add(toro(0.058, 0.01, Math.PI * 2, 16), m(BIANCO), [0, 0.7 + i * 0.07, 0], [90, 0, 0]);
    [-1, 1].forEach((s) => {
      add(tubo([[0, 0.66, 0.02], [s * 0.1, 0.58, 0.1], [s * 0.2, 0.5, 0.12]], 0.04, 16), via);
      add(tubo([[s * 0.2, 0.5, 0.12], [s * 0.26, 0.38, 0.17], [s * 0.3, 0.26, 0.16]], 0.022, 12), via);
      add(tubo([[s * 0.2, 0.5, 0.12], [s * 0.3, 0.52, 0.16], [s * 0.38, 0.46, 0.14]], 0.02, 12), via);
    });
    return g;
  },

  // Mandibola con i denti e la placca di titanio con le viti
  'chirurgia-maxillo-facciale'(c) {
    const { g, add } = pezzi();
    const osso = m('#EFE6D2', { ruvido: 0.7 });
    const arco = [[-0.42, 0.55, -0.32], [-0.4, 0.3, -0.25], [-0.35, 0.22, 0.05], [-0.18, 0.2, 0.28], [0, 0.2, 0.34], [0.18, 0.2, 0.28], [0.35, 0.22, 0.05], [0.4, 0.3, -0.25], [0.42, 0.55, -0.32]];
    add(tubo(arco, 0.09, 64), osso);
    [-1, 1].forEach((s) => add(sfera(0.07, 12, 10), osso, [s * 0.42, 0.62, -0.34]));
    const dentiPos = [[-0.33, 0.12], [-0.25, 0.22], [-0.13, 0.3], [0, 0.33], [0.13, 0.3], [0.25, 0.22], [0.33, 0.12]];
    dentiPos.forEach(([x, z]) => add(box(0.08, 0.1, 0.08, 0.03), m(BIANCO, { ruvido: 0.25 }), [x, 0.34, z]));
    add(box(0.26, 0.03, 0.06, 0.01), m(c, { metallo: 0.6, ruvido: 0.25 }), [0.24, 0.2, 0.33], [0, -35, 0]);
    [-0.09, 0, 0.09].forEach((d) => add(cil(0.018, 0.018, 0.04, 10), m(ACCIAIO, { metallo: 0.9, ruvido: 0.2 }), [0.24 + d * 0.82, 0.2, 0.35 + d * 0.57], [90, -35, 0]));
    return g;
  },

  // Dentiera: gengiva rosa ad arco con i denti
  'protesi-dentaria'(c) {
    const { g, add } = pezzi();
    const gengiva = m('#E87F8D', { ruvido: 0.45 });
    const arco = (y, verso) => {
      const pts = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8); return [Math.cos(a) * 0.42, y, Math.sin(a) * 0.36 - 0.1]; });
      add(tubo(pts, 0.09, 48), gengiva);
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * ((i + 0.5) / 10);
        const larghi = i < 2 || i > 7;
        add(box(larghi ? 0.1 : 0.075, 0.1, 0.08, 0.03), m(BIANCO, { ruvido: 0.2 }), [Math.cos(a) * 0.42, y + verso * 0.1, Math.sin(a) * 0.36 - 0.1], [0, -((a / G) - 90), 0]);
      }
    };
    arco(0.12, 1); arco(0.46, -1);
    add(cil(0.04, 0.04, 0.2, 10), m(c), [0.46, 0.29, -0.12]);
    return g;
  },

  // Due reni con gli ureteri accanto alla macchina per la dialisi
  nefrologia(c) {
    const { g, add } = pezzi();
    const rene = forma((s) => { s.moveTo(0, 0.2); s.bezierCurveTo(0.16, 0.24, 0.18, 0.04, 0.07, 0.0); s.bezierCurveTo(0.18, -0.04, 0.16, -0.24, 0, -0.2); s.bezierCurveTo(-0.22, -0.18, -0.22, 0.18, 0, 0.2); }, 0.1, 0.05);
    add(rene, m('#B5464F', { ruvido: 0.5 }), [-0.35, 0.55, 0.1], [0, 0, 0]);
    add(rene, m('#B5464F', { ruvido: 0.5 }), [-0.05, 0.55, 0.1], [0, 180, 0]);
    add(tubo([[-0.29, 0.52, 0.12], [-0.25, 0.3, 0.15], [-0.22, 0.1, 0.18]], 0.018, 12), m('#F2D5A0'));
    add(tubo([[-0.11, 0.52, 0.12], [-0.14, 0.3, 0.15], [-0.18, 0.1, 0.18]], 0.018, 12), m('#F2D5A0'));
    add(box(0.32, 0.78, 0.3, 0.04), m(BIANCO), [0.36, 0.39, -0.1]);
    monitor(add, { x: 0.36, y: 0.6, z: 0.06, w: 0.26, h: 0.2, traccia: 'onda', colore: '#5AC8D8' });
    [0.28, 0.42].forEach((x, i) => add(cil(0.045, 0.045, 0.03, 16), m(i ? c : '#E5484D'), [x, 0.4, 0.06], [90, 0, 0]));
    add(tubo([[0.25, 0.35, 0.06], [0.1, 0.25, 0.3], [-0.1, 0.12, 0.35]], 0.016, 20), m('#C2262E', { luce: 0.2 }));
    add(tubo([[0.45, 0.35, 0.06], [0.3, 0.2, 0.32], [0.0, 0.06, 0.38]], 0.016, 20), m('#3E6EDB', { luce: 0.2 }));
    return g;
  },

  // Croce luminosa del pronto soccorso con i lampeggianti
  'pronto-soccorso'(c) {
    const { g, add } = pezzi();
    add(box(0.8, 0.8, 0.14, 0.05), m(BIANCO, { ruvido: 0.3 }), [0, 0.55, 0]);
    const rosso = m('#E5484D', { luce: 0.9 });
    add(box(0.56, 0.18, 0.06, 0.02), rosso, [0, 0.55, 0.08]);
    add(box(0.18, 0.56, 0.06, 0.02), rosso, [0, 0.55, 0.08]);
    add(box(0.06, 0.15, 0.06), metallo(), [-0.3, 0.075, 0]);
    add(box(0.06, 0.15, 0.06), metallo(), [0.3, 0.075, 0]);
    [-0.48, 0.48].forEach((x, i) => {
      add(cil(0.07, 0.08, 0.04, 16), m(SCURO), [x, 0.02, 0.2]);
      add(cil(0.06, 0.06, 0.12, 16), m(i ? '#4C8DF6' : '#E5484D', { luce: 1.2, opaco: 0.9 }), [x, 0.1, 0.2]);
    });
    return g;
  },

  // Cuore anatomico con aorta e vasi, davanti al monitor dell'elettrocardiogramma
  cardiologia(c) {
    const { g, add } = pezzi();
    const cuore = forma((s) => { s.moveTo(0, -0.32); s.bezierCurveTo(-0.38, 0.0, -0.36, 0.36, -0.1, 0.33); s.bezierCurveTo(0.0, 0.32, 0.04, 0.22, 0.05, 0.2); s.bezierCurveTo(0.1, 0.33, 0.34, 0.36, 0.3, 0.06); s.bezierCurveTo(0.26, -0.12, 0.06, -0.26, 0, -0.32); }, 0.18, 0.08);
    add(cuore, m('#D9434F', { ruvido: 0.45 }), [-0.22, 0.36, 0.2], [0, 10, -18], 0.85);
    add(tubo([[-0.26, 0.52, 0.2], [-0.26, 0.72, 0.18], [-0.12, 0.78, 0.16], [-0.04, 0.68, 0.14]], 0.045, 24), m('#C9343F', { ruvido: 0.5 }));
    add(tubo([[-0.34, 0.5, 0.17], [-0.42, 0.68, 0.14]], 0.035, 12), m('#4C6DDB', { ruvido: 0.5 }));
    monitor(add, { x: 0.28, y: 0.12, z: -0.18, w: 0.5, h: 0.36, ry: -18 });
    add(box(0.2, 0.12, 0.16, 0.02), m(SCURO), [0.28, 0.06, -0.18]);
    add(box(0.3, 0.04, 0.05, 0.01), m(c, { luce: 0.6 }), [0.28, 0.52, -0.17], [0, -18, 0]);
    return g;
  },

  // Cervello con le circonvoluzioni, i due emisferi e il cervelletto
  neurologia(c) {
    const { g, add } = pezzi();
    add(emisfero(-1), m('#F2A7B4', { ruvido: 0.75 }), [-0.17, 0.46, 0]);
    add(emisfero(1), m('#EE9AAA', { ruvido: 0.75 }), [0.17, 0.46, 0]);
    add(sfera(0.15, 20, 14), m('#E28393', { ruvido: 0.8 }), [0, 0.22, -0.22], [0, 0, 0], [1.5, 0.7, 0.9]);
    add(cil(0.06, 0.05, 0.25, 12), m('#E28393'), [0, 0.12, -0.05], [-15, 0, 0]);
    add(toro(0.42, 0.012, Math.PI * 2, 48), m(c, { luce: 0.8 }), [0, 0.46, 0], [90, 0, 0]);
    return g;
  },

  // Stomaco con l'esofago e il duodeno
  gastroenterologia(c) {
    const { g, add } = pezzi();
    const tessuto = m('#F2A0A0', { ruvido: 0.6 });
    const curva = new THREE.CatmullRomCurve3([V(-0.08, 0.95, 0), V(-0.06, 0.72, 0), V(0.05, 0.6, 0), V(0.28, 0.55, 0), V(0.36, 0.38, 0), V(0.22, 0.18, 0), V(-0.05, 0.16, 0), V(-0.28, 0.24, 0), V(-0.36, 0.38, 0.0)]);
    const raggi = [0.05, 0.06, 0.12, 0.2, 0.22, 0.2, 0.15, 0.1, 0.07];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const p = curva.getPoint(t);
      const k = t * (raggi.length - 1), j = Math.min(raggi.length - 2, Math.floor(k));
      const r = raggi[j] + (raggi[j + 1] - raggi[j]) * (k - j);
      add(sfera(r, 14, 10), tessuto, [p.x, p.y, p.z]);
    }
    add(toro(0.07, 0.02, Math.PI * 2, 16), m(c, { luce: 0.4 }), [-0.06, 0.7, 0], [90, 0, 0]);
    return g;
  },

  // Apparato urinario: reni, ureteri e vescica
  urologia(c) {
    const { g, add } = pezzi();
    const rene = forma((s) => { s.moveTo(0, 0.17); s.bezierCurveTo(0.13, 0.2, 0.15, 0.03, 0.06, 0.0); s.bezierCurveTo(0.15, -0.03, 0.13, -0.2, 0, -0.17); s.bezierCurveTo(-0.19, -0.15, -0.19, 0.15, 0, 0.17); }, 0.09, 0.04);
    add(rene, m('#B5464F', { ruvido: 0.5 }), [-0.32, 0.72, 0], [0, 0, 0]);
    add(rene, m('#B5464F', { ruvido: 0.5 }), [0.32, 0.72, 0], [0, 180, 0]);
    const ure = m('#F2D5A0', { ruvido: 0.5 });
    add(tubo([[-0.27, 0.68, 0.02], [-0.22, 0.45, 0.05], [-0.1, 0.25, 0.05]], 0.02, 16), ure);
    add(tubo([[0.27, 0.68, 0.02], [0.22, 0.45, 0.05], [0.1, 0.25, 0.05]], 0.02, 16), ure);
    add(sfera(0.17, 20, 16), m(c, { ruvido: 0.45 }), [0, 0.17, 0.05], [0, 0, 0], [1.2, 0.95, 1]);
    add(cil(0.03, 0.025, 0.1, 10), ure, [0, 0.02, 0.05]);
    return g;
  },

  // Il trifoglio delle radiazioni su un disco giallo, con il contenitore di piombo
  'medicina-nucleare'(c) {
    const { g, add } = pezzi();
    add(cil(0.4, 0.4, 0.06, 40), m('#F2C230', { luce: 0.35 }), [0, 0.6, 0], [90, 0, 0]);
    const nero = m('#151A1A', { ruvido: 0.5 });
    add(cil(0.07, 0.07, 0.08, 20), nero, [0, 0.6, 0.0], [90, 0, 0]);
    for (let k = 0; k < 3; k++) {
      const a0 = (k * 120 + 60) * G;
      add(forma((s) => { s.absarc(0, 0, 0.33, a0, a0 + 60 * G, false); s.absarc(0, 0, 0.1, a0 + 60 * G, a0, true); }, 0.04, 0.005), nero, [0, 0.6, 0.035]);
    }
    add(tornio([[0, 0], [0.16, 0], [0.17, 0.04], [0.17, 0.26], [0, 0.26]]), m('#5E6A69', { metallo: 0.6, ruvido: 0.4 }), [0.38, 0, 0.3]);
    add(cil(0.14, 0.15, 0.06, 24), m(c), [0.38, 0.29, 0.3]);
    add(box(0.12, 0.4, 0.12), metallo(), [0, 0.2, -0.04]);
    return g;
  },

  // Goccia di sangue, globuli rossi e una provetta
  ematologia(c) {
    const { g, add } = pezzi();
    const R = 0.27, prof = [];
    for (let a = -90; a <= 40; a += 10) prof.push([Math.max(0.0001, R * Math.cos(a * G)), R + R * Math.sin(a * G)]);
    prof.push([0.09, 0.66], [0.0001, 0.84]);
    add(tornio(prof, 32), m('#C8202B', { ruvido: 0.2, luce: 0.15 }), [-0.15, 0.02, 0]);
    const globulo = forma((s) => { s.absarc(0, 0, 0.12, 0, Math.PI * 2, false); }, 0.03, 0.035);
    [[0.25, 0.1, 0.25, 60], [0.38, 0.22, 0.0, 30], [0.2, 0.32, -0.15, 80]].forEach(([x, y, z, rx]) => {
      add(globulo, m('#D9343F', { ruvido: 0.4 }), [x, y, z], [rx, 20, 0]);
    });
    add(cil(0.05, 0.05, 0.55, 14), vetro(), [0.45, 0.3, 0.3], [0, 0, -10]);
    add(cil(0.044, 0.044, 0.3, 14), m('#8E1018'), [0.47, 0.18, 0.3], [0, 0, -10]);
    add(cil(0.06, 0.06, 0.07, 14), m(c), [0.4, 0.58, 0.3], [0, 0, -10]);
    return g;
  },

  // Vassoio con piatto, posate, bicchiere e una mela
  'mensa-ospedaliera'(c) {
    const { g, add } = pezzi();
    add(box(1.05, 0.04, 0.72, 0.03), m(c, { ruvido: 0.5 }), [0, 0.02, 0]);
    add(tornio([[0, 0], [0.24, 0], [0.26, 0.01], [0.3, 0.05], [0.28, 0.055], [0, 0.03]]), m(BIANCO, { ruvido: 0.3 }), [-0.1, 0.04, 0]);
    add(cil(0.16, 0.16, 0.03, 24), m('#F2B33D', { ruvido: 0.7 }), [-0.1, 0.07, 0]);
    add(sfera(0.05, 10, 8), m('#3E9E63', { ruvido: 0.7 }), [-0.15, 0.1, 0.04]);
    add(sfera(0.045, 10, 8), m('#E5484D', { ruvido: 0.6 }), [-0.04, 0.1, -0.05]);
    add(box(0.03, 0.012, 0.42), metallo(), [-0.46, 0.05, 0]);
    add(box(0.05, 0.015, 0.1), metallo(), [-0.46, 0.05, -0.2]);
    add(box(0.03, 0.012, 0.42), metallo(), [0.28, 0.05, 0.05]);
    add(sfera(0.04, 10, 8), metallo(), [0.28, 0.055, -0.17], [0, 0, 0], [1, 0.3, 1.3]);
    add(tornio([[0, 0], [0.09, 0], [0.11, 0.32], [0.105, 0.32], [0.085, 0.01], [0, 0.01]]), vetro(), [0.38, 0.04, -0.2]);
    add(cil(0.09, 0.08, 0.2, 18), m('#F2A13D', { opaco: 0.8, luce: 0.2 }), [0.38, 0.15, -0.2]);
    add(sfera(0.11, 16, 12), m('#D93A3F', { ruvido: 0.35 }), [0.38, 0.15, 0.2]);
    add(cil(0.01, 0.01, 0.07, 6), m('#6B4430'), [0.38, 0.28, 0.2]);
    add(sfera(0.04, 8, 6), m('#4FB477'), [0.42, 0.28, 0.2], [0, 0, 0], [1.4, 0.4, 0.8]);
    return g;
  },

  // Letto di terapia intensiva con monitor e asta della flebo
  'terapia-intensiva'(c) {
    const { g, add } = pezzi();
    add(box(0.5, 0.05, 0.95, 0.02), metallo(), [0, 0.22, 0.05]);
    for (const [x, z] of [[-0.2, -0.38], [0.2, -0.38], [-0.2, 0.48], [0.2, 0.48]]) { add(cil(0.02, 0.02, 0.18, 8), metallo(), [x, 0.12, z]); add(sfera(0.035, 8, 6), m(SCURO), [x, 0.035, z]); }
    add(box(0.46, 0.08, 0.92, 0.04), m(BIANCO, { ruvido: 0.8 }), [0, 0.29, 0.05]);
    add(box(0.46, 0.06, 0.4, 0.04), m(BIANCO, { ruvido: 0.8 }), [0, 0.42, -0.3], [-30, 0, 0]);
    add(box(0.3, 0.07, 0.16, 0.035), m('#FFFFFF', { ruvido: 0.9 }), [0, 0.5, -0.36], [-30, 0, 0]);
    add(box(0.48, 0.05, 0.55, 0.03), m(c, { ruvido: 0.8 }), [0, 0.35, 0.22]);
    add(box(0.5, 0.3, 0.04, 0.02), m(BIANCO), [0, 0.38, -0.52]);
    [-0.27, 0.27].forEach((x) => add(box(0.02, 0.1, 0.5, 0.01), metallo(), [x, 0.4, 0.15]));
    add(cil(0.015, 0.015, 0.95, 8), metallo(), [0.4, 0.48, -0.3]);
    add(box(0.14, 0.02, 0.02), metallo(), [0.4, 0.95, -0.3]);
    add(box(0.1, 0.16, 0.04, 0.03), m('#E9F6FA', { opaco: 0.75, ruvido: 0.1 }), [0.35, 0.85, -0.3]);
    add(tubo([[0.35, 0.76, -0.3], [0.32, 0.55, -0.1], [0.18, 0.4, 0.05]], 0.008, 16), m('#E9F6FA'));
    monitor(add, { x: -0.38, y: 0.55, z: -0.4, w: 0.3, h: 0.22, ry: 25 });
    add(cil(0.015, 0.015, 0.55, 8), metallo(), [-0.38, 0.28, -0.42]);
    return g;
  },

  // Aorta con la biforcazione, l'arteria rossa e la vena blu, con lo stent
  'chirurgia-vascolare'(c) {
    const { g, add } = pezzi();
    const arteria = m('#D9343F', { ruvido: 0.4 }), vena = m('#3E6EDB', { ruvido: 0.4 });
    add(tubo([[-0.1, 0.98, 0], [-0.1, 0.7, 0], [-0.1, 0.45, 0]], 0.08, 20), arteria);
    add(tubo([[-0.1, 0.45, 0], [-0.25, 0.25, 0], [-0.35, 0.02, 0.05]], 0.06, 20), arteria);
    add(tubo([[-0.1, 0.45, 0], [0.05, 0.25, 0], [0.15, 0.02, 0.05]], 0.06, 20), arteria);
    add(tubo([[0.15, 0.98, -0.12], [0.15, 0.7, -0.12], [0.12, 0.45, -0.12], [0.3, 0.2, -0.1], [0.4, 0.02, -0.05]], 0.06, 24), vena);
    add(tubo([[0.12, 0.45, -0.12], [-0.05, 0.25, -0.1], [-0.12, 0.02, -0.05]], 0.05, 20), vena);
    for (let i = 0; i < 6; i++) add(toro(0.085, 0.01, Math.PI * 2, 18), m(c, { metallo: 0.6, ruvido: 0.25, luce: 0.3 }), [-0.1, 0.6 + i * 0.045, 0], [90, 0, i * 30]);
    return g;
  },

  // Il nastro della consapevolezza
  oncologia(c) {
    const { g, add } = pezzi();
    const punti = [[0.32, 0.02, 0.06], [0.14, 0.32, 0.02], [-0.06, 0.6, -0.03], [-0.16, 0.82, 0], [0, 0.96, 0.04], [0.16, 0.82, 0], [0.06, 0.6, 0.03], [-0.14, 0.32, -0.02], [-0.32, 0.02, -0.06]];
    const curva = new THREE.CatmullRomCurve3(punti.map((p) => V(...p)));
    const nastro = new THREE.Shape(); nastro.moveTo(-0.09, -0.012); nastro.lineTo(0.09, -0.012); nastro.lineTo(0.09, 0.012); nastro.lineTo(-0.09, 0.012);
    const geo = new THREE.ExtrudeGeometry(nastro, { steps: 90, extrudePath: curva, bevelEnabled: false });
    add(geo, m(c, { ruvido: 0.35, luce: 0.2, lato: THREE.DoubleSide }));
    add(cil(0.3, 0.32, 0.04, 32), m(BIANCO), [0, 0.0, 0]);
    return g;
  },

  // Acceleratore lineare: braccio a C sopra il lettino, diverso dall'anello della TAC
  radioterapia(c) {
    const { g, add } = pezzi();
    add(box(0.5, 0.82, 0.38, 0.06), m(BIANCO, { ruvido: 0.35 }), [0, 0.41, -0.35]);
    add(cil(0.2, 0.2, 0.05, 32), m(c, { luce: 0.5 }), [0, 0.5, -0.15], [90, 0, 0]);
    add(box(0.32, 0.22, 0.6, 0.06), m(BIANCO, { ruvido: 0.35 }), [0, 0.78, 0.05]);
    add(cil(0.12, 0.09, 0.14, 24), m('#5E6A69', { metallo: 0.5 }), [0, 0.62, 0.22]);
    add(cil(0.05, 0.05, 0.01, 16), m(c, { luce: 1.2 }), [0, 0.55, 0.22]);
    add(new THREE.ConeGeometry(0.15, 0.3, 24, 1, true), m(c, { opaco: 0.22, luce: 0.8, lato: THREE.DoubleSide }), [0, 0.39, 0.22]);
    add(box(0.22, 0.05, 0.85, 0.02), m(SCURO), [0, 0.26, 0.28]);
    add(box(0.2, 0.25, 0.25, 0.03), m('#DCE6E4'), [0, 0.12, 0.45]);
    return g;
  },

  // Sacca di sangue appesa, con la goccia nel gocciolatore e il tubo
  'medicina-trasfusionale'(c) {
    const { g, add } = pezzi();
    add(cil(0.018, 0.018, 1.0, 8), metallo(), [-0.35, 0.5, -0.1]);
    add(cil(0.15, 0.18, 0.03, 20), metallo(), [-0.35, 0.015, -0.1]);
    add(tubo([[-0.35, 0.98, -0.1], [-0.15, 0.98, -0.1], [-0.05, 0.94, -0.1]], 0.014, 12), metallo());
    add(box(0.38, 0.5, 0.1, 0.05), m('#F1F4F4', { opaco: 0.55, ruvido: 0.1 }), [-0.05, 0.62, -0.1]);
    add(box(0.33, 0.38, 0.08, 0.04), m('#B3121D', { ruvido: 0.25, luce: 0.15 }), [-0.05, 0.57, -0.1]);
    add(box(0.18, 0.12, 0.005), m(BIANCO), [-0.05, 0.65, -0.05]);
    add(box(0.08, 0.02, 0.006), m(c), [-0.05, 0.62, -0.046]);
    add(cil(0.035, 0.035, 0.12, 12), m('#F1F4F4', { opaco: 0.6 }), [-0.05, 0.28, -0.1]);
    add(sfera(0.022, 8, 6), m('#C8202B'), [-0.05, 0.26, -0.1], [0, 0, 0], [1, 1.4, 1]);
    add(tubo([[-0.05, 0.22, -0.1], [0.0, 0.08, 0.05], [0.2, 0.04, 0.2], [0.42, 0.06, 0.25]], 0.012, 24), m('#C8202B', { opaco: 0.85 }));
    add(tornio([[0, 0], [0.12, 0.0], [0.04, 0.24], [0, 0.26]]), m(c, { luce: 0.4 }), [0.35, 0.02, -0.22], [180, 0, 0], [1, 1, 1]);
    return g;
  },

  // Defibrillatore con il monitor, le due piastre e il fulmine
  'rianimazione-anestesia'(c) {
    const { g, add } = pezzi();
    add(box(0.75, 0.32, 0.5, 0.05), m(c, { ruvido: 0.45 }), [0, 0.16, -0.05]);
    add(box(0.3, 0.06, 0.05, 0.02), m(SCURO), [0, 0.36, -0.28]);
    monitor(add, { x: -0.12, y: 0.32, z: -0.1, w: 0.4, h: 0.3, ry: 0, colore: '#7FF0C0' });
    add(box(0.42, 0.32, 0.05, 0.02), m(SCURO), [-0.12, 0.48, -0.15]);
    const fulmine = estrudi([[0.02, 0.1], [-0.05, -0.01], [0.0, -0.01], [-0.03, -0.1], [0.06, 0.02], [0.01, 0.02]], 0.02, 0.005);
    add(fulmine, m('#F2C230', { luce: 0.8 }), [0.26, 0.3, 0.21]);
    [-1, 1].forEach((s) => {
      add(box(0.14, 0.06, 0.2, 0.025), m(SCURO), [s * 0.2 + 0.05, 0.37, 0.12], [0, s * 10, 0]);
      add(box(0.12, 0.02, 0.18, 0.01), metallo(), [s * 0.2 + 0.05, 0.335, 0.12], [0, s * 10, 0]);
      add(cil(0.025, 0.025, 0.14, 10), m(s < 0 ? '#E5484D' : '#F2F2F2'), [s * 0.2 + 0.05, 0.44, 0.12], [90, s * 10, 0]);
      add(tubo([[s * 0.2 + 0.05, 0.4, 0.02], [s * 0.3, 0.45, -0.15], [s * 0.25, 0.3, -0.3]], 0.012, 16), m(SCURO));
    });
    return g;
  },

  // Cervello nel casco stereotassico: la neurochirurgia, diversa dalla neurologia
  neurochirurgia(c) {
    const { g, add } = pezzi();
    add(emisfero(-1), m('#F2A7B4', { ruvido: 0.75 }), [-0.15, 0.42, 0], [0, 0, 0], 0.9);
    add(emisfero(1), m('#EE9AAA', { ruvido: 0.75 }), [0.15, 0.42, 0], [0, 0, 0], 0.9);
    const telaio = m(c, { metallo: 0.5, ruvido: 0.3 });
    add(toro(0.46, 0.03, Math.PI * 2, 48), telaio, [0, 0.36, 0], [90, 0, 0]);
    add(toro(0.46, 0.022, Math.PI, 48), telaio, [0, 0.36, 0], [0, 0, 0]);
    add(toro(0.46, 0.022, Math.PI, 48), telaio, [0, 0.36, 0], [0, 90, 0]);
    [0, 90, 180, 270].forEach((a) => add(cil(0.02, 0.02, 0.16, 8), metallo(), [Math.cos(a * G) * 0.4, 0.36, Math.sin(a * G) * 0.4], [0, 0, 90 - 0], [1, 1, 1]));
    add(cil(0.012, 0.004, 0.3, 8), m(ACCIAIO, { metallo: 0.9, ruvido: 0.2 }), [0.0, 0.9, 0], [0, 0, 0]);
    add(cil(0.04, 0.04, 0.12, 12), m(SCURO), [0, 1.08, 0]);
    return g;
  },

  // Il contenitore per il trasporto degli organi, con la maniglia e il cuore sopra
  trapianti(c) {
    const { g, add } = pezzi();
    add(box(0.78, 0.48, 0.52, 0.06), m(BIANCO, { ruvido: 0.4 }), [0, 0.24, 0]);
    add(box(0.82, 0.1, 0.56, 0.05), m(c, { ruvido: 0.4 }), [0, 0.52, 0]);
    add(tubo([[-0.18, 0.56, 0], [-0.16, 0.7, 0], [0.16, 0.7, 0], [0.18, 0.56, 0]], 0.025, 20), m(SCURO));
    const rosso = m('#E5484D', { luce: 0.4 });
    add(box(0.2, 0.07, 0.02, 0.01), rosso, [0, 0.26, 0.265]);
    add(box(0.07, 0.2, 0.02, 0.01), rosso, [0, 0.26, 0.265]);
    add(box(0.5, 0.05, 0.02, 0.01), m(c), [0, 0.08, 0.265]);
    [-0.32, 0.32].forEach((x) => add(box(0.06, 0.08, 0.04, 0.01), m(SCURO), [x, 0.48, 0.27]));
    const cuore = forma((s) => { s.moveTo(0, -0.12); s.bezierCurveTo(-0.16, 0.0, -0.14, 0.15, 0, 0.08); s.bezierCurveTo(0.14, 0.15, 0.16, 0.0, 0, -0.12); }, 0.06, 0.03);
    add(cuore, m('#D9434F', { luce: 0.2 }), [0.25, 0.7, 0.1], [0, -20, 0]);
    return g;
  },

  // Manichino per la rianimazione: busto, testa e le mani dello studente
  'centro-simulazione'(c) {
    const { g, add } = pezzi();
    add(box(0.95, 0.06, 0.6, 0.03), m(c, { ruvido: 0.7 }), [0, 0.03, 0]);
    const pelle = m('#E8C7A6', { ruvido: 0.6 });
    add(box(0.5, 0.16, 0.34, 0.08), pelle, [0.1, 0.14, 0]);
    add(sfera(0.13, 20, 14), pelle, [-0.28, 0.17, 0], [0, 0, 0], [1.1, 0.95, 1]);
    add(cil(0.06, 0.06, 0.1, 12), pelle, [-0.16, 0.13, 0], [0, 0, 90]);
    [-1, 1].forEach((s) => add(cil(0.05, 0.05, 0.12, 10), pelle, [0.05, 0.14, s * 0.2], [90, 0, 0]));
    add(box(0.06, 0.02, 0.1, 0.01), m('#D58C8C'), [0.05, 0.225, 0]);
    add(box(0.12, 0.05, 0.08, 0.02), m('#F0F0F0'), [-0.34, 0.27, 0.0]);
    const mani = m('#C6865A', { ruvido: 0.6 });
    add(box(0.14, 0.05, 0.11, 0.025), mani, [0.07, 0.3, 0], [0, 15, 0]);
    add(box(0.14, 0.05, 0.11, 0.025), mani, [0.07, 0.35, 0], [0, -15, 0]);
    add(tubo([[0.07, 0.37, 0], [0.2, 0.55, -0.05], [0.35, 0.7, -0.08]], 0.04, 16), m('#4C6DF0', { ruvido: 0.7 }));
    add(tubo([[0.07, 0.32, 0.05], [0.22, 0.5, 0.12], [0.38, 0.66, 0.12]], 0.04, 16), m('#4C6DF0', { ruvido: 0.7 }));
    monitor(add, { x: 0.38, y: 0.06, z: -0.22, w: 0.22, h: 0.16, ry: -20, colore: '#7FF0C0' });
    return g;
  },

  // Lavagna con lo schema, cattedra e tocco
  'aule-universitarie'(c) {
    const { g, add } = pezzi();
    const t = tavola('lavagna', 0.82, 0.5, (x, W, H) => {
      x.fillStyle = '#1F3B33'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#EAF2EC'; x.fillStyle = '#EAF2EC'; x.lineWidth = 3;
      x.beginPath(); x.arc(W * 0.27, H * 0.5, H * 0.22, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(W * 0.27, H * 0.28); x.lineTo(W * 0.27, H * 0.72); x.moveTo(W * 0.27 - H * 0.22, H * 0.5); x.lineTo(W * 0.27 + H * 0.22, H * 0.5); x.stroke();
      x.font = `bold ${H * 0.13}px sans-serif`;
      x.fillText('PA = 120/80', W * 0.52, H * 0.35); x.fillText('FC = 72', W * 0.52, H * 0.55); x.fillText('SpO₂ 98%', W * 0.52, H * 0.75);
    });
    add(box(0.9, 0.58, 0.05, 0.02), m('#8A5A3C', { ruvido: 0.8 }), [0, 0.7, -0.3]);
    const lav = add(t.geo, t.mat, [0, 0.7, -0.3]); lav.translateZ(0.027);
    [-0.38, 0.38].forEach((x) => add(cil(0.02, 0.02, 0.45, 8), m('#6B4430'), [x, 0.22, -0.3]));
    add(box(0.5, 0.32, 0.26, 0.03), m(c, { ruvido: 0.6 }), [0.15, 0.16, 0.2]);
    add(box(0.52, 0.03, 0.28, 0.01), m('#8A5A3C'), [0.15, 0.33, 0.2]);
    add(box(0.26, 0.03, 0.26, 0.005), m(SCURO), [-0.25, 0.43, 0.25], [0, 30, 0]);
    add(cil(0.1, 0.12, 0.08, 20), m(SCURO), [-0.25, 0.38, 0.25]);
    add(cil(0.008, 0.008, 0.14, 6), m('#F2B33D'), [-0.15, 0.37, 0.33], [20, 0, 10]);
    add(sfera(0.02, 8, 6), m('#F2B33D'), [-0.14, 0.3, 0.35]);
    return g;
  },
};

// Emisfero con le circonvoluzioni: una sfera deformata da onde, per il cervello
const emisferi = new Map();
function emisfero(lato) {
  if (!emisferi.has(lato)) {
    const geo = new THREE.SphereGeometry(0.22, 40, 30);
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = v.clone().normalize();
      const pieghe = 0.022 * Math.sin(n.x * 9 + n.y * 13) * Math.sin(n.z * 11 - n.y * 7) + 0.012 * Math.sin(n.y * 23 + n.z * 17);
      v.copy(n.multiplyScalar(0.22 + pieghe));
      v.x *= 0.85; v.y *= 0.95; v.z *= 1.45;
      if (v.x * -lato > 0.05) v.x = -lato * (0.05 + (v.x * -lato - 0.05) * 0.25); // lato interno piatto
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    emisferi.set(lato, geo);
  }
  return emisferi.get(lato);
}

// L'oggetto del reparto, già fuso, oppure null se non ne ha uno (reparti.js usa allora le forme di segni.js).
const cache = new Map();
export function oggettoReparto(id, colore) {
  const fai = OGGETTI[id];
  if (!fai) return null;
  if (!cache.has(id)) cache.set(id, compatta(fai(colore)));
  return cache.get(id).clone();
}
export const repartiConOggetto = () => Object.keys(OGGETTI);
