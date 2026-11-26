// I reparti in 3D: ognuno ha un padiglione nel suo colore e un segno che lo fa riconoscere (la TAC per
// radiologia, il cuore per cardiologia, la lampada per la sala operatoria…), così nell'ospedale si vede
// subito che cosa si è costruito. Solo forme semplici, costruite in codice.
import * as THREE from 'three';
import { REPARTI } from '@core/ospedale.js';
import { SEGNI } from './segni.js';
import { PITTOGRAMMI, inchiostro } from '../componenti/pittogrammi.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { zoccolo, targa } from './dettagli.js';
import { oggettoReparto } from './oggetti.js';

const mat = (colore, extra = {}) => new THREE.MeshStandardMaterial({ color: colore, roughness: 0.55, ...extra });
const ombre = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const chiaro = (hex, quanto) => new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), quanto);

function cuore(colore) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.45);
  s.bezierCurveTo(-0.9, 0.1, -0.45, 0.75, 0, 0.35);
  s.bezierCurveTo(0.45, 0.75, 0.9, 0.1, 0, -0.45);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  g.center();
  return ombre(new THREE.Mesh(g, mat(colore, { emissive: colore, emissiveIntensity: 0.25 })));
}

// Segno descritto come dati (segni.js): forme semplici, colori per ruolo; rimpicciolito se esce dall'ingombro.
const GRADI = Math.PI / 180;
function daDati(forme, colore) {
  const g = new THREE.Group();
  const tinta = { C: colore, T: chiaro(colore, 0.55), S: new THREE.Color(colore).lerp(new THREE.Color('#0B2223'), 0.45) };
  for (const [forma, m, pos, rot, c, luminosa] of forme) {
    const geo = forma === 'toro' ? new THREE.TorusGeometry(m.r, m.s, 12, 36)
      : forma === 'cilindro' ? new THREE.CylinderGeometry(m.rt, m.rb, m.h, 20)
      : forma === 'sfera' ? new THREE.SphereGeometry(m.r, 20, 14)
      : forma === 'cono' ? new THREE.ConeGeometry(m.r, m.h, 20)
      : forma === 'icosaedro' ? new THREE.IcosahedronGeometry(m.r, 0)
      : new THREE.BoxGeometry(m.l, m.a, m.p);
    const col = tinta[c] ?? c;
    const mesh = ombre(new THREE.Mesh(geo, mat(col, luminosa ? { emissive: col, emissiveIntensity: 0.35 } : {})));
    mesh.position.set(...pos);
    mesh.rotation.set(rot[0] * GRADI, rot[1] * GRADI, rot[2] * GRADI);
    g.add(mesh);
  }
  return adatta(g);
}

// Dentro l'ingombro 1,2 × 1,0 × 1,2 (x, y, z), appoggiato sul tetto e centrato.
function adatta(g, alto = 1.0) {
  const box = new THREE.Box3().setFromObject(g);
  const dim = box.getSize(new THREE.Vector3());
  const scala = Math.min(1.25, 1.2 / dim.x, alto / dim.y, 1.2 / dim.z);
  g.scale.setScalar(scala);
  const dopo = new THREE.Box3().setFromObject(g);
  g.position.y -= dopo.min.y;
  g.position.x -= (dopo.min.x + dopo.max.x) / 2;
  g.position.z -= (dopo.min.z + dopo.max.z) / 2;
  const out = new THREE.Group();
  out.add(g);
  return out;
}

