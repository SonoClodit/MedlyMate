// I reparti in 3D: ognuno ha un padiglione nel suo colore e un segno che lo fa riconoscere (la TAC per
// radiologia, il cuore per cardiologia, la lampada per la sala operatoria…), così nell'ospedale si vede
// subito che cosa si è costruito. Solo forme semplici, costruite in codice.
import * as THREE from 'three';
import { REPARTI } from '@core/ospedale.js';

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

// Il segno sul tetto (o davanti) di ogni reparto, appoggiato a y = 0.
function segno(id, colore) {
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

// Padiglione del reparto: facciata nel suo colore (chiaro), tetto e fascia luminosa nel suo colore, segno sopra.
// Larghezza 1.8, profondità 1.5, appoggiato a y = 0. Non prende la facciata dell'ospedale: si distingue.
export function modelloReparto(id) {
  const r = REPARTI.find((x) => x.id === id);
  const colore = r?.colore ?? '#2BA392';
  const g = new THREE.Group();
  const h = 1.1;
  const corpo = ombre(new THREE.Mesh(new THREE.BoxGeometry(1.8, h, 1.5), mat(chiaro(colore, 0.55), { roughness: 0.7 })));
  corpo.position.y = h / 2;
  const tetto = ombre(new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 1.62), mat(colore)));
  tetto.position.y = h + 0.07;
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 1.52), mat(colore, { emissive: colore, emissiveIntensity: 0.55 }));
  fascia.position.y = h * 0.62;
  const porta = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.04), mat('#173B3A'));
  porta.position.set(0, 0.28, 0.76);
  const s = segno(id, colore);
  s.position.y = h + 0.14;
  g.add(corpo, tetto, fascia, porta, s);
  return g;
}
