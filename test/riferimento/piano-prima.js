// CONGELATO il 22/12/2026: il motore del piano com'era prima del minimo per CFU (src/core/piano.js al commit c55db46).
// Serve solo a quote.test.js: il motore nuovo non deve mai perdere più ore di questo. Non si aggiorna.
import { addDays, daysBetween, eachDay } from '../../src/core/dates.js';

// copia di FORMA da src/core/carico.js alla stessa data: qui non deve cambiare
const FORMA = {
  mnemonico: { bloccoMin: 45, ripassiGiorni: [1, 3, 7] },
  pratico: { bloccoMin: 90, provaGiorniPrima: 3 },
  misto: { bloccoMin: 60, ripassiGiorni: [2, 7], provaGiorniPrima: 2 },
};

const ordina = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Studio ogni giorno: al massimo MATERIE_GIORNO materie diverse, ognuna in una sola sessione. La materia più grande
// (più minuti residui) parte per prima, purché le altre restino fattibili. Una materia entra nel piano quando, per
// arrivare al suo appello, servono almeno RITMO_MIN minuti al giorno.
export const MATERIE_GIORNO = 3;
export const RITMO_MIN = 120;
const STUDIO_MAX_GIORNO = 240;
// Lo studio finisce questi giorni prima dell'appello (se possibile); il ripasso occupa al massimo le ultime RIPASSO_FINO.
export const RIPASSO_PRIMA = 7;
export const RIPASSO_FINO = 14;

// Fattibile: per ogni fine F, i minuti residui delle materie con fine ≤ F stanno nella capacità libera da oggi a F-1.
// `fine` è per id (giorno dopo l'ultimo in cui si può studiare); `libera(d)` dà la capacità del giorno d.
function fattibile({ residui, fine, oggi, libera }) {
  const date = [...new Set([...fine.values()])].sort();
  for (const F of date) {
    let richiesto = 0;
    for (const [id, r] of residui) if (fine.get(id) <= F) richiesto += r;
    if (richiesto <= 0) continue;
    let cap = 0;
    for (const d of eachDay(oggi, addDays(F, -1))) cap += libera(d);
    if (richiesto > cap) return false;
  }
  return true;
}