// Il segno sul tetto (o davanti) di ogni reparto, appoggiato a y = 0.
function segno(id, colore) {
  const oggetto = oggettoReparto(id, colore); // oggetto dettagliato (oggetti.js)
  if (oggetto) return adatta(oggetto, 1.05);
  if (SEGNI[id]) return daDati(SEGNI[id], colore);
  const g = new THREE.Group();
  switch (id) {
    case 'laboratorio': {
      [-0.35, 0, 0.35].forEach((x, i) => {
        const vetro = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.55 + i * 0.08, 16), mat('#EAF4FF', { transparent: true, opacity: 0.8, roughness: 0.1 })));
        vetro.position.set(x, (0.55 + i * 0.08) / 2, 0);
        const liquido = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.25, 16), mat(colore, { emissive: colore, emissiveIntensity: 0.4 }));
        liquido.position.set(x, 0.14, 0);
        g.add(vetro, liquido);
      });
      break;
    }
    case 'radiologia': {
      const anello = ombre(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.16, 12, 32), mat('#F4FBF8')));
      anello.position.y = 0.62;
      const lettino = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 1.1), mat(colore)));
      lettino.position.y = 0.42;
      g.add(anello, lettino);
      break;
    }
    case 'odontoiatria': {
      const corona = ombre(new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), mat('#FFFFFF', { roughness: 0.25 })));
      corona.scale.set(1.1, 0.8, 1);
      corona.position.y = 0.62;
      [-0.18, 0.18].forEach((x) => {
        const radice = ombre(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 12), mat('#FFFFFF', { roughness: 0.25 })));
        radice.rotation.x = Math.PI;
        radice.position.set(x, 0.25, 0);
        g.add(radice);
      });
      g.add(corona);
      break;
    }
    case 'biblioteca': {
      ['#8A5A3C', '#C9A27A', '#6B8F71', '#B9694A'].forEach((c, i) => {
        const libro = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.9 - i * 0.08, 0.14, 0.6 - i * 0.04), mat(c)));
        libro.position.y = 0.07 + i * 0.14;
        libro.rotation.y = (i % 2 ? 0.18 : -0.12);
        g.add(libro);
      });
      break;
    }
    case 'sala-operatoria': {
      const braccio = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), mat('#AEBFBC', { metalness: 0.5 })));
      braccio.position.y = 0.3;
      const lampada = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.36, 0.14, 24), mat('#DCE6E4', { metalness: 0.4 })));
      lampada.position.y = 0.66;
      const luce = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), mat('#F4FBF8', { emissive: '#F4FBF8', emissiveIntensity: 1.2 }));
      luce.rotation.x = Math.PI / 2;
      luce.position.y = 0.58;
      g.add(braccio, lampada, luce);
      break;
    }
    case 'pediatria': {
      ['#E5484D', '#4C8DF6', '#F2B33D', '#36D995'].forEach((c, i) => {
        const palla = ombre(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), mat(c, { roughness: 0.35 })));
        palla.position.set(-0.45 + i * 0.3, 0.17 + (i % 2) * 0.12, (i % 2 ? 0.12 : -0.1));
        g.add(palla);
      });
      break;
    }
    case 'pronto-soccorso': {
      const croce = new THREE.Group();
      const rosso = mat('#E5484D', { emissive: '#E5484D', emissiveIntensity: 0.7 });
      croce.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.12), rosso), new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.12), rosso));
      croce.position.y = 0.45;
      const ambulanza = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.28), mat('#F7F8F5')));
      ambulanza.position.set(0.75, -0.62, 0.95);
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.3), mat('#E5484D'));
      fascia.position.set(0.75, -0.6, 0.95);
      g.add(croce, ambulanza, fascia);
      break;
    }
    case 'cardiologia': {
      const c = cuore(colore);
      c.position.y = 0.55;
      g.add(c);
      break;
    }
    case 'terapia-intensiva': {
      const antenna = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), mat('#AEBFBC', { metalness: 0.5 })));
      antenna.position.y = 0.4;
      const faro = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat(colore, { emissive: colore, emissiveIntensity: 1.1 }));
      faro.position.y = 0.86;
      g.add(antenna, faro);
      break;
    }
    default: {
      const insegna = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.08), mat(colore, { emissive: colore, emissiveIntensity: 0.6 }));
      insegna.position.y = 0.2;
      g.add(insegna);
    }
  }
  return g;
}

// Badge sopra il padiglione: il pittogramma del reparto in un cerchio del suo colore, sempre rivolto a chi guarda
// (lo stesso segno dell'elenco del negozio). Una texture per reparto, riusata.
const badge = new Map();
export function badgeReparto(id) {
  const r = REPARTI.find((x) => x.id === id);
  if (!r || !PITTOGRAMMI[id]) return null;
  if (!badge.has(id)) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = r.colore;
    g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#F4FBF8'; g.stroke();
    g.save(); g.translate(28, 28); g.scale(3, 3);
    g.strokeStyle = inchiostro(r.colore); g.lineWidth = 1.9; g.lineCap = 'round'; g.lineJoin = 'round';
    g.stroke(new Path2D(PITTOGRAMMI[id]));
    g.restore();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    badge.set(id, new THREE.SpriteMaterial({ map: t, depthWrite: false }));
  }
  const s = new THREE.Sprite(badge.get(id));
  s.scale.set(0.8, 0.8, 1);
  return s;
}

