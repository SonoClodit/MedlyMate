// Lezioni da orari.units.it per il corso e l'anno scelti, tramite le funzioni su Vercel (api/corsi, api/orari):
// all'apertura, al cambio di corso o anno, poi ogni 6 ore. Se il sito non risponde restano quelle già scaricate.
import { useSyncExternalStore } from 'react';
import piani from '@dati-piani';
import { leggiElencoCorsi, annoAccademico, sceltaOrari, linkOrari } from '@core/corsiUnits.js';
import { importaOrari, nomiNoti, serveAggiornare, migraSeguiti } from '@core/importazione.js';
import { elencoInsegnamenti, parseOrari } from '@core/orari.js';
import { annoDaCoorte, prossimoAnno } from '@core/annoCorso.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { CHIAVI, leggi, scrivi } from './archivio.js';
import { oggiLocale } from './tempo.js';

const UN_GIORNO = 24 * 3600e3;
let stato = { inCorso: false, esito: null };
const ascoltatori = new Set();
const imposta = (s) => { stato = { ...stato, ...s }; for (const f of ascoltatori) f(); };
export const useStatoOrari = () => useSyncExternalStore((f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); }, () => stato, () => stato);

const impostazioni = () => ({ ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) });
const chiaveCorso = (imp = impostazioni()) => `${imp.corso}|${imp.anno}`;
export const orariValidi = () => { const o = leggi(CHIAVI.orari, null); return o?.chiave === chiaveCorso() ? o : null; };

async function leggiApi(url) {
  const r = await fetch(url);
  const testo = await r.text();
  if (!r.ok) {
    let motivo = `errore ${r.status}`;
    try { motivo = JSON.parse(testo).errore ?? motivo; } catch { /* non JSON */ }
    throw new Error(motivo);
  }
  return testo;
}

// Elenco dei corsi di Agenda Web: tenuto un giorno, solo Medicina e Odontoiatria.
async function elencoCorsi(aa) {
  const salvato = leggi(CHIAVI.corsi, null);
  if (salvato?.aa === aa && salvato.versione === 2 && Date.now() - salvato.ultima < UN_GIORNO) return salvato.corsi;
  try {
    const corsi = leggiElencoCorsi(await leggiApi(`/api/corsi?aa=${aa}`))
      .filter((c) => /^(MEDICINA E CHIRURGIA|ODONTOIATRIA E PROTESI DENTARIA)/i.test(c.label ?? ''))
      .map((c) => ({ label: c.label, valore: c.valore, periodi: (c.periodi ?? []).map((x) => ({ id: x.id, label: x.label })), elenco_anni: (c.elenco_anni ?? []).map((a) => ({ label: a.label, valore: a.valore, elenco_insegnamenti: (a.elenco_insegnamenti ?? []).map((i) => ({ label: i.label, id_periodo: i.id_periodo })) })) }));
    scrivi(CHIAVI.corsi, { aa, corsi, ultima: Date.now(), versione: 2 });
    return corsi;
  } catch (e) {
    if (salvato?.aa === aa) return salvato.corsi; // meglio un elenco di ieri che niente
    throw e;
  }
}

const esamiDi = (corso, anno) => [...nomiNoti(piani, corso, anno)];

// Dal 1° settembre l'anno passa solo se su orari.units.it compare una lezione dell'anno nuovo (prossimoAnno).
// Le lezioni dell'anno nuovo servono solo a questa conferma: quelle salvate restano quelle dell'anno attuale.
async function annoSeConfermato(imp, aa, corsi) {
  if (!imp.coorte || imp.anno == null) return imp;
  const dovuto = annoDaCoorte(imp.coorte, oggiLocale());
  if (dovuto == null || dovuto <= imp.anno) return imp; // la data non chiede ancora l'anno nuovo
  const nuovo = imp.anno + 1;
  let lezioni = [];
  try {
    const successivo = sceltaOrari(corsi, { corso: imp.corso, anno: nuovo });
    const testo = await leggiApi(`/api/orari?link=${encodeURIComponent(linkOrari({ aa, ...successivo }))}`);
    lezioni = parseOrari(testo, { nomiNoti: [...successivo.insegnamenti, ...nomiNoti(piani, imp.corso, nuovo)] });
  } catch { return imp; } // orari dell'anno nuovo non ancora pubblicati: resto nell'anno attuale e riprovo
  const passo = prossimoAnno({ anno: imp.anno, coorte: imp.coorte, oggi: oggiLocale(), lezioni, esamiAttuale: esamiDi(imp.corso, imp.anno), esamiSuccessivo: esamiDi(imp.corso, nuovo) });
  if (passo === imp.anno) return imp;
  const cambi = { anno: passo, seguiti: null, nonSeguiti: [] };
  scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), ...cambi });
  return { ...imp, ...cambi };
}

export async function aggiornaOrari({ silenzioso = false } = {}) {
  if (stato.inCorso) return;
  let chiave = chiaveCorso();
  imposta({ inCorso: true, esito: silenzioso ? stato.esito : null });
  try {
    const aa = annoAccademico(oggiLocale());
    const corsi = await elencoCorsi(aa);
    const imp = await annoSeConfermato(impostazioni(), aa, corsi);
    chiave = chiaveCorso(imp);
    const scelta = sceltaOrari(corsi, imp);
    const link = linkOrari({ aa, ...scelta });
    const testo = await leggiApi(`/api/orari?link=${encodeURIComponent(link)}`);
    if (chiave !== chiaveCorso()) return; // nel frattempo è cambiato corso o anno
    const prima = orariValidi();
    const esito = importaOrari({ testo, nomi: [...scelta.insegnamenti, ...nomiNoti(piani, imp.corso, imp.anno)], viste: prima?.link === link ? prima.viste : [] });
    if (esito.vuoto && !esito.lezioni.length) throw new Error(`per ${scelta.etichetta} il calendario per ora è vuoto`);
    scrivi(CHIAVI.orari, { lezioni: esito.lezioni, viste: esito.nuoveViste, sospensioni: esito.sospensioni, ultima: Date.now(), messaggio: esito.messaggio, link, chiave, etichetta: scelta.etichetta, aa });
    // dalla vecchia lista dei seguiti ai non seguiti, con gli insegnamenti che lo studente aveva davanti quando ha scelto
    // (gli orari di prima): così i corsi nuovi, come quelli del 2° semestre, restano seguiti
    const conosciuti = prima?.lezioni?.length ? elencoInsegnamenti(prima.lezioni) : esito.insegnamenti;
    scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), ...migraSeguiti(impostazioni(), conosciuti) });
    imposta({ esito: silenzioso ? null : { ok: esito.vuoto ? 'Il sito non ha restituito lezioni: tengo quelle già importate' : `Importate ${esito.messaggio}` } });
  } catch (e) {
    imposta({ esito: { errore: `Non riesco a scaricare gli orari: ${e.message}.${orariValidi() ? ' Restano le lezioni già importate' : ''}` } });
  } finally {
    imposta({ inCorso: false });
    if (chiave !== chiaveCorso()) aggiornaOrari({ silenzioso }); // corso o anno cambiati durante lo scaricamento
  }
}

export const orariDaAggiornare = () => serveAggiornare(orariValidi()?.ultima, Date.now());
