// L'ospedale in 3D (Three.js, caricato solo nella schermata Ospedale). Tutto è costruito in codice con forme
// semplici, come un plastico sul telo verde della sala operatoria, illuminato dall'alto come da una scialitica.
// Lo stato arriva da src/core/ospedale.js (statoOspedale): stadio, reparti, facciata. Le parti nuove crescono.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { REPARTI, SPECIALI } from '@core/ospedale.js';
import { mondo } from '@core/mappa.js';
import { ZONE } from '@core/progressione.js';
import { modelloSpeciale } from './speciali.js';
import { modelloReparto, modelloGiardino, modelloEliporto, modelloPerAnteprima, animaAcqua } from './reparti.js';
import { zoccolo, parapetto, impianti, pensilina, insegna, vialetti } from './dettagli.js';
import { caricaAmbiente, alberiGiardino, arredi } from './ambiente.js';
import { PRESET, luceAllOra, mescola, prestazioniLimitate } from './luce.js';

const FACCIATE = {
  acciaio: { colore: '#DCE6E4', metallo: 0.15, ruvido: 0.55 },
  mattone: { colore: '#B9694A', metallo: 0, ruvido: 0.9 },
  pietra: { colore: '#D9CDB5', metallo: 0, ruvido: 0.85 },
  vetro: { colore: '#A7D3DD', metallo: 0.35, ruvido: 0.2 },
};
const TELO = '#14403E';
const TETTO = '#F4FBF8';

// Facciata con le finestre: una texture sola, ripetuta per piano e per modulo.
function texturaFinestre() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#7FA8A3'; g.fillRect(14, 18, 36, 26);
  g.fillStyle = '#B9DCD6'; g.fillRect(14, 18, 36, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Luci delle finestre di sera: stessa disposizione della texture di giorno, nero ovunque tranne i vetri.
function texturaLuci() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#000000'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#FFC46B'; g.fillRect(14, 18, 36, 26);
  g.fillStyle = '#FFE2A8'; g.fillRect(14, 18, 36, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Posti dei padiglioni: anelli di raggio 7, 9,6 e 12,2; sul primo anello il davanti (+z) resta libero per
// ingresso e fontana. Si riempiono dal davanti verso il retro, alternando sinistra e destra.
const ANELLI = [7, 9.6, 12.2];
export function postiReparti(n) {
  const tutti = [];
  ANELLI.forEach((r, k) => {
    const quanti = Math.floor((2 * Math.PI * r) / 2.7);
    for (let i = 0; i < quanti; i++) {
      const a = (i / quanti) * 2 * Math.PI + (k % 2 ? Math.PI / quanti : 0); // angolo da +z
      const dalDavanti = Math.min(a, 2 * Math.PI - a);
      if (k === 0 && dalDavanti < 0.42) continue;
      tutti.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, anello: k, dalDavanti });
    }
  });
  tutti.sort((p, q) => p.anello - q.anello || p.dalDavanti - q.dalDavanti || p.x - q.x);
  return tutti.slice(0, n).map((p) => [p.x, p.z]);
}