// Padiglione del reparto: facciata nel suo colore (chiaro), tetto e fascia luminosa nel suo colore, segno sopra.
// Larghezza 1.8, profondità 1.5, appoggiato a y = 0. Non prende la facciata dell'ospedale: si distingue.
export function modelloReparto(id) {
  const r = REPARTI.find((x) => x.id === id);
  const colore = r?.colore ?? '#2BA392';
  const g = new THREE.Group();
  const h = 1.1;
  const corpo = ombre(new THREE.Mesh(new RoundedBoxGeometry(1.8, h, 1.5, 2, 0.05), mat(chiaro(colore, 0.55), { roughness: 0.7 })));
  corpo.position.y = h / 2;
  const tetto = ombre(new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 1.62), mat(colore)));
  tetto.position.y = h + 0.07;
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.1, 1.52), mat(colore, { emissive: colore, emissiveIntensity: 0.55 }));
  fascia.position.y = h * 0.42;
  const porta = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.04), mat('#173B3A'));
  porta.position.set(0, 0.28, 0.76);
  // pensilina sulla porta e targa con il nome del reparto, nel suo colore
  const tettoia = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.32), mat(colore)));
  tettoia.position.set(0, 0.62, 0.9);
  const nome = targa(r?.nome ?? id, { fondo: colore, inchiostro: inchiostro(colore), larghezza: 1.5, altezza: 0.2 });
  nome.position.set(0, 0.86, 0.77);
  const s = segno(id, colore);
  s.position.y = h + 0.14;
  g.add(zoccolo(1.8, 1.5), corpo, tetto, fascia, porta, tettoia, nome, s);
  const b = badgeReparto(id);
  if (b) { b.position.set(0, h + 1.65, 0); g.add(b); }
  return g;
}

// Giardino: alberi di forme e altezze diverse attorno al telo, aiuole fiorite e una fontana davanti.
export function modelloGiardino({ raggio = 8.6, anteprima = false, senzaPiante = false } = {}) {
  const g = new THREE.Group();
  const foglie = ['#4FB477', '#3E9E63', '#6CC48F', '#2F8A56'].map((c) => mat(c, { roughness: 0.8 }));
  const tronco = mat('#7A5A3C', { roughness: 0.9 });
  const albero = (i, scala) => {
    const a = new THREE.Group();
    const t = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.55, 6), tronco));
    t.position.y = 0.27;
    a.add(t);
    if (i % 3 === 0) { // conifera
      [0, 1, 2].forEach((k) => { const c = ombre(new THREE.Mesh(new THREE.ConeGeometry(0.5 - k * 0.12, 0.6, 8), foglie[(i + k) % 4])); c.position.y = 0.7 + k * 0.32; a.add(c); });
    } else { // chioma tonda
      [[0, 0.95, 0, 0.5], [0.25, 0.8, 0.1, 0.35], [-0.22, 0.85, -0.12, 0.33]].forEach(([x, y, z, r], k) => {
        const c = ombre(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), foglie[(i + k) % 4])); c.position.set(x, y, z); a.add(c);
      });
    }
    a.scale.setScalar(scala);
    return a;
  };
  const n = senzaPiante ? 0 : anteprima ? 5 : 12; // senzaPiante: alberi e fiori arrivano dai modelli (ambiente.js)
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + 0.2;
    const r = anteprima ? 1.35 : raggio + (i % 2) * 0.8;
    const a = albero(i, anteprima ? 0.75 : 0.85 + ((i * 37) % 5) * 0.08);
    a.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    g.add(a);
  }
  // aiuole fiorite
  const fiori = ['#F25F8C', '#F2B33D', '#FFFFFF', '#9B6CF0'];
  const aiuole = anteprima ? [[-0.6, 0.55]] : [[-1.3, 5.0], [1.3, 5.0], [0, 7.5]];
  aiuole.forEach(([x, z], k) => {
    const terra = ombre(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.6), mat('#6B4A33', { roughness: 1 })));
    terra.position.set(x, 0.06, z);
    g.add(terra);
    for (let f = 0; f < (senzaPiante ? 0 : 7); f++) {
      const fiore = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(fiori[(f + k) % 4], { roughness: 0.5 }));
      fiore.position.set(x - 0.55 + f * 0.18, 0.18, z + ((f % 2) - 0.5) * 0.25);
      g.add(fiore);
    }
  });
  // fontana: vasca cava, acqua appena sotto il bordo con le increspature che si muovono, getto che ricade in una coppa
  const fontana = modelloFontana();
  fontana.position.set(anteprima ? 0.45 : 0, 0, anteprima ? -0.2 : 6.1);
  g.add(fontana);
  return g;
}

