// L'ambiente attorno all'ospedale con modelli già pronti (licenze in public/modelli/v1/LICENZE.txt):
// ambulanza e auto davanti all'ingresso, elicottero sull'eliporto, alberi, cespugli e fiori del giardino,
// due persone che passeggiano sul vialetto e una sedia a rotelle all'ingresso.
// Si caricano dopo il primo disegno: finché non arrivano (o se non arrivano) resta l'ospedale fatto in codice.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonaConScheletro } from 'three/examples/jsm/utils/SkeletonUtils.js';

const BASE = '/modelli/v1/';
const FILE = {
  ambulanza: 'auto/ambulance.glb', auto: 'auto/sedan.glb', elicottero: 'elicottero.glb',
  quercia: 'natura/tree_oak.glb', albero: 'natura/tree_default.glb', pino: 'natura/tree_pineRoundA.glb',
  cespuglio: 'natura/plant_bushLarge.glb', fioriRossi: 'natura/flower_redA.glb', fioriGialli: 'natura/flower_yellowA.glb', fioriViola: 'natura/flower_purpleA.glb',
  donna: 'persone/character-female-a.glb', uomo: 'persone/character-male-b.glb', sedia: 'persone/wheelchair.glb',
};

let promessa = null;
export function caricaAmbiente() {
  if (!promessa) {
    const loader = new GLTFLoader();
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
// Ritorna { gruppo, aggiorna(dtSecondi) } per le persone che camminano.
export function arredi(modelli, { indiceStadio, reparti, eliporto, raggioViale, ridotto }) {
  const gruppo = new THREE.Group();
  const mixers = [];
  const davanti = indiceStadio >= 3 ? 3.75 : 2.9; // piazzale tra l'ingresso e le aiuole (z 5): dopo il pronto soccorso si sposta avanti
  if (modelli.has('ambulanza') && (indiceStadio >= 3 || reparti.includes('pronto-soccorso'))) {
    const a = copia(modelli.get('ambulanza'), { lungo: 1.7 });
    a.position.set(2.5, 0, davanti);
    a.rotation.y = -Math.PI / 2 + 0.25;
    gruppo.add(a);
  }
  if (modelli.has('auto') && indiceStadio >= 1) {
    const c = copia(modelli.get('auto'), { lungo: 1.5 });
    c.position.set(-2.6, 0, davanti);
    c.rotation.y = Math.PI / 2 - 0.15;
    gruppo.add(c);
  }
  if (modelli.has('sedia')) {
    const s = copia(modelli.get('sedia'), { alto: 0.42 });
    s.position.set(1.05, 0, davanti - 0.15);
    s.rotation.y = -0.6;
    gruppo.add(s);
  }
  if (modelli.has('elicottero') && eliporto) {
    const e = copia(modelli.get('elicottero'), { lungo: 1.7 });
    e.position.set(eliporto.x, eliporto.y, eliporto.z);
    e.rotation.y = 0.7;
    gruppo.add(e);
  }
  // due persone sul vialetto: camminano piano in cerchio (ferme con "riduci movimento")
  const persone = [];
  if (raggioViale) {
    [['donna', 0.3, 1], ['uomo', 3.4, -1]].forEach(([nome, partenza, verso]) => {
      const gltf = modelli.get(nome);
      if (!gltf) return;
      const p = copia(gltf, { alto: 0.55 }, true);
      const mixer = new THREE.AnimationMixer(p);
      const clip = THREE.AnimationClip.findByName(gltf.animations, ridotto ? 'idle' : 'walk') ?? gltf.animations[0];
      if (clip) mixer.clipAction(clip).play();
      mixers.push(mixer);
      gruppo.add(p);
      persone.push({ p, angolo: partenza, verso });
    });
  }
  const posa = () => persone.forEach(({ p, angolo, verso }) => {
    p.position.set(Math.sin(angolo) * raggioViale, 0.02, Math.cos(angolo) * raggioViale);
    p.rotation.y = angolo + (verso > 0 ? Math.PI / 2 : -Math.PI / 2);
  });
  posa();
  return {
    gruppo,
    vivo: persone.length > 0 && !ridotto,
    aggiorna(dt) {
      if (ridotto) return;
      mixers.forEach((m) => m.update(dt));
      persone.forEach((x) => { x.angolo += (x.verso * 0.28 * dt) / Math.max(1, raggioViale / 6); });
      posa();
    },
  };
}
