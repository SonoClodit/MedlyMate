// Dettagli degli edifici, costruiti in codice e condivisi: zoccolo, parapetto, impianti sul tetto, pensilina
// d'ingresso, targhe con il nome, vialetti e lampioni. Geometrie e materiali comuni sono creati una volta sola.
import * as THREE from 'three';

const M = {
  zoccolo: new THREE.MeshStandardMaterial({ color: '#5E716E', roughness: 0.85 }),
  parapetto: new THREE.MeshStandardMaterial({ color: '#C9D8D5', roughness: 0.6 }),
  impianto: new THREE.MeshStandardMaterial({ color: '#AEBFBC', roughness: 0.45, metalness: 0.35 }),
  griglia: new THREE.MeshStandardMaterial({ color: '#7E918E', roughness: 0.6, metalness: 0.3 }),
  vetro: new THREE.MeshStandardMaterial({ color: '#9ED7D0', roughness: 0.08, metalness: 0.4, emissive: '#2B6F68', emissiveIntensity: 0.25 }),
  colonna: new THREE.MeshStandardMaterial({ color: '#E8F0EE', roughness: 0.5 }),
  vialetto: new THREE.MeshStandardMaterial({ color: '#2C5B57', roughness: 0.95 }),
  palo: new THREE.MeshStandardMaterial({ color: '#3A4A48', roughness: 0.5, metalness: 0.5 }),
  luce: new THREE.MeshStandardMaterial({ color: '#FFF4D6', emissive: '#FFE7A8', emissiveIntensity: 1.1 }),
};
const ombre = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const box = (l, a, p, mat) => ombre(new THREE.Mesh(new THREE.BoxGeometry(l, a, p), mat));

// Zoccolo scuro alla base, poco più largo dell'edificio.
export function zoccolo(w, d) {
  const z = box(w + 0.12, 0.16, d + 0.12, M.zoccolo);
  z.position.y = 0.08;
  return z;
}

// Parapetto sul bordo del tetto (quattro lastre sottili).
export function parapetto(w, d, y) {
  const g = new THREE.Group();
  const s = 0.06, h = 0.16;
  [[w + s, h, s, 0, d / 2], [w + s, h, s, 0, -d / 2], [s, h, d, w / 2, 0], [s, h, d, -w / 2, 0]].forEach(([l, a, p, x, z]) => {
    const b = box(l, a, p, M.parapetto); b.position.set(x, y + h / 2, z); g.add(b);
  });
  return g;
}

// Impianti sul tetto: condizionatori con griglia, prese d'aria, a volte un'antenna. `seme` li varia tra edifici.
export function impianti(w, d, y, seme = 1, { davantiLibero = false } = {}) { // davantiLibero: posto per l'insegna
  const g = new THREE.Group();
  const r = (n) => { const x = Math.sin(seme * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  const quanti = Math.max(1, Math.min(3, Math.round(w * d / 4)));
  for (let i = 0; i < quanti; i++) {
    const u = box(0.5, 0.26, 0.38, M.impianto);
    const x = (r(i) - 0.5) * (w - 0.8), z = davantiLibero ? -d / 2 + 0.35 + r(i + 7) * (d - 1.2) : (r(i + 7) - 0.5) * (d - 0.7);
    u.position.set(x, y + 0.13, z);
    const gr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 14), M.griglia);
    gr.position.set(x, y + 0.27, z);
    g.add(u, gr);
  }
  const presa = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), M.griglia));
  presa.position.set(w / 2 - 0.3, y + 0.15, -d / 2 + 0.3);
  g.add(presa);
  if (r(3) > 0.55) {
    const a = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), M.griglia));
    a.position.set(-w / 2 + 0.35, y + 0.4, davantiLibero ? -d / 2 + 0.35 : d / 2 - 0.35);
    g.add(a);
  }
  return g;
}

// Targa con testo, disegnata su una texture (nome dell'ospedale o del reparto).
const targhe = new Map();
export function targa(testo, { fondo = '#0E2A2B', inchiostro = '#F4FBF8', larghezza = 1.5, altezza = 0.24 } = {}) {
  const k = `${testo}|${fondo}|${inchiostro}`;
  if (!targhe.has(k)) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round(512 * (altezza / larghezza));
    const g = c.getContext('2d');
    g.fillStyle = fondo; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = inchiostro; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = c.height * 0.62;
    do { g.font = `700 ${size}px Manrope, system-ui, sans-serif`; size -= 2; } while (g.measureText(testo).width > c.width * 0.9 && size > 10);
    g.fillText(testo, c.width / 2, c.height / 2 + 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    targhe.set(k, new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }));
  }
  const m = new THREE.Mesh(new THREE.BoxGeometry(larghezza, altezza, 0.05), targhe.get(k));
  return m;
}