// Acqua: una texture di increspature concentriche, condivisa da tutte le fontane e mossa da animaAcqua().
let acqua = null;
function texturaAcqua() {
  if (acqua) return acqua;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const fondo = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  fondo.addColorStop(0, '#9FE7EE'); fondo.addColorStop(0.55, '#4FB9C8'); fondo.addColorStop(1, '#2E8FA3');
  g.fillStyle = fondo; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let r = 14; r < 128; r += 15) { g.lineWidth = 2.5 - r / 90; g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < 26; i++) { // riflessi
    const a = (i * 137.5 * Math.PI) / 180, r = 20 + ((i * 53) % 100);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 5, 1.6, a, 0, Math.PI * 2); g.fill();
  }
  acqua = new THREE.CanvasTexture(c);
  acqua.colorSpace = THREE.SRGBColorSpace;
  acqua.center.set(0.5, 0.5);
  return acqua;
}
// Chiamata a ogni fotogramma dalla scena: le increspature girano piano (ferme con "riduci movimento").
export function animaAcqua(secondi) {
  if (!acqua) return;
  acqua.rotation = secondi * 0.12;
  const k = 1 + Math.sin(secondi * 1.6) * 0.025;
  acqua.repeat.set(k, k);
}

export function modelloFontana() {
  const g = new THREE.Group();
  const pietra = mat('#DCE6E4', { roughness: 0.6 });
  const superficie = mat('#FFFFFF', { map: texturaAcqua(), roughness: 0.12, metalness: 0.1, emissive: '#1C6E78', emissiveIntensity: 0.25, transparent: true, opacity: 0.92 });
  // vasca: profilo girato (bordo con spessore, interno più basso), niente superfici sovrapposte
  const vasca = ombre(new THREE.Mesh(new THREE.LatheGeometry([[0, 0.02], [0.62, 0.02], [0.62, 0.06], [0.66, 0.06], [0.74, 0.04], [0.76, 0.24], [0.68, 0.27], [0.64, 0.25], [0.64, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 40), pietra));
  const acquaGiu = new THREE.Mesh(new THREE.CircleGeometry(0.635, 40), superficie);
  acquaGiu.rotation.x = -Math.PI / 2; acquaGiu.position.y = 0.2; acquaGiu.receiveShadow = false;
  // colonna, coppa alta con la sua acqua, getto
  const colonna = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 14), pietra));
  colonna.position.y = 0.45;
  const coppa = ombre(new THREE.Mesh(new THREE.LatheGeometry([[0.05, 0], [0.26, 0.06], [0.3, 0.12], [0.27, 0.13], [0.22, 0.09], [0.05, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)), 32), pietra));
  coppa.position.y = 0.68;
  const acquaSu = new THREE.Mesh(new THREE.CircleGeometry(0.225, 32), superficie);
  acquaSu.rotation.x = -Math.PI / 2; acquaSu.position.y = 0.795;
  const getto = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.035, 0.28, 10), mat('#D8F7FA', { transparent: true, opacity: 0.75, emissive: '#7FD6E0', emissiveIntensity: 0.5, roughness: 0.1 }));
  getto.position.y = 0.93;
  // velo d'acqua che ricade dalla coppa nella vasca
  const velo = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.6, 32, 1, true), mat('#BFEFF4', { transparent: true, opacity: 0.28, side: THREE.DoubleSide, roughness: 0.1, depthWrite: false }));
  velo.position.y = 0.5;
  g.add(vasca, acquaGiu, colonna, coppa, acquaSu, getto, velo);
  return g;
}

// Eliporto: piattaforma scura con la H bianca, il cerchio giallo e le luci ai bordi.
export function modelloEliporto() {
  const g = new THREE.Group();
  const piatto = ombre(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, 0.12, 32), mat('#2E3B3A', { roughness: 0.85 })));
  piatto.position.y = 0.06;
  const cerchio = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 6, 48), mat('#F0B94A', { emissive: '#8A5A00', emissiveIntensity: 0.5 }));
  cerchio.rotation.x = Math.PI / 2;
  cerchio.position.y = 0.13;
  const bianco = mat('#F7F8F5', { emissive: '#F7F8F5', emissiveIntensity: 0.25 });
  const acca = new THREE.Group();
  const gamba = new THREE.BoxGeometry(0.14, 0.03, 0.9);
  const l = new THREE.Mesh(gamba, bianco); l.position.x = -0.28;
  const r = new THREE.Mesh(gamba, bianco); r.position.x = 0.28;
  const ponte = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.14), bianco);
  acca.add(l, r, ponte);
  acca.position.y = 0.135;
  g.add(piatto, cerchio, acca);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const luce = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#7FF0C0', { emissive: '#36D995', emissiveIntensity: 1.2 }));
    luce.position.set(Math.cos(a) * 1.18, 0.14, Math.sin(a) * 1.18);
    g.add(luce);
  }
  return g;
}

// Il modello giusto per il negozio: reparti, giardino ed eliporto.
export function modelloPerAnteprima(id) {
  if (id === 'giardino') return modelloGiardino({ anteprima: true });
  if (id === 'eliporto') { const e = modelloEliporto(); e.position.y = 0.05; return e; }
  return modelloReparto(id);
}
