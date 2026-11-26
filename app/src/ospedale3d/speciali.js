// Reparti speciali in 3D (si costruiscono studiando con gli amici): padiglioni con il tetto d'oro e un oggetto
// riconoscibile. Aula studio: un tavolo lungo con le sedie e le lampade; caffetteria: un chiosco con la tenda a
// strisce e i tavolini; sala congressi: un anfiteatro a gradoni sotto una cupola di vetro.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SPECIALI } from '@core/ospedale.js';
import { zoccolo, targa } from './dettagli.js';

const ORO = '#F0B94A';
const mat = (colore, extra = {}) => new THREE.MeshStandardMaterial({ color: colore, roughness: 0.55, ...extra });
const ombre = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const pezzo = (geo, m, x = 0, y = 0, z = 0) => { const o = ombre(new THREE.Mesh(geo, m)); o.position.set(x, y, z); return o; };

function aulaStudio(colore) {
  const g = new THREE.Group();
  const legno = mat('#C9A27A', { roughness: 0.8 });
  g.add(pezzo(new THREE.BoxGeometry(1.2, 0.06, 0.5), legno, 0, 0.42, 0));
  for (const x of [-0.52, 0.52]) for (const z of [-0.18, 0.18]) g.add(pezzo(new THREE.CylinderGeometry(0.025, 0.025, 0.4), legno, x, 0.2, z));
  const sedia = mat(colore);
  for (const x of [-0.4, 0, 0.4]) for (const z of [-0.42, 0.42]) {
    g.add(pezzo(new THREE.BoxGeometry(0.22, 0.04, 0.2), sedia, x, 0.26, z));
    g.add(pezzo(new THREE.BoxGeometry(0.22, 0.24, 0.03), sedia, x, 0.38, z + Math.sign(z) * 0.1));
  }
  // libri aperti e due lampade da tavolo
  for (const x of [-0.36, 0.08, 0.4]) g.add(pezzo(new THREE.BoxGeometry(0.18, 0.02, 0.13), mat('#F4FBF8'), x, 0.46, (x > 0 ? -1 : 1) * 0.08));
  for (const x of [-0.5, 0.5]) {
    g.add(pezzo(new THREE.CylinderGeometry(0.012, 0.012, 0.22), mat('#2B3B3A'), x, 0.56, 0));
    g.add(pezzo(new THREE.ConeGeometry(0.07, 0.08, 16, 1, true), mat(ORO, { emissive: ORO, emissiveIntensity: 0.5, side: THREE.DoubleSide }), x, 0.67, 0));
  }
  return g;
}

function caffetteria(colore) {
  const g = new THREE.Group();
  g.add(pezzo(new RoundedBoxGeometry(0.8, 0.42, 0.42, 2, 0.04), mat('#F4FBF8'), 0, 0.21, -0.25));
  g.add(pezzo(new THREE.BoxGeometry(0.84, 0.04, 0.46), mat('#3A2A1E'), 0, 0.44, -0.25));
  // macchina del caffè e tazzine
  g.add(pezzo(new THREE.BoxGeometry(0.2, 0.18, 0.14), mat('#AEBFBC', { metalness: 0.4 }), -0.18, 0.55, -0.3));
  for (const x of [0.1, 0.24]) g.add(pezzo(new THREE.CylinderGeometry(0.03, 0.025, 0.05, 12), mat('#F4FBF8'), x, 0.485, -0.2));
  // tenda a strisce: lamelle alternate
  for (let i = 0; i < 6; i++) {
    const l = pezzo(new THREE.BoxGeometry(0.15, 0.02, 0.5), mat(i % 2 ? '#F4FBF8' : colore), -0.375 + i * 0.15, 0.86, -0.12);
    l.rotation.x = 0.35; g.add(l);
  }
  for (const x of [-0.4, 0.4]) g.add(pezzo(new THREE.CylinderGeometry(0.015, 0.015, 0.86), mat('#2B3B3A'), x, 0.43, -0.42));
  // due tavolini rotondi
  for (const x of [-0.32, 0.32]) {
    g.add(pezzo(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 20), mat('#F4FBF8'), x, 0.3, 0.32));
    g.add(pezzo(new THREE.CylinderGeometry(0.015, 0.015, 0.3), mat('#2B3B3A'), x, 0.15, 0.32));
  }
  return g;
}

function salaCongressi(colore) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const r = 0.68 - i * 0.12;
    const gradone = pezzo(new THREE.CylinderGeometry(r, r, 0.08, 32, 1, false, Math.PI * 0.15, Math.PI * 1.7), mat(i % 2 ? '#F4FBF8' : colore), 0, 0.04 + i * 0.08, 0);
    g.add(gradone);
  }
  g.add(pezzo(new THREE.BoxGeometry(0.22, 0.24, 0.1), mat('#3A2A1E'), 0, 0.12, 0.46)); // podio
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(0.78, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    mat('#BFEFE2', { transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.1, depthWrite: false }));
  cupola.position.y = 0.32;
  g.add(cupola);
  g.add(pezzo(new THREE.TorusGeometry(0.78, 0.025, 8, 48), mat(ORO, { metalness: 0.5, roughness: 0.3 }), 0, 0.32, 0)).children.at(-1).rotation.x = Math.PI / 2;
  return g;
}

const OGGETTI = { 'aula-studio-gruppo': aulaStudio, caffetteria, 'sala-congressi': salaCongressi };

// Stesso ingombro dei padiglioni (1.8 × 1.5): basamento chiaro, bordo d'oro, oggetto sopra, targa davanti
export function modelloSpeciale(id) {
  const r = SPECIALI.find((x) => x.id === id);
  const colore = r?.colore ?? ORO;
  const g = new THREE.Group();
  const base = pezzo(new RoundedBoxGeometry(1.8, 0.18, 1.5, 2, 0.05), mat(new THREE.Color(colore).lerp(new THREE.Color('#ffffff'), 0.6), { roughness: 0.75 }), 0, 0.09, 0);
  const bordo = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.05, 1.54), mat(ORO, { emissive: ORO, emissiveIntensity: 0.35, metalness: 0.3 }));
  bordo.position.y = 0.2;
  const o = (OGGETTI[id] ?? aulaStudio)(colore);
  o.position.y = 0.22;
  const nome = targa(r?.nome ?? id, { fondo: ORO, inchiostro: '#3A2A00', larghezza: 1.6, altezza: 0.2 });
  nome.position.set(0, 0.13, 0.77);
  g.add(zoccolo(1.8, 1.5), base, bordo, o, nome);
  return g;
}