// Le 9 zone: una piastra per zona con i suoi slot. Gli slot liberi si vedono (più forti quello scelto da chi sta costruendo o spostando).
export const COLORI_ZONA = { servizi: '#6FCF7F', diagnostica: '#9B6CF0', medica: '#B9E25A', chirurgia: '#2BA392', emergenza: '#E5484D', materno: '#F08E4C', odontoiatria: '#36D995', oncologia: '#C3ED1D', didattica: '#D3BE69' };
function zoneDaDisegnare(mappa, evidenzia) {
  const occupati = new Set(Object.values(mappa).map((q) => `${q.zona}:${q.slot}`));
  return Object.entries(ZONE).map(([id, z]) => {
    const n = z.reparti.length + 2;
    const slots = Array.from({ length: n }, (_, slot) => ({ slot, ...mondo({ zona: id, slot }), occupato: occupati.has(`${id}:${slot}`), scelto: Boolean(evidenzia && evidenzia.zona === id && evidenzia.slot === slot) }));
    const xs = slots.map((q) => q.x), zs = slots.map((q) => q.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    return { chiave: `zona-${id}-${slots.map((q) => (q.scelto ? 2 : q.occupato ? 1 : 0)).join('')}`, tipo: 'zona', id, nome: z.nome, slots, cx, cz, w: Math.max(...xs) - Math.min(...xs) + 2.9, d: Math.max(...zs) - Math.min(...zs) + 2.9 };
  });
}

// Le parti dell'edificio come dati: { chiave, x, z, w, d, piani, colore?, tetto? }. Unità: un modulo = 1.
export function parti({ indiceStadio = 0, reparti = [], speciali = [], nome = 'Il mio ospedale', mappa = null, evidenzia = null }) {
  const out = [];
  const piani = Math.min(6, 2 + indiceStadio);
  out.push({ chiave: 'corpo', x: 0, z: 0, w: 4, d: 3, piani, tipo: 'edificio', nome, senzaImpianti: reparti.includes('eliporto') && indiceStadio < 4 });
  if (indiceStadio >= 1) out.push({ chiave: 'ala-ovest', x: -3.6, z: 0.4, w: 3, d: 2.4, piani: 2, tipo: 'edificio' });
  if (indiceStadio >= 2) out.push({ chiave: 'ala-est', x: 3.6, z: 0.4, w: 3, d: 2.4, piani: 3, tipo: 'edificio' });
  if (indiceStadio >= 3) out.push({ chiave: 'ingresso', x: 0, z: 2.6, w: 2.4, d: 1.4, piani: 1, tipo: 'edificio', tetto: '#E5484D' });
  const conEliporto = reparti.includes('eliporto');
  if (indiceStadio >= 4) out.push({ chiave: 'torre', x: -1.2, z: -2.6, w: 2.2, d: 2, piani: piani + 2, tipo: 'edificio', senzaImpianti: conEliporto });
  if (indiceStadio >= 5) out.push({ chiave: 'aule', x: 2.6, z: -2.8, w: 2.6, d: 1.8, piani: 2, tipo: 'edificio' });
  // un padiglione per ogni reparto, su anelli attorno al corpo (davanti resta libero per la fontana)
  const reparti3d = reparti.filter((id) => REPARTI.some((x) => x.id === id) && id !== 'giardino' && id !== 'eliporto');
  // i reparti speciali (studio con gli amici) prendono i posti liberi dopo quelli normali
  const speciali3d = speciali.filter((id) => SPECIALI.some((x) => x.id === id));
  // con la mappa a zone (dopo l'attivazione) i reparti stanno nei loro slot; senza, sugli anelli di sempre
  const zone = mappa && typeof mappa === 'object';
  const posti = postiReparti((zone ? 0 : reparti3d.length) + speciali3d.length);
  if (zone) {
    for (const id of reparti3d) { const q = mappa[id]; if (!q) continue; const { x, z } = mondo(q); out.push({ chiave: `reparto-${id}`, x, z, tipo: 'reparto', id }); }
    out.push(...zoneDaDisegnare(mappa, evidenzia));
  } else reparti3d.forEach((id, n) => { const [x, z] = posti[n]; out.push({ chiave: `reparto-${id}`, x, z, tipo: 'reparto', id }); });
  speciali3d.forEach((id, n) => { const [x, z] = posti[(zone ? 0 : reparti3d.length) + n]; out.push({ chiave: `speciale-${id}-${x.toFixed(1)}-${z.toFixed(1)}`, x, z, tipo: 'speciale', id }); });
  const anello = zone ? 25 : posti.length ? Math.max(...posti.map(([x, z]) => Math.hypot(x, z))) : 0;
  const telo = Math.max(11, anello + 3);
  if (reparti.includes('giardino')) out.push({ chiave: `giardino-${telo.toFixed(1)}`, tipo: 'giardino', raggio: telo - 1.3 });
  // l'eliporto sta sul punto più alto: la torre (o il corpo, se la torre non c'è ancora)
  if (conEliporto) out.push(indiceStadio >= 4 ? { chiave: 'eliporto', tipo: 'eliporto', x: -1.2, z: -2.6, y: piani + 2 } : { chiave: 'eliporto', tipo: 'eliporto', x: 0, z: 0, y: piani });
  out.telo = telo;
  out.zone = Boolean(zone);
  out.anelli = zone ? [] : [...new Set(posti.map(([x, z]) => Math.round(Math.hypot(x, z) * 10) / 10))].map((r) => r - 1.35);
  return out;
}

export function creaScena(contenitore, { ridotto = false, vicino = false, luceDinamica = false } = {}) { // vicino: anteprime del nome, inquadratura stretta
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  contenitore.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault()); // niente menu con clic destro o pressione lunga

  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  camera.position.set(14, 12, 16);

  // luce della scialitica: un faro dall'alto, morbido, più una luce d'ambiente verde acqua
  const emisfero = new THREE.HemisphereLight('#E8FFF8', '#0B2524', 1.1);
  scena.add(emisfero);
  const faro = new THREE.SpotLight('#FFFFFF', 260, 60, Math.PI / 5, 0.6, 1.6);
  faro.position.set(3, 22, 6);
  faro.castShadow = true;
  faro.shadow.mapSize.set(1024, 1024);
  faro.shadow.bias = -0.0004;
  faro.shadow.radius = 4;
  scena.add(faro);
  const riempimento = new THREE.DirectionalLight('#BFEFE2', 0.5);
  riempimento.position.set(-10, 8, -6);
  scena.add(riempimento);

  // il telo: un disco verde petrolio con il bordo più chiaro
  const telo = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.3, 64), new THREE.MeshStandardMaterial({ color: TELO, roughness: 0.95 }));
  telo.position.y = -0.15;
  telo.receiveShadow = true;
  scena.add(telo);
  const bordo = new THREE.Mesh(new THREE.TorusGeometry(11, 0.08, 8, 96), new THREE.MeshStandardMaterial({ color: '#2BA392', roughness: 0.6 }));
  bordo.rotation.x = Math.PI / 2;
  scena.add(bordo);

  const controlli = new OrbitControls(camera, renderer.domElement);
  controlli.enablePan = false;
  controlli.enableDamping = true;
  controlli.dampingFactor = 0.08;
  controlli.minDistance = 14;
  controlli.maxDistance = 34;
  controlli.minPolarAngle = Math.PI / 6;
  controlli.maxPolarAngle = Math.PI / 2.4;
  controlli.target.set(0, 1.6, 0);
  controlli.autoRotate = !ridotto;
  controlli.autoRotateSpeed = 0.6;
  // dopo un tocco la rotazione automatica si ferma per un po'
  let ripresa = null;
  controlli.addEventListener('start', () => { controlli.autoRotate = false; clearTimeout(ripresa); });
  controlli.addEventListener('end', () => { if (!ridotto) ripresa = setTimeout(() => { controlli.autoRotate = true; }, 4000); });

  const finestre = texturaFinestre();
  // luce dinamica: si accende solo con luceDinamica; con poche risorse niente luci dalle finestre né passaggi graduali
  const leggera = prestazioniLimitate();
  const luciFinestre = luceDinamica && !leggera ? texturaLuci() : null;
  const gruppo = new THREE.Group();
  scena.add(gruppo);
  const oggetti = new Map(); // chiave → { obj, nascita }
  let facciata = FACCIATE.acciaio;

  const materialeFacciata = (piani, w) => {
    const t = finestre.clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, Math.round(w * 1.4)), piani);
    const m = new THREE.MeshStandardMaterial({ color: facciata.colore, map: t, metalness: facciata.metallo, roughness: facciata.ruvido });
    m.userData.usaEGetta = true;
    if (luciFinestre) { // le finestre di sera: stessa ripetizione della texture di giorno
      const l = luciFinestre.clone();
      l.needsUpdate = true;
      l.repeat.copy(t.repeat);
      m.emissiveMap = l; m.emissive = new THREE.Color('#FFFFFF'); m.emissiveIntensity = luce.finestre * 1.1;
      m.userData.finestre = true;
    }
    return m;
  };

  function edificio(p) {
    const h = p.piani * 0.9;
    const g = new THREE.Group();
    const lato = materialeFacciata(p.piani, p.w);
    const fronte = materialeFacciata(p.piani, p.d);
    const tetto = new THREE.MeshStandardMaterial({ color: p.tetto ?? TETTO, roughness: 0.7 });
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(p.w, h, p.d), [fronte, fronte, tetto, tetto, lato, lato]);
    corpo.position.y = h / 2;
    corpo.castShadow = true; corpo.receiveShadow = true;
    g.add(corpo);
    // cornicione: una lastra sottile sul tetto, del colore del reparto se c'è
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.12, 0.12, p.d + 0.12), new THREE.MeshStandardMaterial({ color: p.tetto ?? '#C9D8D5', roughness: 0.5 }));
    cornice.position.y = h + 0.06;
    cornice.castShadow = true;
    g.add(cornice);
    // dettagli: zoccolo, parapetto, impianti sul tetto
    g.add(zoccolo(p.w, p.d), parapetto(p.w, p.d, h + 0.12));
    if (!p.tetto && !p.senzaImpianti) g.add(impianti(p.w, p.d, h + 0.12, p.w * 7 + p.d * 3 + p.piani, { davantiLibero: p.chiave === 'corpo' }));
    // insegna sul corpo principale: croce menta luminosa sulla facciata, pensilina e targa con il nome
    if (p.chiave === 'corpo') {
      const ingresso = pensilina(1.9);
      ingresso.position.set(0, 0, p.d / 2);
      // insegna con il nome sul tetto, verso il davanti: sopra i reparti, si adatta al nome
      const nome = insegna(p.nome ?? 'Il mio ospedale', { larghezzaTetto: p.w });
      nome.position.set(0, h + 0.12, p.d / 2 - 0.12);
      g.add(ingresso, nome);
      const mat = new THREE.MeshStandardMaterial({ color: '#36D995', emissive: '#36D995', emissiveIntensity: 0.9 });
      const croce = new THREE.Group();
      croce.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.08), mat), new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.08), mat));
      croce.position.set(0, h - 0.55, p.d / 2 + 0.05);
      g.add(croce);
    }
    g.position.set(p.x, 0, p.z);
    return g;
  }

  // Luce: valore corrente e valore verso cui va; i passaggi sono graduali (0,8 s), subito con "riduci movimento"
  let luce = PRESET.attuale;
  let luceDa = luce; let luceA = luce; let luceInizio = 0; const LUCE_MS = 800;
  const cieloAlto = new THREE.Color(); const cieloBasso = new THREE.Color();
  function applicaLuce(p) {
    luce = p;
    emisfero.color.set(p.emisfero.cielo); emisfero.groundColor.set(p.emisfero.terra); emisfero.intensity = p.emisfero.i;
    faro.color.set(p.faro.colore); faro.intensity = p.faro.i;
    riempimento.color.set(p.riempimento.colore); riempimento.intensity = p.riempimento.i;
    renderer.toneMappingExposure = p.esposizione;
    if (luciFinestre) gruppo.traverse((o) => {
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (m.userData?.finestre && !lampo) m.emissiveIntensity = p.finestre * 1.1;
    });
    // il fondo dietro la scena (trasparente) lo dà il CSS: si passano i colori al riquadro che li usa
    const riquadro = contenitore.closest('[data-scena]');
    if (riquadro) { riquadro.style.setProperty('--scena-alto', p.fondo.alto); riquadro.style.setProperty('--scena-fondo', p.fondo.basso); }
  }
  // imposta la luce per l'ora data (minuti dalla mezzanotte); null = com'era prima
  function impostaLuce(minuti, subito = false) {
    if (!luceDinamica) return;
    luceA = minuti == null ? PRESET.attuale : luceAllOra(minuti);
    if (subito || ridotto || leggera) { applicaLuce(luceA); luceDa = luceA; } else { luceDa = luce; luceInizio = performance.now(); }
    disegna();
  }
  function animaLuce(ora) {
    if (luce === luceA) return false;
    const t = Math.min(1, (ora - luceInizio) / LUCE_MS);
    applicaLuce(t >= 1 ? luceA : mescola(luceDa, luceA, t * t * (3 - 2 * t)));
    if (t >= 1) luce = luceA;
    return t < 1;
  }

  // modelli già pronti (ambiente.js): arrivano dopo il primo disegno e poi rifanno giardino e arredi
  let modelli = null;
  let ultimoStato = null;
  let arredo = null;
  const orologio = new THREE.Clock();
  const giardino = (p) => {
    const g = modelloGiardino({ raggio: p.raggio, senzaPiante: Boolean(modelli) });
    const alberi = modelli && alberiGiardino(modelli, p.raggio);
    if (alberi) g.add(alberi);
    return g;
  };
  const chiaveDi = (p, stato) => `${p.chiave}|${p.piani ?? ''}|${stato.facciata}|${p.nome ?? ''}|${p.senzaImpianti ? 1 : 0}|${p.tipo === 'giardino' && modelli ? 'k' : ''}`;
  // una zona: piastra colorata appena sopra il telo, quadrati per gli slot liberi, il nome sul bordo esterno
  function zona(p) {
    const g = new THREE.Group();
    const colore = COLORI_ZONA[p.id] ?? '#9FB';
    const piastra = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.06, p.d), new THREE.MeshStandardMaterial({ color: colore, transparent: true, opacity: 0.32, roughness: 1 }));
    piastra.position.set(p.cx, 0.18, p.cz);
    g.add(piastra);
    for (const q of p.slots) {
      if (q.occupato && !q.scelto) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ color: q.scelto ? '#F0B94A' : '#FFFFFF', transparent: true, opacity: q.scelto ? 0.85 : 0.28, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(q.x, 0.23, q.z);
      g.add(m);
    }
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d'); x.font = '700 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(7,23,23,0.72)'; x.fillRect(0, 12, 512, 72);
    x.fillStyle = '#F4FBF8'; x.fillText(p.nome, 256, 49, 488);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const etichetta = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
    const fuori = Math.hypot(p.cx, p.cz) || 1;
    etichetta.position.set(p.cx + (p.cx / fuori) * (p.d / 2 + 0.2), 0.9, p.cz + (p.cz / fuori) * (p.d / 2 + 0.2));
    etichetta.scale.set(5.2, 0.98, 1);
    etichetta.material.userData.usaEGetta = true;
    g.add(etichetta);
    return g;
  }
  function eliporto(p) {
    const g = modelloEliporto();
    g.position.set(p.x ?? 0, p.y * 0.9 + 0.12, p.z ?? 0);
    g.scale.setScalar(0.78); // sta dentro il tetto della torre (2,2 × 2)
    return g;
  }

  let viali = null;
  let vialiFirma = '';
  function aggiorna(stato) {
    ultimoStato = stato;
    facciata = FACCIATE[stato.facciata] ?? FACCIATE.acciaio;
    const nuove = parti(stato);
    // il telo si allarga quando i reparti arrivano sugli anelli esterni
    const scalaTelo = (nuove.telo ?? 11) / 11;
    telo.scale.set(scalaTelo, 1, scalaTelo);
    bordo.scale.set(scalaTelo, scalaTelo, 1);
    // vialetti con lampioni davanti agli anelli di padiglioni (si rifanno solo se cambiano gli anelli)
    const firmaViali = (nuove.anelli ?? []).join(',');
    if (firmaViali !== vialiFirma) {
      if (viali) { scena.remove(viali); viali.traverse((o) => o.geometry?.dispose?.()); }
      viali = (nuove.anelli ?? []).length ? vialetti(nuove.anelli) : null;
      if (viali) scena.add(viali);
      vialiFirma = firmaViali;
    }
    const chiavi = new Set(nuove.map((p) => chiaveDi(p, stato)));
    // un cambio di facciata non è un pezzo nuovo: si anima solo ciò che prima non c'era o ha cambiato piani
    const pianiPrima = new Map([...oggetti.keys()].map((k) => { const [c, pi] = k.split('|'); return [c, pi]; }));
    for (const [k, v] of oggetti) {
      if (!chiavi.has(k)) {
        gruppo.remove(v.obj); oggetti.delete(k);
        // libera la memoria della GPU: geometrie e i materiali fatti per quel pezzo (insegna, facciate)
        v.obj.traverse((x) => {
          x.geometry?.dispose?.();
          for (const m of Array.isArray(x.material) ? x.material : x.material ? [x.material] : []) {
            if (m.userData?.usaEGetta) { m.map?.dispose?.(); m.emissiveMap?.dispose?.(); m.dispose(); }
          }
        });
      }
    }
    const prima = oggetti.size === 0;
    for (const p of nuove) {
      const k = chiaveDi(p, stato);
      if (oggetti.has(k)) continue;
      let obj;
      if (p.tipo === 'reparto' || p.tipo === 'speciale') {
        obj = p.tipo === 'reparto' ? modelloReparto(p.id) : modelloSpeciale(p.id);
        obj.position.set(p.x, 0, p.z); obj.rotation.y = Math.atan2(p.x, p.z) * 0.15;
      }
      else obj = p.tipo === 'zona' ? zona(p) : p.tipo === 'giardino' ? giardino(p) : p.tipo === 'eliporto' ? eliporto(p) : edificio(p);
      gruppo.add(obj);
      // le parti nuove: i reparti arrivano dall'alto e si attaccano (poi l'ospedale lampeggia di bianco), il resto
      // cresce dal telo. Non al primo disegno, non con "riduci movimento".
      const anima = !(prima || ridotto) && p.tipo !== 'zona' && (!pianiPrima.has(p.chiave) || pianiPrima.get(p.chiave) !== String(p.piani ?? ''));
      const arrivo = anima && (p.tipo === 'reparto' || p.tipo === 'speciale' || p.tipo === 'eliporto');
      oggetti.set(k, { obj, nascita: anima ? performance.now() : -Infinity, arrivo, yFinale: obj.position.y });
      if (arrivo) obj.position.y += 12;
      else if (anima) obj.scale.set(1, 0.001, 1);
    }
    // ambulanza, auto, elicottero, persone: si rifanno a ogni cambio (sono pochi)
    if (arredo) { scena.remove(arredo.gruppo); arredo = null; }
    if (modelli) {
      const e = nuove.find((p) => p.tipo === 'eliporto');
      arredo = arredi(modelli, {
        indiceStadio: stato.indiceStadio ?? 0, reparti: stato.reparti ?? [], ridotto,
        eliporto: e ? { x: e.x ?? 0, y: e.y * 0.9 + 0.12 + 0.11, z: e.z ?? 0 } : null,
        raggioViale: nuove.anelli?.[0] ?? 4.8,
      });
      scena.add(arredo.gruppo);
    }
    inquadra();
    disegna();
  }
  let distrutta = false;
  caricaAmbiente().then((m) => { if (distrutta) return; modelli = m; if (ultimoStato) aggiorna(ultimoStato); });

  // la distanza della camera segue la grandezza dell'ospedale, mantenendo l'angolo scelto dallo studente
  let raggioPrima = 0;
  function inquadra() {
    const box = new THREE.Box3();
    for (const [k, { obj }] of oggetti) { if (k.startsWith('giardino')) continue; const s = obj.scale.y; obj.scale.y = 1; box.expandByObject(obj); obj.scale.y = s; }
    if (box.isEmpty()) return;
    const sfera = box.getBoundingSphere(new THREE.Sphere());
    const raggio = Math.max(3.5, sfera.radius);
    const forma = camera.aspect < 1 ? 1 / camera.aspect : 1; // schermo stretto: più lontano
    const chiave = raggio * forma;
    if (Math.abs(chiave - raggioPrima) < 0.2) return;
    raggioPrima = chiave;
    const distanza = vicino ? Math.min(40, Math.max(13, raggio * 1.9 + 7) * Math.min(forma, 1.3)) : Math.min(ultimoStato?.mappa ? 78 : 52, Math.max(24, raggio * 2.2 + 16) * forma);
    controlli.minDistance = distanza * 0.7;
    controlli.maxDistance = distanza * 1.3;
    controlli.target.set(0, Math.min(3.2, sfera.center.y * 0.8 + 0.6), 0);
    const dir = camera.position.clone().sub(controlli.target).normalize();
    camera.position.copy(controlli.target).addScaledVector(dir, distanza);
    controlli.update();
  }

  const CRESCITA_MS = 1150;
  const ARRIVO_MS = 1350;
  const LAMPO_MS = 1100;
  const esce = (t) => 1 - (1 - t) ** 3;
  let lampo = null; // { inizio, originali: Map(materiale → { colore, intensita }) }
  const bianco = new THREE.Color('#ffffff');
  function iniziaLampo(ora) {
    const originali = new Map();
    gruppo.traverse((o) => {
      (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => {
        if (m.emissive && !originali.has(m)) originali.set(m, { colore: m.emissive.clone(), intensita: m.emissiveIntensity, mappa: m.emissiveMap });
        if (m.emissiveMap && m.userData?.finestre) { m.emissiveMap = null; m.needsUpdate = true; } // il lampo bianca tutta la facciata, come prima
      });
    });
    lampo = { inizio: ora, originali };
  }
  function anima(ora) {
    let ancora = false;
    for (const v of oggetti.values()) {
      const { obj, nascita } = v;
      if (nascita === -Infinity) continue;
      if (v.arrivo) {
        const t = Math.min(1, (ora - nascita) / ARRIVO_MS);
        obj.position.y = v.yFinale + 12 * (1 - esce(t) ** 0.8);
        if (t < 1) ancora = true;
        else if (!v.attaccato) { v.attaccato = ora; iniziaLampo(ora); }
        // all'attacco una breve schiacciata, sempre sopra il telo
        if (v.attaccato) {
          const s2 = Math.min(1, (ora - v.attaccato) / 420);
          obj.scale.set(1 + 0.08 * Math.sin(Math.PI * s2), 1 - 0.14 * Math.sin(Math.PI * s2), 1 + 0.08 * Math.sin(Math.PI * s2));
          if (s2 < 1) ancora = true;
        }
      } else {
        const t = Math.min(1, (ora - nascita) / CRESCITA_MS);
        obj.scale.y = Math.max(0.001, esce(t));
        if (t < 1) ancora = true;
      }
    }
    // il lampo: tutto l'ospedale diventa bianco un istante, poi torna com'era con il pezzo nuovo
    if (lampo) {
      const t = Math.min(1, (ora - lampo.inizio) / LAMPO_MS);
      const f = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7;
      for (const [m, o] of lampo.originali) {
        m.emissive.copy(o.colore).lerp(bianco, f);
        m.emissiveIntensity = o.intensita + (1.3 - o.intensita) * f;
      }
      if (t >= 1) {
        for (const [m, o] of lampo.originali) { m.emissive.copy(o.colore); m.emissiveIntensity = o.intensita; if (o.mappa && !m.emissiveMap) { m.emissiveMap = o.mappa; m.needsUpdate = true; } }
        lampo = null;
      } else ancora = true;
    }
    return ancora;
  }

  let attivo = true;
  let inVista = true;
  function giro(ora) {
    const crescita = anima(ora ?? performance.now()) || animaLuce(ora ?? performance.now());
    const dt = Math.min(0.1, orologio.getDelta());
    arredo?.aggiorna(dt);
    if (!ridotto) animaAcqua((ora ?? performance.now()) / 1000);
    const muove = controlli.update();
    renderer.render(scena, camera);
    // il ciclo gira solo quando serve: rotazione automatica, smorzamento o crescita
    if (attivo && inVista && (controlli.autoRotate || muove || crescita || arredo?.vivo)) renderer.setAnimationLoop(giro);
    else renderer.setAnimationLoop(null);
  }
  const disegna = () => { if (attivo) renderer.setAnimationLoop(giro); };
  controlli.addEventListener('change', disegna);
  controlli.addEventListener('start', disegna);

  const misura = () => {
    const { width, height } = contenitore.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    inquadra();
    disegna();
  };
  const ro = new ResizeObserver(misura);
  ro.observe(contenitore);
  const io = new IntersectionObserver(([e]) => { inVista = e.isIntersecting; if (inVista) disegna(); });
  io.observe(contenitore);
  const visibile = () => { attivo = document.visibilityState === 'visible'; if (attivo) disegna(); };
  document.addEventListener('visibilitychange', visibile);
  misura();

  return {
    aggiorna,
    impostaLuce,
    distruggi() {
      attivo = false;
      distrutta = true;
      renderer.setAnimationLoop(null);
      clearTimeout(ripresa);
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', visibile);
      controlli.dispose();
      scena.traverse((o) => {
        o.geometry?.dispose?.();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m?.map?.dispose?.(); m?.dispose?.(); });
      });
      finestre.dispose(); luciFinestre?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