// Insegna sul tetto con il nome dell'ospedale: si adatta al nome (larghezza dal testo, due righe se è lungo,
// lettere più piccole solo se serve), sollevata su pali così i reparti davanti non la coprono, leggibile dai
// due lati. Ritorna un gruppo appoggiato a y = 0, centrato in x, con la faccia principale verso +z.
const PX = 200; // pixel della texture per unità della scena
export function dimensioniInsegna(nome, { max = 6.2, lettere = 0.52, minime = 0.34 } = {}) {
  const c = document.createElement('canvas').getContext('2d');
  const misura = (t, h) => { c.font = `800 ${h * PX}px "Bricolage Grotesque", Manrope, system-ui, sans-serif`; return c.measureText(t).width / PX; };
  const testo = String(nome ?? '').trim() || 'Il mio ospedale';
  let righe = [testo];
  const margine = 0.5;
  if (misura(testo, lettere) + margine > max && testo.includes(' ')) {
    // due righe: lo spazio più vicino a metà
    const spazi = [...testo.matchAll(/ /g)].map((m) => m.index);
    const meta = spazi.reduce((a, b) => (Math.abs(b - testo.length / 2) < Math.abs(a - testo.length / 2) ? b : a));
    righe = [testo.slice(0, meta), testo.slice(meta + 1)];
  }
  let h = lettere;
  const piuLarga = () => Math.max(...righe.map((r) => misura(r, h)));
  while (piuLarga() + margine > max && h > minime) h -= 0.02;
  const larghezza = Math.min(max, piuLarga() + margine);
  const altezza = righe.length * h * 1.25 + 0.22;
  return { righe, lettere: h, larghezza, altezza };
}

export function insegna(nome) {
  const d = dimensioniInsegna(nome);
  const c = document.createElement('canvas');
  c.width = Math.min(2048, Math.ceil(d.larghezza * PX));
  c.height = Math.ceil(d.altezza * PX);
  const g = c.getContext('2d');
  const k = c.width / (d.larghezza * PX);
  g.fillStyle = '#0E2A2B'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#36D995'; g.fillRect(0, c.height - 0.06 * PX * k, c.width, 0.06 * PX * k);
  g.fillStyle = '#F4FBF8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${d.lettere * PX * k}px "Bricolage Grotesque", Manrope, system-ui, sans-serif`;
  const passo = d.lettere * 1.25 * PX * k;
  const inizio = (c.height - 0.06 * PX * k) / 2 - (passo * (d.righe.length - 1)) / 2;
  d.righe.forEach((r, i) => g.fillText(r, c.width / 2, inizio + i * passo));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const faccia = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55 });
  faccia.userData.usaEGetta = true; // fatta per questo nome: si butta quando l'insegna cambia
  const gruppo = new THREE.Group();
  const pali = 0.38;
  const telaio = ombre(new THREE.Mesh(new THREE.BoxGeometry(d.larghezza + 0.1, d.altezza + 0.1, 0.1), M.colonna));
  telaio.position.y = pali + d.altezza / 2;
  const davanti = new THREE.Mesh(new THREE.PlaneGeometry(d.larghezza, d.altezza), faccia);
  davanti.position.set(0, pali + d.altezza / 2, 0.052);
  const dietro = davanti.clone();
  dietro.rotation.y = Math.PI;
  dietro.position.z = -0.052;
  gruppo.add(telaio, davanti, dietro);
  const n = Math.max(2, Math.ceil(d.larghezza / 2.2) + 1);
  for (let i = 0; i < n; i++) {
    const palo = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, pali, 8), M.colonna));
    palo.position.set(-d.larghezza / 2 + 0.25 + (i * (d.larghezza - 0.5)) / (n - 1), pali / 2, 0);
    gruppo.add(palo);
  }
  gruppo.userData = { ...d, pali };
  return gruppo;
}

// Pensilina d'ingresso: lastra, due colonne, porta a vetri. Davanti alla facciata (+z), larga `w`.
export function pensilina(w, { profondita = 0.7, altezza = 0.75 } = {}) {
  const g = new THREE.Group();
  const lastra = box(w, 0.08, profondita, M.colonna);
  lastra.position.set(0, altezza, profondita / 2);
  g.add(lastra);
  [-1, 1].forEach((s) => {
    const c = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, altezza, 10), M.colonna));
    c.position.set(s * (w / 2 - 0.08), altezza / 2, profondita - 0.08);
    g.add(c);
  });
  const porta = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, altezza - 0.08, 0.04), M.vetro);
  porta.position.set(0, (altezza - 0.08) / 2, 0.02);
  g.add(porta);
  return g;
}

// Vialetti ad anello sul telo e lampioni lungo il percorso.
export function vialetti(raggi) {
  const g = new THREE.Group();
  for (const r of raggi) {
    const anello = new THREE.Mesh(new THREE.RingGeometry(r - 0.22, r + 0.22, 96), M.vialetto);
    anello.rotation.x = -Math.PI / 2;
    anello.position.y = 0.012;
    anello.receiveShadow = true;
    g.add(anello);
    const quanti = Math.round(r * 0.9);
    for (let i = 0; i < quanti; i++) {
      const a = (i / quanti) * Math.PI * 2 + 0.18;
      const l = lampione();
      l.position.set(Math.sin(a) * (r + 0.32), 0, Math.cos(a) * (r + 0.32));
      g.add(l);
    }
  }
  return g;
}

export function lampione() {
  const g = new THREE.Group();
  const p = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.85, 8), M.palo));
  p.position.y = 0.42;
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), M.luce);
  l.position.y = 0.88;
  g.add(p, l);
  return g;
}
