// L'ospedale in 3D (Three.js, caricato solo nella schermata Ospedale). Tutto è costruito in codice con forme
// semplici, come un plastico sul telo verde della sala operatoria, illuminato dall'alto come da una scialitica.
// Lo stato arriva da src/core/ospedale.js (statoOspedale): stadio, reparti, facciata. Le parti nuove crescono.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { REPARTI, SPECIALI } from '@core/ospedale.js';
import { cadutaReparto, polvereReparto, ALTEZZA as ALTEZZA_CADUTA, POLVERE_N } from '@core/cadutaReparto.js';
import { META, AREA, CORPO, INGRESSO, dimensioni, centro, rettangolo, percorsi } from '@core/terreno.js';
import { modelloSpeciale } from './speciali.js';
import { modelloReparto, modelloGiardino, modelloEliporto, modelloPerAnteprima, animaAcqua } from './reparti.js';
import { zoccolo, parapetto, impianti, pensilina, insegna, vialetti } from './dettagli.js';
import { caricaAmbiente, alberiGiardino, arredi } from './ambiente.js';
import { fogliAperti, ascoltaFogli } from '../componenti/bloccoScorrimento.js';
import { PRESET, luceAllOra, mescola, prestazioniLimitate } from './luce.js';
import { deveSollevare, coppieNuove, pianiCantiere, scenaPesante, saltaFotogramma, LONG_PRESS_MS } from '@core/scenaLogica.js';

const FACCIATE = {
  acciaio: { colore: '#DCE6E4', metallo: 0.15, ruvido: 0.55 },
  mattone: { colore: '#B9694A', metallo: 0, ruvido: 0.9 },
  pietra: { colore: '#D9CDB5', metallo: 0, ruvido: 0.85 },
  vetro: { colore: '#A7D3DD', metallo: 0.35, ruvido: 0.2 },
};
const TELO = '#14403E';
const TELO_RAGGIO = 25; // il telo del terreno libero: copre tutta l'area edificabile e il giardino attorno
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

// Le parti dell'edificio come dati: { chiave, x, z, w, d, piani, colore?, tetto? }. Unità: un modulo = 1.
export function parti({ indiceStadio = 0, reparti = [], speciali = [], nome = 'Il mio ospedale', terreno = null }) {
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
  // dopo l'attivazione i reparti stanno nel terreno libero, ognuno nel suo ingombro; senza, sugli anelli di sempre
  const libero = Boolean(terreno && typeof terreno === 'object');
  const posti = libero ? [] : postiReparti(reparti3d.length + speciali3d.length);
  if (libero) {
    const dove = (id) => { const q = terreno.posti?.[id] ?? terreno.cantieri?.[id]; if (!q) return null; const d = dimensioni(id, q.rot); return d ? { q, ...d, ...centro(id, q) } : null; };
    const firma = (d) => `${d.q.c},${d.q.r},${d.q.rot ? 1 : 0}`;
    for (const id of reparti3d) { const d = terreno.posti?.[id] && dove(id); if (d) out.push({ chiave: `reparto-${id}`, x: d.x, z: d.z, tipo: 'reparto', id, w: d.w, h: d.h, rot: d.q.rot ? 1 : 0 }); }
    for (const id of speciali3d) { const d = terreno.posti?.[id] && dove(id); if (d) out.push({ chiave: `speciale-${id}`, x: d.x, z: d.z, tipo: 'speciale', id, w: d.w, h: d.h, rot: d.q.rot ? 1 : 0 }); }
    // dove sta per arrivare un reparto che si sta spostando (l'arrivo è riservato mentre durano i lavori)
    for (const [id, q] of Object.entries(terreno.arrivi ?? {})) { const dd = dimensioni(id, q.rot); if (dd) { const c = centro(id, q); out.push({ chiave: `arrivo-${id}@${q.c},${q.r},${q.rot ? 1 : 0}`, x: c.x, z: c.z, tipo: 'cantiere', id, w: dd.w, h: dd.h, rot: q.rot ? 1 : 0 }); } }
    for (const id of Object.keys(terreno.cantieri ?? {})) { const d = dove(id); if (d) out.push({ chiave: `cantiere-${id}@${firma(d)}`, x: d.x, z: d.z, tipo: 'cantiere', id, w: d.w, h: d.h, rot: d.q.rot ? 1 : 0 }); }
    // i sentieri: dal viale a ogni edificio, calcolati dalle posizioni (uguali su ogni dispositivo)
    const rett = [...Object.entries(terreno.posti ?? {}), ...Object.entries(terreno.cantieri ?? {})].filter(([id]) => dimensioni(id, 0)).map(([id, q]) => ({ id, ...rettangolo(id, q) }));
    const sent = percorsi(rett).celle;
    if (sent.length) out.push({ chiave: `sentieri@${sent.length}:${sent.reduce((h, { c, r }) => (h * 31 + c * 37 + r) % 1000003, 7)}`, tipo: 'sentieri', celle: sent });
  } else {
    reparti3d.forEach((id, n) => { const [x, z] = posti[n]; out.push({ chiave: `reparto-${id}`, x, z, tipo: 'reparto', id }); });
    speciali3d.forEach((id, n) => { const [x, z] = posti[reparti3d.length + n]; out.push({ chiave: `speciale-${id}-${x.toFixed(1)}-${z.toFixed(1)}`, x, z, tipo: 'speciale', id }); });
  }
  const anello = libero ? 0 : posti.length ? Math.max(...posti.map(([x, z]) => Math.hypot(x, z))) : 0;
  const telo = libero ? TELO_RAGGIO : Math.max(11, anello + 3);
  if (reparti.includes('giardino')) out.push({ chiave: `giardino-${telo.toFixed(1)}`, tipo: 'giardino', raggio: telo - 1.3 });
  // l'eliporto sta sul punto più alto: la torre (o il corpo, se la torre non c'è ancora)
  if (conEliporto) out.push(indiceStadio >= 4 ? { chiave: 'eliporto', tipo: 'eliporto', x: -1.2, z: -2.6, y: piani + 2 } : { chiave: 'eliporto', tipo: 'eliporto', x: 0, z: 0, y: piani });
  out.telo = telo;
  out.libero = libero;
  out.anelli = libero ? [] : [...new Set(posti.map(([x, z]) => Math.round(Math.hypot(x, z) * 10) / 10))].map((r) => r - 1.35);
  return out;
}

// Ingombri a terra (rettangoli in pianta) di tutto ciò che sta sul prato: edifici, padiglioni, alberi, fontana, aiuole.
// Si scende dentro i gruppi grandi (il prato, il giardino) fino a oggetti piccoli e alti da terra.
function ostacoliAlSuolo(radice, escluso) {
  radice.updateMatrixWorld(true);
  const out = [];
  const box = new THREE.Box3();
  const visita = (o) => {
    if (o === escluso || !o.visible) return;
    box.setFromObject(o);
    if (box.isEmpty()) return;
    const w = box.max.x - box.min.x, d = box.max.z - box.min.z;
    const alto = box.max.y - box.min.y > 0.2 && box.min.y < 1;
    if (alto && w * d < 30) { out.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z }); return; }
    if (o.isMesh) return;
    o.children.forEach(visita);
  };
  radice.children.forEach((c) => { if (c.isGroup) visita(c); });
  return out;
}

