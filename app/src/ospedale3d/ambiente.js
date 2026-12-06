// L'ambiente attorno all'ospedale con modelli già pronti (licenze in public/modelli/v2/LICENZE.txt):
// ambulanza e auto davanti all'ingresso, elicottero sull'eliporto, alberi, cespugli e fiori del giardino,
// cinque persone che passeggiano davanti all'ospedale e una sedia a rotelle all'ingresso.
// Si caricano dopo il primo disegno: finché non arrivano (o se non arrivano) resta l'ospedale fatto in codice.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { passo, metaCasuale } from '@core/passeggiata.js';
import { clone as clonaConScheletro } from 'three/examples/jsm/utils/SkeletonUtils.js';

const BASE = '/modelli/v2/'; // compressi con gltf-transform (meshopt), texture dentro i file
const FILE = {
  ambulanza: 'auto/ambulance.glb', auto: 'auto/sedan.glb', elicottero: 'elicottero.glb',
  quercia: 'natura/tree_oak.glb', albero: 'natura/tree_default.glb', pino: 'natura/tree_pineRoundA.glb',
  cespuglio: 'natura/plant_bushLarge.glb', fioriRossi: 'natura/flower_redA.glb', fioriGialli: 'natura/flower_yellowA.glb', fioriViola: 'natura/flower_purpleA.glb',
  donna: 'persone/character-female-e.glb', uomo: 'persone/character-male-b.glb',
  donnaA: 'persone/character-female-a.glb', uomoC: 'persone/character-male-c.glb', uomoD: 'persone/character-male-d.glb', sedia: 'persone/wheelchair.glb',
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
// `zona` = { x0, x1, z0, z1 }: il piazzale davanti all'ospedale dove passeggiano. Ritorna { gruppo, vivo, aggiorna(dtSecondi) }.
export function arredi(modelli, { indiceStadio, reparti, eliporto, zona, ridotto, ostacoli = [] }) {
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
  // Cinque persone passeggiano davanti all'ospedale, ognuna verso un punto scelto a caso (poi sosta un attimo e
  // riparte). Curvano piano per non toccare edifici, alberi, veicoli e le altre persone; se due si incontrano
  // possono fermarsi a salutarsi (cenno e braccio destro alzato). Con "riduci movimento" restano ferme.
  const persone = [];
  if (zona) {
    const spazio = (x, z, m = 0.55) => !tutti.some((r) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m);
    ['donna', 'uomo', 'donnaA', 'uomoC', 'uomoD'].forEach((nome) => {
      const gltf = modelli.get(nome);
      if (!gltf) return;
      const p = copia(gltf, { alto: 0.55 }, true);
      p.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // l'ombra della shadow map si aggiorna a scatti: qui c'è il disco
      const ombra = new THREE.Mesh(OMBRA_GEO, OMBRA_MAT);
      ombra.rotation.x = -Math.PI / 2;
      ombra.renderOrder = 1;
      const mixer = new THREE.AnimationMixer(p);
      const azione = (n) => { const c = THREE.AnimationClip.findByName(gltf.animations, n); return c ? mixer.clipAction(c) : null; };
      const azioni = { walk: azione('walk'), idle: azione('idle'), saluto: azione('emote-yes') };
      // punto di partenza libero e lontano dalle altre
      let pos = null;
      for (let k = 0; k < 40 && !pos; k++) {
        const q = metaCasuale(zona, tutti, null);
        if (q && persone.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > 1.3)) pos = q;
      }
      if (!pos) return;
      const x = {
        p, ombra, mixer, azioni, attuale: null, x: pos.x, z: pos.z, rot: Math.random() * Math.PI * 2, meta: null,
        stato: ridotto ? 'sosta' : 'cammina', timer: 0, ferma: 0, ultimoSaluto: -99, senzaProgressi: 0, ultimaDistanza: 0,
        braccio: p.getObjectByName('arm-right'), alzata: 0,
      };
      mixers.push(mixer);
      gruppo.add(p, ombra);
      persone.push(x);
    });
  }
  const passa = (x, nome) => {
    const nuova = x.azioni[nome];
    if (!nuova || nuova === x.attuale) return;
    nuova.reset().fadeIn(0.25).play();
    x.attuale?.fadeOut(0.25);
    x.attuale = nuova;
  };
  const scegli = (x) => { x.meta = metaCasuale(zona, tutti, x); x.senzaProgressi = 0; x.ultimaDistanza = x.meta ? Math.hypot(x.meta.x - x.x, x.meta.z - x.z) : 0; };
  const posa = () => persone.forEach((x) => {
    x.p.position.set(x.x, 0.02, x.z);
    x.p.rotation.y = x.rot;
    x.ombra.position.set(x.x, 0.05, x.z);
  });
  persone.forEach((x) => { passa(x, ridotto ? 'idle' : 'walk'); if (!ridotto) scegli(x); });
  posa();
  const SALUTO_S = 2.2;
  let tempo = 0;
  return {
    gruppo,
    vivo: persone.length > 0 && !ridotto,
    aggiorna(dt) {
      if (ridotto || !persone.length) return;
      tempo += dt;
      mixers.forEach((m) => m.update(dt));
      persone.forEach((x) => {
        const altri = persone.filter((o) => o !== x);
        if (x.stato === 'cammina') {
          if (!x.meta) { scegli(x); if (!x.meta) return; }
          const d = Math.hypot(x.meta.x - x.x, x.meta.z - x.z);
          if (d < 0.3) { x.stato = 'sosta'; x.ferma = 1.5 + Math.random() * 3.5; passa(x, 'idle'); return; }
          // se non si avvicina alla meta da troppo tempo (angolo stretto tra due ostacoli) ne sceglie un'altra
          x.senzaProgressi += dt;
          if (d < x.ultimaDistanza - 0.4) { x.ultimaDistanza = d; x.senzaProgressi = 0; }
          if (x.senzaProgressi > 7) { scegli(x); return; }
          // incontro: due persone vicine, che camminano, a volte si fermano a salutarsi
          const vicina = altri.find((o) => o.stato === 'cammina' && Math.hypot(o.x - x.x, o.z - x.z) < 0.9 && tempo - o.ultimoSaluto > 15 && tempo - x.ultimoSaluto > 15);
          if (vicina && Math.random() < 0.35) {
            [x, vicina].forEach((q) => { q.stato = 'saluto'; q.timer = 0; q.ultimoSaluto = tempo; passa(q, 'saluto'); });
            return;
          }
          const n = passo(x, x.meta, tutti, altri, dt);
          x.x = n.x; x.z = n.z; x.rot = n.rot;
        } else if (x.stato === 'sosta') {
          x.ferma -= dt;
          if (x.ferma <= 0) { x.stato = 'cammina'; passa(x, 'walk'); scegli(x); }
        } else if (x.stato === 'saluto') {
          x.timer += dt;
          const o = persone.find((q) => q !== x && q.stato === 'saluto');
          if (o) { // si girano l'una verso l'altra, senza scatti
            const voluta = Math.atan2(o.x - x.x, o.z - x.z);
            let diff = voluta - x.rot; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
            x.rot += Math.max(-4 * dt, Math.min(4 * dt, diff));
          }
          if (x.timer > SALUTO_S) { x.stato = 'cammina'; passa(x, 'walk'); scegli(x); }
        }
        // la mano si alza a metà saluto e oscilla un poco, poi torna giù
        const voluta = x.stato === 'saluto' && x.timer > 0.3 && x.timer < SALUTO_S - 0.3 ? 1 : 0;
        x.alzata += (voluta - x.alzata) * Math.min(1, dt * 6);
        if (x.braccio && x.alzata > 0.01) x.braccio.rotation.x += x.alzata * (2.9 + Math.sin(x.timer * 9) * 0.3);
      });
      posa();
    },
  };
}
