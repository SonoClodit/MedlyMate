// L'ambiente attorno all'ospedale con modelli già pronti (licenze in public/modelli/v2/LICENZE.txt):
// ambulanza e auto davanti all'ingresso, elicottero sull'eliporto, alberi, cespugli e fiori del giardino,
// una dottoressa e un visitatore che passeggiano sul vialetto e una sedia a rotelle all'ingresso.
// Si caricano dopo il primo disegno: finché non arrivano (o se non arrivano) resta l'ospedale fatto in codice.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { fuoriDaiRettangoli } from '@core/vialetto.js';
import { clone as clonaConScheletro } from 'three/examples/jsm/utils/SkeletonUtils.js';

const BASE = '/modelli/v2/'; // compressi con gltf-transform (meshopt), texture dentro i file
const FILE = {
  ambulanza: 'auto/ambulance.glb', auto: 'auto/sedan.glb', elicottero: 'elicottero.glb',
  quercia: 'natura/tree_oak.glb', albero: 'natura/tree_default.glb', pino: 'natura/tree_pineRoundA.glb',
  cespuglio: 'natura/plant_bushLarge.glb', fioriRossi: 'natura/flower_redA.glb', fioriGialli: 'natura/flower_yellowA.glb', fioriViola: 'natura/flower_purpleA.glb',
  donna: 'persone/character-female-e.glb', uomo: 'persone/character-male-b.glb', sedia: 'persone/wheelchair.glb',
};

let promessa = null;
export function caricaAmbiente() {
  if (!promessa) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    promessa = Promise.all(Object.entries(FILE).map(([nome, file]) => loader.loadAsync(BASE + file)
      .then((gltf) => {
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true; o.receiveShadow = true;
          // nei glTF senza metallicFactor il metallo vale 1: senza riflessi verrebbero neri
          for (const mat of Array.isArray(o.material) ? o.material : [o.material]) { mat.metalness = 0; mat.roughness = Math.max(0.55, mat.roughness ?? 1); }
        });
        return [nome, gltf];
      })
      .catch(() => [nome, null])))
      .then((coppie) => new Map(coppie.filter(([, g]) => g)));
  }
  return promessa;
}

// Copia del modello portata a una misura (lato più lungo in pianta, o altezza) e appoggiata a terra.
function copia(gltf, { lungo, alto }, conScheletro = false) {
  const o = conScheletro ? clonaConScheletro(gltf.scene) : gltf.scene.clone(true);
  const box = new THREE.Box3().setFromObject(o);
  const dim = box.getSize(new THREE.Vector3());
  const s = alto ? alto / dim.y : lungo / Math.max(dim.x, dim.z);
  o.scale.setScalar(s);
  const dopo = new THREE.Box3().setFromObject(o);
  o.position.y -= dopo.min.y;
  const fuori = new THREE.Group();
  fuori.add(o);
  return fuori;
}

// Alberi e piante del giardino (sostituiscono quelli fatti in codice), su un anello attorno al telo.
export function alberiGiardino(modelli, raggio) {
  const g = new THREE.Group();
  const tipi = ['quercia', 'albero', 'pino'].filter((t) => modelli.has(t));
  if (!tipi.length) return null;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + 0.2;
    const r = raggio + (i % 2) * 0.8;
    const t = tipi[i % tipi.length];
    const a = copia(modelli.get(t), { alto: 1.5 + ((i * 37) % 5) * 0.18 });
    a.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    a.rotation.y = i * 1.7;
    g.add(a);
    if (modelli.has('cespuglio') && i % 2 === 0) {
      const c = copia(modelli.get('cespuglio'), { lungo: 0.7 });
      c.position.set(Math.cos(ang + 0.18) * (r - 0.6), 0, Math.sin(ang + 0.18) * (r - 0.6));
      g.add(c);
    }
  }
  // fiori nelle aiuole davanti
  const fiori = ['fioriRossi', 'fioriGialli', 'fioriViola'].filter((t) => modelli.has(t));
  [[-1.3, 5.0], [1.3, 5.0], [0, 7.5]].forEach(([x, z], k) => {
    for (let f = 0; f < 5 && fiori.length; f++) {
      const fi = copia(modelli.get(fiori[(f + k) % fiori.length]), { alto: 0.32 });
      fi.position.set(x - 0.5 + f * 0.25, 0.12, z + ((f % 2) - 0.5) * 0.2);
      g.add(fi);
    }
  });
  return g;
}