export function creaScena(contenitore, { ridotto = false, vicino = false, luceDinamica = false } = {}) { // vicino: anteprime del nome, inquadratura stretta
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // la mappa delle ombre si rifà solo quando qualcosa si muove o cambia (non a ogni gesto della camera): con 40 reparti dimezza il lavoro della GPU mentre si scorre e si zooma
  renderer.shadowMap.autoUpdate = false;
  let ombraSporca = true; let ultimaOmbra = 0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  contenitore.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault()); // niente menu con clic destro o pressione lunga

  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1.5, 200); // near 1,5: con 0,1 il buffer a 16 bit (iPhone e iPad) lampeggiava da lontano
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
  controlli.addEventListener('end', () => { if (!ridotto && !modifica_) ripresa = setTimeout(() => { if (!modifica_) controlli.autoRotate = true; }, 4000); });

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
    faro.color.set(p.faro.colore); faro.intensity = p.faro.i * faroScala;
    riempimento.color.set(p.riempimento.colore); riempimento.intensity = p.riempimento.i;
    renderer.toneMappingExposure = p.esposizione;
    if (luciFinestre) gruppo.traverse((o) => {
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (m.userData?.finestre) m.emissiveIntensity = p.finestre * 1.1;
    });
    // il fondo dietro la scena (trasparente) lo dà il CSS: si passano i colori al riquadro che li usa
    const riquadro = contenitore.closest('[data-scena]');
    if (riquadro) { riquadro.style.setProperty('--scena-alto', p.fondo.alto); riquadro.style.setProperty('--scena-fondo', p.fondo.basso); }
  }
  // imposta la luce per l'ora data (minuti dalla mezzanotte); null = com'era prima
  function impostaLuce(minuti, subito = false) {
    ombraSporca = true;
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
  let modifica_ = null; // il controllo del piazzamento, se aperto
  let sollevato = null; // { pointerId, x, y, scarto, adottato } dopo una pressione prolungata: la modifica prende in carico lo stesso dito
  let sulSollevamento_ = null;
  let rientro_ = null; // dove stava il fantasma quando si è chiusa la modifica: da lì il reparto annullato torna al suo posto
  let animaMod_ = null; // le animazioni del fantasma (comparsa, sollevamento, aggancio, collisione), se la modifica è aperta
  let faroScala = 1; // il terreno libero è più grande: il faro sale e si allarga
  let arredo = null;
  const orologio = new THREE.Clock();
  const giardino = (p) => {
    const g = modelloGiardino({ raggio: p.raggio, senzaPiante: Boolean(modelli) });
    const alberi = modelli && alberiGiardino(modelli, p.raggio);
    if (alberi) g.add(alberi);
    return g;
  };
  const chiaveDi = (p, stato) => `${p.chiave}|${p.piani ?? ''}|${stato.facciata}|${p.nome ?? ''}|${p.senzaImpianti ? 1 : 0}|${p.tipo === 'giardino' && modelli ? 'k' : ''}`;
  // un reparto in costruzione sul terreno: piastra ambra nel suo ingombro, quattro pali e un volume che sale per piani con il progresso
  // dei lavori (0..1, dai timestamp del progetto: arriva da `impostaProgresso`). Statico: cresce solo quando il progresso cambia.
  const CANT_PIANI = 3;
  let progressi = {}; // { idReparto: { progresso } }
  function cantiere(p) {
    const g = new THREE.Group();
    const piastra = new THREE.Mesh(new THREE.PlaneGeometry(p.w - 0.1, p.h - 0.1), new THREE.MeshBasicMaterial({ color: '#F0B94A', transparent: true, opacity: 0.4, depthWrite: false }));
    piastra.rotation.x = -Math.PI / 2; piastra.position.set(p.x, 0.03, p.z);
    const volume = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.5, 1, p.h - 0.5), new THREE.MeshStandardMaterial({ color: '#C9D8D5', transparent: true, opacity: 0.55, roughness: 0.8 }));
    volume.castShadow = true;
    g.add(piastra, volume);
    const palo = new THREE.MeshStandardMaterial({ color: '#F0B94A', roughness: 0.6 });
    const pali = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), palo);
      m.position.set(p.x + sx * (p.w / 2 - 0.15), 0, p.z + sz * (p.h / 2 - 0.15));
      pali.push(m); g.add(m);
    }
    // un solaio dorato per ogni piano raggiunto
    const solaio = new THREE.MeshStandardMaterial({ color: '#F0B94A', roughness: 0.6 });
    const solai = [];
    for (let k = 1; k <= CANT_PIANI; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.35, 0.06, p.h - 0.35), solaio); m.position.set(p.x, 0.25 + k * 0.5, p.z); m.visible = false; solai.push(m); g.add(m); }
    // una piccola gru a torre (fissa) sull'angolo: dice «lavori in corso» anche quando il cantiere è ancora basso
    const gruMat = new THREE.MeshStandardMaterial({ color: '#F0B94A', roughness: 0.55, metalness: 0.2 });
    const gx = p.x - p.w / 2 + 0.28, gz = p.z - p.h / 2 + 0.28; const braccio = Math.min(p.w, p.h) * 0.8 + 0.4;
    const torre = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.2, 0.11), gruMat); torre.position.set(gx, 1.1, gz);
    const sbalzo = new THREE.Mesh(new THREE.BoxGeometry(braccio, 0.09, 0.09), gruMat); sbalzo.position.set(gx + braccio / 2 - 0.35, 2.25, gz);
    const contro = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: '#7A8B87', roughness: 0.8 })); contro.position.set(gx - 0.3, 2.22, gz);
    const fune = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.55, 0.02), new THREE.MeshStandardMaterial({ color: '#2B3B38' })); fune.position.set(gx + braccio - 0.55, 1.95, gz);
    for (const m of [torre, sbalzo, contro, fune]) { m.castShadow = true; g.add(m); }
    g.userData.cantiere = true;
    g.userData.reparto = p.id;
    g.userData.imposta = (progresso) => {
      const piani = pianiCantiere(progresso, CANT_PIANI);
      const alto = 0.25 + piani * 0.5; g.userData.alto = alto; g.userData.piani = Math.floor(piani + 1e-6);
      volume.scale.y = alto; volume.position.set(p.x, alto / 2, p.z);
      for (const m of pali) { m.scale.y = alto + 0.4; m.position.y = (alto + 0.4) / 2; }
      solai.forEach((m, i) => { m.visible = alto >= 0.25 + (i + 1) * 0.5 - 1e-6 && piani > 0; });
    };
    g.userData.imposta(progressi[p.id]?.progresso ?? 0);
    return g;
  }
  // il progresso dei lavori per reparto: aggiorna i cantieri già sulla scena (e quelli che arriveranno)
  function impostaProgresso(mappa) {
    progressi = mappa ?? {};
    for (const v of oggetti.values()) if (v.obj.userData.cantiere) v.obj.userData.imposta(progressi[v.obj.userData.reparto]?.progresso ?? 0);
    ombraSporca = true; disegna();
  }
  // i sentieri: lastre chiare a terra, un'istanza per cella
  function sentieri(p) {
    const g = new THREE.Group();
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.05, 0.94), new THREE.MeshStandardMaterial({ color: '#CDBF9F', roughness: 0.95 }), p.celle.length);
    const tmp = new THREE.Object3D();
    p.celle.forEach(({ c, r }, i) => { tmp.position.set(c + 0.5 - META, 0.03, r + 0.5 - META); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); });
    m.receiveShadow = true; g.add(m);
    return g;
  }
  function eliporto(p) {
    const g = modelloEliporto();
    g.position.set(p.x ?? 0, p.y * 0.9 + 0.12, p.z ?? 0);
    g.scale.setScalar(0.78); // sta dentro il tetto della torre (2,2 × 2)
    return g;
  }

  // ---- Sinergie: ogni coppia attiva è un arco di luce dorata sopra i tetti con impulsi che scorrono (un solo mesh fuso), ogni reparto coinvolto ha una
  // tenda di luce attorno al suo ingombro con il bordo acceso a terra (un solo InstancedMesh) e una piastra dorata sul terreno. Le coppie nuove fanno
  // un lampo con un pallino che corre lungo l'arco e un anello sui due reparti. Il tempo arriva da `uSin.uTempo`, aggiornato nel ciclo che già gira
  // (rotazione, gesti, crescita): le sinergie NON tengono acceso il disegno. Con "riduci movimento" restano ferme, con gli stessi segni.
  const sinGruppo = new THREE.Group();
  scena.add(sinGruppo);
  const geoPallino = new THREE.SphereGeometry(0.16, 10, 8);
  const geoAlone = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const uSin = { uTempo: { value: 0 }, uAnim: { value: ridotto ? 0 : 1 }, uFlash: { value: 0 }, uOro: { value: new THREE.Color('#F0B94A') }, uChiaro: { value: new THREE.Color('#FFF3CF') } };
  const matArco = new THREE.ShaderMaterial({
    uniforms: uSin, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'attribute float aL; attribute float aN; varying float vD; varying float vN; void main() { vD = uv.x * aL; vN = aN; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTempo; uniform float uAnim; uniform float uFlash; uniform vec3 uOro; uniform vec3 uChiaro; varying float vD; varying float vN;
      void main() {
        float f = fract(vD * 0.42 - uTempo * 0.7 * uAnim);
        float picco = pow(max(0.0, 1.0 - abs(f - 0.5) * 2.0), 4.0);
        float fl = uFlash * vN;
        vec3 c = mix(uOro, uChiaro, clamp(picco * 0.95 + fl, 0.0, 1.0));
        gl_FragColor = vec4(c, clamp(0.7 + 0.3 * picco + 0.4 * fl, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const matTenda = new THREE.ShaderMaterial({
    uniforms: uSin, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec2 aInfo; varying float vY; varying float vN; varying float vF; varying float vNy;
      void main() {
        vec4 p = vec4(position, 1.0); vY = position.y; vNy = abs(normal.y); vN = aInfo.x; vF = aInfo.y;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `uniform float uTempo; uniform float uAnim; uniform float uFlash; uniform vec3 uOro; uniform vec3 uChiaro; varying float vY; varying float vN; varying float vF; varying float vNy;
      void main() {
        if (vNy > 0.5) discard;
        float respiro = 0.84 + 0.16 * sin(uTempo * 2.2 + vF * 6.2831) * uAnim;
        float orlo = smoothstep(0.08, 0.0, vY);
        float fl = uFlash * vN;
        float a = (pow(1.0 - vY, 1.5) * 0.42 + orlo * 0.75) * respiro + fl * 0.6 * (1.0 - vY);
        vec3 c = mix(uOro, uChiaro, clamp(orlo * 0.55 + fl * 0.7, 0.0, 1.0));
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const matAlone = new THREE.MeshBasicMaterial({ color: '#F0B94A', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  let sinArchi = null; let sinTende = null; let sinAlone = null;
  let coppieDisegnate = null; // le coppie viste l'ultima volta (per sapere quali sono nuove)
  let sinDaFare = null; // { coppie, pos, silenzioso }: in attesa che finiscano gli scivolamenti
  const impulsi = []; // pallini in corsa
  const anelli = []; // anelli che si allargano sul posto
  let lampoSin = null; // inizio del lampo delle sinergie nuove
  const curvaArco = (a, b) => { // un arco sopra i tetti: alto quanto il più alto dei due più una quota che cresce con la distanza
    const A = new THREE.Vector3(a.x, a.cima + 0.2, a.z), B = new THREE.Vector3(b.x, b.cima + 0.2, b.z);
    const picco = Math.max(a.cima, b.cima) + 0.9 + 0.1 * A.distanceTo(B);
    return new THREE.QuadraticBezierCurve3(A, new THREE.Vector3((a.x + b.x) / 2, picco * 2 - (A.y + B.y) / 2, (a.z + b.z) / 2), B);
  };
  function geoArchi(lista) { // lista: [{ curva, nuovo }] → una sola geometria con la posizione lungo l'arco (uv.x), la lunghezza e il flag "nuovo"
    const parti_ = lista.map(({ curva, nuovo }) => {
      const g = new THREE.TubeGeometry(curva, 28, 0.075, 6, false);
      const n = g.attributes.position.count; const L = curva.getLength();
      g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n).fill(L), 1));
      g.setAttribute('aN', new THREE.BufferAttribute(new Float32Array(n).fill(nuovo ? 1 : 0), 1));
      return g;
    });
    const g = mergeGeometries(parti_); parti_.forEach((x) => x.dispose());
    return g;
  }
  // la cima di un reparto (senza il badge): quanto è alto davvero, dai suoi pezzi
  const cimaDi = (id) => {
    for (const v of oggetti.values()) {
      if (v.obj.userData.reparto !== id || v.obj.userData.cantiere) continue;
      const box = new THREE.Box3(); const t = new THREE.Box3();
      v.obj.traverse((o) => { if (o.isMesh && !o.isSprite) { t.setFromObject(o); if (!t.isEmpty()) box.union(t); } });
      return box.isEmpty() ? 1.6 : Math.max(0.8, box.max.y - (v.obj.position.y - v.yFinale));
    }
    return 1.6;
  };
  // Tenda di luce + piastra a terra per un gruppo di reparti ({ id, x, z, w, h, cima }); `nuoviId` lampeggiano all'attivazione
  function evidenze(lista, nuoviId = new Set()) {
    const geoTenda = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const tende = new THREE.InstancedMesh(geoTenda, matTenda, lista.length);
    const alone = new THREE.InstancedMesh(geoAlone, matAlone, lista.length);
    const info = new Float32Array(lista.length * 2);
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const p = new THREE.Vector3(); const sc = new THREE.Vector3();
    lista.forEach((u, n) => {
      tende.setMatrixAt(n, m.compose(p.set(u.x, 0.02, u.z), q, sc.set(u.w + 0.34, u.cima + 0.5, u.h + 0.34)));
      alone.setMatrixAt(n, m.compose(p.set(u.x, 0.045, u.z), q, sc.set(u.w + 0.9, 1, u.h + 0.9)));
      info[n * 2] = nuoviId.has(u.id) ? 1 : 0; info[n * 2 + 1] = (n * 0.37) % 1;
    });
    geoTenda.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 2));
    tende.frustumCulled = false; alone.frustumCulled = false; // le istanze sono sparse: il riquadro della geometria sola non basta
    alone.renderOrder = 1; tende.renderOrder = 4;
    return { tende, alone };
  }
  function disegnaSinergie({ coppie, pos, silenzioso }) {
    for (const m of [sinArchi, sinTende, sinAlone]) if (m) { sinGruppo.remove(m); if (m !== sinAlone) m.geometry.dispose(); m.dispose?.(); }
    sinArchi = sinTende = sinAlone = null;
    const valide = coppie.filter(([a, b]) => pos.get(a) && pos.get(b));
    // "nuove" si confronta con le coppie chieste l'ultima volta (non con quelle disegnate): chi annulla uno spostamento non fa partire impulsi
    const nuove = silenzioso || ridotto ? [] : coppieNuove(coppieDisegnate, coppie).filter(([a, b]) => pos.get(a) && pos.get(b));
    const chiaveC = (c) => [...c].sort().join('|'); const setNuove = new Set(nuove.map(chiaveC));
    coppieDisegnate = coppie;
    const cime = new Map();
    for (const id of new Set(valide.flat())) cime.set(id, { ...pos.get(id), cima: cimaDi(id) });
    if (valide.length) {
      const archi = valide.map(([i, j]) => ({ curva: curvaArco(cime.get(i), cime.get(j)), nuovo: setNuove.has(chiaveC([i, j])), i, j }));
      sinArchi = new THREE.Mesh(geoArchi(archi), matArco);
      sinArchi.frustumCulled = false; sinArchi.renderOrder = 5;
      ({ tende: sinTende, alone: sinAlone } = evidenze([...cime.values()].map((u, n) => ({ ...u, id: [...cime.keys()][n] })), new Set(nuove.flat())));
      sinGruppo.add(sinAlone, sinTende, sinArchi);
      const ora = performance.now();
      for (const a of archi) if (a.nuovo) {
        const mat = new THREE.MeshBasicMaterial({ color: '#FFF1C8', transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
        const mesh = new THREE.Mesh(geoPallino, mat); scena.add(mesh);
        impulsi.push({ mesh, curva: a.curva, t0: ora, dur: 1250 });
        for (const id of [a.i, a.j]) { const u = cime.get(id); anello(u.x, u.z, Math.max(u.w, u.h) / 2 + 0.3); }
      }
      if (nuove.length) lampoSin = ora;
    }
    sinGruppo.visible = true;
    disegna();
  }
  const sinergieOra = () => { if (sinDaFare && ![...oggetti.values()].some((v) => v.scivola || v.rientra || v.completa || (v.arrivo && !v.attaccato))) { const d = sinDaFare; sinDaFare = null; disegnaSinergie(d); } };
  // un anello che si allarga sul posto (reparto che arriva, spostamento che si posa, cantiere che parte)
  const geoAnello = new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
  function anello(x, z, raggio) {
    if (ridotto) return;
    const mesh = new THREE.Mesh(geoAnello, new THREE.MeshBasicMaterial({ color: '#F0B94A', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.set(x, 0.07, z); scena.add(mesh);
    anelli.push({ mesh, r: raggio, t0: performance.now(), dur: 850 });
    disegna();
  }
  function animaEffetti(ora) {
    let ancora = false;
    for (let i = impulsi.length - 1; i >= 0; i--) {
      const f = impulsi[i]; const t = (ora - f.t0) / f.dur;
      if (t >= 1) { scena.remove(f.mesh); f.mesh.material.dispose(); impulsi.splice(i, 1); continue; }
      const e = Math.max(0, t) ** 0.85;
      f.mesh.position.copy(f.curva.getPoint(Math.min(1, e)));
      f.mesh.material.opacity = 1 - Math.max(0, t) ** 3; f.mesh.scale.setScalar(1 + 0.7 * Math.sin(Math.PI * Math.max(0, t)));
      ancora = true;
    }
    if (lampoSin != null) { // il lampo delle sinergie nuove: sale subito e si spegne in 1,8 s
      const t = (ora - lampoSin) / 1800;
      if (t >= 1) { lampoSin = null; uSin.uFlash.value = 0; } else { uSin.uFlash.value = t < 0.15 ? t / 0.15 : (1 - (t - 0.15) / 0.85) ** 1.5; ancora = true; }
    }
    for (let i = anelli.length - 1; i >= 0; i--) {
      const f = anelli[i]; const t = (ora - f.t0) / f.dur;
      if (t >= 1) { scena.remove(f.mesh); f.mesh.material.dispose(); anelli.splice(i, 1); continue; }
      const e = 1 - (1 - Math.max(0, t)) ** 3;
      f.mesh.scale.setScalar(f.r * (0.6 + 1.1 * e)); f.mesh.material.opacity = 0.85 * (1 - e);
      ancora = true;
    }
    return ancora;
  }

  let viali = null;
  let vialiFirma = '';
  function aggiorna(stato) {
    ultimoStato = stato; ombraSporca = true;
    facciata = FACCIATE[stato.facciata] ?? FACCIATE.acciaio;
    const nuove = parti(stato);
    const scalaFaro = nuove.libero ? 3.6 : 1;
    if (scalaFaro !== faroScala) {
      faroScala = scalaFaro; faro.intensity = luce.faro.i * faroScala;
      if (nuove.libero) { faro.position.set(5, 42, 12); faro.angle = Math.PI / 4.2; faro.distance = 140; if (!leggera) faro.shadow.mapSize.set(2048, 2048); } else { faro.position.set(3, 22, 6); faro.angle = Math.PI / 5; faro.distance = 60; faro.shadow.mapSize.set(1024, 1024); }
      faro.shadow.map?.dispose(); faro.shadow.map = null;
    }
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
    const cantieriFiniti = new Set(); // lavori finiti in questo giro: il reparto vero sale dove c'era il cantiere
    for (const [k, v] of oggetti) {
      if (!chiavi.has(k)) {
        if (v.obj.userData.cantiere) cantieriFiniti.add(v.obj.userData.reparto);
        if (v.ombra) { gruppo.remove(v.ombra); v.ombra.geometry.dispose(); v.ombra.material.dispose(); }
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
    const sollevatoId = stato.terreno?.sollevato ?? null; // il reparto sollevato dallo studente: al suo posto c'è il fantasma, l'originale resta nascosto
    const rientro = rientro_; rientro_ = null;
    for (const p of nuove) {
      const k = chiaveDi(p, stato);
      if (oggetti.has(k)) {
        const v = oggetti.get(k);
        const mobile = p.w && v.obj.userData.reparto && (p.tipo === 'reparto' || p.tipo === 'speciale');
        const nascosto = Boolean(mobile && p.id === sollevatoId);
        if (mobile && nascosto !== Boolean(v.nascosto)) {
          v.nascosto = nascosto; v.obj.visible = !nascosto; v.rientra = null; ombraSporca = true;
          if (!nascosto) { // rimesso giù: annullato torna al suo posto, confermato (e già finito) si posa dove lo studente l'ha messo; se i lavori sono partiti resta dov'è
            const rot0 = -(p.rot ?? 0) * Math.PI / 2; const o0 = v.obj;
            const cambiato = Math.abs(o0.position.x - p.x) > 1e-3 || Math.abs(o0.position.z - p.z) > 1e-3 || Math.abs(o0.rotation.y - rot0) > 1e-3;
            const inViaggio = Boolean(stato.terreno?.arrivi?.[p.id]);
            if (rientro && rientro.id === p.id && !ridotto && !inViaggio) {
              v.rientra = { x0: rientro.x, z0: rientro.z, r0: rientro.rot, y0: rientro.y, x1: p.x, z1: p.z, r1: rot0, t0: performance.now(), anello: cambiato, r: Math.max(p.w, p.h) / 2 };
              o0.position.set(rientro.x, v.yFinale + rientro.y, rientro.z); o0.rotation.y = rientro.rot; sinGruppo.visible = false;
              continue;
            }
          }
        }
        // un reparto che cambia posto scivola nel nuovo (non rifà l'arrivo dall'alto)
        if (mobile && !v.rientra) {
          const rot = -(p.rot ?? 0) * Math.PI / 2; const o = v.obj;
          if (Math.abs(o.position.x - p.x) > 1e-3 || Math.abs(o.position.z - p.z) > 1e-3 || Math.abs(o.rotation.y - rot) > 1e-3) {
            if (ridotto) { o.position.x = p.x; o.position.z = p.z; o.rotation.y = rot; }
            else { v.scivola = { x0: o.position.x, z0: o.position.z, r0: o.rotation.y, x1: p.x, z1: p.z, r1: rot, t0: performance.now(), r: Math.max(p.w, p.h) / 2 }; sinGruppo.visible = false; } // i collegamenti tornano a spostamento finito
          }
        }
        continue;
      }
      let obj;
      if (p.tipo === 'reparto' || p.tipo === 'speciale') {
        const modello = p.tipo === 'reparto' ? modelloReparto(p.id) : modelloSpeciale(p.id);
        if (p.w) { // terreno libero: il modello sta dentro il suo ingombro (la scala segue il lato corto) e ruota di 90° con lui
          modello.scale.setScalar(Math.min(2.2, (0.78 * Math.min(p.w, p.h)) / 1.2));
          obj = new THREE.Group(); obj.add(modello);
          obj.position.set(p.x, 0, p.z); obj.rotation.y = -(p.rot ?? 0) * Math.PI / 2;
          obj.userData.reparto = p.id;
        } else { obj = modello; obj.position.set(p.x, 0, p.z); obj.rotation.y = Math.atan2(p.x, p.z) * 0.15; }
      }
      else if (p.tipo === 'cantiere') { obj = cantiere(p); }
      else if (p.tipo === 'sentieri') { obj = sentieri(p); }
      else obj = p.tipo === 'giardino' ? giardino(p) : p.tipo === 'eliporto' ? eliporto(p) : edificio(p);
      gruppo.add(obj);
      if (p.w && p.id && p.id === sollevatoId && (p.tipo === 'reparto' || p.tipo === 'speciale')) obj.visible = false;
      // le parti nuove: solo i reparti appena costruiti cadono dall'alto. Non al primo disegno (cambio pagina, ricarica), non con "riduci movimento".
      // Anima solo il reparto appena arrivato (caduta dal cielo): il resto dell'ospedale non si deforma e non cambia colore mai.
      const nuovoPezzo = !(prima || ridotto) && p.tipo !== 'cantiere' && (!pianiPrima.has(p.chiave) || pianiPrima.get(p.chiave) !== String(p.piani ?? ''));
      const arrivo = nuovoPezzo && (p.tipo === 'reparto' || p.tipo === 'speciale' || p.tipo === 'eliporto' || p.tipo === 'giardino');
      oggetti.set(k, { obj, nascosto: !obj.visible, nascita: arrivo ? performance.now() : -Infinity, arrivo, completa: false, yFinale: obj.position.y, ancoraAnello: arrivo ? Math.max(p.w ?? 2, p.h ?? 2) / 2 : 0 });
      if (p.tipo === 'cantiere' && !prima && !ridotto) anello(p.x, p.z, Math.max(p.w, p.h) / 2); // i lavori partono: anello sul posto
      if (arrivo) { // in quota, inclinato, con la sua ombra morbida a terra: dal primo fotogramma ha materiali e colori veri
        const v = oggetti.get(k);
        obj.position.y += ALTEZZA_CADUTA; obj.rotation.z = cadutaReparto(0).rotZ; obj.rotation.x = cadutaReparto(0).rotX;
        const mat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.1, depthWrite: false });
        const disco = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), mat);
        disco.position.set(obj.position.x, v.yFinale + 0.06, obj.position.z); disco.renderOrder = 2; disco.frustumCulled = false;
        gruppo.add(disco); v.ombra = disco;
      }
    }
    // sinergie a riposo: posizioni dei reparti finiti, coppie dallo stato (le calcola il motore); se c'è uno scivolamento si aspetta la fine
    {
      const pos = new Map(nuove.filter((p) => (p.tipo === 'reparto' || p.tipo === 'speciale') && p.w && p.id !== sollevatoId).map((p) => [p.id, { x: p.x, z: p.z, w: p.w, h: p.h }]));
      sinDaFare = { coppie: stato.sinergie ?? [], pos, silenzioso: prima || coppieDisegnate === null };
      sinergieOra();
    }
    // ambulanza, auto, elicottero, persone: si rifanno a ogni cambio (sono pochi)
    if (arredo) { scena.remove(arredo.gruppo); arredo = null; }
    if (modelli) {
      const e = nuove.find((p) => p.tipo === 'eliporto');
      arredo = arredi(modelli, {
        indiceStadio: stato.indiceStadio ?? 0, reparti: stato.reparti ?? [], ridotto,
        eliporto: e ? { x: e.x ?? 0, y: e.y * 0.9 + 0.12 + 0.11, z: e.z ?? 0 } : null,
        // il piazzale davanti all'ospedale: dal fronte degli edifici del corpo (ingresso compreso) fino ai padiglioni
        zona: { x0: -6.5, x1: 6.5, z0: Math.max(0, ...nuove.filter((q) => q.tipo === 'edificio').map((q) => q.z + q.d / 2)) + 0.9, z1: 7.6 },
        ostacoli: ostacoliAlSuolo(scena, arredo?.gruppo),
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
    if (modifica_) return; // mentre si piazza, la camera la guida lo studente
    const box = new THREE.Box3();
    for (const [k, { obj, yFinale, arrivo, attaccato }] of oggetti) { if (k.startsWith('giardino')) continue; const s = obj.scale.y, y = obj.position.y; obj.scale.y = 1; if (arrivo && !attaccato) { obj.position.y = yFinale; obj.updateMatrixWorld(true); } box.expandByObject(obj); obj.scale.y = s; obj.position.y = y; obj.updateMatrixWorld(true); } // un reparto in caduta conta dov'è atterrato, non in quota
    if (box.isEmpty()) return;
    const sfera = box.getBoundingSphere(new THREE.Sphere());
    const raggio = Math.max(3.5, sfera.radius);
    const forma = camera.aspect < 1 ? 1 / camera.aspect : 1; // schermo stretto: più lontano
    const chiave = raggio * forma;
    if (Math.abs(chiave - raggioPrima) < 0.2) return;
    raggioPrima = chiave;
    // margine del 30%: il piano circolare sotto l'ospedale esce dalla sfera degli oggetti e non deve tagliarsi ai bordi
    const distanza = 1.3 * (vicino ? Math.min(40, Math.max(13, raggio * 1.9 + 7) * Math.min(forma, 1.3)) : Math.min(ultimoStato?.terreno ? 92 : 52, Math.max(24, raggio * 2.2 + 16) * forma));
    controlli.minDistance = distanza * 0.7;
    controlli.maxDistance = distanza * 1.3;
    controlli.target.set(0, Math.min(3.2, sfera.center.y * 0.8 + 0.6), 0);
    const dir = camera.position.clone().sub(controlli.target).normalize();
    camera.position.copy(controlli.target).addScaledVector(dir, distanza);
    controlli.update();
  }

  // ---- Piazzamento sul terreno libero (dopo l'attivazione) ----
  // Il reparto "fantasma" segue il dito (o il mouse) sulla griglia: verde se il posto è valido, rosso se no. Un dito sul fantasma lo trascina,
  // un dito altrove sposta la mappa (due dita: zoom e spostamento). Un tocco su un punto libero porta il fantasma lì; le frecce e "R" da tastiera
  // e i tasti sulla barra fanno lo stesso senza trascinare. Chi valida è sempre il motore (src/core/terreno.js), passato come `valida`.
  const raggio_ = new THREE.Raycaster();
  const suolo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmp = new THREE.Vector3();
  const sulSuolo = (e) => { // cella continua sotto il dito (0..CELLE), o null se guarda sopra l'orizzonte
    const r = renderer.domElement.getBoundingClientRect();
    raggio_.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    return raggio_.ray.intersectPlane(suolo, tmp) ? { x: tmp.x + META, z: tmp.z + META } : null;
  };
  const rettDi = (id, p) => { const d = dimensioni(id, p.rot); return { c0: p.c, r0: p.r, c1: p.c + d.w, r1: p.r + d.h }; };
  function apriModifica(cfg) {
    chiudiModifica();
    const { id } = cfg;
    const sovra = new THREE.Group();
    scena.add(sovra);
    const mat = (colore, opacita) => new THREE.MeshBasicMaterial({ color: colore, transparent: true, opacity: opacita, depthWrite: false, side: THREE.DoubleSide });
    const piano = (q, colore, opacita, y) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(q.c1 - q.c0, q.r1 - q.r0), mat(colore, opacita));
      m.rotation.x = -Math.PI / 2; m.position.set((q.c0 + q.c1) / 2 - META, y, (q.r0 + q.r1) / 2 - META);
      sovra.add(m); return m;
    };
    piano(AREA, '#FFFFFF', 0.05, 0.02);
    const pts = [];
    for (let c = AREA.c0; c <= AREA.c1; c++) pts.push(c - META, 0.04, AREA.r0 - META, c - META, 0.04, AREA.r1 - META);
    for (let r = AREA.r0; r <= AREA.r1; r++) pts.push(AREA.c0 - META, 0.04, r - META, AREA.c1 - META, 0.04, r - META);
    sovra.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: '#BFEFE2', transparent: true, opacity: 0.22 })));
    piano(CORPO, '#E5484D', 0.18, 0.05); // il corpo dell'ospedale: non si costruisce
    piano(INGRESSO, '#F0B94A', 0.2, 0.05); // il viale d'ingresso: resta libero
    for (const q of cfg.altri ?? []) piano(q, '#FFFFFF', 0.14, 0.05);
    if (cfg.da) piano(rettDi(id, cfg.da), '#F0B94A', 0.3, 0.06); // da dove parte (spostamento)

    const fantasma = new THREE.Group();
    sovra.add(fantasma);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat('#36D995', 0.55));
    base.rotation.x = -Math.PI / 2; base.position.y = 0.08;
    // cornice del fantasma: piena se il posto è valido, tratteggiata se no (segnale che non dipende dal colore)
    const cornice = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineDashedMaterial({ color: '#36D995', dashSize: 100, gapSize: 0.0001 }));
    cornice.computeLineDistances();
    cornice.rotation.x = -Math.PI / 2; cornice.position.y = 0.1;
    const ombraDisco = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthWrite: false }));
    ombraDisco.rotation.x = -Math.PI / 2; ombraDisco.position.y = 0.09; // l'ombra più ampia del reparto sollevato
    const dir = new THREE.Group();
    const modello = SPECIALI.some((x) => x.id === id) ? modelloSpeciale(id) : modelloReparto(id);
    const faders = []; // [materiale, opacità piena]: la comparsa dissolve il fantasma
    modello.traverse((o) => {
      if (o.isSprite) { o.visible = false; return; }
      if (!o.material) return;
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { m.transparent = true; m.opacity = 0.82; m.depthWrite = false; faders.push([m, 0.82]); }
      o.castShadow = false;
    });
    dir.add(modello);
    faders.push([base.material, 0.55], [cornice.material, 1]);
    fantasma.add(ombraDisco, base, cornice, dir);
    const collegamenti = new THREE.Group();
    sovra.add(collegamenti);

    // la camera in modifica: si sposta con un dito, si zooma con due, niente rotazione automatica
    const salvato = { pan: controlli.enablePan, tasti: { ...controlli.mouseButtons }, tocchi: { ...controlli.touches }, min: controlli.minDistance, max: controlli.maxDistance, auto: controlli.autoRotate, tocco: renderer.domElement.style.touchAction, spazio: controlli.screenSpacePanning };
    clearTimeout(ripresa);
    controlli.autoRotate = false;
    controlli.enablePan = true; controlli.screenSpacePanning = false;
    controlli.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controlli.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    controlli.minDistance = 12; controlli.maxDistance = 96;
    renderer.domElement.style.touchAction = 'none';
    const limita = () => { // il bersaglio resta sul terreno: la camera segue lo stesso scarto
      const t = controlli.target; const x = Math.max(-15, Math.min(15, t.x)), z = Math.max(-15, Math.min(15, t.z));
      if (x !== t.x || z !== t.z) { camera.position.x += x - t.x; camera.position.z += z - t.z; t.x = x; t.z = z; }
    };
    controlli.addEventListener('change', limita);

    // collisione: oltre al rosso, una X sopra l'edificio che dà il problema (o sul fantasma) e il suo ingombro tratteggiato
    const cx = document.createElement('canvas'); cx.width = 64; cx.height = 64;
    { const g = cx.getContext('2d'); g.fillStyle = 'rgba(43,10,12,0.92)'; g.beginPath(); g.arc(32, 32, 29, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#E5484D'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#FFFFFF'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(20, 20); g.lineTo(44, 44); g.moveTo(44, 20); g.lineTo(20, 44); g.stroke(); }
    const texX = new THREE.CanvasTexture(cx); texX.colorSpace = THREE.SRGBColorSpace;
    const segnoX = new THREE.Sprite(new THREE.SpriteMaterial({ map: texX, depthTest: false, transparent: true }));
    segnoX.scale.setScalar(1.5); segnoX.renderOrder = 10; segnoX.visible = false;
    const segnoRett = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineDashedMaterial({ color: '#E5484D', dashSize: 0.07, gapSize: 0.05, depthTest: false }));
    segnoRett.computeLineDistances(); segnoRett.rotation.x = -Math.PI / 2; segnoRett.position.y = 0.14; segnoRett.visible = false; segnoRett.renderOrder = 9;
    sovra.add(segnoX, segnoRett);
    function aggiornaSegno(e) {
      if (!e || e.ok) { segnoX.visible = false; segnoRett.visible = false; return; }
      const q = e.con ? (cfg.altri ?? []).find((x) => x.id === e.con) : null;
      if (q) {
        segnoRett.position.set((q.c0 + q.c1) / 2 - META, 0.14, (q.r0 + q.r1) / 2 - META); segnoRett.scale.set(q.c1 - q.c0 - 0.1, q.r1 - q.r0 - 0.1, 1); segnoRett.visible = true;
        segnoX.position.set((q.c0 + q.c1) / 2 - META, 2.6, (q.r0 + q.r1) / 2 - META);
      } else { segnoRett.visible = false; const cc = centro(id, pos); segnoX.position.set(cc.x, 2.6, cc.z); }
      segnoX.visible = true;
    }
    // animazioni del fantasma (tutte spente con "riduci movimento": restano gli stati statici e i segnali non cromatici)
    let comparsa = null; let scatto = null; let scuoti = null; let alzo = 0; let vAlzo = 0; let alzoT = 0; let ultimoT = performance.now();
    const applicaFade = (f) => { for (const [m, b] of faders) m.opacity = b * f; };
    const applicaAlzo = () => { dir.position.y = alzo; ombraDisco.material.opacity = 0.32 * Math.min(1, alzo / 0.6); const k = 1 + alzo * 0.7; const d = misure(); ombraDisco.scale.set(d.w * 0.5 * k, d.h * 0.5 * k, 1); };
    const solleva = (si) => { alzoT = si ? 0.6 : 0; if (ridotto) { alzo = alzoT; applicaAlzo(); } disegna(); };
    function animaModifica(ora) {
      const dt = Math.min(0.05, Math.max(0, (ora - ultimoT) / 1000)); ultimoT = ora;
      let ancora = false;
      if (comparsa != null) { // compare: scala 0,85 → 1 e dissolvenza
        const t = Math.min(1, (ora - comparsa) / 260); const e = esce(t);
        fantasma.scale.setScalar(0.85 + 0.15 * e); applicaFade(e);
        if (t >= 1) { comparsa = null; fantasma.scale.setScalar(1); applicaFade(1); } else ancora = true;
      }
      // sollevamento e posa: una molla un po' elastica (ritorno al rilascio)
      if (alzo !== alzoT || vAlzo !== 0) {
        const n = Math.max(1, Math.ceil(dt / 0.008)); const h = dt / n;
        for (let i = 0; i < n; i++) { vAlzo += (-320 * (alzo - alzoT) - 19 * vAlzo) * h; alzo += vAlzo * h; if (alzo < 0) { alzo = 0; vAlzo = Math.max(0, -vAlzo * 0.25); } }
        if (Math.abs(alzo - alzoT) < 0.003 && Math.abs(vAlzo) < 0.02) { alzo = alzoT; vAlzo = 0; } else ancora = true;
        applicaAlzo();
      }
      if (scatto != null) { // al cambio di cella: un piccolo ritorno elastico
        const t = (ora - scatto) / 320;
        if (t >= 1) { scatto = null; dir.scale.set(1, 1, 1); } else { const k = 0.05 * Math.sin(t * Math.PI * 2.4) * (1 - t); dir.scale.set(1 + k, 1 - k, 1 + k); ancora = true; }
      }
      if (scuoti != null) { // collisione: oscillazione breve
        const t = (ora - scuoti) / 340;
        if (t >= 1) { scuoti = null; dir.position.x = 0; } else { dir.position.x = Math.sin(t * Math.PI * 6) * 0.14 * (1 - t); ancora = true; }
      }
      return ancora;
    }
    let pos = normalizzaPos(cfg.pos);
    let esito = null;
    const misure = () => dimensioni(id, pos.rot);
    function imposta(nuova, notifica = true) {
      ombraSporca = true;
      const d0 = dimensioni(id, nuova.rot);
      const prima = pos;
      pos = { c: Math.max(AREA.c0 - 3, Math.min(AREA.c1 + 3 - d0.w, Math.round(nuova.c))), r: Math.max(AREA.r0 - 3, Math.min(AREA.r1 + 3 - d0.h, Math.round(nuova.r))), rot: nuova.rot ? 1 : 0 };
      if (prima && esito && prima.c === pos.c && prima.r === pos.r && prima.rot === pos.rot) return; // stessa cella: niente da rifare
      const d = misure(); const cc = centro(id, pos);
      fantasma.position.set(cc.x, 0, cc.z);
      base.scale.set(d.w - 0.1, d.h - 0.1, 1); cornice.scale.set(d.w - 0.1, d.h - 0.1, 1);
      dir.rotation.y = -pos.rot * Math.PI / 2;
      modello.scale.setScalar(Math.min(2.2, (0.78 * Math.min(d.w, d.h)) / 1.2));
      const esitoPrima = esito;
      esito = cfg.valida(pos);
      const colore = esito.ok ? '#36D995' : '#E5484D';
      base.material.color.set(colore); cornice.material.color.set(colore);
      cornice.material.dashSize = esito.ok ? 100 : 0.07; cornice.material.gapSize = esito.ok ? 0.0001 : 0.05; // tratteggio se il posto non va
      if (!ridotto && prima && esitoPrima) {
        const ora = performance.now();
        if (prima.c !== pos.c || prima.r !== pos.r || prima.rot !== pos.rot) scatto = ora;
        if (!esito.ok && (esitoPrima.ok || esitoPrima.con !== esito.con || esitoPrima.codice !== esito.codice)) scuoti = ora;
      }
      aggiornaSegno(esito); applicaAlzo();
      // le sinergie che nascerebbero qui: un arco dal fantasma a ogni partner e i partner accesi (tenda e piastra), che si aggiornano a ogni cella
      for (const m of collegamenti.children.slice()) { collegamenti.remove(m); if (m.geometry !== geoAlone) m.geometry.dispose(); }
      if (esito.ok) {
        const elenco = (esito.partner ?? []).filter((pid) => cfg.posti?.[pid]);
        if (elenco.length) {
          let cimaF = 1.6; { const box = new THREE.Box3(); const t = new THREE.Box3(); modello.traverse((o) => { if (o.isMesh && !o.isSprite) { t.setFromObject(o); if (!t.isEmpty()) box.union(t); } }); if (!box.isEmpty()) cimaF = Math.max(0.8, box.max.y - dir.position.y); }
          const A = { x: cc.x, z: cc.z, cima: cimaF };
          const lista = elenco.map((pid) => { const q = cfg.posti[pid]; const c = centro(pid, q); const dd = dimensioni(pid, q.rot); return { id: pid, x: c.x, z: c.z, w: dd.w, h: dd.h, cima: cimaDi(pid) }; });
          const arco = new THREE.Mesh(geoArchi(lista.map((u) => ({ curva: curvaArco(A, u), nuovo: false }))), matArco); arco.frustumCulled = false; arco.renderOrder = 5;
          const { tende, alone } = evidenze(lista);
          collegamenti.add(alone, tende, arco);
        }
      }
      if (notifica) cfg.onCambia?.({ ...pos }, esito);
      disegna();
    }
    imposta(pos, true);
    const dalDito = Boolean(sollevato && !sollevato.adottato); // spostamento nato da una pressione prolungata: la camera non si tocca, il reparto è già sotto il dito
    if (dalDito) { alzo = 0.6; alzoT = 0.6; applicaAlzo(); } // parte già sollevato
    if (!ridotto) {
      comparsa = dalDito ? null : performance.now(); ultimoT = performance.now();
      if (comparsa != null) { applicaFade(0); fantasma.scale.setScalar(0.85); }
      animaMod_ = animaModifica;
    }

    // inquadratura: sul fantasma, abbastanza vicino da toccare i reparti anche su telefono
    if (!dalDito) {
      const cc = centro(id, pos);
      controlli.target.set(Math.max(-15, Math.min(15, cc.x)), 0, Math.max(-15, Math.min(15, cc.z)));
      const dist = Math.min(78, Math.max(30, 8.5 / (0.2867 * Math.min(camera.aspect, 1.4))));
      const verso = camera.position.clone().sub(controlli.target); verso.y = Math.max(verso.y, 0.55 * verso.length());
      camera.position.copy(controlli.target).addScaledVector(verso.normalize(), dist);
      controlli.update();
    }

    // trascinamento del fantasma
    const el = renderer.domElement;
    const attivi = new Set();
    let tr = null; // { id, scarto }
    let tocco = null; // un tocco su un punto libero
    let ultimo = null; let scorre = 0;
    const centroCella = () => { const d = misure(); return { x: pos.c + d.w / 2, z: pos.r + d.h / 2 }; };
    const sulFantasma = (e, cella) => {
      const d = misure();
      if (cella && cella.x >= pos.c - 0.6 && cella.x <= pos.c + d.w + 0.6 && cella.z >= pos.r - 0.6 && cella.z <= pos.r + d.h + 0.6) return true;
      const r = el.getBoundingClientRect(); const cc = centro(id, pos);
      tmp.set(cc.x, 0.4, cc.z).project(camera);
      return Math.hypot(((tmp.x + 1) / 2) * r.width + r.left - e.clientX, ((1 - tmp.y) / 2) * r.height + r.top - e.clientY) < 38; // calamita per le dita
    };
    const portaA = (cella, scarto = { x: 0, z: 0 }) => { const d = misure(); imposta({ c: cella.x - scarto.x - d.w / 2, r: cella.z - scarto.z - d.h / 2, rot: pos.rot }); };
    const giu = (e) => {
      attivi.add(e.pointerId);
      if (attivi.size > 1) { if (tr) { tr = null; controlli.enabled = true; } tocco = null; return; } // due dita: è zoom, non trascinamento
      const cella = sulSuolo(e);
      if (cella && sulFantasma(e, cella)) {
        const c = centroCella(); const d = misure(); const lim = Math.max(d.w, d.h) / 2 + 1;
        tr = { id: e.pointerId, scarto: { x: Math.max(-lim, Math.min(lim, cella.x - c.x)), z: Math.max(-lim, Math.min(lim, cella.z - c.z)) } };
        controlli.enabled = false; e.stopImmediatePropagation(); e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch { /* il browser può rifiutare */ }
        solleva(true);
        disegna();
      } else tocco = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    };
    const scorrimento = (t) => { // vicino al bordo mentre si trascina: la mappa scorre
      if (!tr || !ultimo) { scorre = 0; return; }
      const r = el.getBoundingClientRect(); const m = 46;
      const vx = ultimo.clientX < r.left + m ? -1 : ultimo.clientX > r.right - m ? 1 : 0;
      const vy = ultimo.clientY < r.top + m ? -1 : ultimo.clientY > r.bottom - m ? 1 : 0;
      if (vx || vy) {
        const avanti = controlli.target.clone().sub(camera.position); avanti.y = 0; avanti.normalize();
        const destra = new THREE.Vector3().crossVectors(avanti, new THREE.Vector3(0, 1, 0)).normalize();
        const passo = 0.22;
        controlli.target.addScaledVector(destra, vx * passo).addScaledVector(avanti, -vy * passo);
        camera.position.addScaledVector(destra, vx * passo).addScaledVector(avanti, -vy * passo);
        limita(); const cella = sulSuolo(ultimo); if (cella) portaA(cella, tr.scarto);
        scorre = requestAnimationFrame(scorrimento);
      } else scorre = 0;
    };
    const muovi = (e) => {
      if (tr && e.pointerId === tr.id) {
        ultimo = e; const cella = sulSuolo(e); if (cella) portaA(cella, tr.scarto);
        if (!scorre) scorre = requestAnimationFrame(scorrimento);
      } else if (tocco && e.pointerId === tocco.id && Math.hypot(e.clientX - tocco.x, e.clientY - tocco.y) > 8) tocco = null;
    };
    const su = (e) => {
      attivi.delete(e.pointerId);
      if (tr && e.pointerId === tr.id) { tr = null; controlli.enabled = true; cancelAnimationFrame(scorre); scorre = 0; solleva(false); return; }
      if (tocco && e.pointerId === tocco.id && e.type === 'pointerup' && performance.now() - tocco.t < 450) { const cella = sulSuolo(e); if (cella) portaA(cella); }
      tocco = null;
    };
    el.addEventListener('pointerdown', giu, { capture: true });
    el.addEventListener('pointermove', muovi);
    el.addEventListener('pointerup', su); el.addEventListener('pointercancel', su);
    const tasto = (e) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (passo) { e.preventDefault(); imposta({ ...pos, c: pos.c + passo[0], r: pos.r + passo[1] }); }
      else if (e.key === 'r' || e.key === 'R') { ruota(); }
    };
    window.addEventListener('keydown', tasto);
    if (dalDito) { // il dito che ha sollevato il reparto continua a trascinarlo, senza doverlo rialzare
      sollevato.adottato = true; attivi.add(sollevato.pointerId);
      tr = { id: sollevato.pointerId, scarto: sollevato.scarto ?? { x: 0, z: 0 } };
      ultimo = { clientX: sollevato.x, clientY: sollevato.y, pointerId: sollevato.pointerId };
      controlli.enabled = false;
      try { el.setPointerCapture(sollevato.pointerId); } catch { /* già catturato da OrbitControls */ }
    }
    function ruota() {
      const d = misure(); const cx = pos.c + d.w / 2, cz = pos.r + d.h / 2; const rot = pos.rot ? 0 : 1; const n = dimensioni(id, rot);
      imposta({ c: cx - n.w / 2, r: cz - n.h / 2, rot });
    }
    const controllo = {
      posizione: () => ({ ...pos }),
      esito: () => esito,
      imposta: (p) => imposta(p),
      sposta: (dc, dr) => imposta({ ...pos, c: pos.c + dc, r: pos.r + dr }),
      ruota,
      chiudi() {
        if (modifica_ !== controllo) return;
        rientro_ = { id, x: fantasma.position.x, z: fantasma.position.z, rot: dir.rotation.y, y: dir.position.y };
        modifica_ = null; animaMod_ = null;
        cancelAnimationFrame(scorre);
        el.removeEventListener('pointerdown', giu, { capture: true });
        el.removeEventListener('pointermove', muovi); el.removeEventListener('pointerup', su); el.removeEventListener('pointercancel', su);
        window.removeEventListener('keydown', tasto);
        controlli.removeEventListener('change', limita);
        controlli.enabled = true; controlli.enablePan = salvato.pan; controlli.screenSpacePanning = salvato.spazio;
        controlli.mouseButtons = salvato.tasti; controlli.touches = salvato.tocchi;
        controlli.minDistance = salvato.min; controlli.maxDistance = salvato.max;
        el.style.touchAction = salvato.tocco;
        scena.remove(sovra);
        texX.dispose();
        sovra.traverse((o) => { o.geometry?.dispose?.(); for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (m !== matArco && m !== matTenda && m !== matAlone) m.dispose(); });
        controlli.autoRotate = !ridotto;
        raggioPrima = 0; inquadra(); disegna();
      },
    };
    modifica_ = controllo;
    return controllo;
  }
  function chiudiModifica() { modifica_?.chiudi(); }
  const normalizzaPos = (p) => ({ c: Math.round(p?.c ?? 0), r: Math.round(p?.r ?? 0), rot: p?.rot ? 1 : 0 });

  // il tocco su un reparto (fuori dalla modifica): lo seleziona. Una pressione prolungata (≥ 450 ms, dito fermo) su un reparto finito lo solleva e
  // avvia lo spostamento: la callback `sulSollevamento(id)` decide se si può (torna false se no) e il trascinamento continua con lo stesso dito.
  // Un tocco breve apre la scheda come prima. Un secondo dito o un movimento oltre 7 px annullano l'attesa: niente pan o pinch rubati.
  let sulTocco_ = null;
  {
    let giuA = null; let attesa = null; let ultimaPos = null; const dita = new Set();
    const el = renderer.domElement;
    const sotto = (e) => {
      const r = el.getBoundingClientRect();
      raggio_.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      for (const c of raggio_.intersectObjects(gruppo.children, true)) { let o = c.object; while (o && o.userData.reparto === undefined) o = o.parent; if (o) return o; }
      return null;
    };
    const smetti = () => { clearTimeout(attesa); attesa = null; };
    const scatta = (pid) => {
      attesa = null;
      if (!giuA || modifica_ || !sulSollevamento_ || !ultimaPos) return;
      if (!deveSollevare(performance.now() - giuA.t, Math.hypot(ultimaPos.x - giuA.x, ultimaPos.y - giuA.y))) return;
      const o = sotto({ clientX: giuA.x, clientY: giuA.y });
      if (!o || o.userData.cantiere) return;
      const cella = sulSuolo({ clientX: giuA.x, clientY: giuA.y });
      const lim = 1.6; // il dito resta dov'è rispetto al reparto: lo scarto dal suo centro
      const scarto = cella ? { x: Math.max(-lim, Math.min(lim, cella.x - (o.position.x + META))), z: Math.max(-lim, Math.min(lim, cella.z - (o.position.z + META))) } : { x: 0, z: 0 };
      sollevato = { pointerId: pid, x: ultimaPos.x, y: ultimaPos.y, scarto, adottato: false };
      controlli.enabled = false; // nessun giro mentre il reparto si solleva
      let si = false;
      try { si = sulSollevamento_(o.userData.reparto) !== false; } catch { si = false; }
      if (!si) { sollevato = null; controlli.enabled = true; return; }
      giuA = null; // il rilascio non apre la scheda
    };
    const g = (e) => {
      dita.add(e.pointerId);
      smetti();
      giuA = { x: e.clientX, y: e.clientY, t: performance.now() }; ultimaPos = { x: e.clientX, y: e.clientY };
      if (modifica_ || !sulSollevamento_ || dita.size > 1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const o = sotto(e);
      if (!o || o.userData.cantiere) return;
      for (const v of oggetti.values()) if (v.obj === o && (v.scivola || (v.arrivo && !v.attaccato))) return; // un reparto in movimento non si solleva
      attesa = setTimeout(() => scatta(e.pointerId), LONG_PRESS_MS);
    };
    const m = (e) => {
      if (!ultimaPos) return;
      ultimaPos = { x: e.clientX, y: e.clientY };
      if (sollevato) { sollevato.x = e.clientX; sollevato.y = e.clientY; return; }
      if (attesa && giuA && !deveSollevare(LONG_PRESS_MS, Math.hypot(e.clientX - giuA.x, e.clientY - giuA.y))) smetti(); // il dito si è mosso: è un trascinamento
    };
    const u = (e) => {
      dita.delete(e.pointerId);
      smetti();
      if (sollevato) { // pressione prolungata finita: se la modifica non ha mai preso il dito, la mappa torna libera
        const s = sollevato; sollevato = null;
        if (!modifica_ && s) controlli.enabled = true;
        giuA = null; return;
      }
      if (e.type === 'pointercancel') { giuA = null; return; }
      if (!giuA || modifica_ || !sulTocco_) return;
      const vicino_ = Math.hypot(e.clientX - giuA.x, e.clientY - giuA.y) < 7 && performance.now() - giuA.t < 450;
      giuA = null; if (!vicino_) return;
      const o = sotto(e);
      if (o) sulTocco_(o.userData.reparto);
    };
    el.addEventListener('pointerdown', g);
    el.addEventListener('pointermove', m);
    el.addEventListener('pointerup', u);
    el.addEventListener('pointercancel', u);
    // su iPhone e iPad il dito che trascina dopo la pressione non deve far scorrere la pagina
    el.addEventListener('touchmove', (e) => { if (sollevato && e.cancelable) e.preventDefault(); }, { passive: false });
  }

  const SCIVOLA_MS = 650;
  const RIENTRO_MS = 620;
  const esce = (t) => 1 - (1 - t) ** 3;
  // Polvere all'impatto: 6-8 nuvolette low-poly che si allargano e rimpiccioliscono; geometria e materiale temporanei si liberano alla fine.
  const nuvole = [];
  let rinculo = 0;
  function sbuffo(x, z, raggio, ora) {
    const geo = new THREE.IcosahedronGeometry(0.2, 0);
    const mat = new THREE.MeshBasicMaterial({ color: '#E6EEEA', transparent: true, opacity: 0.85, depthWrite: false });
    const g = new THREE.Group(); g.position.set(x, 0.16, z); g.renderOrder = 3;
    const puffs = [];
    for (let i = 0; i < POLVERE_N; i++) {
      const a = (i / POLVERE_N) * Math.PI * 2 + 0.3;
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); puffs.push({ m, dx: Math.cos(a), dz: Math.sin(a) });
    }
    gruppo.add(g); nuvole.push({ t0: ora, g, geo, mat, puffs, raggio: Math.max(0.5, raggio) });
  }
  function animaPolvere(ora) {
    let ancora = false;
    for (let i = nuvole.length - 1; i >= 0; i--) {
      const n = nuvole[i]; const d = polvereReparto(ora - n.t0);
      if (d.fine) { gruppo.remove(n.g); n.geo.dispose(); n.mat.dispose(); nuvole.splice(i, 1); continue; }
      n.mat.opacity = d.opacita;
      for (const { m, dx, dz } of n.puffs) { const r = n.raggio * (0.7 + 0.8 * d.fuori); m.position.set(dx * r, 0.25 * d.fuori, dz * r); m.scale.setScalar(Math.max(0.0001, d.scala) * (0.9 + 0.3 * n.raggio)); }
      ancora = true;
    }
    return ancora;
  }
  function anima(ora) {
    let ancora = false;
    for (const v of oggetti.values()) {
      const { obj, nascita } = v;
      if (v.scivola) { // lo spostamento: il reparto si alza un poco, scivola e si posa
        const s = v.scivola; const t = Math.min(1, (ora - s.t0) / SCIVOLA_MS); const e = esce(t);
        const dr = ((s.r1 - s.r0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        obj.position.set(s.x0 + (s.x1 - s.x0) * e, v.yFinale + 0.6 * Math.sin(Math.PI * t), s.z0 + (s.z1 - s.z0) * e); obj.rotation.y = s.r0 + dr * e;
        if (t >= 1) { obj.position.y = v.yFinale; v.scivola = null; anello(s.x1, s.z1, s.r); sinergieOra(); } else ancora = true;
      }
      if (v.rientra) { // annullato: dal punto in cui era il fantasma il reparto scende al suo posto con una breve molla (niente lampo né anello di costruzione)
        const s = v.rientra; const t = Math.min(1, (ora - s.t0) / RIENTRO_MS); const e = esce(Math.min(1, t * 1.15));
        const dr = ((s.r1 - s.r0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const rimbalzo = t > 0.62 ? 0.07 * Math.sin(Math.PI * (t - 0.62) / 0.38) * (1 - (t - 0.62) / 0.38) : 0;
        obj.position.set(s.x0 + (s.x1 - s.x0) * e, v.yFinale + s.y0 * (1 - e) + rimbalzo, s.z0 + (s.z1 - s.z0) * e); obj.rotation.y = s.r0 + dr * e;
        const q = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.55) / 0.3))); obj.scale.set(1 + 0.06 * q, 1 - 0.1 * q, 1 + 0.06 * q);
        if (t >= 1) { obj.position.set(s.x1, v.yFinale, s.z1); obj.rotation.y = s.r1; obj.scale.set(1, 1, 1); v.rientra = null; if (s.anello) anello(s.x1, s.z1, s.r); sinergieOra(); } else ancora = true;
      }
      if (nascita === -Infinity) continue;
      if (v.arrivo && !v.attaccato) { // caduta dal cielo, impatto con schiacciata, polvere e rinculo: solo il reparto nuovo
        const ms = ora - nascita; const c = cadutaReparto(ms);
        obj.position.y = v.yFinale + c.y; obj.rotation.x = c.rotX; obj.rotation.z = c.rotZ; obj.scale.set(c.scala[0], c.scala[1], c.scala[2]);
        if (v.ombra) { v.ombra.material.opacity = c.ombra.opacita; v.ombra.scale.setScalar(Math.max(0.3, v.ancoraAnello * 0.95 * c.ombra.raggio)); }
        if (c.impatto && !v.impatto) { v.impatto = ora; sbuffo(obj.position.x, obj.position.z, v.ancoraAnello * 0.8, ora); }
        if (c.thud < rinculo) rinculo = c.thud;
        if (c.fine) {
          obj.position.y = v.yFinale; obj.rotation.x = 0; obj.rotation.z = 0; obj.scale.set(1, 1, 1);
          if (v.ombra) { gruppo.remove(v.ombra); v.ombra.geometry.dispose(); v.ombra.material.dispose(); v.ombra = null; }
          v.attaccato = ora; sinergieOra();
        } else ancora = true;
      }
    }
    if (scena.position.y !== rinculo) { scena.position.y = rinculo; ombraSporca = true; }
    rinculo = 0;
    if (animaPolvere(ora)) ancora = true;
    if (animaEffetti(ora)) ancora = true;
    if (animaMod_ && animaMod_(ora)) ancora = true;
    return ancora;
  }

  let attivo = true;
  let inVista = true;
  // Scena pesante (tanti reparti: centinaia di chiamate di disegno) e ferma salvo la rotazione lenta: 30 fotogrammi al secondo bastano (3,6° al secondo)
  // e dimezzano il lavoro della GPU e la batteria. Durante un gesto, un'animazione o la modifica si torna al ritmo pieno; la rotazione resta
  // alla stessa velocità perché con il ritmo ridotto si passa il tempo trascorso a OrbitControls.
  let pesante = false; let ultimoDisegno = 0;
  function giro(ora) {
    // con un foglio aperto che copre la scena: niente disegno (M-12); con modifica in corso si continua.
    // Se la scena sta dentro il foglio (l'ospedale di un amico) è visibile e deve disegnare, altrimenti resta vuota.
    const dentroFoglio = Boolean(renderer.domElement.closest('[role="dialog"]'));
    if (!vicino && fogliAperti() > 0 && !dentroFoglio && !modifica_) { renderer.setAnimationLoop(null); return; }
    const t = ora ?? performance.now();
    const crescita = anima(t) || animaLuce(t);
    const animando = Boolean(crescita || animaMod_ || modifica_);
    if (saltaFotogramma({ pesante, autoRotate: controlli.autoRotate, animando, ultimoMs: ultimoDisegno, oraMs: t })) return;
    const calmo = pesante && controlli.autoRotate && !animando;
    const dtCalmo = calmo && ultimoDisegno ? Math.min(0.1, (t - ultimoDisegno) / 1000) : null;
    ultimoDisegno = t;
    if (!ridotto && uSin) uSin.uTempo.value = t / 1000; // gli impulsi delle sinergie scorrono quando il ciclo gira già
    const dt = Math.min(0.1, orologio.getDelta());
    arredo?.aggiorna(dt);
    if (!ridotto) animaAcqua(t / 1000);
    const muove = dtCalmo != null ? controlli.update(dtCalmo) : controlli.update();
    // gli arrivi sono fluidi; le persone che camminano hanno un'ombra piccola: ogni 300 ms bastano
    if (ombraSporca || (crescita && t - ultimaOmbra > 60)) { renderer.shadowMap.needsUpdate = true; ultimaOmbra = t; ombraSporca = false; }
    renderer.render(scena, camera);
    pesante = scenaPesante(renderer.info.render.calls);
    // il ciclo gira solo quando serve: rotazione automatica, smorzamento o crescita
    if (attivo && inVista && (controlli.autoRotate || muove || crescita || arredo?.vivo)) renderer.setAnimationLoop(giro);
    else renderer.setAnimationLoop(null);
  }
  const disegna = () => { if (attivo) renderer.setAnimationLoop(giro); };
  const smettiFogli = ascoltaFogli(() => { if (!vicino && fogliAperti() === 0) disegna(); });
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
    modifica: apriModifica,
    sulTocco(f) { sulTocco_ = f; },
    sulSollevamento(f) { sulSollevamento_ = f; },
    impostaProgresso,
    // solo per i collaudi (esposta in modalità prova): renderer, camera e un'istantanea di ciò che sta animando
    diagnostica: { renderer, camera, controlli, scena, stato: () => ({ lampo: false, cadute: [...oggetti.values()].filter((v) => v.arrivo && !v.attaccato).length, nuvole: nuvole.length, lampoSin: lampoSin != null, anelli: anelli.length, impulsi: impulsi.length, pesante, rientranti: [...oggetti.values()].filter((v) => v.rientra).length, scivolanti: [...oggetti.values()].filter((v) => v.scivola).length, arrivi: [...oggetti.values()].filter((v) => v.arrivo && !v.attaccato).length, nascosti: [...oggetti.values()].filter((v) => v.nascosto).length, cantieri: [...oggetti.values()].filter((v) => v.obj.userData.cantiere).map((v) => ({ id: v.obj.userData.reparto, alto: v.obj.userData.alto, piani: v.obj.userData.piani })), completamenti: [...oggetti.values()].filter((v) => v.completa).length }) },
    distruggi() {
      chiudiModifica();
      attivo = false;
      distrutta = true;
      for (const n of nuvole.splice(0)) { gruppo.remove(n.g); n.geo.dispose(); n.mat.dispose(); }
      scena.position.y = 0;
      renderer.setAnimationLoop(null);
      clearTimeout(ripresa);
      smettiFogli();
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
  const camera = new THREE.PerspectiveCamera(30, 1, 1.5, 50);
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