// Le ore saltate non sono un debito: restano nel residuo (fabbisogno − fatto) e il piano le ridistribuisce nei giorni
// che restano. Nessun blocco 'recupero': non interrompono le altre materie.
// scelti: [{ esameId, minuti }] "oggi preferisco studiare…": oggi, con le stesse regole
// (parte del residuo, mai oltre la capacità di oggi). L'esame lasciato riprende le sue ore nei giorni dopo.
// Il ripasso (tipo 'ripasso') parte quando lo studio dell'esame è completo e non conta nel fabbisogno.
// Ore saltate oltre questa soglia: lo studente viene avvisato (oggi.js avvisoSaltati).
export const SALTATI_ALLARME_MIN = 240;
export function costruisciPiano({ esami, oggi, liberi, fattiMin = {}, scelti = [] }) {
  const scaduti = esami.filter((e) => e.data <= oggi).map((e) => e.id);
  const attivi = esami.filter((e) => e.data > oggi).sort(ordina);
  const cap = new Map();
  const capDi = (d) => { if (!cap.has(d)) cap.set(d, liberi(d)); return cap.get(d); };
  const blocchi = [];
  const rischi = [];
  const residui = new Map(attivi.map((e) => [e.id, Math.max(0, e.fabbisognoMin - (fattiMin[e.id] ?? 0))]));
  const fineAppello = new Map(attivi.map((e) => [e.id, e.data]));

  for (const x of scelti) {
    if (!residui.has(x.esameId)) continue;
    const m = Math.min(x.minuti, residui.get(x.esameId), capDi(oggi));
    if (m <= 0) continue;
    cap.set(oggi, capDi(oggi) - m);
    residui.set(x.esameId, residui.get(x.esameId) - m);
    const ex = blocchi.find((b) => b.esameId === x.esameId && b.tipo === 'scelto');
    if (ex) ex.minuti += m; else blocchi.push({ esameId: x.esameId, data: oggi, minuti: m, tipo: 'scelto', fatto: false });
  }

  // Solo lo studio consuma il residuo; ripasso e prova sono blocchi a parte.
  const aggiungi = (id, data, tipo, m) => {
    cap.set(data, capDi(data) - m);
    if (tipo === 'studio') residui.set(id, residui.get(id) - m);
    const ex = blocchi.find((b) => b.esameId === id && b.data === data && b.tipo === tipo);
    if (ex) ex.minuti += m; else blocchi.push({ esameId: id, data, minuti: m, tipo, fatto: false });
  };

  // Lo studio deve finire RIPASSO_PRIMA giorni prima dell'appello; se non c'è modo, fino all'appello stesso.
  const fineStudio = new Map(attivi.map((e) => [e.id, addDays(e.data, -RIPASSO_PRIMA)]));
  const fineScelta = [fineStudio, fineAppello].find((f) => fattibile({ residui, fine: f, oggi, libera: capDi })) ?? null;

  // Massimo m minuti di studio di id nel giorno `giorno` che lasciano il resto fattibile (ricerca binaria: è monotona).
  const maxFattibile = (id, giorno, massimo) => {
    const ok = (m) => {
      const r = new Map(residui);
      r.set(id, residui.get(id) - m);
      return fattibile({ residui: r, fine: fineScelta, oggi, libera: (d) => capDi(d) - (d === giorno ? m : 0) });
    };
    let lo = 0;
    let hi = massimo;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ok(mid)) lo = mid; else hi = mid - 1;
    }
    return lo;
  };

  // Una materia entra quando, per arrivare alla fine dello studio, servono almeno RITMO_MIN minuti al giorno.
  const entra = (e, d) => residui.get(e.id) >= RITMO_MIN * daysBetween(d, fineScelta.get(e.id));
  const aperta = (e, d) => d < fineScelta.get(e.id) && residui.get(e.id) > 0;
  // Ogni giorno, le materie aperte per minuti residui, dal più grande, fino a `limite`. Il secondo giro (dalla fine più
  // lontana verso oggi) mette in fondo quello che resta, così le sessioni più intense cadono vicino alla fine dello studio.
  const giri = ({ limite, giorni, filtra }) => {
    for (const d of giorni) {
      const materie = attivi.filter((e) => aperta(e, d) && (!filtra || entra(e, d)))
        .sort((a, b) => residui.get(b.id) - residui.get(a.id) || ordina(a, b));
      let usate = 0;
      for (const e of materie) {
        if (usate >= limite) break;
        const massimo = Math.min(residui.get(e.id), capDi(d), STUDIO_MAX_GIORNO);
        if (massimo <= 0) break;
        const m = maxFattibile(e.id, d, massimo);
        if (m <= 0) continue;
        aggiungi(e.id, d, 'studio', m);
        usate++;
      }
    }
  };

  if (fineScelta && attivi.length) {
    const ultima = Math.max(...[...fineScelta.values()].map((f) => daysBetween(oggi, f)));
    const giorniAvanti = eachDay(oggi, addDays(oggi, ultima - 1));
    giri({ limite: MATERIE_GIORNO, giorni: giorniAvanti, filtra: true });
    giri({ limite: Infinity, giorni: [...giorniAvanti].reverse(), filtra: false });
  } else if (attivi.length) {
    // impossibile in ogni caso: riparto uniforme per esame, come prima, così i minuti mancanti sono dichiarati con i loro giorni
    for (const e of attivi) {
      const giorni = eachDay(oggi, addDays(e.data, -1));
      const forma = FORMA[e.tipo];
      const assegnati = new Map(giorni.map((d) => [d, 0]));
      for (const b of blocchi) if (b.esameId === e.id && b.tipo === 'studio') assegnati.set(b.data, (assegnati.get(b.data) ?? 0) + b.minuti);
      while (residui.get(e.id) > 0) {
        let scelto = null;
        for (const d of giorni) {
          if (capDi(d) <= 0) continue;
          if (scelto === null || assegnati.get(d) < assegnati.get(scelto)) scelto = d;
        }
        if (scelto === null) break;
        const m = Math.min(forma.bloccoMin, residui.get(e.id), capDi(scelto));
        aggiungi(e.id, scelto, 'studio', m);
        assegnati.set(scelto, assegnati.get(scelto) + m);
      }
    }
  }

  // Ripasso: appena lo studio dell'esame è completo, ogni giorno fino all'appello, negli ultimi RIPASSO_FINO giorni.
  // Non conta nel fabbisogno: sono ore dedicate al ripasso.
  for (const e of attivi) {
    const forma = FORMA[e.tipo];
    if (forma.provaGiorniPrima) {
      const d = addDays(e.data, -forma.provaGiorniPrima);
      const m = Math.min(forma.bloccoMin, capDi(d));
      if (d >= oggi && m > 0) aggiungi(e.id, d, 'prova', m);
    }
    if (residui.get(e.id) > 0) continue;
    const ultimoStudio = blocchi.filter((b) => b.esameId === e.id && b.tipo === 'studio').reduce((t, b) => (b.data > t ? b.data : t), addDays(oggi, -1));
    const inizio = [oggi, addDays(ultimoStudio, 1), addDays(e.data, -RIPASSO_FINO)].reduce((a, b) => (b > a ? b : a));
    for (const d of eachDay(inizio, addDays(e.data, -1))) {
      const m = Math.min(forma.bloccoMin, capDi(d));
      if (m > 0) aggiungi(e.id, d, 'ripasso', m);
    }
  }

  for (const e of attivi) if (residui.get(e.id) > 0) rischi.push({ esameId: e.id, mancantiMin: residui.get(e.id) });
  blocchi.sort((a, b) => a.data.localeCompare(b.data) || a.esameId.localeCompare(b.esameId) || a.tipo.localeCompare(b.tipo) || (a.daData ?? '').localeCompare(b.daData ?? ''));
  return { blocchi, rischi, scaduti };
}

export const daRecuperare = ({ pianificati, oggi }) => pianificati.filter((b) => b.data < oggi && !b.fatto);