// Le cose che si muovono o stanno attorno: dipendono da stadio, reparti e posizione dell'eliporto.
const OMBRA_GEO = new THREE.CircleGeometry(0.2, 20);
const OMBRA_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
// Ritorna { gruppo, aggiorna(dtSecondi) } per le persone che camminano.
export function arredi(modelli, { indiceStadio, reparti, eliporto, raggioViale, ridotto, ostacoli = [] }) {
  const gruppo = new THREE.Group();
  const mixers = [];
  const tutti = [...ostacoli]; // ingombri a terra da schivare, anche quelli dei veicoli qui sotto
  const ingombro = (o) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); tutti.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z }); };
  const davanti = indiceStadio >= 3 ? 3.75 : 2.9; // piazzale tra l'ingresso e le aiuole (z 5): dopo il pronto soccorso si sposta avanti
  if (modelli.has('ambulanza') && (indiceStadio >= 3 || reparti.includes('pronto-soccorso'))) {
    const a = copia(modelli.get('ambulanza'), { lungo: 1.7 });
    a.position.set(2.5, 0, davanti);
    a.rotation.y = -Math.PI / 2 + 0.25;
    gruppo.add(a);
    ingombro(a);
  }
  if (modelli.has('auto') && indiceStadio >= 1) {
    const c = copia(modelli.get('auto'), { lungo: 1.5 });
    c.position.set(-2.6, 0, davanti);
    c.rotation.y = Math.PI / 2 - 0.15;
    gruppo.add(c);
    ingombro(c);
  }
  if (modelli.has('sedia')) {
    const s = copia(modelli.get('sedia'), { alto: 0.42 });
    s.position.set(1.05, 0, davanti - 0.15);
    s.rotation.y = -0.6;
    gruppo.add(s);
    ingombro(s);
  }
  if (modelli.has('elicottero') && eliporto) {
    const e = copia(modelli.get('elicottero'), { lungo: 1.7 });
    e.position.set(eliporto.x, eliporto.y, eliporto.z);
    e.rotation.y = 0.7;
    gruppo.add(e);
  }
  // due persone sul vialetto, in versi opposti. Quando si incontrano si fermano, si girano l'una verso l'altra e si
  // salutano (cenno del capo e mano alzata); poi si scansano, una verso l'interno e una verso l'esterno, si
  // superano e tornano al centro del vialetto. Con "riduci movimento" restano ferme.
  const persone = [];
  if (raggioViale) {
    [['donna', 0.3, 1, -1], ['uomo', 3.4, -1, 1]].forEach(([nome, partenza, verso, lato]) => {
      const gltf = modelli.get(nome);
      if (!gltf) return;
      const p = copia(gltf, { alto: 0.55 }, true);
      p.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // l'ombra della shadow map si aggiorna a scatti: qui c'è il disco
      const ombra = new THREE.Mesh(OMBRA_GEO, OMBRA_MAT);
      ombra.rotation.x = -Math.PI / 2;
      ombra.renderOrder = 1;
      gruppo.add(ombra);
      const mixer = new THREE.AnimationMixer(p);
      const azione = (n) => { const c = THREE.AnimationClip.findByName(gltf.animations, n); return c ? mixer.clipAction(c) : null; };
      const azioni = { walk: azione('walk'), idle: azione('idle'), saluto: azione('emote-yes') };
      const prima = ridotto ? azioni.idle : azioni.walk;
      prima?.play();
      mixers.push(mixer);
      gruppo.add(p);
      persone.push({ p, ombra, angolo: partenza, verso, lato, scarto: 0, mira: 0, azioni, attuale: prima, braccio: p.getObjectByName('arm-right'), alzata: 0 });
    });
  }
  const passa = (x, nome) => {
    const nuova = x.azioni[nome];
    if (!nuova || nuova === x.attuale) return;
    nuova.reset().fadeIn(0.25).play();
    x.attuale?.fadeOut(0.25);
    x.attuale = nuova;
  };
  const dove = (x) => new THREE.Vector3(Math.sin(x.angolo) * (raggioViale + x.scarto), 0.02, Math.cos(x.angolo) * (raggioViale + x.scarto));
  const posa = () => persone.forEach((x) => {
    x.p.position.copy(dove(x));
    const fuori = fuoriDaiRettangoli(x.p.position.x, x.p.position.z, tutti);
    x.p.position.x = fuori.x; x.p.position.z = fuori.z;
    x.ombra.position.set(fuori.x, 0.05, fuori.z);
    if (!x.guarda) x.p.rotation.y = x.angolo + (x.verso > 0 ? Math.PI / 2 : -Math.PI / 2);
  });
  posa();
  // distanza lungo il vialetto e se si stanno avvicinando
  const sep = () => {
    const [a, b] = persone;
    let d = (b.angolo - a.angolo) % (2 * Math.PI);
    if (d < 0) d += 2 * Math.PI;
    return { arco: Math.min(d, 2 * Math.PI - d) * raggioViale, avvicina: d < Math.PI ? a.verso > 0 : a.verso < 0 };
  };
  let stato = 'cammina', timer = 0;
  const SALUTO_S = 2.2;
  return {
    gruppo,
    vivo: persone.length > 0 && !ridotto,
    aggiorna(dt) {
      if (ridotto || !persone.length) return;
      mixers.forEach((m) => m.update(dt));
      const coppia = persone.length === 2 ? sep() : null;
      if (coppia && stato === 'cammina' && coppia.avvicina && coppia.arco < 1.0) {
        stato = 'saluto'; timer = 0;
        persone.forEach((x) => passa(x, 'saluto'));
      } else if (stato === 'saluto') {
        timer += dt;
        // si girano l'una verso l'altra
        const [a, b] = persone;
        const pa = dove(a), pb = dove(b);
        a.guarda = b.guarda = true;
        a.p.rotation.y = Math.atan2(pb.x - pa.x, pb.z - pa.z);
        b.p.rotation.y = Math.atan2(pa.x - pb.x, pa.z - pb.z);
        if (timer > SALUTO_S) {
          stato = 'scansa';
          persone.forEach((x) => { x.guarda = false; x.mira = x.lato * 0.35; passa(x, 'walk'); });
        }
      } else if (stato === 'scansa' && coppia && !coppia.avvicina && coppia.arco > 1.1) {
        stato = 'cammina';
        persone.forEach((x) => { x.mira = 0; });
      }
      persone.forEach((x) => {
        if (stato !== 'saluto') x.angolo += (x.verso * 0.28 * dt) / Math.max(1, raggioViale / 6);
        x.scarto += (x.mira - x.scarto) * Math.min(1, dt * 3);
        // la mano si alza a metà saluto e oscilla un poco, poi torna giù
        const voluta = stato === 'saluto' && timer > 0.3 && timer < SALUTO_S - 0.3 ? 1 : 0;
        x.alzata += (voluta - x.alzata) * Math.min(1, dt * 6);
        if (x.braccio && x.alzata > 0.01) x.braccio.rotation.x += x.alzata * (2.9 + Math.sin(timer * 9) * 0.3); // braccio destro alzato di lato, la mano oscilla
      });
      posa();
    },
  };
}