// Anteprima del negozio: un solo reparto su un piccolo telo, che gira piano (fermo con "riduci movimento").
export function creaAnteprima(contenitore, { ridotto = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  contenitore.appendChild(renderer.domElement);
  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(4.2, 3.4, 5.2);
  camera.lookAt(0, 0.8, 0);
  scena.add(new THREE.HemisphereLight('#E8FFF8', '#0B2524', 1.2));
  const faro = new THREE.SpotLight('#FFFFFF', 60, 20, Math.PI / 4, 0.6, 1.4);
  faro.position.set(1.5, 7, 3);
  faro.castShadow = true;
  scena.add(faro);
  const telo = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.12, 48), new THREE.MeshStandardMaterial({ color: TELO, roughness: 0.95 }));
  telo.position.y = -0.06;
  telo.receiveShadow = true;
  scena.add(telo);
  let modello = null;
  let attivo = true;
  const giro = () => {
    if (modello && !ridotto) modello.rotation.y += 0.008;
    renderer.render(scena, camera);
    if (attivo && !ridotto) requestAnimationFrame(giro);
  };
  const misura = () => {
    const { width, height } = contenitore.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scena, camera);
  };
  const ro = new ResizeObserver(misura);
  ro.observe(contenitore);
  misura();
  if (!ridotto) requestAnimationFrame(giro);
  return {
    mostra(id) {
      if (modello) { scena.remove(modello); modello.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
      modello = SPECIALI.some((x) => x.id === id) ? modelloSpeciale(id) : modelloPerAnteprima(id);
      modello.traverse((o) => { if (o.isSprite) o.visible = false; }); // il badge è già nell'elenco
      modello.rotation.y = -0.5;
      scena.add(modello);
      renderer.render(scena, camera);
    },
    distruggi() {
      attivo = false;
      ro.disconnect();
      scena.traverse((o) => { o.geometry?.dispose?.(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose?.()); });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
